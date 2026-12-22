# Deploying Travelfolio on Xneelo

## Which Xneelo product

Travelfolio is a Next.js (Node.js) app that runs as a long-running server process and writes orders to disk. That needs a server where you can install Node.js and keep a process running.

- **Xneelo shared web hosting (konsoleH): not suitable.** Xneelo doesn't advertise Node.js on shared hosting, and the only report we found of Node running on Xneelo/Hetzner SA was on a *managed dedicated* server, with workarounds ([Wappler forum, 2020](https://community.wappler.io/t/nodejs-hosting-with-hetzner-on-konsoleh/21737?page=2)). Confirm with Xneelo support if you'd like to be sure.
- **Xneelo Cloud (self-managed cloud instance): suitable.** You get a Linux server with SSH access ([xneelo.co.za/cloud](https://xneelo.co.za/cloud/)).

Recommended size: **s-g-1cpu-2gb** (1 vCPU, 2 GB RAM, listed at R103/month incl. VAT) plus the 10 GB boot volume, which is billed separately. Prices are from Xneelo's page as fetched on 20 Dec 2026; check the current price before ordering. Move up to **s-g-2cpu-4gb** (R198/month) if builds are slow.

"Self-managed" means you (or someone you hire) are responsible for OS updates, security and backups.

## One-time setup

### 1. Create the instance
1. In the Xneelo Cloud control panel, create an instance with flavor `s-g-1cpu-2gb` and the latest **Ubuntu LTS** image (if Ubuntu is not listed, Debian works with the same commands).
2. Add your SSH public key when asked.
3. Allow inbound ports **22** (SSH), **80** (HTTP) and **443** (HTTPS) in the instance's security group/firewall.
4. Note the instance's public IP address.

### 2. Point your domain
At your DNS (Xneelo konsoleH if the domain is there), create an **A record** for `travelfolio.co.za` (and `www`) pointing to the instance IP.

### 3. Prepare the server
SSH in (`ssh ubuntu@YOUR_IP`, or `root@` depending on the image), then:

```bash
sudo apt update && sudo apt -y upgrade
sudo apt -y install git nginx certbot python3-certbot-nginx ufw

# Node.js 22 LTS
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt -y install nodejs

# 2 GB swap so the build doesn't run out of memory on a 2 GB server
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# Firewall
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw --force enable

# App user and data folder
sudo adduser --system --group --home /opt/travelfolio travelfolio
sudo mkdir -p /var/lib/travelfolio && sudo chown travelfolio:travelfolio /var/lib/travelfolio
```

### 4. Get the code
The repo is private. On GitHub, open the repo → Settings → Deploy keys → Add a **read-only** deploy key. Generate it on the server:

```bash
sudo -u travelfolio ssh-keygen -t ed25519 -N "" -f /opt/travelfolio/.ssh/id_ed25519
sudo cat /opt/travelfolio/.ssh/id_ed25519.pub   # paste this into GitHub as the deploy key
sudo -u travelfolio git clone git@github.com:godfreyj1/Travelfolio.git /opt/travelfolio/app
```

### 5. Add your keys
Create the settings file **on the server only** (never commit it):

```bash
sudo -u travelfolio nano /opt/travelfolio/app/.env.local
```

Paste, filling in what you have (see `.env.example` for all options):

```
PUBLIC_BASE_URL=https://travelfolio.co.za
DATA_DIR=/var/lib/travelfolio
ADMIN_PASSWORD=choose-a-long-password
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
PAYSTACK_SECRET_KEY=sk_test_...
DUFFEL_ACCESS_TOKEN=duffel_test_...
GOOGLE_MAPS_API_KEY=...
ANTHROPIC_API_KEY=...
FX_EUR_ZAR=20
```

Then: `sudo chmod 600 /opt/travelfolio/app/.env.local`

To hand each day's sales to the invoicing system automatically, follow [INVOICING-API.md](INVOICING-API.md) once the site is running.

### 6. Build

```bash
cd /opt/travelfolio/app
sudo -u travelfolio npm ci
sudo -u travelfolio npm run build
```

### 7. Run it as a service
Create `/etc/systemd/system/travelfolio.service`:

```ini
[Unit]
Description=Travelfolio
After=network.target

[Service]
User=travelfolio
WorkingDirectory=/opt/travelfolio/app
Environment=NODE_ENV=production
ExecStart=/usr/bin/npm start -- -p 3000 -H 127.0.0.1
Restart=always

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now travelfolio
sudo systemctl status travelfolio     # should say "active (running)"
```

### 8. Web server and HTTPS
Create `/etc/nginx/sites-available/travelfolio`:

```nginx
server {
    server_name travelfolio.co.za www.travelfolio.co.za;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/travelfolio /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d travelfolio.co.za -d www.travelfolio.co.za   # free HTTPS certificate
```

Open `https://travelfolio.co.za`, and `https://travelfolio.co.za/admin` for the admin area. Then follow "First-time setup" in [ADMIN.md](ADMIN.md), including the payment notification addresses.

## Updating the site

```bash
cd /opt/travelfolio/app
sudo -u travelfolio git pull
sudo -u travelfolio npm ci
sudo -u travelfolio npm run build
sudo systemctl restart travelfolio
```

## Backups
Everything lives in the folder `/var/lib/travelfolio` (orders, payments, staff, settings, visitor counts, activity log). Back up the whole folder daily, and keep the copy private because it holds customer details, for example with a cron job that copies it off the server, or use Xneelo's volume snapshots if your plan offers them.

## Logs
`sudo journalctl -u travelfolio -f`
