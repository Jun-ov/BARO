'use strict'
const {ItemView, Notice, Platform, Plugin, PluginSettingTab, Setting, requestUrl} = require('obsidian')
const PAGE = __PAGE__
const BASE = __BASE__
__NET__
const TAB = 'baro-tab', SIDE = 'baro-side', SECRET = 'baro-key', ASKED = 'baro-asked', SHOWN = 'baro-shown', FILE = 'BARO.baro'
// Obsidian's own colors and font, so BARO follows the theme.
const COLORS = {'--bg': '--background-primary', '--ink': '--text-normal', '--quiet': '--text-muted', '--line': '--background-modifier-border', '--soft': '--background-secondary', '--font': '--font-interface'}

// Each place is a frame, so BARO's and Obsidian's styles never mix. All frames work on the plugin's one state.
class BaroView extends ItemView {
  constructor(leaf, plugin, place) { super(leaf); this.plugin = plugin; this.place = place }
  getViewType() { return this.place === 'main' ? TAB : SIDE }
  getDisplayText() { return 'BARO' }
  getIcon() { return 'timer' }
  async onOpen() {
    this.contentEl.empty()
    this.contentEl.classList.add('baro-view')
    const frame = this.frame = this.contentEl.createEl('iframe', {attr: {title: 'BARO'}})
    frame.baro = {place: this.place, shared: this.plugin.shared}
    frame.addEventListener('load', () => this.paint())
    frame.srcdoc = PAGE
    // As tall as what Obsidian lays over the bottom of a view on a phone.
    this.below = this.contentEl.createEl('div', {attr: {class: 'baro-below'}})
    const watch = this.watch = new ResizeObserver(() => { this.paint(); this.plugin.look() }); watch.observe(this.below); watch.observe(this.contentEl)
    this.plugin.views.add(this)
    this.registerEvent(this.app.workspace.on('css-change', () => this.paint()))
  }
  paint() {
    const doc = this.frame?.contentDocument
    if (!doc?.body) return
    const from = getComputedStyle(document.body)
    doc.body.style.setProperty('--below', this.below.offsetHeight + 'px')
    doc.documentElement.dataset.theme = document.body.classList.contains('theme-dark') ? 'dark' : 'light'
    for (const [to, name] of Object.entries(COLORS)) { const v = from.getPropertyValue(name).trim(); if (v) doc.body.style.setProperty(to, v) }
  }
  async onClose() { this.watch?.disconnect(); this.frame?.remove(); this.frame = null; this.plugin.views.delete(this); this.plugin.look() }
}

class Settings extends PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin }
  display() {
    const {containerEl: root, plugin} = this, on = plugin.kept
    root.empty()
    const row = (key, name, desc) => new Setting(root).setName(name).setDesc(desc).addToggle(t => t.setValue(on[key]).setDisabled(on[key] && !on[key === 'tab' ? 'side' : 'tab']).onChange(async v => { on[key] = v; await plugin.saveData(on); await plugin.arrange(); this.display() }))
    new Setting(root).setName('BARO').setDesc('Also in the ribbon and the command palette.').addButton(b => b.setButtonText('Open').setCta().onClick(() => { this.app.setting?.close(); plugin.open(on.tab ? TAB : SIDE) }))
    row('tab', 'Open in a tab', 'All pages in a wide view.')
    row('side', 'Show in the sidebar', 'Stays beside your notes.')
    if (Platform.isMobile) new Setting(root).setName('Show in the file list').setDesc('A file named BARO that opens the tab.').addToggle(t => t.setValue(on.file).onChange(async v => { on.file = v; await plugin.saveData(on); await plugin.list() }))
  }
}

module.exports = class Baro extends Plugin {
  async onload() {
    const {key: old, ...kept} = await this.loadData() ?? {}
    this.kept = {tab: true, side: true, file: true, ...kept}
    this.views = new Set()
    // key: this device's own way into the account, like a password. It stays out of the vault; the server keeps only its hash.
    this.key = this.app.secretStorage.getSecret(SECRET) || ''
    if (old) { if (!this.key) this.keep(old); await this.saveData(this.kept) }
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
    this.shared = BARO({
      host: 'obsidian', base: BASE, win: window, seen: () => this.seen(),
      ask: async (op, v, tab) => { const r = await requestUrl({url: BASE + '/api/' + op, method: 'POST', body: JSON.stringify(v ?? null), headers: {authorization: 'Bearer ' + this.key, 'x-tab': tab}, throw: false}); return {status: r.status, body: r.json} },
      socket: () => new WebSocket(BASE.replace('http', 'ws') + '/live', ['baro', this.key]),
      keep: (k, v) => v === undefined ? this.app.loadLocalStorage('baro-' + k) : void this.app.saveLocalStorage('baro-' + k, v),
      out: () => { if (this.key) this.keep('') },
      DO: {
        // Kept on the device: a phone may close Obsidian while the browser is open.
        signin: () => { const state = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join(''); this.app.saveLocalStorage(ASKED, {state, at: Date.now()}); window.open(`${BASE}/?to=obsidian&state=${state}`) },
        signout: () => { this.shared.tell('signout') },
        erase: () => { window.open(BASE + '/settings') }
      }
    })
    this.enter = async () => { this.on = this.entered = true; this.shared.revive(); if (await this.shared.load(true) && !this.shared.S.entry && this.shared.me.name) this.shared.tell('zone', zone) }
    if (this.key) this.shared.revive(); else this.shared.S.entry = 'hello'
    // The browser comes back here with a code that works once. Only an answer to our own question counts.
    this.registerObsidianProtocolHandler('baro', async ({code, state}) => {
      const asked = this.app.loadLocalStorage(ASKED)
      if (!asked || state !== asked.state || Date.now() - asked.at > 30 * 60000) return void new Notice('Sign in from BARO in Obsidian first.')
      this.app.saveLocalStorage(ASKED, null)
      const r = await requestUrl({url: BASE + '/api/key', method: 'POST', body: JSON.stringify(code), throw: false}).catch(() => null)
      if (r?.status !== 200) return void new Notice(r?.json?.error ?? 'BARO could not sign in. Check your connection.')
      this.keep(r.json.key)
      this.shared.S.entry = 'wait'; await this.enter(); this.open(this.kept.tab ? TAB : SIDE)
    })
    this.registerDomEvent(document, 'visibilitychange', () => this.look())
    this.registerView(TAB, leaf => new BaroView(leaf, this, 'main'))
    this.registerView(SIDE, leaf => new BaroView(leaf, this, 'side'))
    this.registerExtensions(['baro'], TAB)
    this.addRibbonIcon('timer', 'BARO', () => this.open(this.kept.tab ? TAB : SIDE))
    this.addCommand({id: 'open-tab', name: 'Open in a tab', checkCallback: just => this.kept.tab && (just || (this.open(TAB), true))})
    this.addCommand({id: 'open-sidebar', name: 'Show in the sidebar', checkCallback: just => this.kept.side && (just || (this.open(SIDE), true))})
    this.addSettingTab(new Settings(this.app, this))
    this.app.workspace.onLayoutReady(async () => { await this.arrange(); await this.list() })
  }
  // BARO asks its server only while it is on the screen: not from a closed sidebar or a tab behind another.
  seen() { return !!this.key && !document.hidden && [...this.views].some(v => v.contentEl.offsetWidth > 20 && v.contentEl.offsetHeight > 20) }
  look() {
    const on = this.seen()
    if (!this.key || on === !!this.on) return
    this.on = on
    if (on && !this.entered) this.enter(); else this.shared.awake(on)
  }
  keep(key) { this.key = key; this.app.secretStorage.setSecret(SECRET, key) }
  onunload() { this.shared.stop(); this.shared.sound?.close() }
  async open(type) {
    const {workspace} = this.app
    let leaf = workspace.getLeavesOfType(type)[0]
    if (!leaf) { leaf = type === TAB ? workspace.getLeaf('tab') : workspace.getRightLeaf(false); await leaf.setViewState({type, active: true}) }
    await workspace.revealLeaf(leaf)
  }
  // On phones and tablets the ribbon is hard to find, so a file in the list opens BARO too.
  async list() {
    if (!Platform.isMobile) return
    const {vault} = this.app, file = vault.getAbstractFileByPath(FILE)
    if (this.kept.file && !file) await vault.create(FILE, 'This file opens BARO in Obsidian. There is nothing else in it.\n').catch(() => {})
    if (!this.kept.file && file) await this.app.fileManager.trashFile(file)
  }
  // Close what is switched off; put the sidebar's BARO there without opening the sidebar.
  async arrange() {
    const {workspace} = this.app
    if (!this.kept.tab) workspace.detachLeavesOfType(TAB)
    if (!this.kept.side) workspace.detachLeavesOfType(SIDE)
    else {
      if (!workspace.getLeavesOfType(SIDE).length) await workspace.getRightLeaf(false)?.setViewState({type: SIDE, active: false})
      // A phone's sidebar shows one view at a time: BARO the first time, then whatever was chosen last.
      const leaf = workspace.getLeavesOfType(SIDE)[0]
      if (Platform.isMobile && leaf && !this.app.loadLocalStorage(SHOWN)) { leaf.parent?.selectTab?.(leaf); this.app.saveLocalStorage(SHOWN, true) }
    }
  }
}
