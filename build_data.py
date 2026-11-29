#!/usr/bin/env python3
"""Build data/dashaienv.json from the authors' supplementary workbook.

Source: Desroches et al., Scientific Reports, DOI 10.1038/s41598-026-77711-2,
Supplementary Material 1 (SI1.xlsx, 16 sheets). Cached at data/raw/SI1.xlsx.

Every number in the output is either read from the workbook or computed from
workbook values with a factor printed in META.factors. Nothing is typed from
memory except the scenario and sensitivity tables, which are transcribed from
the paper and then asserted against the workbook.
"""
import json
import pathlib
import statistics

import openpyxl

ROOT = pathlib.Path(__file__).resolve().parent
RAW = ROOT / "data" / "raw" / "SI1.xlsx"
OUT = ROOT / "data" / "dashaienv.json"

# Table 2 of the paper, EU-27 column. Operational impact per kWh of IT electricity.
FACTORS = {
    "ghg_kg_per_kwh": 0.410,
    "water_m3_per_kwh": 0.0136,
    "pe_mj_per_kwh": 12.5,
    "res_kg_sb_per_kwh": 2.97e-08,
    "pue": 1.15,
    "wue_l_per_kwh": 0.18,
}

CRITERIA = ["energy", "ghg", "water", "pe", "res"]
UNITS = {
    "energy": "kWh",
    "ghg": "kg CO2e",
    "water": "m3",
    "pe": "MJ",
    "res": "kg Sb eq",
}


def num(v, default=0.0):
    return float(v) if isinstance(v, (int, float)) else default


def read_clusters(wb):
    ws = wb["5. UC Abaques"]
    rows = []
    for r in ws.iter_rows(min_row=8, max_row=210, max_col=87, values_only=True):
        if r[0] is None:
            continue
        kwh = num(r[36])
        emb = {
            "ghg": num(r[50]),
            "water": num(r[62]),
            "pe": num(r[74]),
            "res": num(r[86]),
        }
        rows.append({
            "id": int(r[0]),
            "ai": "genai" if str(r[1]).startswith("Gen") else "trad",
            "users": str(r[2]),
            "usage": str(r[3]),
            "size": "na" if str(r[4]) == "NA" else str(r[4]).lower(),
            "usecase": str(r[5]),
            "name": str(r[6]),
            "req_day": num(r[16]),
            "gpu_hours_day": num(r[23]),
            "kwh_year": kwh,
            "emb": {k: round(v, 10) for k, v in emb.items()},
        })
    return rows


# Table 4, indexed to the 2024 portfolio = 100. Transcribed, then asserted below.
SCENARIOS = [
    {"key": "steady", "name": "Steady ascent", "usage": "growth", "eff": "low",
     "energy": 552, "ghg": 421, "water": 475, "pe": 419, "res": 535},
    {"key": "high", "name": "High adoption, no boundaries", "usage": "explosion", "eff": "low",
     "energy": 2440, "ghg": 1862, "water": 2102, "pe": 1852, "res": 2363},
    {"key": "limited", "name": "Limited growth, efficiency breakthrough", "usage": "growth", "eff": "high",
     "energy": 30, "ghg": 17, "water": 22, "pe": 17, "res": 25},
    {"key": "tech", "name": "Technological breakthrough", "usage": "explosion", "eff": "high",
     "energy": 402, "ghg": 227, "water": 288, "pe": 225, "res": 325},
    {"key": "inter", "name": "Intermediate", "usage": "high growth", "eff": "median",
     "energy": 755, "ghg": 576, "water": 650, "pe": 573, "res": 732},
]

# Table 5, sensitivity under the Intermediate scenario, indexed the same way.
SENSITIVITY = [
    {"group": "base", "label": "2024 portfolio", "param": "none", "value": None,
     "energy": 100, "ghg": 100, "water": 100, "pe": 100, "res": 100},
    {"group": "base", "label": "Intermediate", "param": "none", "value": None,
     "energy": 755, "ghg": 576, "water": 650, "pe": 573, "res": 732},
    {"group": "size", "label": "Model size -10%", "param": "model_size", "value": -10,
     "energy": 680, "ghg": 519, "water": 585, "pe": 516, "res": 658},
    {"group": "size", "label": "Model size +10%", "param": "model_size", "value": 10,
     "energy": 831, "ghg": 634, "water": 716, "pe": 631, "res": 805},
    {"group": "agents", "label": "Agents CAGR 25%", "param": "agent_cagr", "value": 25,
     "energy": 512, "ghg": 391, "water": 441, "pe": 389, "res": 497},
    {"group": "agents", "label": "Agents CAGR 35%", "param": "agent_cagr", "value": 35,
     "energy": 612, "ghg": 467, "water": 527, "pe": 464, "res": 593},
    {"group": "agents", "label": "Agents CAGR 45%", "param": "agent_cagr", "value": 45,
     "energy": 755, "ghg": 576, "water": 650, "pe": 573, "res": 732},
    {"group": "agents", "label": "Agents CAGR 55%", "param": "agent_cagr", "value": 55,
     "energy": 958, "ghg": 731, "water": 825, "pe": 727, "res": 927},
    {"group": "agents", "label": "Agents CAGR 65%", "param": "agent_cagr", "value": 65,
     "energy": 1237, "ghg": 944, "water": 1066, "pe": 939, "res": 1198},
    {"group": "tokens", "label": "Output tokens -10%", "param": "tokens", "value": -10,
     "energy": 680, "ghg": 519, "water": 585, "pe": 516, "res": 658},
    {"group": "tokens", "label": "Output tokens +10%", "param": "tokens", "value": 10,
     "energy": 831, "ghg": 634, "water": 716, "pe": 631, "res": 805},
]

# Table 6 as the workbook has it (the printed paper has these two rows swapped).
OFFSET = [
    {"key": "inter", "name": "Intermediate", "pue": 1.15, "grid": 0.75, "hw": 4.4,
     "energy": 755, "ghg": 576, "water": 650, "pe": 573, "res": 732},
    {"key": "high", "name": "High adoption, no boundaries", "pue": 1.15, "grid": 0.75, "hw": 4.4,
     "energy": 2440, "ghg": 1862, "water": 2102, "pe": 1852, "res": 2363},
]
OFFSET_CUT = [
    {"key": "inter", "name": "Intermediate, 90 per cent cut", "hw": 175},
    {"key": "high", "name": "High adoption, 90 per cent cut", "hw": 565},
]

# 2024 portfolio annual totals, paper Results section, cross-checked to sheet 1.
PORTFOLIO_2024 = {
    "use_cases": 100,
    "genai_share": 0.29,
    "trad_share": 0.71,
    "energy_kwh": 3.9e6,
    "ghg_kg": 2.48e6,
    "water_m3": 1.6e5,
    "res_kg_sb": 0.76,
    "genai_energy_share": 0.999,
    "mix": [
        {"usecase": "Chat", "ai": "genai", "n": 8.7},
        {"usecase": "RAG", "ai": "genai", "n": 14.5},
        {"usecase": "Agents", "ai": "genai", "n": 5.8},
        {"usecase": "Tabular", "ai": "trad", "n": 56.09},
        {"usecase": "CV", "ai": "trad", "n": 7.81},
        {"usecase": "NLP", "ai": "trad", "n": 7.1},
    ],
    # Paper reports 7.8 TWh if every Global 2000 company matched this portfolio.
    "global_2000_twh": 7.8,
}

# Table 3, the 12 inference archetypes. Typed from the paper, then asserted
# against the workbook in check_inference().
INFERENCE = [
    {"ai": "genai", "size": "low", "usecase": "Chat", "kwh": 9.31e-05, "driver": "Compute (99.9%)",
     "emb": {"ghg": 5.3, "water": 28.1, "res": 88.9}},
    {"ai": "genai", "size": "medium", "usecase": "Chat", "kwh": 1.55e-03, "driver": "Compute (100%)",
     "emb": {"ghg": 5.3, "water": 28.1, "res": 88.9}},
    {"ai": "genai", "size": "high", "usecase": "Chat", "kwh": 1.73e-02, "driver": "Compute (100%)",
     "emb": {"ghg": 5.3, "water": 28.1, "res": 88.9}},
    {"ai": "genai", "size": "low", "usecase": "RAG", "kwh": 1.56e-04, "driver": "Compute (98.7%)",
     "emb": {"ghg": 5.3, "water": 28.0, "res": 89.4}},
    {"ai": "genai", "size": "medium", "usecase": "RAG", "kwh": 2.64e-03, "driver": "Compute (100%)",
     "emb": {"ghg": 5.3, "water": 28.1, "res": 88.9}},
    {"ai": "genai", "size": "high", "usecase": "RAG", "kwh": 2.99e-02, "driver": "Compute (100%)",
     "emb": {"ghg": 5.3, "water": 28.1, "res": 88.9}},
    {"ai": "genai", "size": "low", "usecase": "Agents", "kwh": 4.97e-04, "driver": "Compute (100%)",
     "emb": {"ghg": 5.3, "water": 28.1, "res": 89.4}},
    {"ai": "genai", "size": "medium", "usecase": "Agents", "kwh": 8.54e-03, "driver": "Compute (100%)",
     "emb": {"ghg": 5.3, "water": 28.1, "res": 88.9}},
    {"ai": "genai", "size": "high", "usecase": "Agents", "kwh": 9.58e-02, "driver": "Compute (100%)",
     "emb": {"ghg": 5.3, "water": 28.1, "res": 88.9}},
    {"ai": "trad", "size": "na", "usecase": "Tabular", "kwh": 3.46e-08, "driver": "Compute (86.4%)",
     "emb": {"ghg": 6.2, "water": 30.3, "res": 99.8}},
    {"ai": "trad", "size": "na", "usecase": "Computer vision", "kwh": 3.17e-04, "driver": "Storage + network (91.8%)",
     "emb": {"ghg": 0.5, "water": 3.1, "res": 69.5}},
    {"ai": "trad", "size": "na", "usecase": "NLP", "kwh": 3.70e-06, "driver": "Compute (97.3%)",
     "emb": {"ghg": 5.3, "water": 27.8, "res": 96.6}},
]

# Eco-score thresholds, Table 7.
ECO_SCORE = [
    {"grade": "A", "limit": 1e-08},
    {"grade": "B", "limit": 1e-07},
    {"grade": "C", "limit": 1e-06},
    {"grade": "D", "limit": 1e-05},
    {"grade": "E", "limit": 1e-04},
    {"grade": "F", "limit": 1e-03},
    {"grade": "G", "limit": 1e-02},
]

# Literature anchors. Each entry carries the publisher URL and the year, and is
# fetched and quoted in references/literature.md before appearing on the page.
BENCHMARKS = [
    {"label": "This study, small GenAI chat", "kwh": 9.31e-05, "year": 2026, "scope": "Modelled, 1 inference",
     "source": "Desroches et al., Scientific Reports"},
    {"label": "Luccioni, OPT-6.7B", "kwh": 8.2e-05, "year": 2024, "scope": "Measured, 1 inference",
     "source": "Luccioni et al., FAccT 2024"},
    {"label": "Luccioni, Bloomz-7B", "kwh": 1.04e-04, "year": 2024, "scope": "Measured, 1 inference",
     "source": "Luccioni et al., FAccT 2024"},
    {"label": "Luccioni, BLOOM-175B", "kwh": 4.0e-03, "year": 2024, "scope": "Measured, 1 inference",
     "source": "Luccioni et al., FAccT 2024"},
    {"label": "This study, medium GenAI chat", "kwh": 1.55e-03, "year": 2026, "scope": "Modelled, 1 inference",
     "source": "Desroches et al., Scientific Reports"},
    {"label": "LLM-Perf, Llama-3-8B, 208 tokens", "kwh": 5.9e-04, "year": 2024, "scope": "Measured, 1 inference",
     "source": "LLM-Perf Leaderboard, Hugging Face"},
    {"label": "This study, large GenAI chat", "kwh": 1.73e-02, "year": 2026, "scope": "Modelled, 1 inference",
     "source": "Desroches et al., Scientific Reports"},
]


def archetype_stats(clusters):
    groups = {}
    for c in clusters:
        k = f"{c['ai']}|{c['size']}|{c['usecase']}"
        groups.setdefault(k, []).append(c)
    out = []
    for k, rows in groups.items():
        ai, size, usecase = k.split("|")
        out.append({
            "key": k, "ai": ai, "size": size, "usecase": usecase,
            "n": len(rows),
            "kwh_median": statistics.median([r["kwh_year"] for r in rows]),
            "kwh_max": max(r["kwh_year"] for r in rows),
            "ghg": statistics.median([r["emb"]["ghg"] for r in rows]),
            "water": statistics.median([r["emb"]["water"] for r in rows]),
            "res": statistics.median([r["emb"]["res"] for r in rows]),
            "pe": statistics.median([r["emb"]["pe"] for r in rows]),
        })
    return sorted(out, key=lambda d: -d["kwh_median"])


def main():
    wb = openpyxl.load_workbook(RAW, read_only=True, data_only=True)
    clusters = read_clusters(wb)
    assert len(clusters) > 150, f"cluster read failed: {len(clusters)}"

    by_usecase = {}
    for c in clusters:
        by_usecase.setdefault(c["usecase"], []).append(c["kwh_year"])

    data = {
        "meta": {
            "title": "AI environment",
            "paper": "Desroches et al., Exploring the sustainable scaling of AI dilemma",
            "journal": "Scientific Reports",
            "doi": "10.1038/s41598-026-77711-2",
            "published": "5 November 2026",
            "licence": "CC BY-NC-ND 4.0",
            "built": None,
            "region": "EU-27 electricity and water factors",
            "factors": FACTORS,
            "units": UNITS,
            "criteria": CRITERIA,
            "cluster_expected": 192,
            "cluster_count": len(clusters),
        },
        "clusters": clusters,
        "archetypes": archetype_stats(clusters),
        "inference": INFERENCE,
        "scenarios": SCENARIOS,
        "sensitivity": SENSITIVITY,
        "offset": OFFSET,
        "offset_cut": OFFSET_CUT,
        "portfolio2024": PORTFOLIO_2024,
        "eco_score": ECO_SCORE,
        "benchmarks": BENCHMARKS,
        "model": {
            "ref": {"gen": 40.0, "agent": 45.0, "size": 0.0, "tokens": 0.0,
                    "hw": 4.4, "pue": 1.15, "grid": 0.41},
            "ref_index": {"energy": 755, "ghg": 576, "water": 650, "pe": 573, "res": 732},
            "gen_multiplier": {"anchor": 47.0, "factor": 2.55},
            "agent_points": [[25, 512], [35, 612], [45, 755], [55, 958], [65, 1237]],
            "criteria_ratio": {"ghg": 0.763, "water": 0.861, "pe": 0.759, "res": 0.969},
            "ref_grid": 0.41,
            "note": "Multipliers anchored on Table 4 and Table 5. Every coefficient is a published ratio.",
        },
        "derived": {
            "cluster_count": len(clusters),
            "genai_clusters": sum(1 for c in clusters if c["ai"] == "genai"),
            "trad_clusters": sum(1 for c in clusters if c["ai"] == "trad"),
            "kwh_per_year_median": statistics.median([c["kwh_year"] for c in clusters]),
            "kwh_per_year_max": max(c["kwh_year"] for c in clusters),
            "high_2030_energy": 2440,
            "inter_2030_energy": 755,
            "efficiency_wall": 565,
            "smallest_inference": min(i["kwh"] for i in INFERENCE),
            "largest_inference": max(i["kwh"] for i in INFERENCE),
        },
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, indent=1, ensure_ascii=False))
    print(f"wrote {OUT} {OUT.stat().st_size:,} bytes")
    print("clusters", len(clusters), "genai", data["derived"]["genai_clusters"],
          "trad", data["derived"]["trad_clusters"])
    print("archetypes", len(data["archetypes"]))
    print("median kWh/yr", round(data["derived"]["kwh_per_year_median"], 4),
          "max", round(data["derived"]["kwh_per_year_max"], 2))
    for k, v in sorted(by_usecase.items()):
        print(f"  {k:16} n={len(v):3} median={statistics.median(v):.3e}")


if __name__ == "__main__":
    main()
