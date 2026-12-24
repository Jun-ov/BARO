# BARO

A minimal focus timer for Obsidian. Focus on your own, or against a friend.

![BARO's dashboard in Obsidian, in a tab and in the sidebar, next to a note](images/dashboard.png)

> [!NOTE]
> BARO is in beta. You need a **free account** (sign in with Google) and a connection to sign in. After that it also works offline. It is free during the beta; some features may cost money later.

[Try the demo](https://baro-demo.baro-focus.workers.dev) in your browser, with sample data and no account.

## What it does

- **Focus:** start a session with a title, a subject and a goal, take breaks, and end it. A Pomodoro countdown is optional.
- **Dashboard:** today's focus time, time per subject, the hours you focus in, your focus days and streak.
- **Battles:** go up against a friend for 1, 3, 7 or 30 days. One minute of focus is one point, one minute of break takes one away.
- **Ranking:** this week's points among your friends and everyone, and your own best sessions.
- **Friends:** add people by their ID and see who is focusing now. **Invite** copies a message for a friend. You can block or report anyone from their profile.
- **Feedback:** write to the maker from BARO's **Settings** page.

BARO opens in a tab, in the right sidebar, or both. It works on computers, phones and tablets. Choose in **Settings → BARO**.

## Screenshots

**Focus:** a running session, with to-dos and weekly goals

![A running focus session](images/focus.png)

**Battles:** against two friends at once, and past results

![Battles with two friends](images/battles.png)

**Ranking:** this week's points among everyone

![The weekly ranking](images/ranking.png)

**Friends:** who is focusing now, and a friend's profile

![The list of friends and a profile](images/friends.png)

## Start

1. Select the timer icon in the ribbon, then **Sign in**. Your browser opens.
2. Continue with Google and choose an ID. Your friends find you by it.
3. Select **Open Obsidian**, and start your first session.

Each device signs in once.

On a phone or tablet, open **BARO** from the file list, or swipe in the right sidebar. The plugin adds that one file, `BARO.baro`, to your vault; you can turn it off in **Settings → BARO**. The timer goes on while the phone is locked, but the Pomodoro sound plays only while BARO is on the screen.

## Account and network use

BARO does not work without an account. Sessions, goals and to-dos are kept on BARO's server, not in your vault, so that your friends and your other devices see them at once.

**Offline:** the timer, goals, subjects and to-dos keep working. What you do is kept on the device and sent when you are back and BARO is open, and offline sessions count for your points, battles and the ranking. Sessions that reach the server more than 7 days late are not added, and time that another device has already counted is counted once. Friends, battles and settings need a connection. A copy of your last state stays in Obsidian's local storage on the device, not in your vault, until you sign out.

- The plugin contacts one address, `baro.baro-focus.workers.dev`, which runs on Cloudflare. It sends what you enter and do in BARO: your profile, subjects, goals, to-dos, session titles, the feedback and reports you send, the times of every start, break and end, and your time zone.
- Signing in happens in your browser, with Google. BARO keeps your email address and Google's number for your account, and nothing else from Google. You get no ads.
- BARO never reads your notes. The only file it adds is `BARO.baro` in the file list, on phones and tablets.
- The plugin has no telemetry and sends nothing extra. The server notes the days you open BARO and whether it was in Obsidian, a browser or Notion, at most one line a day for each, to see whether people come back. See the [privacy page](https://baro.baro-focus.workers.dev/privacy).
- BARO contacts its server only while it is on the screen, not from a closed sidebar or a tab behind another.
- Friends can see your focus history and battles, and everyone who signs in can see your points in the ranking. You can turn each of these off in BARO's **Settings** page.
- The key that signs this device in is kept in Obsidian's secret storage, not in your vault. **Sign out** turns it off.
- **Delete account**, in BARO's settings in the browser, removes everything at once. Only a line without your ID or email stays: when you joined and left, how many days and how long you focused, and your reason if you give one. Notices already sent to the maker, such as your feedback, are deleted when you ask.

More in the [privacy page](https://baro.baro-focus.workers.dev/privacy). The source code of the server is not published.

## Source

Every release is built by GitHub from the files in `src`, with `npm run build`, so that Obsidian can check that `main.js` matches the source.

To install a release by hand, download its `main.js`, `manifest.json` and `styles.css` to `.obsidian/plugins/baro` in your vault.

## License

BARO is **not open source**. You may install and use it, and its source code is here to read, but you may not build it yourself, change it, redistribute it or reuse its code without permission. See the [license](LICENSE). Icons are from [Lucide](https://lucide.dev), ISC License.

## Contact

Questions and problems: open an issue here, or write to jjunovember@gmail.com.
