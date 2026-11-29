#!/usr/bin/env python3
"""Convert the Roundly RN dataset CSVs into the compact JSON bundled by the
npm package, the PyPI package and the Cloudflare Worker API.

Source: the dataset CSVs (Zenodo DOI 10.5281/zenodo.24524984).
Run: python3 scripts/build_data.py [--src PATH_TO_CSV_DIR]
"""
import argparse
import csv
import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT.parent / "roundly-dataset" / "data"  # overridable with --src
OUT = ROOT / "data"
TARGETS = [
    ROOT / "npm" / "data",
    ROOT / "python" / "src" / "us_rn_labor_market" / "data",
    ROOT / "api" / "src" / "data",
]

DATASET_VERSION = "1.0.0"
DOI = "10.5281/zenodo.24524984"
CHECKED_ON = "2026-11-24"

OCCUPATION_ALIASES = {
    "29-1141": ["RN", "REGISTERED NURSE", "REGISTERED NURSES"],
    "29-1171": ["NP", "NURSE PRACTITIONER", "NURSE PRACTITIONERS"],
    "29-1151": ["CRNA", "NURSE ANESTHETIST", "NURSE ANESTHETISTS"],
    "29-1161": ["CNM", "NURSE MIDWIFE", "NURSE MIDWIVES"],
    "29-2061": ["LPN", "LVN", "LPN/LVN", "LICENSED PRACTICAL NURSE",
                "LICENSED VOCATIONAL NURSE",
                "LICENSED PRACTICAL AND LICENSED VOCATIONAL NURSES"],
    "31-1131": ["CNA", "NURSING ASSISTANT", "NURSING ASSISTANTS"],
}


def read(name):
    with open(SRC / name, newline="", encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


def num(value):
    if value is None or value.strip() == "":
        return None
    f = float(value)
    return int(f) if f.is_integer() and "." not in value else f


def wages(row):
    def block(prefix):
        return {
            "mean": num(row[f"{prefix}_mean"]),
            "p10": num(row[f"{prefix}_pct10"]),
            "p25": num(row[f"{prefix}_pct25"]),
            "median": num(row[f"{prefix}_median"]),
            "p75": num(row[f"{prefix}_pct75"]),
            "p90": num(row[f"{prefix}_pct90"]),
        }
    return {"hourly": block("h"), "annual": block("a"), "mean_rse_pct": num(row["mean_prse"])}


def metro_states(name, primary):
    m = re.search(r", ([A-Z]{2}(?:-[A-Z]{2})*)$", name)
    return m.group(1).split("-") if m else [primary]


def flags(raw):
    out = []
    if "**" in raw:
        out.append("employment_not_available")
    elif "*" in raw:
        out.append("wage_not_available")
    return out


def main():
    global SRC
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--src", type=Path, default=SRC, help="directory with the dataset CSV files")
    SRC = parser.parse_args().src
    state_rows = read("rn_wages_employment_by_state_may2025.csv")
    proj_rows = read("nursing_projections_by_state_2024_2034.csv")
    metro_rows = read("rn_wages_employment_by_metro_may2025.csv")
    industry_rows = read("rn_employment_by_industry_may2025.csv")
    national_rows = read("nursing_occupations_national_outlook.csv")

    fips_to_code = {}
    name_to_code = {}
    for r in state_rows:
        fips = "00" if r["area_type"] == "national" else r["area_code"].zfill(2)
        fips_to_code[fips] = r["state_abbr"]
        name_to_code[r["area_name"]] = r["state_abbr"]
    name_to_code["United States"] = "US"

    projections = []
    for r in proj_rows:
        code = fips_to_code.get(r["state_fips"].zfill(2)) or name_to_code.get(r["area_name"])
        if code is None:
            raise SystemExit(f"unmapped projection area: {r['area_name']}")
        projections.append({
            "state_code": code,
            "state_fips": r["state_fips"].zfill(2),
            "state_name": r["area_name"],
            "occupation_code": r["occ_code"],
            "occupation_title": r["occ_title"],
            "base_year": int(r["base_year"]),
            "projected_year": int(r["projected_year"]),
            "employment_base": num(r["employment_base"]),
            "employment_projected": num(r["employment_projected"]),
            "employment_change": num(r["employment_change"]),
            "employment_change_pct": num(r["employment_change_pct"]),
            "avg_annual_openings": num(r["avg_annual_openings"]),
            "annual_openings_per_100_employed": num(r["annual_openings_per_100_employed"]),
            "state_lmi_url": r["state_lmi_url"] or None,
        })
    rn_proj = {p["state_code"]: p for p in projections if p["occupation_code"] == "29-1141"}

    states = []
    for r in state_rows:
        code = r["state_abbr"]
        p = rn_proj.get(code)
        states.append({
            "code": code,
            "fips": "00" if r["area_type"] == "national" else r["area_code"].zfill(2),
            "name": "United States" if code == "US" else r["area_name"],
            "type": r["area_type"],
            "employment": num(r["tot_emp"]),
            "employment_rse_pct": num(r["emp_prse"]),
            "jobs_per_1000": num(r["jobs_per_1000"]),
            "location_quotient": num(r["location_quotient"]),
            "wages": wages(r),
            "all_occupations_median": {
                "annual": num(r["all_occ_a_median"]),
                "hourly": num(r["all_occ_h_median"]),
            },
            "rn_to_all_occupations_median_ratio": num(r["rn_to_all_occ_median_ratio"]),
            "projections_2024_2034": None if p is None else {
                "employment_2024": p["employment_base"],
                "employment_2034": p["employment_projected"],
                "employment_change": p["employment_change"],
                "employment_change_pct": p["employment_change_pct"],
                "avg_annual_openings": p["avg_annual_openings"],
                "annual_openings_per_100_employed": p["annual_openings_per_100_employed"],
            },
            "flags": flags(r["oews_flags"]),
        })

    metros = []
    for r in metro_rows:
        metros.append({
            "code": r["area_code"],
            "name": r["area_name"],
            "type": r["area_type"],
            "primary_state": r["primary_state"],
            "states": metro_states(r["area_name"], r["primary_state"]),
            "employment": num(r["tot_emp"]),
            "employment_rse_pct": num(r["emp_prse"]),
            "jobs_per_1000": num(r["jobs_per_1000"]),
            "location_quotient": num(r["location_quotient"]),
            "wages": wages(r),
            "flags": flags(r["oews_flags"]),
        })

    industries = []
    for r in industry_rows:
        industries.append({
            "naics": r["naics"],
            "title": r["naics_title"],
            "level": r["industry_level"],
            "employment": num(r["tot_emp"]),
            "employment_rse_pct": num(r["emp_prse"]),
            "wages": wages(r),
            "pct_of_industry_employment": num(r["pct_of_industry_employment"]),
            "pct_establishments_reporting": num(r["pct_establishments_reporting"]),
            "share_of_all_rn_employment_pct": num(r["share_of_all_rn_employment_pct"]),
            "flags": flags(r["oews_flags"]),
        })

    occupations = []
    for r in national_rows:
        occupations.append({
            "code": r["occ_code"],
            "title": r["occ_title"],
            "aliases": OCCUPATION_ALIASES.get(r["occ_code"], []),
            "oews_may2025": {
                "employment": num(r["oews_tot_emp_may2025"]),
                "annual_mean": num(r["oews_a_mean"]),
                "annual_p10": num(r["oews_a_pct10"]),
                "annual_median": num(r["oews_a_median"]),
                "annual_p90": num(r["oews_a_pct90"]),
                "hourly_median": num(r["oews_h_median"]),
            },
            "projections_2025_2035": {
                "employment_2025_thousands": num(r["ep_employment_2025_thousands"]),
                "employment_2035_thousands": num(r["ep_employment_2035_thousands"]),
                "change_thousands": num(r["ep_change_2025_35_thousands"]),
                "change_pct": num(r["ep_change_2025_35_pct"]),
                "annual_openings_thousands": num(r["ep_annual_openings_thousands"]),
                "labor_force_exits_thousands": num(r["ep_labor_force_exits_thousands"]),
                "occupational_transfers_thousands": num(r["ep_occupational_transfers_thousands"]),
                "openings_from_growth_pct": num(r["ep_openings_from_growth_pct"]),
                "typical_entry_education": r["ep_typical_entry_education"],
            },
        })

    meta = {
        "name": "us-rn-labor-market",
        "title": "US Registered Nurse Salary & Job Outlook by State 2025",
        "dataset_version": DATASET_VERSION,
        "doi": DOI,
        "doi_url": f"https://doi.org/{DOI}",
        "checked_on": CHECKED_ON,
        "license": "CC-BY-4.0",
        "license_note": ("Compilation and derived fields CC BY 4.0. BLS data are US federal "
                         "government works in the public domain (17 U.S.C. 105). State projections "
                         "are public LMI from state agencies via Projections Central."),
        "citation": ("Vomigarbi, N. (2026). US Registered Nurse Salary & Job Outlook by State 2025 "
                     "(Version 1.0.0) [Data set]. Roundly. https://doi.org/10.5281/zenodo.24524984"),
        "maintainer": "Roundly",
        "homepage": "https://roundlyhq.com/",
        "sources": [
            {"id": "bls-oews-may2025",
             "name": "BLS Occupational Employment and Wage Statistics, May 2025",
             "released": "2026-05-15",
             "url": "https://www.bls.gov/oes/"},
            {"id": "bls-ep-2025-35",
             "name": "BLS Employment Projections 2025-2035",
             "released": "2026-08-27",
             "url": "https://www.bls.gov/emp/"},
            {"id": "projections-central-2024-34",
             "name": "Projections Central long-term occupational projections 2024-2034",
             "url": "https://projectionscentral.org/Projections/LongTerm"},
        ],
        "counts": {
            "states": len(states),
            "metros": len(metros),
            "projections": len(projections),
            "industries": len(industries),
            "occupations": len(occupations),
        },
        "notes": [
            "State projections are the 2024-34 round; national BLS projections are 2025-35. Do not mix vintages in one calculation.",
            "OEWS wage estimates are not meant for year-over-year comparison of a single area.",
            "Some metro areas cross state lines; primary_state is the main state.",
        ],
    }

    OUT.mkdir(parents=True, exist_ok=True)
    files = {
        "states.json": states,
        "metros.json": metros,
        "projections.json": projections,
        "industries.json": industries,
        "occupations.json": occupations,
        "meta.json": meta,
    }
    for name, obj in files.items():
        (OUT / name).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    for target in TARGETS:
        target.mkdir(parents=True, exist_ok=True)
        for name in files:
            shutil.copy2(OUT / name, target / name)
    print({k: (len(v) if isinstance(v, list) else "meta") for k, v in files.items()})


if __name__ == "__main__":
    main()
