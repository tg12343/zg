import type { CapacitorConfig } from "@capacitor/cli";

/**
 * DoingPay Android shell — primary mode is LIVE URL (server.url).
 * Website updates = app updates; same UI as the live site.
 *
 * Dev:    http://localhost:3010  (run Next on :3010; use 10.0.2.2 for emulator)
 * Prod:   https://www.doingpay.in  ← switch server.url before release builds
 *
 * webDir (`www`) is a static fallback only — used if server.url is removed
 * or for `npx cap sync` asset scaffolding. Prefer keeping server.url set.
 */
const config: CapacitorConfig = {
  appId: "com.doingpay.app",
  appName: "DoingPay",
  webDir: "www",
  server: {
    // LIVE URL mode (primary). Point WebView at the site — no static export needed.
    // Dev notes: Next.js on http://localhost:3010
    //   - Android emulator → use http://10.0.2.2:3010 instead of localhost
    //   - Physical device → use your machine LAN IP, e.g. http://192.168.x.x:3010
    // Production placeholder: https://www.doingpay.in
    // User APK opens the APP subdomain (not www / admin)
    url: "http://app.localhost:3010",
    cleartext: true, // required for http:// during local dev; disable when using https prod URL
  },
  android: {
    allowMixedContent: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      launchAutoHide: true,
      backgroundColor: "#0B1220",
      showSpinner: false,
    },
    StatusBar: {
      style: "DARK",
    },
  },
};

export default config;
