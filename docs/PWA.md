# PWA cache + mobile performance

## How it works

1. **First visit** — network load (~1–2s). Service worker installs and precaches shell.
2. **Later visits** — JS/CSS/fonts/icons from **CacheFirst**; pages **NetworkFirst** with 3s timeout then cache; feels instant on mobile.
3. **`/api/*`** — never cached (auth/data stay fresh).
4. **Offline** — falls back to `/~offline`.

SW is **disabled in `next dev`**. Use production build to test cache:

```bash
npm run build && npm start -- -p 3010
```

Then open DevTools → Application → Service Workers / Cache Storage.

## Files

| File | Role |
|------|------|
| `src/app/sw.ts` | Caching rules |
| `src/app/serwist/[path]/route.ts` | Serves `/serwist/sw.js` |
| `src/components/pwa/PwaProviders.tsx` | Registers SW |
| `src/components/pwa/CacheWarm.tsx` | Prefetch after first paint |
| `src/app/manifest.ts` | Installable PWA |
| `public/icons/*` | App icons |

## Mobile

- Portrait standalone PWA
- Safe-area tab bar / reduced blur on small screens
- 44–48px touch targets
- Font `display: swap` + preload
