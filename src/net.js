// Keeps the page's state in step with the server. The page reads and changes ALL; ALL.tell sends a change, and the answer is the server's own state.
// Without a connection the timer, to-dos, goals and subjects go on: each step is written down on this device with its time (log) and sent later.
// o: host (web, notion or obsidian), base (where photos are), win, seen(), ask(op, value, tab) => {status, body}, socket() => a WebSocket that says when to ask again, DO (buttons that differ per place), keep(key, value) => what this device remembers
function BARO(o) {
  const MIN = 60000, MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const place = page => ({page, friend: '', menu: '', picking: false, rival: '', query: ''})
  const ALL = {
    live: true, win: o.win, names: {}, photos: {}, board: {top: [], near: []},
    D: {today: new Date().toISOString().slice(0, 10), week: 0, hours: Array(24).fill(0), done: [], past: []},
    me: {name: '', nick: '', photo: '', state: 'off', days: Array.from({length: 7}, () => ({focus: 0, rest: 0, by: {}}))}, people: {},
    PLACES: {main: place('dashboard'), side: place('focus')},
    S: {entry: 'wait', known: true, to: '', form: {id: '', nick: '', bio: '', photo: ''}, host: o.host, box: [0, 0], preset: '', tab: true, side: true, file: '', prefs: '', size: 'mac', sure: '', board: 'friends',
      friends: [], asks: [], sent: [], blocked: [], battles: [], waiting: [], calls: [], length: 7, subjects: [], span: 'week', period: 90, target: 240, paint: '', account: false, past: [],
      timer: {subject: '', title: '', goal: -1, focus: 0, rest: 0, breaks: 0}, pomo: Object.assign([45, 15], {on: true}), last: null, left: 0, rang: 0, bio: '',
      shares: {everyone: false, history: false, record: false}, todos: [], goals: [], tools: {Notion: false}, made: '', link: '', note: ''},
    everyone: () => ALL.board,
    // Both sides of a battle as of now: the server's numbers, and the minutes since.
    measure(b) {
      const h = Math.max(1, Math.ceil((b.ends - clock()) / 3600000)), more = [me, people[b.with] || {}].map((p, i) => { const g = ['focus', 'rest'].map((k, j) => Math.floor((b.m.parts[i][j] + (p.run?.[k] || 0)) / MIN)); return {focus: g[0], rest: g[1], points: g[0] - g[1]} })
      const plus = (a, g) => ({focus: a.focus + g.focus, rest: a.rest + g.rest, points: a.points + g.points})
      return {...b.m, mine: plus(b.m.mine, more[0]), theirs: plus(b.m.theirs, more[1]), slots: b.m.slots.map((s, i) => i === b.m.now ? s.map((v, k) => v + more[k].points) : s), left: h > 24 ? Math.ceil(h / 24) + ' days left' : `Ends in ${h} hour${h > 1 ? 's' : ''}`}
    },
    tell, look, find, taken, load, note, DO: {...o.DO}
  }
  const {S, me, people, D} = ALL, keep = (k, v) => { try { return o.keep?.(k, v) ?? null } catch { return null } }
  let log = keep('log')?.events ?? [], last = log.at(-1)?.at ?? 0
  let ahead = 0, waiting = 0, turn = 0, line = Promise.resolve(), full = 0, turns = Infinity, busy = false, stale = false, asked = 0, ranked = 0
  const tab = Math.random().toString(36).slice(2)
  const clock = () => Date.now() + ahead
  const photo = key => key ? o.base + '/p/' + key : ''
  const word = day => { const d = new Date(day); return MONTHS[d.getUTCMonth()] + ' ' + d.getUTCDate() }
  const when = (a, b) => { const [x, y] = [a, b].map(t => { const d = new Date(t); return [MONTHS[d.getMonth()], d.getDate()] }); return x.join(' ') + ' to ' + (x[0] === y[0] ? '' : y[0] + ' ') + y[1] }
  const know = p => { ALL.names[p.handle] = p.name || p.handle; if ('photo' in p) ALL.photos[p.handle] = photo(p.photo); return p.handle }
  const past = list => list.map(b => [know(b), when(b.starts, b.ends), b.gap])
  let said
  function note(text) { S.note = text; clearTimeout(said); said = setTimeout(() => { S.note = '' }, 6000) }

  async function send(op, v) {
    let r
    // A phone can put the app to sleep in the middle of a question, and then no answer ever comes.
    try { r = await Promise.race([o.ask(op, v, tab), new Promise((_, no) => setTimeout(no, 20000))]) } catch { throw Object.assign(Error('No connection. That was not saved.'), {away: true}) }
    if (r.status === 401) { out(); throw Error('') }
    if (r.status === 429 || r.status >= 500) throw Object.assign(Error('BARO can\u2019t be reached. That was not saved.'), {away: true})
    if (r.status !== 200) throw Error(r.body?.error || 'Something went wrong. Try again.')
    return r.body
  }
  const out = () => { S.entry = {web: 'signin', notion: 'off', obsidian: 'hello'}[o.host]; me.state = 'off'; me.name = ''; keep('last', null); hang(); o.out?.() }

  // Changes go one after another. Only the answer to the last one is drawn, so a quick second tap is never undone by the first answer.
  function tell(op, v) {
    turn++; waiting++
    if (op === 'take') v = {id: v.id}
    if (op === 'battle') v = {with: v.with, length: v.length}
    if (['subject', 'todo', 'goal'].includes(op)) v = {...v}
    const at = last = Math.max(last, clock())
    if (op === 'start') v = {...v, mark: S.timer.mark = Array.from(crypto.getRandomValues(new Uint8Array(12)), n => n.toString(36)).join('').slice(0, 24).padEnd(12, '0')}
    const note1 = {op, v, at, ...['break', 'resume', 'end'].includes(op) && {on: S.timer.mark}}
    const go = () => {
      if (!LATER.includes(op)) return send(op, v)
      if (log.length) { write(note1); return null }
      return send(op, v).catch(e => { if (!e.away) throw e; write(note1); note('Offline. Saved on this device until you are back.'); return null })
    }
    const done = line = line.then(go).then(r => { waiting--; return r }, e => { waiting--; if (e.message) note(e.message); if (!waiting && S.entry !== 'signin') { if (e.away) ALL.revive(); load(true) } return null }).then(r => {
      if (!r) { if (log.length) stale = true; return null }
      if (op === 'link') S.link = r.link
      if (op === 'erase' || op === 'signout') { out(); return r }
      if (r.me) { save(r); if (!waiting && !log.length) show(r) }
      return r
    })
    return done
  }

  // The steps that the server doesn't have yet, in order.
  const LATER = ['start', 'break', 'resume', 'end', 'subject', 'goal', 'todo', 'untodo', 'ungoal'], TIMER = LATER.slice(0, 4)
  function write(e) { log.push(e); keep('log', {who: me.name, events: log}) }
  let sending = false
  async function flush() {
    if (sending) return false
    sending = true
    let good = true
    try {
      while (log.length) {
        // New things first, then sessions one by one, then what was deleted.
        const gone = e => ['untodo', 'ungoal'].includes(e.op), set = [log.filter(e => !TIMER.includes(e.op) && !gone(e)), log.filter(e => TIMER.includes(e.op)), log.filter(gone)].find(l => l.length)
        let n = 8
        if (TIMER.includes(set[0].op)) { const next = set.findIndex((e, i) => i && (e.op === 'start' || set[0].op !== 'start' && e.on !== set[0].on)); n = Math.min(next < 0 ? set.length : next, set[0].op === 'start' ? 200 : 16) }
        const some = set.slice(0, n)
        try { await send('replay', {events: some.map(({op, v, at}) => ({op, v, at})), on: some[0].on, sent: Math.max(last, clock())}) } catch (e) { if (e.away || !me.name) return false; good = false; note(e.message) }
        log = log.filter(e => !some.includes(e)); keep('log', log.length ? {who: me.name, events: log} : null)
      }
      if (good) note('What you did offline is saved.')
      return true
    } finally { sending = false }
  }

  // Asks for the state: now and then only what moves, sometimes everything.
  async function load(all) {
    if (busy || waiting) { stale = true; return }
    busy = true; stale = false; asked = Date.now()
    if (me.name && log.length) { if (!await flush()) { busy = false; if (clock() > turns) ALL.revive(); return false } all = true }
    let good = false
    const mine = turn, whole = all || !full || Date.now() - full > 600000 || clock() > turns
    try { const r = await send('state', {full: whole, board: ranking()}); if (mine === turn && !(me.name && log.length)) r.fresh ? S.entry = 'profile' : (save(r), show(r)); else stale = true; good = true } catch (e) { if (e.away && clock() > turns) ALL.revive(); if (S.entry === 'wait' && e.message) note('BARO did not load. Trying again.') }
    busy = false
    return good
  }

  // The last answer stays on this device, so that BARO opens without a connection too.
  let kept = null
  function save(r) {
    // Steps left by someone else who used this device are not this person's.
    if (log.length && keep('log')?.who !== r.me.handle) { log = []; keep('log', null) }
    if (o.host === 'obsidian') { kept = {...r, more: r.more ?? kept?.more, board: r.board ?? kept?.board}; keep('last', {r: kept, ahead: r.now - Date.now()}) }
  }
  ALL.revive = () => {
    const had = keep('last')
    if (!had?.r) return
    kept = had.r; ahead = had.ahead
    const r = structuredClone(kept), now = clock(), zero = new Date(now).setHours(0, 0, 0, 0), day = new Date(zero - new Date(zero).getTimezoneOffset() * MIN).toISOString().slice(0, 10)
    for (let n = Math.round((Date.parse(day) - Date.parse(r.today)) / 86400000); n > 0; n--) { const old = r.me.days.shift(); r.more?.year.push([new Date(Date.parse(r.today) - 6 * 86400000).toISOString().slice(0, 10), Math.floor(old.focus / MIN)]); r.today = new Date(Date.parse(r.today) + 86400000).toISOString().slice(0, 10); r.week = r.week > 0 ? r.week - 1 : 6; r.me.days.push({focus: 0, rest: 0, by: {}}) }
    const week = t => Math.floor((t - 4 * 86400000) / (7 * 86400000))  // Monday 0:00 UTC
    if (week(now) > week(r.now)) { r.me.points = 0; r.me.part = [0, 0]; for (const f of r.friends) f.points = 0 }
    r.battles = r.battles.filter(b => b.ends > now)
    for (const f of r.friends) { f.state = 'off'; f.part = [0, 0] }
    for (const b of r.battles) b.m.parts[1] = [0, 0]
    // Go through what happened since: the time that passed, and each step in the log.
    let t = r.timer, was = r.now
    const pass = to => {
      const from = was, gone = Math.max(0, to - was), since = lo => Math.max(0, to - Math.max(from, lo)); was = Math.max(was, to)
      if (t.state === 'off') return
      const k = t.state === 'focus' ? 0 : 1
      t.phase += gone; if (k) { t.rest += gone; t.breaks += gone } else t.focus += gone
      r.me.part[k] += since((week(now) * 7 + 4) * 86400000); for (const b of r.battles) b.m.parts[0][k] += gone
      r.me.days.forEach((d, i) => {
        const lo = zero - (6 - i) * 86400000, ms = since(lo) - (i < 6 ? since(lo + 86400000) : 0)
        d[k ? 'rest' : 'focus'] += ms; if (!k && ms) d.by[t.subject] = (d.by[t.subject] || 0) + ms
      })
      const g = r.goals.find(g => g.id === t.goal); if (g && !k) g.ms += gone
    }
    const put = (list, x) => { const i = list.findIndex(y => y.id === x.id); if (i < 0) list.push(x); else list[i] = {...list[i], ...x} }
    for (const e of log) {
      const {op, v} = e
      if (TIMER.includes(op)) pass(e.at)
      if (op === 'start' && t.state === 'off') t = {state: 'focus', focus: 0, rest: 0, breaks: 0, phase: 0, mark: v.mark, title: v.title || '', subject: v.subject, goal: v.goal, pomo: r.pomo.slice(0, 2)}
      if (op === 'break' && t.state === 'focus') Object.assign(t, {state: 'break', rest: 0, phase: 0})
      if (op === 'resume' && t.state === 'break') Object.assign(t, {state: 'focus', phase: 0})
      if (op === 'end' && t.state !== 'off') { r.last = {focus: t.focus, breaks: t.breaks, pomo: t.pomo}; t = {state: 'off'} }
      if (op === 'todo') put(r.todos, v)
      if (op === 'untodo') r.todos = r.todos.filter(x => x.id !== v)
      if (op === 'goal') put(r.goals, {ms: 0, ...v})
      if (op === 'ungoal') r.goals = r.goals.filter(x => x.id !== v)
      if (op === 'subject') put(r.subjects, v)
    }
    pass(now)
    show({...r, now, timer: t, turns: new Date(zero).setDate(new Date(zero).getDate() + 1) - now}); full = 0
  }

  function show(r) {
    ahead = r.now - Date.now(); turns = r.now + r.turns
    Object.assign(D, {today: r.today, week: r.week})
    Object.assign(me, {name: r.me.handle, nick: r.me.name, photo: photo(r.me.photo), days: r.me.days, points: r.me.points, part: r.me.part, run: {focus: 0, rest: 0}})
    S.bio = r.me.bio; S.target = r.target; S.shares = r.shares; S.tools = {Notion: r.notion}
    S.pomo = Object.assign([r.pomo[0], r.pomo[1]], {on: r.pomo[2]})
    S.subjects = r.subjects; S.todos = r.todos
    const goal = S.goals[S.timer.goal]?.id
    S.goals = r.goals
    const t = r.timer, was = me.state, chosen = S.subjects.some(x => x.id === S.timer.subject) ? S.timer.subject : S.subjects[0]?.id
    if (t.state === 'off') {
      S.timer = {...S.timer, subject: chosen, goal: S.goals.findIndex(g => g.id === goal), focus: 0, rest: 0, breaks: 0}
      S.last = r.last && {...r.last, po: textbook(r.last), of: r.last.pomo.join(' / ')}
      if (was !== 'off') { S.rang = 0; S.timer.title = ''; if (!r.more) { full = 0; stale = true } }  // ended on another screen
    } else {
      S.timer = {mark: t.mark, subject: t.subject, title: t.title, goal: S.goals.findIndex(g => g.id === t.goal), focus: t.focus, rest: t.rest, breaks: t.breaks}
      S.last = null
      if (was !== t.state) S.rang = 0
      const left = S.pomo[t.state === 'break' ? 1 : 0] * MIN - t.phase
      S.left = S.rang ? Math.min(0, left) : left
    }
    me.state = t.state; ALL.last = Date.now()
    S.friends = r.friends.map(know); S.asks = r.asks.map(know); S.sent = r.sent.map(know); S.blocked = (r.blocked || []).map(know)
    for (const n of Object.keys(people)) if (!S.friends.includes(n) && !S.asks.includes(n)) delete people[n]
    for (const p of [...r.friends, ...r.asks]) people[p.handle] = {state: 'off', days: [], others: people[p.handle]?.others || [], ...p, name: p.handle, nick: p.name || p.handle, photo: photo(p.photo)}
    S.battles = r.battles; S.waiting = r.waiting; S.calls = r.calls; S.past = past(r.past)
    if (r.more) {
      const m = r.more, by = Object.fromEntries(m.year), end = Date.parse(r.today) - 6 * 86400000
      full = Date.now()
      D.past = Array.from({length: 400}, (_, i) => by[new Date(end - (400 - i) * 86400000).toISOString().slice(0, 10)] || 0)
      D.hours = m.hours
      D.done = m.best.map(b => [b.title, b.subject_id || 'gone', word(new Date(b.started - new Date(b.started).getTimezoneOffset() * MIN)), b.focus, b.rest])
    }
    if (r.board) {
      const m = r.board, row = ([rank, p, points]) => [rank, p.handle === me.name ? me.name : know(p), points]
      ranked = Date.now(); ALL.board = {top: m.top.map(row), near: m.near.map(row)}
    }
    if (['wait', 'off', 'hello'].includes(S.entry)) S.entry = o.first?.(S) ?? ''
    listen()
  }

  // The same stretch of time done as a textbook Pomodoro, like pomodoro() in the page
  function textbook({focus, breaks, pomo}) {
    const [f, r] = pomo.map(n => n * MIN), all = focus + breaks, rounds = Math.floor(all / (f + r)), rest = all % (f + r)
    return {focus: rounds * f + Math.min(rest, f), rest: rounds * r + Math.max(0, rest - f)}
  }

  async function look(n) {
    if (!people[n]?.record) return
    try { const r = await send('person', n); if (people[n]) people[n].others = past(r.others) } catch {}
  }

  // IDs that begin with q; null while the first answer is on its way, and what was there before while a newer one is.
  const seen = {}
  let later, latest = null
  function find(q) {
    if (!/^[a-z0-9_]+$/.test(q)) return []
    if (seen[q] && Date.now() - seen[q].at < 30000) return latest = seen[q].list
    if (find.q !== q) { clearTimeout(later); find.q = q; later = setTimeout(() => send('find', q).then(r => { seen[q] = {at: Date.now(), list: r.found.map(know)} }, e => { if (e.message) note(e.message); seen[q] = {at: Date.now() - 25000, list: []} }).finally(() => { if (find.q === q) find.q = '' }), 250) }
    return latest
  }

  // Is this ID free? Unknown (null) until the server has said so.
  const free = {}
  let soon
  function taken(id) {
    if (id in free) return free[id]
    clearTimeout(soon); soon = setTimeout(() => send('free', id).then(r => { free[id] = !r.free }, () => {}), 300)
    free[id] = null
    setTimeout(() => { if (free[id] === null) delete free[id] }, 1500)
    return null
  }
  ALL.forget = id => { delete free[id] }

  // The server says "something changed" over a socket: my other screens, a friend, a battle. What changed is then asked for as always.
  let wire = null, heard = 0, wait = 1000, retry = 0
  function listen() {
    if (wire || !o.socket || Date.now() < retry) return
    let mine
    try { mine = wire = o.socket() } catch { retry = Date.now() + 60000; return }
    heard = Date.now()
    const lost = () => { if (wire !== mine) return; wire = null; retry = Date.now() + wait; wait = Math.min(wait * 2, 60000) }
    mine.onopen = () => { heard = Date.now(); if (wait > 1000) load(); wait = 1000 }
    mine.onmessage = e => { heard = Date.now(); if (e.data !== 'pong' && e.data !== tab) o.seen() ? load() : stale = true }
    mine.onclose = mine.onerror = lost
  }
  // Back after a while: on a phone the socket may be dead without saying so.
  let gone = 0
  ALL.awake = on => { if (!on) { gone = Date.now(); return } if (Date.now() - gone > 20000) { hang(); retry = 0 } load() }
  const hang = () => { const l = wire; wire = null; l?.close() }
  const open = () => wire?.readyState === 1
  const ranking = () => S.board === 'everyone' && Object.values(ALL.PLACES).some(p => p.page === 'ranking')

  let pinged = 0
  const beat = setInterval(() => {
    const now = Date.now(), inside = !['signin', 'off', 'hello', 'profile'].includes(S.entry)
    if (open() && now - pinged > 45000) { if (now - heard > 100000) hang(); else { pinged = now; wire.send('ping') } }
    if (!inside || !o.seen()) return
    if (me.name) listen()
    if (now - asked < 5000 && !(stale && now - asked > 500)) return
    // The Everyone ranking and a lost socket need asking; otherwise a look every five minutes is enough.
    if (clock() > turns) load(true)
    else if (stale || now - asked > (open() && !log.length ? 300000 : 30000) || ranking() && now - ranked > 30000) load()
  }, 1000)
  const back = () => { if (o.seen()) load() }
  o.win.addEventListener?.('online', back)
  ALL.stop = () => { clearInterval(beat); o.win.removeEventListener?.('online', back); hang() }
  return ALL
}
