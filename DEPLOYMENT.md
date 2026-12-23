# ZingPay — production deploy

**Vercel** (3 Next frontends) + **Hostinger VPS** (backend API only) + **Supabase**.

Same pattern as escrow (`ctpay`) and telegram — no Docker.

Live domains:

| App | URL | Where |
|-----|-----|--------|
| Users | `https://zingpay.pro` / `https://app.zingpay.pro` | Vercel → `zingpay-users` (`apps/zingpay-users`) |
| Agents | `https://agent.zingpay.pro` | Vercel → `zingpay-agent` (`apps/agents`) |
| Admin | `https://admin.zingpay.pro` | Vercel → `zingpay-admin` (`apps/admin`) |
| API | VPS `http://200.141.12.38:3020` | Hostinger VPS → `apps/backend` |

```text
zingpay.pro / www / app.zingpay.pro  → Vercel (users)
agent.zingpay.pro                    → Vercel (agents)
admin.zingpay.pro                    → Vercel (admin)
VPS :3020                            → backend API (rewritten from each portal /api)
*.supabase.co                        → Supabase
```

Browsers talk to Vercel. Each frontend rewrites `/api` to the VPS, so `NEXT_PUBLIC_API_URL` is the portal’s own origin. Supabase secret + session signing stay **only on the VPS**. `api.zingpay.pro` is optional and only needed if you later expose the API on its own HTTPS host.

---

## 1 — Supabase

1. Create project → SQL Editor → run files in [`supabase/`](supabase/) in order: schema / `AGENT_PORTAL.sql`, `DEPOSITS.sql`, `PLATFORM_SETTINGS.sql`, `AGENT_ADS.sql`, `SELL_ORDERS.sql`.
2. Copy URL + secret key into the VPS `.env` (and publishable key into Vercel if needed).
3. Roles: **admin** creates agents + approves deposits + sets rate/wallets; **agents** publish one ad and chat on sell orders; **users** deposit + sell via ads.

---

## 2 — DNS (Hostinger)

Keep Hostinger nameservers. Replace the parking records (`@` / `www` currently point at Hostinger park IP `2.57.91.91`):

| Type | Name | Value | Purpose |
|------|------|--------|---------|
| A | `@` | `216.198.79.1` | Users apex |
| A | `@` | `64.29.17.1` | Users apex |
| CNAME | `www` | `c5b340a723a9727e.vercel-dns-017.com` | Redirect to apex |
| CNAME | `app` | `c5b340a723a9727e.vercel-dns-017.com` | Users alias |
| CNAME | `agent` | `6aaf7a2bfbf7b8ad.vercel-dns-017.com` | Agents |
| CNAME | `admin` | `c4b236a548d598b6.vercel-dns-017.com` | Admin |

Do not point `@` or `www` at the VPS. Leave MX / SPF as they are.

---

## 3 — Vercel (frontends)

Import the **same GitHub repo** three times:

| Project | Root Directory |
|---------|----------------|
| zingpay-users | `apps/zingpay-users` |
| zingpay-agent | `apps/agents` |
| zingpay-admin | `apps/admin` |

Each app’s `vercel.json` installs from the monorepo root.

**Env on every frontend project:**

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
NEXT_PUBLIC_WWW_URL=https://zingpay.pro
NEXT_PUBLIC_APP_URL=https://zingpay.pro
NEXT_PUBLIC_AGENT_URL=https://agent.zingpay.pro
NEXT_PUBLIC_ADMIN_URL=https://admin.zingpay.pro
NEXT_PUBLIC_API_URL=https://<this-portal-host>
```

Do **not** put `SUPABASE_SECRET_KEY` or `SESSION_SECRET` on Vercel.

Attach domains in each Vercel project, then set the DNS records above.

---

## 4 — Hostinger VPS (backend only)

### 4.1 Stack

```bash
ssh root@YOUR_VPS_IP

curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt update && apt install -y nodejs nginx git
npm install -g pm2
node -v   # v22.x
```

### 4.2 Clone

```bash
mkdir -p /var/www
cd /var/www
git clone https://github.com/YOUR_ORG/doingpay.git zingpay
cd zingpay
npm install
```

### 4.3 Backend `.env`

Create `/var/www/zingpay/apps/backend/.env` (never commit):

```env
NODE_ENV=production
PORT=3020

NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SECRET_KEY=...
SESSION_SECRET=...long_random...

# Same-origin /api rewrite: leave COOKIE_DOMAIN unset
# COOKIE_SAMESITE=lax

NEXT_PUBLIC_WWW_URL=https://zingpay.pro
NEXT_PUBLIC_APP_URL=https://zingpay.pro
NEXT_PUBLIC_AGENT_URL=https://agent.zingpay.pro
NEXT_PUBLIC_ADMIN_URL=https://admin.zingpay.pro

OTP_PROVIDER=appwrite_email
APPWRITE_ENDPOINT=
APPWRITE_PROJECT_ID=
```

### 4.4 Build + PM2

```bash
cd /var/www/zingpay
npm run build -w @zingpay/backend

cd apps/backend
pm2 start npm --name zingpay-api -- start
pm2 save
pm2 startup   # run the command it prints
```

Smoke:

```bash
curl http://127.0.0.1:3020/api/health
pm2 status
```

### 4.5 Nginx

```nginx
server {
    listen 80;
    server_name api.zingpay.pro;

    location / {
        proxy_pass http://127.0.0.1:3020;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
ln -s /etc/nginx/sites-available/zingpay-api /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
certbot --nginx -d api.zingpay.pro
```

### 4.6 Updates

```bash
cd /var/www/zingpay
git pull
npm install
npm run build -w @zingpay/backend
pm2 restart zingpay-api
```

---

## Checklist

- [ ] Supabase SQL applied  
- [ ] GitHub repo pushed  
- [ ] 3 Vercel projects, Root Directory = `apps/zingpay-users|agents|admin`  
- [ ] Frontend env points portal URLs at `zingpay.pro`  
- [ ] DNS: `@` A records + `www`/`app`/`agent`/`admin` CNAMEs to Vercel  
- [ ] VPS: PM2 `zingpay-api` on `:3020`  
- [ ] `curl https://zingpay.pro/api/health` returns ok  
