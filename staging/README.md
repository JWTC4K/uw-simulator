# Staging test for the reconnect fix

Bots and a few real game tabs play on a server in a GitHub Codespace, across the internet, through Toxiproxy (lag, jitter, random cut connections).
This branch is the fix branch (claude/project-thread-di5csy) plus this folder; nothing here is part of the pull request.

## 1. In the Codespace (the server)

    git fetch origin claude/staging-kit && git checkout claude/staging-kit
    bash staging/stage.sh start          # first time: installs, builds (about 3 min), downloads Toxiproxy

Then in the **Ports** tab: right-click port **3000** -> Port Visibility -> **Public**, and copy its address
(`https://<codespace>-3000.app.github.dev`). Leave the Codespace tab open during the run, or it stops after 30 idle minutes.

Other commands: `bash staging/stage.sh net good|bad|awful` (network: none / 150±80 ms lag / lag plus 3% of connections cut),
`bash staging/stage.sh status`, `bash staging/stage.sh stop`. Settings at start: `MAX=200 GRACE=5000 TRUST_PROXY=2`.

## 2. On the Mac (the players)

    git clone -b claude/staging-kit https://github.com/JWTC4K/uw-simulator uw-staging && cd uw-staging && npm ci
    node staging/bots.mjs https://<codespace>-3000.app.github.dev

In a second terminal, at the same time (optional, real game tabs):

    npm i --no-save playwright && npx playwright install chromium
    node staging/browsers.mjs https://<codespace>-3000.app.github.dev       # HEADED=1 to watch them

Bots take about 6 to 10 minutes. Results print as they go and are saved to `staging/results-*.json`; the tabs save logs and screenshots to `staging/browsers-*/`.

If the bot run stops at **address check**, the server is seeing the Codespace proxy's address instead of each bot's.
Run `TRUST_PROXY=3 bash staging/stage.sh start` (then 1, then 4) in the Codespace and start the bots again.

## What to look for

- **short blip**: every bot `seated`, one join each.
- **outage, old clients**: some `old: stuck` (the bug) or `line (not shown)`.
- **outage, new clients**: no stuck bots; the rest `line`, and `drain` shows they all got seats when the newcomers left.
- **half old and half new**: only old bots get stuck; the server is fine for both.
- **flaky network**: no `stuck`; the server's player count matches bots seated plus browser tabs.
- **roundTripMs / server**: round trips stay near the idle numbers; `serverTickMaxMs` stays small. `fixes` and `removedByServer` stay 0.
- Browser logs: no `STILL RECONNECTING`.
