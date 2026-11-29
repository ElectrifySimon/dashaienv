<p align="center">
  <img src="assets/logo.png" alt="" width="72" height="72">
</p>

<h1 align="center">DashAI</h1>

<p align="center">The environmental footprint of corporate AI, as an interactive dashboard.</p>

<p align="center">
  <a href="https://electrifysimon.github.io/dashaienv/"><img alt="live" src="https://img.shields.io/badge/live-open-FFB020?style=flat-square&labelColor=0E1116"></a>
  <img alt="licence" src="https://img.shields.io/badge/licence-MIT-9AA3AD?style=flat-square&labelColor=0E1116">
  <img alt="stack" src="https://img.shields.io/badge/static%20%2B%20ECharts-9AA3AD?style=flat-square&labelColor=0E1116">
  <img alt="last commit" src="https://img.shields.io/github/last-commit/ElectrifySimon/dashaienv?style=flat-square&color=9AA3AD&labelColor=0E1116">
</p>

<p align="center">
  <img src="assets/screenshot.png" alt="Screenshot of DashAI" width="900">
</p>

Built on the supplementary simulator of Desroches, Chauvin, Ladan, Vateau, Gosset and Cordier, *Scientific Reports*, 5 November 2026, DOI [10.1038/s41598-026-77711-2](https://doi.org/10.1038/s41598-026-77711-2).

## What the page shows

Eight views, 32 chart panels and eight sortable tables covering electricity, greenhouse gases, water and land for a typical large company's AI portfolio.

Three surfaces take input: seven sliders on the 2030 explorer, seven inputs feeding the efficiency wall, and the portfolio view.

## Build

```bash
python3 build_data.py    # regenerate data.js from the source model
python3 build.py         # single encrypted page
```

## Limits

- A model of a typical company, not a measurement of any real one.
- The published site is passphrase gated.

## Licence

MIT. See `LICENSE`.


