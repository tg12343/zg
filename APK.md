# DoingPay Android APK

Capacitor wraps the live DoingPay website in a native WebView (`com.doingpay.app`). With `server.url` set, website deploys update the app UI without republishing the APK (shell/plugin changes still need a new build).

## Prerequisites

- Node.js + npm (project deps installed via `npm install` in `web/`)
- [Android Studio](https://developer.android.com/studio) with Android SDK + platform tools
- JDK 17+ (bundled with recent Android Studio)

## Modes

| Mode | `server.url` in `capacitor.config.ts` | When |
|------|----------------------------------------|------|
| Dev (live) | `http://localhost:3010` | Local Next.js (`npm run dev` on port 3010). Emulator: use `http://10.0.2.2:3010`. Device: use your LAN IP. |
| Production (live) | `https://www.doingpay.in` | Release APK — same UI as the website. Set `cleartext: false` when on HTTPS. |
| Static fallback | remove / comment out `server` | Loads files from `webDir` (`www/`). Only needed offline or without a hosted URL. |

## Quick commands

```bash
cd web
npm run mobile:android   # sync + open Android Studio
# or
npm run cap:sync         # copy config/plugins into android/
npm run cap:android      # open project in Android Studio
```

If the `android/` folder is missing (first time / SDK was unavailable):

```bash
npx cap add android
npm run mobile:android
```

## Signed release APK (Android Studio)

1. Set production URL in `capacitor.config.ts`:
   - `server.url` → `https://www.doingpay.in`
   - `server.cleartext` → `false` (or remove cleartext)
2. Run `npm run cap:sync` then `npm run cap:android`.
3. In Android Studio: **Build → Generate Signed Bundle / APK…**
4. Choose **APK** (or Android App Bundle for Play Store).
5. Create or select a keystore (keep it private; back it up).
6. Select **release** build variant, finish the wizard.
7. Output path is typically:
   `android/app/release/app-release.apk`
   or under `android/app/build/outputs/apk/release/`.

## Debug APK (no signing UI)

```bash
cd android
./gradlew assembleDebug
# → android/app/build/outputs/apk/debug/app-debug.apk
```

## Notes

- Primary mode is **live URL** so the APK always shows the same UI as DoingPay web.
- `www/` is a minimal placeholder for Capacitor sync when not using bundled static assets.
- Do not commit keystores or passwords. Use env/CI secrets for release signing if automating.
