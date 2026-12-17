# Portal subdomains

Portals are **separate hosts**, not only `/admin` paths.

## Local (default)

| Portal | URL |
|--------|-----|
| Landing + Auth (www) | http://localhost:3010 |
| Login | http://localhost:3010/auth |
| User app | http://app.localhost:3010 |
| Admin | http://admin.localhost:3010 |
| Super Admin | http://super.localhost:3010 |

`*.localhost` resolves to `127.0.0.1` in modern browsers — no `/etc/hosts` edit needed.

Visiting `http://localhost:3010/admin` **308-redirects** to `http://admin.localhost:3010/`.

## Production

Set in env / Hostinger DNS:

| Portal | Example |
|--------|---------|
| WWW | `https://doingpay.in` |
| App | `https://app.doingpay.in` |
| Admin | `https://admin.doingpay.in` |
| Super | `https://super.doingpay.in` |

```env
NEXT_PUBLIC_WWW_URL=https://doingpay.in
NEXT_PUBLIC_APP_URL=https://app.doingpay.in
NEXT_PUBLIC_ADMIN_URL=https://admin.doingpay.in
NEXT_PUBLIC_SUPER_URL=https://super.doingpay.in
```

Point all four hostnames to the same Next.js deployment; middleware routes by `Host`.

## APK

Capacitor WebView loads **app** portal only (`NEXT_PUBLIC_APP_URL`).
