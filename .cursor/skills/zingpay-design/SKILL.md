---
name: zingpay-design
description: >-
  ZingPay enterprise fintech design system. Use when building or restyling any
  ZingPay UI (landing, app, admin): branding, color, type, layout, and premium
  marketplace patterns.
---

# ZingPay Design System

Product is **ZingPay** (never DoingPay). Tagline: **USDT ↔ INR settlement rails**.

## Inspiration (researched)

| Source | Take |
|--------|------|
| Mercury | Dark hero authority, pill CTAs, editorial calm, banking trust |
| Stripe | Light product canvas, asymmetric hero, product UI as proof |
| Privy / CoinzPay | Metric strips, numbered flows, one accent only |
| Linear patterns | Hairline borders, dense precise UI chrome |

Apps live under `users/`, `agents/`, `admin/` (shared tokens in each `src/app/globals.css`).

## Palette (CSS vars in `globals.css`)

- Canvas: cool `#F6F8FB` (not cream)
- Ink: navy `#0A1628` (not pure black)
- Accent: zing teal `#00B4A0` — rare, never purple/indigo gradients
- Soft accent: `#E0F7F4`
- Lines: `rgba(10, 22, 40, 0.08)`
- Marketing hero may use dark navy `#070F1A` with white type

## Typography

- Display: Syne (tight tracking, semibold)
- Body: Plus Jakarta Sans
- Avoid Inter / Roboto / Arial / system as primary

## Layout rules

1. Brand name is hero-level on marketing (not only nav).
2. First viewport: brand + one headline + one sentence + CTA group + one product visual.
3. Desktop: full-bleed max ~1120–1200px content; asymmetric hero.
4. Mobile: single column, 44px+ targets, bottom tab bar.
5. Cards only for interactive containers; no card spam in hero.
6. One accent color; metrics as design (big tabular numbers).

## Copy tone

Enterprise, calm, specific. Prefer “settlement rails”, “desk”, “approval” over hype/crypto slang.

## Project docs

- `web/docs/design-system.md` — tokens & components
- `web/docs/design-inspiration.md` — researched references
- `web/.cursor/rules/design-system.mdc` — persistent Cursor rules
