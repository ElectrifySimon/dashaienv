# DashAI devlog

## 2026-11-29, design canon pass

Called out for skipping the design references. Correct: I built the surface on instinct, then read `design-principles.md` and the DashDist build record only after being pushed. The audit found real violations, not taste differences.

Fixed against the written rules: KPI titles were findings ("High adoption multiplies energy") where the canon wants noun phrases, so titles are now metrics and the claim sits in the sub-line. Scenario presets were pills, so they are a labelled select. Cards had shadow but no hairline. Section heads were 13.5px against a 15px rule. Units sat at 0.52em against 0.62em. The KPI strip broke to three columns at 1100 against a two-column rule. Tabs had no icons. The masthead carried the citation, which belongs in the footer. The contour field ran 34 lines at 1.8 to 5.4 per cent alpha, too faint to exist, and had no mask, so it is now 40 lines at 4 to 10 per cent, faded by 88 per cent of the viewport. Motion was absent, so panels rise 8px once with a 30ms stagger. No icon set existed, so one sprite now carries nine symbols at a single stroke width.

Measured after the pass: first card at 304px, tabs at 255px, contrast 16.6 and 17.2 for ink, 6.7 and 6.5 for muted, 4.9 and 5.5 for accent, 0 pills, 8 tab icons, 5 noun-phrase titles, Bricolage and Instrument Sans both loaded.


## 2026-11-29, narrative pass

Simon's read: good, but not clear what it does. Correct. The page opened on a KPI strip with no claim, so a first-time reader had to infer the point from four charts.

A narrative layer now carries the argument. The h1 names the unit of analysis, one sentence of standfirst gives function and source, and a lead paragraph sets scope (five impacts, 100 use cases from 192 modelled combinations) before stating the finding in bold. Four numbered beats turn that finding into checkable claims, each one a button that jumps to the view that proves it. Under them, a line names the seven sliders, what the presets do, and what the label beside them means. Each view opens with a one-sentence blurb saying what it answers.

Copy went through two review rounds. The first draft drew flags for jargon ("bill", "published ground", "badge", "tail") and for setting up questions without answering them. A second drew a flag for near-verbatim repetition between the standfirst and the paragraph. Both fixed: plain words, finding stated once, in the paragraph.


## 2026-11-29, first release

Live at https://electrifysimon.github.io/dashaienv/, passphrase `compute`. Repo `ElectrifySimon/dashaienv`, branch `main`, Pages from the root.

**What shipped.** Eight views, 32 panels, eight sortable tables, CSV export, two themes, a seven-input calculator, and a gated single-file page of 324 KB.

**Data.** Supplementary Material 1 (1.53 MB, 16 sheets) parsed into `data/dashaienv.json`: 192 clusters with annual kWh and four embodied criteria, twelve inference archetypes from Table 3, five scenarios, seven sensitivity rows, the offset pair, the 2024 portfolio and the A to G score thresholds. Cluster count asserted at 192 in the build.

**Model.** Four multipliers around the Intermediate scenario, every coefficient a published ratio. Check script residual: 0.01, 0.04, 0.91, 3.34 and 4.14 per cent across the five scenarios. The two breakthrough rows miss on resources.

**Source defect found.** Table 6 of the PDF transposes its two scenario rows. Printed: High adoption 755 energy, Intermediate 2440. The workbook and Table 4 put Intermediate at 7.55x and High adoption at 24.40x, and the 175x and 565x hardware factors follow the same swap. The page uses the workbook.

**QA.** Every view swept for missing canvas, missing table, overflow, console error. 1440 and 390 both clean. Slider moves energy from 755 to 1234. Badge flips between interpolated and matches paper. Live gate opened and counted after publish.

**Design loop.** Four review rounds with a vision model. Fixed: a waterfall that rendered three of six steps and misplaced its bars, a heatmap losing two column headings to an `Object.assign` order bug, a heatmap clamped to one colour by a `visualMap` max of 3, log-axis bars that misrepresented length, legend pagination, and number formatting that mixed `20.0m` with `624,669`.

**Open.** Dark theme reads 8 out of 10, secondary text at the low end. The 390 layout was checked for overflow and stacking, not chart by chart. Benchmarks holds seven rows; the literature pass would take it to thirty plus. No map anywhere, by design.
