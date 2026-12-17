# ZingPay Design System

**Product:** ZingPay · **Tagline:** USDT ↔ INR settlement rails  
**Tone:** Enterprise, calm, specific — desk / settlement / approval.

## Colour

| Token | Value | Use |
|-------|-------|-----|
| `--bg` | `#F6F8FB` | App canvas |
| `--bg-elevated` | `#FFFFFF` | Surfaces |
| `--ink` | `#0A1628` | Primary text |
| `--ink-soft` | `#4A5568` | Secondary |
| `--ink-faint` | `#8B95A5` | Labels / hints |
| `--line` | `rgba(10,22,40,0.08)` | Dividers |
| `--accent` | `#00B4A0` | Primary action / active |
| `--accent-soft` | `#E0F7F4` | Soft fills |
| `--navy` | `#070F1A` | Dark hero / primary buttons |
| `--success` / `--danger` / `--warning` | semantic | Status only |

## Typography

- **Display:** Syne — headings, balances, brand
- **Body:** Plus Jakarta Sans — UI copy
- Money / rates: `tabular-nums` + `font-display`
- Avoid Inter / Roboto / Arial as primary

### Scale (mobile → desktop)

- Label: 11–12px medium
- Body: 14–15px
- Title: 16–18px semibold display
- Hero: 2.5–4rem display semibold

## Spacing & radius

- Base rhythm: 4 / 8 / 12 / 16 / 24 / 32
- Page gutter: 16px (mobile), 20–24px tablet+
- Radius: 12px controls, 16–20px cards, full pill CTAs
- Touch targets: ≥ 44px

## Components

- **Button:** pill; primary = navy; secondary = accent; soft = accent-soft
- **Input:** 12–14px radius, hairline border, accent focus ring
- **Card:** white + hairline; no multi-layer shadow
- **Tab bar:** fixed; active = accent + soft pill backdrop
- **List rows:** hairline separators, 44px+ height

## Motion

- Press: `scale(0.97)` 180ms
- Enter: `rise` 500–600ms, staggered ≤ 4 items
- Disable all decorative motion under `prefers-reduced-motion`

## Layout

- User app max width: `max-w-lg` (~512px) — phone-first product
- Marketing: `max-w-6xl`, asymmetric hero on desktop
- Sticky header + safe-area insets always

## Do / Don’t

| Do | Don’t |
|----|-------|
| One teal accent | Purple gradients |
| Cool gray canvas | Cream / terracotta kitsch |
| Big tabular balances | Stat pill spam |
| Clear empty states | Placeholder lorem |
| Same chrome on every portal page | One-off random styles |
