# us-rn-labor-market

US registered nurse (RN) wages, employment and job outlook by state and metro area, compiled from official public sources: BLS Occupational Employment and Wage Statistics (OEWS), BLS Employment Projections, and Projections Central. One dataset, three ways to use it:

| | Where | Install / URL |
|---|---|---|
| JavaScript / TypeScript | npm | `npm install us-rn-labor-market` |
| Python | [PyPI](https://pypi.org/project/us-rn-labor-market/) | `pip install us-rn-labor-market` |
| HTTP JSON API | [Docs](https://roundlyhq.com/data/api/) | Base URL `https://roundlyhq.com/data/api/v1` (free, no key, CORS) |

Data: BLS OEWS May 2025 (U.S., 50 states, DC, 3 territories, 525 metro and nonmetro areas, full wage percentiles), Projections Central 2024-2034 state projections for six nursing occupations, BLS Employment Projections 2025-2035, RN employment by industry.

```js
import { getState, rankStates } from "us-rn-labor-market";
getState("CA").wages.annual.median; // 140270
```

```python
import us_rn_labor_market as rn
rn.rank_states("annual_median", limit=3)  # CA, HI, OR
```

```bash
curl https://roundlyhq.com/data/api/v1/compare?states=CA,TX,NY
```

## Layout

- `npm/` npm package (ESM + CJS + TypeScript types)
- `python/` PyPI package (typed, CLI `python -m us_rn_labor_market`)
- `api/` Cloudflare Worker, OpenAPI 3.1 spec, Postman collection
- `data/` generated JSON, `scripts/build_data.py` builds it from the dataset CSVs

## Listings

- Dataset on Zenodo: https://doi.org/10.5281/zenodo.24524984
- RapidAPI: https://rapidapi.com/roundlyhq/api/us-rn-labor-market1
- Postman collection: https://www.postman.com/roundlyhq-2978288/roundly-open-data/collection/uuu5d7p/us-rn-labor-market-api
- freepublicapis: https://www.freepublicapis.com/us-rn-labor-api

## Citation

> Vomigarbi, N. (2026). *US Registered Nurse Salary & Job Outlook by State 2025* (Version 1.0.0) [Data set]. Roundly. https://doi.org/10.5281/zenodo.24524984

## License

Code MIT, data CC BY 4.0. BLS figures are U.S. federal government works in the public domain.

Maintained by [Roundly](https://roundlyhq.com).
