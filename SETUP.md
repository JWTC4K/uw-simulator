# Putting UW Simulator online for $0

You will use GitHub (holds the code), Oracle Cloud Always Free (runs the game), DuckDNS (free address) and Caddy (free HTTPS, which voice chat needs).

Do the steps in order. Blocks marked **PC** run in PowerShell on your computer. Blocks marked **Server** run after you connect to the server in step 4. Replace anything in CAPITALS with your own value.

## 1. Get your own copy of the code

Make a free account at https://github.com, open https://github.com/TheAgencyMGE/uw-simulator and click **Fork**. Then put it on your computer.

**PC.**

```powershell
git clone https://github.com/YOUR_GITHUB_NAME/uw-simulator.git $HOME\Documents\uw-simulator
```

## 2. Make the free server

1. Sign up at https://www.oracle.com/cloud/free/. It asks for a card to check who you are. Pick a home region near your players (US West for Seattle). You cannot change it later.
2. In the console, open **Compute**, **Instances**, **Create instance**.
3. Image: **Canonical Ubuntu 24.04**.
4. Shape: **Ampere**, `VM.Standard.A1.Flex`, **2 OCPUs, 12 GB**. Check it says **Always Free-eligible**.
5. Networking: keep the defaults and make sure **Assign a public IPv4 address** is on.
6. SSH keys: **Generate a key pair**, then **download the private key**. You cannot download it again.
7. Click **Create**. When it says Running, copy the **Public IP address**.

If you get "Out of capacity", try another availability domain or try again later. Oracle may take back a free server that sits idle for 7 days.

## 3. Open the web ports

In the Oracle console, open your instance, click its **subnet**, then its **security list**, then **Add Ingress Rules**. Add two rules:

| Source CIDR | Protocol | Destination port |
|---|---|---|
| 0.0.0.0/0 | TCP | 80 |
| 0.0.0.0/0 | TCP | 443 |

## 4. Connect to the server

**PC.** The first two lines stop Windows from rejecting the key file.

```powershell
icacls "$HOME\Downloads\KEYFILE.key" /inheritance:r
icacls "$HOME\Downloads\KEYFILE.key" /grant:r "${env:USERNAME}:R"
ssh -i "$HOME\Downloads\KEYFILE.key" ubuntu@SERVER_IP
```

Type `yes` when it asks about the fingerprint.

**Server.** Ubuntu on Oracle also blocks the ports itself, so open them there too.

```bash
sudo iptables -I INPUT -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
sudo apt update && sudo apt upgrade -y
```

## 5. Install Node, Git and Caddy

**Server.**

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs git debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update && sudo apt install -y caddy
```

## 6. Get the game onto the server

**Server.**

```bash
git clone https://github.com/YOUR_GITHUB_NAME/uw-simulator.git
cd uw-simulator
npm ci --include=dev
npm run build
```

## 7. Set the limits

**Server.**

```bash
cat > .env <<'END'
NODE_ENV=production
HOST=127.0.0.1
PORT=3000
MAX_PLAYERS=200
MAX_PER_IP=500
SITE_URL=https://example.com
END
```

`SITE_URL` is the address search engines should list: the sitemap, share links and page headers use it. Leave it out on Render, which supplies its own.

- `MAX_PLAYERS` is the lock. Once that many are on, new players wait in line and get in as others leave.
- `MAX_PER_IP` is high because students on the same Wi-Fi can look like one address.

## 8. Keep the game running

**Server.** This starts the game on boot and restarts it if it crashes.

```bash
sudo tee /etc/systemd/system/uwsim.service >/dev/null <<'END'
[Unit]
Description=UW Simulator
After=network.target

[Service]
User=ubuntu
WorkingDirectory=/home/ubuntu/uw-simulator
ExecStart=/usr/bin/node --env-file=.env server/index.js
Restart=always

[Install]
WantedBy=multi-user.target
END
sudo systemctl enable --now uwsim
sleep 3
curl http://127.0.0.1:3000/health
```

The last line should print `"status":"ok"`.

## 9. Get the free address

1. Go to https://www.duckdns.org and sign in with GitHub.
2. Type a name, for example `uwsim`, and click **add domain**.
3. In **current ip**, paste your server's public IP and click **update ip**.

## 10. Turn on HTTPS

**Server.** Replace `YOURNAME` with the name you picked.

```bash
printf 'YOURNAME.duckdns.org {\n    reverse_proxy 127.0.0.1:3000\n}\n' | sudo tee /etc/caddy/Caddyfile
sudo systemctl restart caddy
```

Wait a minute, then open `https://YOURNAME.duckdns.org`. That is your link.

If it does not load, check step 3, the two `iptables` lines in step 4, and `sudo journalctl -u caddy -n 50`.

## 11. Test before you share it

**PC.** This sends 100 fake players. Let it run for two minutes, then press Ctrl+C.

```powershell
cd $HOME\Documents\uw-simulator
npm install
node tests/bots.mjs 100 '""' https://YOURNAME.duckdns.org
```

While it runs, type `top` on the server. If the `node` line stays under about 70% CPU, you have room. Join yourself from your phone and check that movement is smooth.

To try the lock, set `MAX_PLAYERS=20` in `.env`, run `sudo systemctl restart uwsim`, run the test again, and open your link. You should see "Game is full". Set it back to 200 and restart.

## Launch day

- Watch `https://YOURNAME.duckdns.org/health`. It shows `players` and `waiting`.
- Watch errors with `sudo journalctl -u uwsim -f`.
- Raise `MAX_PLAYERS` only if `top` shows spare CPU. Above 240, also add `MAX_SERVERS=` with at least `MAX_PLAYERS` divided by 20.
- Do not restart during busy hours. A restart empties every campus, and open games reconnect.

## Updating the game later

**PC.**

```powershell
cd $HOME\Documents\uw-simulator
git add .
git commit -m "DESCRIBE THE CHANGE"
git push
```

**Server.**

```bash
cd ~/uw-simulator && git pull && npm ci --include=dev && npm run build && sudo systemctl restart uwsim
```

## Optional: a real domain (about $1.50 the first year)

1. Buy a `.click` or `.xyz` name at https://porkbun.com. Check the renewal price before paying, and turn auto-renew off if you only want one year.
2. In its DNS settings add an **A** record with an empty host and your server's public IP.
3. Put the new name in place of `YOURNAME.duckdns.org` in step 10 and run those two lines again.
