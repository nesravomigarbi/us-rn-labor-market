import test from "node:test";
import assert from "node:assert/strict";
import { handle } from "../src/app.js";

const BASE = "https://roundlyhq.com/data/api";
async function get(path, init) {
  const res = await handle(new Request(BASE + path, init));
  const type = res.headers.get("content-type") || "";
  const body = res.status === 204 || res.status === 304 || init?.method === "HEAD" ? null : type.includes("json") ? await res.json() : await res.text();
  return { res, body };
}

test("CORS and caching headers on every JSON response", async () => {
  const { res, body } = await get("/v1/states/CA");
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("access-control-allow-origin"), "*");
  assert.match(res.headers.get("cache-control"), /public/);
  assert.ok(res.headers.get("etag"));
  assert.equal(body.data.wages.annual.median, 140270);
  assert.equal(body.meta.attribution.doi, "https://doi.org/10.5281/zenodo.24524984");
});

test("preflight", async () => {
  const { res } = await get("/v1/states", { method: "OPTIONS", headers: { origin: "https://example.com", "access-control-request-method": "GET" } });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get("access-control-allow-origin"), "*");
  assert.match(res.headers.get("access-control-allow-methods"), /GET/);
});

test("conditional GET returns 304", async () => {
  const first = await get("/v1/meta");
  const { res } = await get("/v1/meta", { headers: { "if-none-match": first.res.headers.get("etag") } });
  assert.equal(res.status, 304);
});

test("HEAD and method checks", async () => {
  assert.equal((await get("/v1/states", { method: "HEAD" })).res.status, 200);
  const { res, body } = await get("/v1/states", { method: "POST" });
  assert.equal(res.status, 405);
  assert.equal(body.error.code, "method_not_allowed");
});

test("states list, filters and sorting", async () => {
  assert.equal((await get("/v1/states")).body.data.length, 54);
  assert.equal((await get("/v1/states?include_territories=false")).body.data.length, 51);
  assert.equal((await get("/v1/states?include_national=true")).body.data.length, 55);
  const sorted = (await get("/v1/states?sort=annual_median&order=desc")).body.data;
  assert.equal(sorted[0].code, "CA");
  assert.equal((await get("/v1/states/california")).body.data.code, "CA");
  assert.equal((await get("/v1/states/06")).body.data.code, "CA");
  assert.equal((await get("/v1/states/US")).body.data.employment, 3379720);
});

test("state sub-resources", async () => {
  const metros = (await get("/v1/states/WV/metros")).body.data.map((m) => m.code);
  assert.ok(metros.includes("47900"));
  const proj = (await get("/v1/states/FL/projections?occupation=RN")).body.data;
  assert.equal(proj.length, 1);
  assert.equal(proj[0].occupation_code, "29-1141");
});

test("metros pagination and lookup", async () => {
  const page = (await get("/v1/metros?limit=10&offset=5")).body;
  assert.equal(page.data.length, 10);
  assert.equal(page.meta.total, 525);
  assert.equal(page.meta.offset, 5);
  assert.equal((await get("/v1/metros")).body.data.length, 100);
  assert.equal((await get("/v1/metros?limit=525")).body.data.length, 525);
  assert.equal((await get("/v1/metros/41940")).body.data.wages.annual.median, 216740);
  assert.equal((await get("/v1/metros?q=houston")).body.data[0].primary_state, "TX");
  assert.equal((await get("/v1/metros?type=nonmetropolitan&limit=525")).body.data.length, 137);
  assert.equal((await get("/v1/metros?sort=annual_median&limit=1")).body.data[0].code, "41940");
});

test("projections, occupations, industries", async () => {
  assert.equal((await get("/v1/projections")).body.data.length, 303);
  assert.equal((await get("/v1/projections?occupation=NP")).body.data.length, 54);
  assert.equal((await get("/v1/occupations")).body.data.length, 6);
  assert.equal((await get("/v1/occupations/CRNA")).body.data.code, "29-1151");
  assert.equal((await get("/v1/industries?level=sector")).body.data.length, 16);
});

test("rankings, compare, wage-position", async () => {
  const top = (await get("/v1/rankings/states?metric=annual_median&limit=3")).body;
  assert.deepEqual(top.data.map((r) => r.code), ["CA", "HI", "OR"]);
  assert.equal(top.meta.metric, "annual_median");
  assert.equal((await get("/v1/rankings/metros?state=CA&limit=1")).body.data[0].code, "41940");
  const cmp = (await get("/v1/compare?states=CA,TX,NY")).body.data;
  assert.deepEqual(cmp.rows.map((r) => r.annual_median_vs_us_pct), [43.8, -1.6, 12.2]);
  const pos = (await get("/v1/wage-position?amount=95000&area=TX")).body.data;
  assert.equal(pos.percentile_estimate, 48.6);
});

test("errors are JSON with proper status", async () => {
  const cases = [
    ["/v1/states/XX", 404, "not_found"],
    ["/v1/metros/00000", 404, "not_found"],
    ["/v1/occupations/doctor", 404, "not_found"],
    ["/v1/nothing", 404, "not_found"],
    ["/v1/states?foo=bar", 400, "unknown_parameter"],
    ["/v1/rankings/states?metric=happiness", 400, "invalid_parameter"],
    ["/v1/metros?limit=0", 400, "invalid_parameter"],
    ["/v1/metros?limit=abc", 400, "invalid_parameter"],
    ["/v1/compare?states=CA", 400, "invalid_parameter"],
    ["/v1/wage-position", 400, "invalid_parameter"],
    ["/v1/rankings/metros?metric=openings_per_100", 400, "invalid_parameter"],
    ["/v1/metros?sort=projected_change_pct", 400, "invalid_parameter"],
    ["/v1/states/TX/metros?sort=avg_annual_openings", 400, "invalid_parameter"],
    ["/v1/states?include_territories=maybe", 400, "invalid_parameter"],
  ];
  for (const [path, status, code] of cases) {
    const { res, body } = await get(path);
    assert.equal(res.status, status, path);
    assert.equal(body.error.code, code, path);
    assert.equal(res.headers.get("access-control-allow-origin"), "*", path);
    assert.equal(res.headers.get("etag"), null, path);
  }
});

test("tracking params are ignored", async () => {
  assert.equal((await get("/v1/states/CA?utm_source=publicapis&_=123")).res.status, 200);
});

test("docs, openapi and discovery files", async () => {
  const docs = await get("/");
  assert.equal(docs.res.status, 200);
  assert.match(docs.body, /US RN Labor Market API/);
  assert.equal((docs.body.match(/roundlyhq\.com\//g) || []).filter((m) => m).length >= 1, true);
  const spec = (await get("/openapi.json")).body;
  assert.equal(spec.openapi, "3.1.0");
  assert.ok(spec.paths["/v1/states/{code}"]);
  const cat = await get("/.well-known/api-catalog");
  assert.match(cat.res.headers.get("content-type"), /linkset\+json/);
  assert.equal((await get("/apis.json")).body.apis.length, 1);
  assert.equal((await get("/health")).body.status, "ok");
});

test("base path handling", async () => {
  const bare = await handle(new Request("https://roundlyhq.com/data/api"));
  assert.equal(bare.status, 301);
  assert.equal(bare.headers.get("location"), "https://roundlyhq.com/data/api/");
  const outside = await handle(new Request("https://roundlyhq.com/v1/states"));
  assert.equal(outside.status, 404);
  const docs = await (await handle(new Request("https://roundlyhq.com/data/api/"))).text();
  assert.match(docs, /href="\/data\/api\/v1\/states\/CA"/);
  assert.match(docs, /<link rel="canonical" href="https:\/\/roundlyhq.com\/data\/api\/">/);
  const spec = await (await handle(new Request("https://roundlyhq.com/data/api/openapi.json"))).json();
  assert.equal(spec.servers[0].url, "https://roundlyhq.com/data/api");
  const apis = await (await handle(new Request("https://roundlyhq.com/data/api/apis.json"))).json();
  assert.equal(apis.apis[0].baseURL, "https://roundlyhq.com/data/api/v1");
  const meta = await (await handle(new Request("https://roundlyhq.com/data/api/v1/meta"))).json();
  assert.equal(meta.meta.attribution.docs, "https://roundlyhq.com/data/api/");
});
