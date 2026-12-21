#!/usr/bin/env bash
# Staging server for the reconnect test, inside a GitHub Codespace opened on the fix branch.
#   bash staging/stage.sh start          build the game, start the server behind Toxiproxy on port 3000
#   bash staging/stage.sh net <profile>  change the network: good | bad | awful   (default after start: bad)
#   bash staging/stage.sh status         server and proxy status, players and waiting line
#   bash staging/stage.sh stop
# Settings (env, at start): MAX (player limit, default 200), GRACE (seat hold in ms, default 5000), TRUST_PROXY (default 1: the Codespace forwarder passes X-Forwarded-For through as sent).
set -euo pipefail
cd "$(dirname "$0")/.."
BIN=staging/.bin; mkdir -p "$BIN"; TP=$BIN/toxiproxy-server; CLI=$BIN/toxiproxy-cli
fetch() { [ -x "$TP" ] && return; echo "Downloading Toxiproxy"; for f in server cli; do curl -sfL -o "$BIN/toxiproxy-$f" "https://github.com/Shopify/toxiproxy/releases/latest/download/toxiproxy-$f-linux-amd64"; chmod +x "$BIN/toxiproxy-$f"; done; }
net() {
  for t in lag_down lag_up drops; do "$CLI" toxic remove -n "$t" game >/dev/null 2>&1 || true; done
  case "$1" in
    good) ;;
    # About what a player across the country on so-so Wi-Fi sees: 150 ms each way, give or take 80.
    bad) "$CLI" toxic add -n lag_down -t latency -a latency=150 -a jitter=80 game >/dev/null; "$CLI" toxic add -n lag_up -t latency -u -a latency=150 -a jitter=80 game >/dev/null ;;
    # Same lag, and 3 in 100 connections are cut 20 s after they open, like a phone switching networks.
    awful) net bad; "$CLI" toxic add -n drops -t reset_peer -a timeout=20000 --tox 0.03 game >/dev/null ;;
    *) echo "profile: good | bad | awful"; exit 2 ;;
  esac
  echo "network: $1"
}
case "${1:-}" in
  start)
    fetch; [ -d node_modules ] || npm ci; [ -f dist/index.html ] || npm run build
    pkill -f toxiproxy-server 2>/dev/null || true; pkill -f "node server/index.js" 2>/dev/null || true; sleep 1
    nohup "$TP" -host 127.0.0.1 -port 8474 > staging/toxiproxy.log 2>&1 &
    MAX_PLAYERS=${MAX:-200} RECONNECT_GRACE_MS=${GRACE:-5000} TRUST_PROXY=${TRUST_PROXY:-1} MAX_PER_IP=100000 HOST=127.0.0.1 PORT=3001 nohup node server/index.js > staging/server.log 2>&1 &
    sleep 2; "$CLI" create -l 0.0.0.0:3000 -u 127.0.0.1:3001 game >/dev/null; net bad
    echo "Server up: player limit ${MAX:-200}, seat hold ${GRACE:-5000} ms, TRUST_PROXY ${TRUST_PROXY:-1}."
    echo "Now open the PORTS tab, right-click port 3000, Port Visibility -> Public, and copy its address (https://...-3000.app.github.dev)." ;;
  net) net "${2:-bad}" ;;
  status) "$CLI" inspect game 2>/dev/null || echo "proxy down"; curl -s localhost:3001/health 2>/dev/null || true; echo; ps -o pid,pcpu,rss,etime,args -C node | grep server/index.js || echo "server down" ;;
  stop) pkill -f toxiproxy-server || true; pkill -f "node server/index.js" || true; echo stopped ;;
  *) sed -n 2,8p "$0" ;;
esac
