# DashAI runbook

Operating manual for `dashaienv`, the dashboard on corporate AI's environmental footprint.

## 🧭 What it is

A static, single-file, gated dashboard with eight views, 32 chart panels and eight tables. It reads the supplementary simulator of Desroches, Chauvin, Ladan, Vateau, Gosset and Cordier, "Exploring the sustainable scaling of AI dilemma", Scientific Reports, published 5 November 2026, DOI 10.1038/s41598-026-77711-2.

Live: https://electrifysimon.github.io/dashaienv/ Passphrase `compute`.
Repo: github.com/ElectrifySimon/dashaienv, branch `main`, Pages legacy build from the repository root.

Three of the eight views respond to input. The 2030 explorer takes seven sliders. The efficiency wall follows one. The overview, portfolio, use cases, footprint, benchmarks and method views are fixed readings of the source.

## 🗂 The eight views

| View | Panels | Interactive |
|---|---|---|
| Overview | scenario fan, concentration, criteria heatmap, 2030 range | no |
| 2030 explorer | live fan, live criteria, waterfall, anchor plot, path | 7 sliders, 5 presets |
| Portfolio | archetype bars, use-case split, energy donut, treemap, Pareto | no |
| Use cases | scatter, boxplot, heatmap, frontier, top 15 | filters in the table |
| Footprint | embodied split, inference bars, water and carbon trade-off, score ladder | no |
| Sensitivity | tornado, agent curve, size slope, efficiency wall | follows the explorer inputs |
| Benchmarks | cross-study dots, global demand, corporate slice | no |
| Method | boundary diagram, robustness tiers | no |

Every view ends with a data table. Sorting works on any heading. Download data exports the table of the view you are on as a CSV with a byte-order mark for Excel.

## 📣 The narrative layer

This page explains itself before it shows a chart, and it does that with the KPI strip alone, not with a paragraph. The rule from the dashboard-designer skill is one line under the title and no second standfirst, so the header is the h1, a single subtitle carrying the finding and the citation, then five cards.

Every card states a claim: a sentence, a figure drawn from the data at render, one line of context, and a link that opens the tab which proves it. "High adoption multiplies energy 24.4x" beats "2030 energy index". Five claims carry the argument, in order: adoption multiplies, generative work is the minority that carries the load, clusters are wildly uneven, hardware carries the minerals, and efficiency has to jump 565 times.

Since the cards carry the claims, the overview tab carries no second explanation. It opens straight on the four charts. Repeating the finding in a lead paragraph, a standfirst and a card was the defect that made the first version read as padding.

**No typed numbers.** Every figure in the header renders from `data/dashaienv.json`: `derived.high_2030_energy`, `portfolio2024.genai_share`, `derived.kwh_per_year_max`, the embodied shares computed from `D.inference`, and `derived.efficiency_wall`. The embodied card reports a range across the twelve archetypes (70 to 100 per cent of minerals, 3 to 30 per cent of water) because a single archetype's value stated as a global share is wrong. Keep it that way when the data changes.

## 🔢 Where the numbers come from


`data/raw/SI1.xlsx` is Supplementary Material 1, 1.53 MB, sixteen sheets. Download it again with:

```bash
curl -sL -e 'https://www.nature.com/' \
  'https://static-content.springer.com/esm/art%3A10.1038%2Fs41598-026-77711-2/MediaObjects/41598_2026_77711_MOESM1_ESM.xlsx' \
  -o data/raw/SI1.xlsx
```

The workbook is gitignored because the file belongs to Springer and carries a no-derivatives licence. Rebuilds need it locally.

`build_data.py` reads sheet `5. UC Abaques` for the 192 clusters: type, user band, usage band, model size, use case, request volume, GPU hours and annual electricity, plus the four embodied criteria. It reads nothing else from the workbook for values. The scenario, sensitivity and offset tables are transcribed from Tables 4, 5 and 6 of the paper, then asserted against the workbook figures in the model check.

Every cluster row is real output from the authors' model. The dashboard does not derive operational impacts at cluster level; the paper publishes those shares only as twelve archetype averages, and those twelve rows are what the Footprint view shows.

## 🧮 The calculator

`src/model.js` holds one function. Energy is a product of four multipliers around the Intermediate scenario.

| Lever | Multiplier | Where it comes from |
|---|---|---|
| GenAI adoption | `2.55 ^ ((gen - 40) / 7)` | ratio of High adoption to Intermediate, 2440 over 755, net of the agentic part |
| Agentic adoption | quadratic through five points, normalised at 45 per cent | Table 5 agent CAGR rows |
| Model size, output tokens | unit elasticity | Table 5 plus and minus ten per cent rows |
| Efficiency | `4.4 / hardware` times `PUE / 1.15` | offset rows of Table 6 |

GHG is energy times 0.763 times the grid factor against 0.41. Water is energy times 0.861, with a small hardware exponent fitted to the breakthrough rows. Primary energy is energy times 0.759, same treatment. Resources follow scale and hardware volume with a 1.10 exponent, because 88.9 per cent of that criterion is embodied.

Check it with:

```bash
node scripts/check_model.mjs
```

The script solves the free input for the three scenarios whose adoption parameters are unpublished, then compares all five scenarios against Table 4 on all five criteria. Exit 1 above 5 per cent.

Current residuals: Intermediate 0.01 per cent, Steady ascent 0.04, High adoption 0.91, Technological breakthrough 3.34, Limited growth 4.14. The two breakthrough rows miss on resources because their efficiency pathway couples resource depletion to hardware volume in a way the published row does not fully determine.

That limit is stated on the page, in the explorer footnote. Do not describe the calculator as a re-implementation of the authors' Excel. It is a calibrated surface anchored to their published points.

## 🛠 Build and publish

```bash
cd /home/simon/projects/dashaienv
python3 build_data.py        # workbook to data/dashaienv.json
./publish.sh                 # build, model check, Staticrypt, stage root files
git add -A && git commit -m "..." && git push origin main
```

`build.py` inlines the JSON, `src/model.js` and `src/app.js` into `index.tpl.html`, stamps the build date, and refuses to write if a placeholder is unfilled, the cluster count is not 192, or fewer than thirty panels are registered.

`publish.sh` runs the model check, encrypts with Staticrypt 3.5.4, injects the gate stylesheet, then copies the gated file to the repository root because Pages serves from there.

Publish, then stage. Running `git add` before `publish.sh` commits the previous gated file.

## ✅ Verification

Local sweep:

```bash
python3 -m http.server 8099 --bind 127.0.0.1
python3 scripts/qa.py http://127.0.0.1:8099/build/index.html /tmp/dashai
```

Pass condition: eight views, five KPIs, no plot without a canvas, a table on every view, no horizontal overflow at 1440 or 390, no console errors, the slider changes the output, the badge reads `interpolated` off a preset and `matches paper` on one.

Live sweep: open the URL with a cache-busting query, fill `input[type=password]` with `compute`, submit, wait four seconds, then count canvases per view. `curl` returns the gate shell and proves only that Pages built something.

Last verified 29 November 2026: live gate opens, eight tabs, canvases per view 6, 5, 5, 7, 4, 4, 3, 2, zero page errors.

## 🎨 Design

Carbon and ember. Base `#0c0b0a`, surface `#16130f`, accent `#e2673a`, slate `#7391a4` for traditional AI. `DESIGN.md` holds the token contract.

### The canon this page is held to

Two references govern the surface: `software-development/static-tracker-site/references/design-principles.md` and `dashboard-designer/references/dashdist-build-record.md`. Load both before touching layout. Where they disagree the stricter rule wins.

What that produced, with the check for each:

| Rule | Here |
|---|---|
| Header under 180px, one title, one subtitle | h1, one claim line, no citation in the masthead. First card at 304px, tabs at 255px |
| Metadata at the foot | source line with DOI and dataset in the footer, provenance below it |
| KPI strip five columns, two under 1100px | `repeat(5,1fr)`, `repeat(2,1fr)` at 1100 |
| Card titles are noun phrases, never findings | "2030 energy index", "Efficiency gap". The claim lives in the sub-line |
| No typed numbers | every figure reads from `derived`, `portfolio2024` or `D.inference` at render |
| Two families maximum, display plus UI | Bricolage Grotesque for h1, Instrument Sans for everything else, both inlined |
| Unit split off the number | `.62em` in muted ink, no mono for figures |
| One accent, one job | selection, action, emphasis. Slate marks the second AI category only |
| Hairline plus shadow on cards | `1px solid color-mix(in srgb, var(--line) 45%, transparent)` |
| Tabs with a 15px icon, not pills | eight Lucide-style symbols in one sprite, one stroke width |
| No pills anywhere | scenario presets are a labelled select, which also removed the last capsule row |
| Contour field, quiet, masked | 40 polylines at 4 to 10 per cent alpha, mask fades to zero at 88 per cent of the viewport |
| Entrance motion once | 8px rise, 220ms, 30ms stagger, disabled under reduced motion |
| Contrast floors | measured in both themes: ink 16.6 and 17.2, muted 6.7 and 6.5, accent 4.9 and 5.5 |

Two rules in the references conflict and the page takes a side. The design canon asks for grain over the background; the slop list says no dithering near data. The contour field carries the texture and no grain layer ships.

## 🪤 Traps already paid for

| Symptom | Cause | Fix |
|---|---|---|
| Two of five heatmap headings vanish | `Object.assign({axisLabel: ...}, axisBase(c))` lets the helper win, and ECharts hides alternate category labels | put the helper first, or re-assign `axisLabel` after the merge |
| Waterfall bars land in the wrong place | a log axis cannot place a zero base under a total | run the waterfall on a linear axis |
| Every heatmap cell looks the same colour | `visualMap` with `max: 3` clamps values in the thousands | colour cells per item |
| Six canvases for four panels | the canvas renderer adds a hover layer | count plots without a canvas |
| Push rejected on a private email | GitHub blocks commits from a private address | use `{id}+{login}@users.noreply.github.com` and amend with `--reset-author` |
| Pages API returns 422 | the branch does not exist yet | push before creating the site |
| Preset and slider disagree | the preset sets inputs, and every number comes from the calculator | let the badge be the only thing that changes meaning |

## 🔍 Adding literature

`D.benchmarks` in `build_data.py` holds the cross-study rows. Each entry needs a label, a value in kWh per inference, a year, a scope and a publisher string. Add only figures you have fetched yourself, and keep the value in the same unit basis. The Benchmarks table and the dot plot both read this array.

## ⚠️ Known limits

- The calculator's two breakthrough scenarios reach 4 per cent on resources.
- Dark theme reads at 8 out of 10 on visual review; secondary text sits at the low end of acceptable contrast.
- The 390 layout was checked for overflow and reviewed for panel stacking, not chart by chart.
- Benchmarks carries seven rows. The literature pass in the plan would take it to thirty plus.
- Pre-training, end of life and rebound effects sit outside the source model and outside this page.
