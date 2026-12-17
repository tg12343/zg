# ZingPay

USDT ↔ INR settlement rails.

Same shape as your other products (**escrow** / **telegram**): frontends on **Vercel**, API on **Hostinger VPS**, DB on **Supabase**. One GitHub repo → import each Next app in Vercel → run only `apps/backend` on the VPS.

| Local | Architecture | Production |
|-------|--------------|------------|
| This file | `apps/` below | [`DEPLOYMENT.md`](DEPLOYMENT.md) |

---

## Apps

| App | Path | Port | Hosting |
|-----|------|------|---------|
| Users (landing + auth + wallet) | `apps/users` | 3010 | Vercel |
| Agents | `apps/agents` | 3012 | Vercel |
| Admin | `apps/admin` | 3013 | Vercel |
| Backend API | `apps/backend` | 3020 | Hostinger VPS |

Shared UI / API client: `packages/shared`  
SQL: `supabase/`  
Android shell: `mobile/`

```text
doingpay/
  apps/
    users/
    agents/
    admin/
    backend/
  packages/shared/
  supabase/
  mobile/
  docs/
```

---

## Local run

```bash
cp .env.example .env.local   # fill values once
cp .env.local apps/users/ apps/agents/ apps/admin/ apps/backend/

npm install
npm run dev
```

| App | URL |
|-----|-----|
| Users | http://localhost:3010 — `/` landing, `/auth`, `/home` |
| Agents | http://localhost:3012 |
| Admin | http://localhost:3013 |
| API | http://localhost:3020 — `/api/health` |

`NEXT_PUBLIC_API_URL` must be the backend (`http://localhost:3020` locally).

### Seed staff + P2P tables

Run in Supabase SQL Editor (in order):

1. [`supabase/AGENT_PORTAL.sql`](supabase/AGENT_PORTAL.sql) — agents/admins  
2. [`supabase/DEPOSITS.sql`](supabase/DEPOSITS.sql) — USDT deposit orders (admin approves)  
3. [`supabase/PLATFORM_SETTINGS.sql`](supabase/PLATFORM_SETTINGS.sql) — USDT/INR rate + wallets  
4. [`supabase/AGENT_ADS.sql`](supabase/AGENT_ADS.sql) — agent offers on member home  
5. [`supabase/SELL_ORDERS.sql`](supabase/SELL_ORDERS.sql) — P2P sell orders + private chat  

| Portal | Username | Password | Owns |
|--------|----------|----------|------|
| Admin | `admin` | `Admin@123` | Agents, deposit approve, platform rate/wallets |
| Agent | `agent01` | `Agent@123` | One ad, sell orders, private chat |

**Flow:** members browse agent ads on home → open a sell order + chat with that agent only. Deposits are submitted by members and approved only in admin.

---

## Ship flow

1. Push this repo to **GitHub**
2. In **Vercel**, import the repo **three times** — Root Directory each time:
   - `apps/users`
   - `apps/agents`
   - `apps/admin`
3. On **Hostinger VPS**, clone the same repo and run **only** `apps/backend` (PM2 + Nginx) — see [`DEPLOYMENT.md`](DEPLOYMENT.md)

No Docker. Secrets stay on the VPS / Vercel env — never commit `.env.local`.
