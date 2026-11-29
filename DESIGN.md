# DashAI design spec

Written before layout. The tokens are the contract; the page is the implementation.

## 🎨 Surface

Two themes, one set of roles. Body is the page, surface is a card, surface2 is a control or tooltip. No third background.

| Role | Dark | Light |
|---|---|---|
| bg | #0c0b0a | #f5f2ed |
| surface | #16130f | #fffdfa |
| surface2 | #1e1a15 | #f0ebe3 |
| ink | #f4efe8 | #17130e |
| ink2 | #a39889 | #5d5449 |
| line | #332c25 | #e0d7ca |
| accent | #e2673a | #c1491f |
| accent2 | #f2a37d | #e08a5f |
| slate | #7391a4 | #4e6b7d |

Two hues carry the two AI families: ember for generative, slate for traditional. That is a real categorical split, not decoration. The five impact criteria use one warm ramp, `<` in `RAMP`.

## ✍️ Type

System stack for interface, monospace with tabular figures for every number, axis label, tooltip and table cell. Numbers must not jitter while a slider moves.

| Step | Size | Weight | Use |
|---|---|---|---|
| display | 27px | 600 | page title |
| h2 | 13.5px | 600 | panel titles |
| body | 14px | 400 | default |
| small | 12px | 400 | notes, table body |
| micro | 10.5px | 500 | axis ticks, legends, table heads |

Letter spacing is 0 except the wordmark at 0.18em uppercase.

## 📏 Space and grid

4px base. Twelve-column grid, 14px gap, cards span 4, 5, 6, 7, 8 or 12. Card padding 15 by 16. Plot heights: 190 short, 250 default, 320 tall.

## 🌒 Elevation and radius

Two levels, one light source. `e1` for controls, `e2` for cards. Radius 10px controls, 12px cards. Nothing rounder except pills at 20px.

## 🧩 Components

- **Tab**: text, 2px accent underline on the selected item, sticky strip with the page action at the right.
- **Card**: surface, 12px radius, `e2`, 16px padding, no border.
- **Table**: sticky head, hairline rows, monospace numerals, right aligned except the first column, sorted heading in accent with a caret.
- **Slider**: native range with accent fill, 28px hit height, value in monospace at the right of the row.
- **Badge**: `matches paper` in green, `interpolated` in amber, uppercase micro type.

## 📜 Rules

- Every panel answers a question no other panel on the tab answers. A panel that repeats gets cut.
- Panel titles are noun phrases; the hint carries the unit or the caveat.
- No sentence captions above a table and no instruction line above a chart.
- Provenance, licence and date sit in the footer.
- Charts initialise when their tab opens, so the first paint stays fast with 32 panels.
- Nothing animates on a data mark. The contour field is the only motion, and it stops under reduced motion.
