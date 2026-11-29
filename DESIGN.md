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

Two hues carry the two AI families: ember for generative, slate for traditional. That is a real categorical split, so two hues earn their place; the five impact criteria sit on one warm ramp because they are a sequence of magnitudes, and giving each criterion its own colour would read as five unrelated categories.

Light theme is the same contract with the ink and surface roles swapped, and every chart reads its colours from CSS custom properties at paint time, so a theme switch repaints the charts and leaves their state alone.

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

| Component | Spec |
|---|---|
| Tab | text, 2px accent underline when selected, sticky strip with the page action at the right |
| Card | surface, 12px radius, `e2`, 16px padding, no border |
| Table | sticky head, hairline rows, monospace numerals right aligned except the first column, sorted heading in accent with a caret |
| Slider | native range with accent fill, 28px hit height, value in monospace at the right of the row |
| Badge | `matches paper` in green, `interpolated` in amber, uppercase micro type |

## 📜 Rules

Each panel has to answer a question that no other panel on the tab answers, and a panel that repeats another gets cut at review. Panel titles are noun phrases while the hint carries the unit or the caveat, so no sentence caption sits above a table and no instruction line sits above a chart. Provenance, licence and date live in the footer, where they belong.

Charts initialise when their tab opens, which keeps the first paint fast with 32 panels on the page. Nothing animates on a data mark; the contour field is the only motion, and it stops under reduced motion.
