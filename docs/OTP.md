# OTP / WhatsApp — how to get it (India, cheap → free)

Auth now calls `/api/auth/otp/send` (server-generated code). Default provider is **demo** (code returned in API for local testing).

## What DoingPay.in uses (not “Uni-OTP” as a brand)

Live DoingPay sends WhatsApp OTPs via **Renflair** (`whatsapp.renflair.in`), product of **Uniboux Technologies** ([renflair.in](https://renflair.in/)). People often say “uni-otp” meaning Uniboux/Renflair.

### How their flow works

```
User taps Send OTP
  → browser JS generates a 4-digit code
  → GET https://whatsapp.renflair.in/V1.php?API=KEY&PHONE=10digits&OTP=1234&COUNTRY=91
  → Renflair delivers WhatsApp message (wallet debit ~₹0.12–0.25)
  → browser stores a salted hash of the OTP in sessionStorage
  → user types code → client compares hash → then Appwrite register/login
```

Notes from their public `auth.html` JS:
- 10-minute OTP TTL, ~4 OTP sends / 24h, 10-minute resend cooldown
- API key was embedded in **frontend** (weak — our clone keeps the key on the server)
- Renflair only **delivers** the code you pass; verification is done by the app

Signup / recharge: [renflair.in](https://renflair.in/) → Login → WhatsApp OTP console (`wp-otp.php`). Support: +91 77974 61382.

Set in `.env.local`:

```bash
OTP_PROVIDER=appwrite_email  # Free: Email OTP via Appwrite → Supabase user
# OTP_PROVIDER=demo            # local: code shown in UI
# OTP_PROVIDER=console         # local: code only in server logs
# OTP_PROVIDER=appwrite        # BitGate SMS (needs paid Appwrite plan)
# OTP_PROVIDER=renflair        # DoingPay WhatsApp gateway
# OTP_PROVIDER=msg91_sms
# OTP_PROVIDER=meta_whatsapp

# APPWRITE_ENDPOINT=https://sgp.cloud.appwrite.io/v1
# APPWRITE_PROJECT_ID=your_project_id
```

### Appwrite Email OTP (recommended on Free)

1. Console → **Auth → Settings** → enable **Email OTP**
2. **Overview** → Add platform → Web → `localhost`
3. App: register with phone + email → Appwrite emails 6-digit code → user + password in **Supabase**
4. Sign-in stays phone + password (no OTP every login)

### Appwrite Phone OTP (BitGate-style, paid)

1. Upgrade org → enable Phone / mock numbers  
2. `OTP_PROVIDER=appwrite` · India ≈ **$0.003**/SMS  
3. Same bridge into Supabase after verify  

Auth method toggles: **Auth → Settings**. Rates: [Phone OTP](https://appwrite.io/docs/advanced/billing/phone-otp).

---

## Reality check

| Channel | Truly free? | Typical India cost | Setup pain |
|---------|-------------|--------------------|------------|
| **Demo / console** | Yes | ₹0 | None (dev only) |
| **SMS (MSG91 / Fast2SMS)** | Trial credits only | ~₹0.15–0.30 / OTP | Low — DLT templates |
| **WhatsApp Meta Cloud API** | No free OTP* | **~₹0.115** / delivered auth msg | High — WABA + template approval |
| **WhatsApp BSPs** (Interakt, AiSensy, Wati) | Trial | Meta rate + plan fee | Medium |
| **Email OTP** (Resend) | Free tier | ~₹0 | Easy, but not WhatsApp |

\*Meta gives **1,000 free service messages / month / number** — those are *chat replies*, **not** authentication OTP templates. OTP = **Authentication** category ≈ ₹0.115 each in India (Meta list rate, Oct 2026).

Sources: [Supabase-style Meta pricing India](https://wamafy.com/resources/whatsapp-business-api-pricing-india), [API keys / auth templates](https://developers.facebook.com/docs/whatsapp/cloud-api).

---

## Recommended path for DoingPay

### 1) Now (already wired) — `OTP_PROVIDER=demo`
Register works; UI shows the code after Send. No cost.

### 2) Same as DoingPay — Renflair / Uniboux (`OTP_PROVIDER=renflair`)
1. Register at [renflair.in](https://renflair.in/) → recharge WhatsApp wallet  
2. Copy API key from WhatsApp OTP console  
3. `.env.local`:

```bash
OTP_PROVIDER=renflair
RENFLAIR_API_KEY=your_key
RENFLAIR_COUNTRY=91
```

Listed ~**₹0.12–0.25 / WhatsApp OTP**. No Meta Business signup. Wallet prepaid; no refunds per their terms.

### 3) Cheapest *official* WhatsApp — Meta Cloud API direct
1. Create [Meta Business](https://business.facebook.com/) + WhatsApp Business Account  
2. Add a phone number in [Meta Developer → WhatsApp → API Setup](https://developers.facebook.com/docs/whatsapp/cloud-api/get-started)  
3. Create an **Authentication** template (copy-code / one-tap)  
4. Put in `.env.local`:

```bash
OTP_PROVIDER=meta_whatsapp
META_WA_ACCESS_TOKEN=EAAG...
META_WA_PHONE_NUMBER_ID=1234567890
META_WA_OTP_TEMPLATE=otp_login
META_WA_OTP_LANG=en
```

Cost: ~**₹0.12 / OTP** + GST. No monthly BSP fee if you go direct.

### 4) Fastest official SMS — MSG91
WhatsApp approval can take days; SMS OTP is usually same-day after DLT.

```bash
OTP_PROVIDER=msg91_sms
MSG91_AUTH_KEY=...
MSG91_OTP_TEMPLATE_ID=...
```

Signup: [msg91.com](https://msg91.com) — also has WhatsApp later on same account (~₹500/mo/number after trial on WA).

### 5) Avoid for OTP-only
Twilio Verify (~$0.05 + channel) — fine globally, pricey for India mass OTP.  
Interakt / AiSensy / Wati — good inbox/chatbots, overkill if you only need OTP (monthly plan).

---

## Wire checklist

- [x] `/api/auth/otp/send` — rate limited, hashed store  
- [x] Register requires verified OTP  
- [x] Reset password requires OTP  
- [ ] Pick provider + fill env  
- [ ] For multi-instance hosts, move OTP store from memory → Redis/Supabase table  
