// Static documentation page served at "/".
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const ENDPOINTS = [
  ["/v1/states", "All states with RN wages, employment and 2024-34 projections", "?sort=annual_median&order=desc"],
  ["/v1/states/{code}", "One state by postal code, FIPS or name (or US)", "/v1/states/CA"],
  ["/v1/states/{code}/metros", "Metro and nonmetro areas in a state", "/v1/states/TX/metros?sort=annual_median"],
  ["/v1/states/{code}/projections", "2024-34 projections for six nursing occupations in a state", "/v1/states/FL/projections"],
  ["/v1/metros", "525 metro and nonmetro areas, paginated (limit, offset, q, state, type)", "/v1/metros?q=houston"],
  ["/v1/metros/{code}", "One area by OEWS area code", "/v1/metros/41940"],
  ["/v1/projections", "State projections, filter by state and occupation (RN, NP, CRNA, CNM, LPN, CNA)", "/v1/projections?occupation=NP&state=TX"],
  ["/v1/occupations", "National wages and BLS 2025-35 outlook for six nursing occupations", "/v1/occupations/RN"],
  ["/v1/industries", "National RN employment and wages by industry (sector or 4-digit)", "/v1/industries?level=sector"],
  ["/v1/rankings/states", "Rank states by any metric", "/v1/rankings/states?metric=annual_median&limit=10"],
  ["/v1/rankings/metros", "Rank metro areas", "/v1/rankings/metros?metric=annual_median&state=CA&limit=5"],
  ["/v1/compare", "Compare 2-10 states", "/v1/compare?states=CA,TX,NY"],
  ["/v1/wage-position", "Where a salary falls in an area's distribution", "/v1/wage-position?amount=95000&area=TX"],
  ["/v1/meta", "Dataset version, sources, citation, counts", "/v1/meta"],
];

export function docsPage(origin, meta) {
  // origin is the API root, e.g. https://roundlyhq.com/data/api
  const root = new URL(origin).pathname.replace(/\/$/, "");
  const rows = ENDPOINTS.map(([path, desc, example]) => {
    const href = example.startsWith("?") ? `${path}${example}` : example;
    return `<tr><td><code>GET ${esc(path)}</code></td><td>${esc(desc)}</td><td><a href="${esc(root + href)}">${esc(href)}</a></td></tr>`;
  }).join("\n");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>US RN Labor Market API: free nurse salary and job outlook data by state</title>
<meta name="description" content="Free, keyless JSON API for US registered nurse wages, employment and job outlook by state and metro area, from BLS OEWS May 2025 and 2024-2034 state projections. HTTPS, CORS, OpenAPI 3.1.">
<link rel="canonical" href="${esc(origin)}/">
<link rel="service-desc" type="application/vnd.oai.openapi+json" href="${esc(root)}/openapi.json">
<style>
  :root { color-scheme: light dark; --fg:#1b1f24; --muted:#59636e; --bg:#fff; --code:#f3f4f6; --line:#e5e7eb; --accent:#0b6bcb; }
  @media (prefers-color-scheme: dark) { :root { --fg:#e6edf3; --muted:#9aa4af; --bg:#0d1117; --code:#161b22; --line:#30363d; --accent:#58a6ff; } }
  body { font: 16px/1.55 system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: var(--fg); background: var(--bg); max-width: 980px; margin: 0 auto; padding: 32px 20px 64px; }
  h1 { font-size: 1.8rem; margin: 0 0 4px; } h2 { margin-top: 2.2rem; font-size: 1.25rem; }
  p.lead { color: var(--muted); margin-top: 0; }
  code, pre { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: .9em; }
  pre { background: var(--code); padding: 14px 16px; border-radius: 8px; overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; font-size: .92rem; }
  td, th { border-bottom: 1px solid var(--line); padding: 8px 6px; text-align: left; vertical-align: top; }
  a { color: var(--accent); }
  .badges span { display: inline-block; border: 1px solid var(--line); border-radius: 999px; padding: 2px 10px; margin: 0 6px 6px 0; font-size: .85rem; }
  .try { display: flex; gap: 8px; } .try input { flex: 1; padding: 8px; font: inherit; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); color: var(--fg); }
  .try button { padding: 8px 14px; font: inherit; border-radius: 6px; border: 1px solid var(--accent); background: var(--accent); color: #fff; cursor: pointer; }
  #out { max-height: 420px; }
  footer { margin-top: 48px; color: var(--muted); font-size: .9rem; }
</style>
</head>
<body>
<h1>US RN Labor Market API</h1>
<p class="lead">Registered nurse wages, employment and job outlook for the U.S., every state and 525 metro areas. Official BLS and state projections data, served as free JSON.</p>
<div class="badges"><span>No API key</span><span>HTTPS</span><span>CORS: *</span><span>OpenAPI 3.1</span><span>Read-only GET</span><span>Data CC BY 4.0</span></div>

<h2>Quick start</h2>
<pre>curl ${esc(origin)}/v1/states/CA

fetch("${esc(origin)}/v1/rankings/states?metric=annual_median&amp;limit=5")
  .then((r) =&gt; r.json())
  .then(({ data }) =&gt; console.log(data));</pre>
<p>Every response is <code>{ "data": ..., "meta": { "attribution": ... } }</code>. Errors are <code>{ "error": { "status", "code", "message" } }</code> with HTTP 400 or 404. Wages are USD; missing values are <code>null</code>.</p>

<h2>Try it</h2>
<form class="try" onsubmit="event.preventDefault(); run();">
  <input id="path" value="/v1/compare?states=CA,TX,NY" aria-label="Request path">
  <button type="submit">GET</button>
</form>
<pre id="out">Response appears here.</pre>

<h2>Endpoints</h2>
<table>
<thead><tr><th>Endpoint</th><th>What it returns</th><th>Example</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>
<p>Metrics for <code>sort</code> and <code>metric</code>: <code>annual_median</code>, <code>annual_mean</code>, <code>annual_p10</code>, <code>annual_p25</code>, <code>annual_p75</code>, <code>annual_p90</code>, <code>hourly_median</code>, <code>hourly_mean</code>, <code>employment</code>, <code>jobs_per_1000</code>, <code>location_quotient</code>, <code>rn_to_all_occupations_median_ratio</code>, <code>projected_change_pct</code>, <code>avg_annual_openings</code>, <code>openings_per_100</code> (the last four are state-only).</p>
<p>Base URL: <code>${esc(origin)}/v1</code>. Machine-readable: <a href="${esc(root)}/openapi.json">openapi.json</a> (OpenAPI 3.1), <a href="${esc(root)}/apis.json">apis.json</a>, <a href="${esc(root)}/.well-known/api-catalog">api-catalog</a> (RFC 9727 linkset), <a href="${esc(root)}/health">health</a>.</p>

<h2>Data and sources</h2>
<ul>
  <li>U.S. Bureau of Labor Statistics, Occupational Employment and Wage Statistics, May 2025 (released 15 May 2026)</li>
  <li>U.S. Bureau of Labor Statistics, Employment Projections 2025-2035 (released 27 August 2026)</li>
  <li>Projections Central, long-term occupational projections 2024-2034 (state labor market information agencies)</li>
</ul>
<p>Dataset version ${esc(meta.dataset_version)}, checked on ${esc(meta.checked_on)}. State projections (2024-34) and national BLS projections (2025-35) are different vintages; do not mix them in one calculation. <code>wage-position</code> interpolates between published percentiles and is an estimate.</p>
<p>Cite as: ${esc(meta.citation)}</p>
<p>Same data offline: <code>npm install us-rn-labor-market</code> or <code>pip install us-rn-labor-market</code>.</p>

<h2>Fair use</h2>
<p>Free for any use, including commercial, with attribution (CC BY 4.0). Responses are cached at the edge; please cache on your side too and keep bursts reasonable.</p>

<footer>Data: <a href="${esc(meta.doi_url)}">doi:${esc(meta.doi)}</a> · Maintained by <a href="https://roundlyhq.com/">Roundly</a></footer>
<script>
async function run() {
  const out = document.getElementById("out");
  const path = document.getElementById("path").value.trim();
  out.textContent = "Loading...";
  try {
    const res = await fetch(${JSON.stringify(root)} + (path.startsWith("/") ? path : "/" + path));
    out.textContent = res.status + " " + res.statusText + "\\n\\n" + JSON.stringify(await res.json(), null, 2);
  } catch (e) { out.textContent = String(e); }
}
</script>
</body>
</html>`;
}
