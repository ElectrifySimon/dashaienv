# DashAI

A tabbed, interactive dashboard on the environmental footprint of corporate AI, built on the supplementary simulator of Desroches, Chauvin, Ladan, Vateau, Gosset and Cordier, *Scientific Reports*, 5 November 2026, DOI [10.1038/s41598-026-77711-2](https://doi.org/10.1038/s41598-026-77711-2).

**Live:** https://electrifysimon.github.io/dashaienv/ (passphrase `compute`)

Eight views, 32 chart panels, eight sortable tables. Three surfaces respond to input: seven sliders on the 2030 explorer, seven inputs feeding the efficiency wall, and the portfolio view.

## 🧭 What the page shows

The source paper models a typical large company's AI portfolio across five criteria: electricity, greenhouse gases, water, primary energy and abiotic resource depletion. It forecasts 2030 under five scenarios, and this page turns that model into something you can query. Inside the browser sit 192 use-case clusters lifted from the authors' workbook, twelve inference archetypes with their operational and embodied split, and the five scenarios indexed to 2024 as a fan, a heatmap and a table. A calculator anchored to the published sensitivity rows sits on top, so moving a slider returns a defensible number and a badge tells you whether that number sits on a published point or between two of them.

## 🛠 Build

```bash
python3 build_data.py     # needs data/raw/SI1.xlsx, see RUNBOOK.md
./publish.sh              # build, model check, Staticrypt
```

`node scripts/check_model.mjs` compares the calculator against Table 4 on five criteria and exits non-zero above 5 per cent.

`python3 scripts/qa.py <url>` sweeps every view for missing charts, missing tables, overflow and console errors.

## 📚 Documentation

| File | Contents |
|---|---|
| `RUNBOOK.md` | full operating manual: data provenance, model derivation, publish and verify, traps, limits |
| `DESIGN.md` | token contract: colour roles, type scale, spacing, elevation, components |
| `DEVLOG.md` | dated state, what shipped, what is open |

## ⚖️ Licence and provenance

Page code is MIT. Data belongs to the authors and Springer, released under CC BY-NC-ND 4.0; the workbook is not redistributed here. The calculator is a response surface fitted to the paper's published tables, not a re-implementation of the authors' spreadsheet.
