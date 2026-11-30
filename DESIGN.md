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

One family, Roboto, self-hosted as a variable woff2 and inlined into the page, so the gated file has no external dependency. Weights carry the hierarchy: 600 for titles, labels and buttons, 400 for prose, with tabular figures everywhere a number can move, so ticks, tooltips and table cells do not jitter while a slider moves.

| Step | Size | Weight | Use |
|---|---|---|---|
| display | 27px, 21px at 560 and below | 600 | page title |
| h2 | 15.5px | 600 | panel titles |
| body | 13px | 400, 600 for labels | standfirst, KPI title and detail, tabs, buttons, controls |
| small | 12px | 400, 500 for heads | panel subtitle, source line, table head and cells, notes, footer |
| micro | 11px | 600 | status badge only |

That is five steps including the title. Anything else is a duplicate: 13.5 against 13, or 10.4 against 10, reads as an accident rather than a level. Chart axis ticks, legends and end labels stay at 8.5 to 10.5px inside the canvas, because they are chart furniture and a 32-panel surface cannot carry 13px ticks.

Letter spacing is 0 except the wordmark at 0.18em uppercase. No tracked uppercase anywhere else: table heads, control labels and figure references are sentence case, which is what the reader parses fastest.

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
