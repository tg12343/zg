# ZingPay — production deploy

**Vercel** (3 Next frontends) + **Hostinger VPS** (backend API only) + **Supabase**.

Same pattern as escrow (`ctpay`) and telegram — no Docker.

Example domains (replace with yours):

| App | URL | Where |
|-----|-----|--------|
| Users | `https://zingpay.com` / `https://app.zingpay.com` | Vercel → `apps/users` |
| Agents | `https://agent.zingpay.com` | Vercel → `apps/agents` |
| Admin | `https://admin.zingpay.com` (or a non-obvious subdomain) | Vercel → `apps/admin` |
| API | `https://api.zingpay.com` | Hostinger VPS → `apps/backend` |

```text
zingpay.com / app.zingpay.com  → Vercel (apps/users)
agent.zingpay.com              → Vercel (apps/agents)
admin.zingpay.com              → Vercel (apps/admin)
api.zingpay.com                → Hostinger VPS (apps/backend, PM2 + Nginx)
*.supabase.co                  → Supabase
```

Browsers talk to Vercel. Frontends call the API with `NEXT_PUBLIC_API_URL`. Supabase secret + session signing stay **only on the VPS**.

---

## 1 — Supabase

1. Create project → SQL Editor → run files in [`supabase/`](supabase/) in order: schema / `AGENT_PORTAL.sql`, `DEPOSITS.sql`, `PLATFORM_SETTINGS.sql`, `AGENT_ADS.sql`, `SELL_ORDERS.sql`.
2. Copy URL + secret key into the VPS `.env` (and publishable key into Vercel if needed).
3. Roles: **admin** creates agents + approves deposits + sets rate/wallets; **agents** publish one ad and chat on sell orders; **users** deposit + sell via ads.

---

## 2 — DNS (Hostinger)

| Type | Name | Value | Purpose |
|------|------|--------|---------|
| A / CNAME | `@` / `www` / `app` | Vercel | Users |
| CNAME | `agent` | Vercel | Agents |
| CNAME | `admin` | Vercel | Admin |
| **A** | `api` | **VPS IP only** | Backend |

Only `api` points at the VPS. Do not point `@` or `www` at the VPS.

---

## 3 — Vercel (frontends)

Import the **same GitHub repo** three times:

| Project | Root Directory |
|---------|----------------|
| zingpay-users | `apps/users` |
| zingpay-agents | `apps/agents` |
| zingpay-admin | `apps/admin` |

Each app’s `vercel.json` installs from the monorepo root.

**Env on every frontend project:**

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
NEXT_PUBLIC_WWW_URL=https://zingpay.com
NEXT_PUBLIC_APP_URL=https://app.zingpay.com
NEXT_PUBLIC_AGENT_URL=https://agent.zingpay.com
NEXT_PUBLIC_ADMIN_URL=https://admin.zingpay.com
NEXT_PUBLIC_API_URL=https://api.zingpay.com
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

COOKIE_DOMAIN=.zingpay.com
COOKIE_SAMESITE=none

NEXT_PUBLIC_WWW_URL=https://zingpay.com
NEXT_PUBLIC_APP_URL=https://app.zingpay.com
NEXT_PUBLIC_AGENT_URL=https://agent.zingpay.com
NEXT_PUBLIC_ADMIN_URL=https://admin.zingpay.com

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
    server_name api.zingpay.com;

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
certbot --nginx -d api.zingpay.com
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
- [ ] 3 Vercel projects, Root Directory = `apps/users|agents|admin`  
- [ ] Frontend env includes `NEXT_PUBLIC_API_URL=https://api.…`  
- [ ] DNS: only `api` → VPS  
- [ ] VPS: PM2 `zingpay-api` + Nginx + TLS  
- [ ] `curl https://api.…/api/health` returns ok  
