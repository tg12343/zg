# Supabase setup (secure backend-only)

## Architecture (do this, not client→DB)

```
Browser / APK
    ↓  fetch('/api/...')   only
Next.js API routes (server)
    ↓  SUPABASE_SECRET_KEY  (never in browser)
Supabase Postgres
```

- **Secret key** = server only (`.env.local`)
- **Publishable key** = optional / future; RLS locked so client cannot read tables
- Passwords = **bcrypt** hashes in DB
- Sessions = **httpOnly** signed cookies (`SESSION_SECRET`)

---

## Step 1 — Fill `.env.local`

File already created: `web/.env.local` (gitignored).

From Supabase dashboard (**Doingpay** project):

| Paste into | Copy from |
|------------|-----------|
| `NEXT_PUBLIC_SUPABASE_URL` | **Settings → Data API** → Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **API Keys → Publishable → Reveal** |
| `SUPABASE_SECRET_KEY` | **API Keys → Secret → Reveal** |
| `SESSION_SECRET` | Terminal: `openssl rand -hex 32` |

Template also in `.env.example`.

---

## Step 2 — Run SQL schema

1. Supabase → **SQL Editor** → New query  
2. Paste contents of `supabase/schema.sql`  
3. Run  

This creates tables + **RLS ON with no public policies** (locked to API only).

---

## Step 3 — Seed demo users

```bash
cd web
npm run db:seed
```

Creates:
- User `9876543210` / `user123`
- Admin `9999999999` / `admin123`
- Super `8888888888` / `super123`

---

## Step 4 — Restart dev server

```bash
npm run dev:3010
```

Check: http://localhost:3010/api/health  
→ `"supabaseConfigured": true`

Login API: `POST /api/auth/login` `{ "phone", "password" }`

---

## What you must NOT do

- Do not put `SUPABASE_SECRET_KEY` in any `NEXT_PUBLIC_*` variable  
- Do not call Supabase from client components with the secret  
- Do not commit `.env.local`  
- Do not paste the secret in WhatsApp/chat if avoidable  
