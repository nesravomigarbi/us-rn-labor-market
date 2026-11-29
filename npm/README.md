# us-rn-labor-market

Registered nurse (RN, SOC 29-1141) wages, employment and job outlook for the United States, every state and 525 metro and nonmetro areas, as a small offline JavaScript/TypeScript library.

Data comes from official sources: BLS Occupational Employment and Wage Statistics (OEWS) May 2025, BLS Employment Projections 2025-2035 and Projections Central state projections 2024-2034. It is bundled in the package, so there are no network calls, no API keys and no dependencies.

- 55 areas: U.S., 50 states, DC, Guam, Puerto Rico, U.S. Virgin Islands
- 525 areas: 388 metropolitan and 137 nonmetropolitan
- Full wage distribution (mean, 10th, 25th, median, 75th, 90th percentile), hourly and annual
- 2024-2034 state projections for RNs, NPs, nurse anesthetists, nurse midwives, LPN/LVNs and nursing assistants
- RN employment and wages by industry (16 sectors, 82 NAICS 4-digit industries)

## Install

```bash
npm install us-rn-labor-market
```

ESM and CommonJS are both supported, TypeScript types are included. Node 18 or newer.

## Usage

```js
import { getState, rankStates, compare, getMetro, projections, wagePosition } from "us-rn-labor-market";

getState("CA").wages.annual.median;            // 140270
getState("texas").projections_2024_2034;       // { employment_2024, employment_2034, employment_change_pct, avg_annual_openings, ... }

rankStates("annual_median", { limit: 3 });
// [ { rank: 1, code: "CA", value: 140270 }, { rank: 2, code: "HI", value: 136320 }, { rank: 3, code: "OR", value: 129010 } ]

compare(["CA", "TX", "NY"]).rows.map((r) => [r.code, r.annual_median_vs_us_pct]);
// [ ["CA", 43.8], ["TX", -1.6], ["NY", 12.2] ]

getMetro("41940").wages.annual.median;         // 216740 (San Jose-Sunnyvale-Santa Clara, CA)

projections({ state: "FL", occupation: "NP" })[0].employment_change_pct;

wagePosition(95000, "TX");
// { median: 95970, vs_median_pct: -1, percentile_estimate: 48.6, band: "p25-p50", ... }
```

```js
const { listStates } = require("us-rn-labor-market");
```

## API

| Function | Returns |
|---|---|
| `listStates({ includeTerritories = true, includeNational = false })` | state records |
| `getState(input)` | one state; accepts `"CA"`, `"California"`, `"06"`, `6`, `"US"` |
| `national()` | the U.S. row |
| `listMetros({ state, type, query })` | metro / nonmetro records; `state` matches every state a metro touches |
| `searchMetros(query, { state, type, limit })` | case-insensitive name search |
| `getMetro(codeOrName)` | one area by OEWS area code (e.g. `"41940"`) or exact name |
| `projections({ state, occupation })` | 2024-2034 state projections; `occupation` is a SOC code or `RN`, `NP`, `CRNA`, `CNM`, `LPN`, `CNA` |
| `occupations()` / `getOccupation(codeOrAlias)` | national BLS 2025-2035 outlook for the six nursing occupations |
| `industries({ level })` | RN employment and wages by industry, `level` is `"sector"` or `"4-digit"` |
| `rankStates(metric, { order, limit, includeTerritories })` | ranked list |
| `rankMetros(metric, { order, limit, state, type })` | ranked list |
| `compare(states, { metrics })` | side-by-side values, gap to the U.S. median, leader per metric |
| `wagePosition(amount, area, { basis })` | where a salary or hourly rate falls in an area's distribution |
| `dataset` | version, DOI, license, sources, counts |
| `createLibrary(data)` | the same API over your own copy of the JSON (also at `us-rn-labor-market/core`) |

Metrics: `annual_median`, `annual_mean`, `annual_p10`, `annual_p25`, `annual_p75`, `annual_p90`, `hourly_median`, `hourly_mean`, `employment`, `jobs_per_1000`, `location_quotient`, `rn_to_all_occupations_median_ratio`, `projected_change_pct`, `avg_annual_openings`, `openings_per_100`. The last four are published for states only.

The raw JSON is exported too: `us-rn-labor-market/data/states.json`, `metros.json`, `projections.json`, `industries.json`, `occupations.json`, `meta.json`.

Missing values are `null`. Records whose OEWS estimate was suppressed carry a `flags` entry (`wage_not_available` or `employment_not_available`).

## Notes on the data

- State projections are the 2024-34 round, national BLS projections are 2025-35. Do not mix the two vintages in one calculation.
- OEWS wage estimates are not designed for year-over-year comparison of a single area.
- Some metro areas cross state lines. `primary_state` is the main state, `states` lists all of them.
- `wagePosition` interpolates linearly between published percentiles. It is an estimate, not an official BLS figure.

## Sources

1. U.S. Bureau of Labor Statistics, Occupational Employment and Wage Statistics, May 2025 (released 15 May 2026). https://www.bls.gov/oes/
2. U.S. Bureau of Labor Statistics, Employment Projections 2025-2035 (released 27 August 2026). https://www.bls.gov/emp/
3. Projections Central, long-term occupational projections 2024-2034 (state labor market information agencies, U.S. DOL ETA). https://projectionscentral.org/Projections/LongTerm

Figures were checked on 24 November 2026.

## Citation

> Vomigarbi, N. (2026). *US Registered Nurse Salary & Job Outlook by State 2025* (Version 1.0.0) [Data set]. Roundly. https://doi.org/10.5281/zenodo.24524984

A `CITATION.cff` file is included.

## License

Code: MIT (see `LICENSE-MIT`). Bundled data: CC BY 4.0 (see `LICENSE-DATA`). BLS figures are U.S. federal government works in the public domain; state projections are public labor market information from state agencies via Projections Central. See `LICENSE-NOTICE`.

The same data is available as a Python package (`pip install us-rn-labor-market`) and as a free JSON API (`roundlyhq.com/data/api/v1`, see the repository).

Maintained by [Roundly](https://roundlyhq.com/).
