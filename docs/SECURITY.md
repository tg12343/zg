# Security model

## Trust boundary

| Layer | Allowed |
|-------|---------|
| Browser / APK | Call `/api/*` only. No DB keys with write power. |
| Next.js API | Auth check → then Supabase **secret** client |
| Supabase | RLS enabled; anon/authenticated have **no policies** → deny |

## Secrets

| Env var | Exposure |
|---------|----------|
| `SUPABASE_SECRET_KEY` | Server only (`import "server-only"`) |
| `SESSION_SECRET` | Server only — signs httpOnly cookies |
| `NEXT_PUBLIC_SUPABASE_URL` | Public (URL only) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public but unused for data writes |

## Auth

- Passwords stored as **bcrypt** (cost 12), never plain text  
- Session: **JWT in httpOnly cookie**, `SameSite=lax`, `Secure` in production  
- Login rate-limited (10 / minute / IP)  
- Roles enforced on server (`user` / `admin` / `superadmin`)

## Optimizations ready for 30k

- Indexed columns: phone, status, created_at, invite_code  
- Single settings row  
- API-first (no chatty client→DB)  
- Swap in-memory rate limit → Redis when multi-instance  

## Checklist before production

- [ ] Real `SESSION_SECRET` (32+ chars)  
- [ ] HTTPS domain  
- [ ] Secret key only on host env (Hostinger/Vercel server)  
- [ ] Rotate secret if leaked  
- [x] OTP via server route (`/api/auth/otp/send`) — set `OTP_PROVIDER` (see OTP.md)  

