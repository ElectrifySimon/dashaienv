<p align="center">
  <img src="assets/logo.png" alt="" width="72" height="72">
</p>

<h1 align="center">DashAI</h1>

<p align="center">Corporate AI environmental footprint, modelled and drawn.</p>

<p align="center">
  <a href="https://electrifysimon.github.io/dashaienv/"><img alt="live" src="https://img.shields.io/badge/live-open-FFB020?style=flat-square&labelColor=3A434E"></a>
  <img alt="licence" src="https://img.shields.io/badge/licence-MIT-2A323C?style=flat-square&labelColor=3A434E">
  <img alt="stack" src="https://img.shields.io/badge/static%20%2B%20ECharts-2A323C?style=flat-square&labelColor=3A434E">
  <img alt="last commit" src="https://img.shields.io/github/last-commit/ElectrifySimon/dashaienv?style=flat-square&color=2A323C&labelColor=3A434E">
</p>

<p align="center">
  <img src="assets/screenshot.png" alt="DashAI overview" width="900">
</p>

DashAI turns a published simulator of corporate AI into a page that can be interrogated. Its model is the supplementary material of a Scientific Reports paper of 5 November 2026, describing the electricity, greenhouse gas, water and land footprint of one typical large company's AI portfolio. Eight views carry 32 chart panels and eight sortable tables, and three surfaces accept input, so a reader can move the model and watch every dependent panel follow.

## Summary

| Field | Value |
|---|---|
| What it is | Static dashboard over a published model of corporate AI's environmental footprint |
| Model | Supplementary simulator, Scientific Reports, 5 November 2026, DOI 10.1038/s41598-026-77711-2 |
| Views | Eight views, 32 chart panels, eight sortable tables |
| Inputs | Seven sliders on the 2030 explorer, seven on the efficiency wall, and the portfolio view |
| Live page | https://electrifysimon.github.io/dashaienv/ |
| Build | `python3 build_data.py`, then `python3 build.py` |
| Server | None; the model output is written into the page at build time |

## Interface

Views split by resource, covering electricity, greenhouse gases, water and land, and each pairs its charts with a table that sorts in the browser. Input sits on three surfaces, with seven sliders driving the 2030 explorer, seven inputs feeding the efficiency wall, and a portfolio view holding the mix of model sizes and utilisation that the rest of the page inherits.

## Data sources

One source carries the page, the supplementary simulator cited above, run at build time by `build_data.py` into `data/dashaienv.json`. No second dataset joins it, so every figure traces to that model and to the parameters the page was given.

## Local build

```bash
python3 build_data.py    # regenerate the data bundle from the model
python3 build.py         # build the page
bash publish.sh          # publish the built page
```

## Constraints

Assumptions are those of the published model, so results move when the inputs move, and the dashboard describes a typical company, not a measured one. Coverage stops at the four resources the model reports, and each release carries the model vintage it was built from, which makes the page a baseline for comparison across scenarios.

## Licence

This is a personal project, published for anyone to use under the MIT licence in LICENSE. The software is provided as is, without warranty and without liability, as set out there.
