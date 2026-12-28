// Request router for the us-rn-labor-market public API.
// Pure fetch-style handler: works in Cloudflare Workers and in Node 18+ tests.
import states from "./data/states.json" with { type: "json" };
import metros from "./data/metros.json" with { type: "json" };
import projections from "./data/projections.json" with { type: "json" };
import industries from "./data/industries.json" with { type: "json" };
import occupations from "./data/occupations.json" with { type: "json" };
import meta from "./data/meta.json" with { type: "json" };
import { createLibrary, METRIC_NAMES } from "./core.js";
import { buildOpenApi } from "./openapi.js";
import { docsPage } from "./docs.js";

export const API_VERSION = "1.0.0";
const lib = createLibrary({ states, metros, projections, industries, occupations, meta });
const ETAG = `W/"rn-${meta.dataset_version}-${API_VERSION}"`;
const MAX_LIMIT = 525;
const DEFAULT_METRO_LIMIT = 100;

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, HEAD, OPTIONS",
  "access-control-allow-headers": "*",
  "access-control-max-age": "86400",
};

function baseHeaders(type) {
  return {
    ...CORS,
    "content-type": type,
    "cache-control": "public, max-age=3600, s-maxage=86400",
    "x-content-type-options": "nosniff",
    etag: ETAG,
  };
}

function attribution(origin) {
  return {
    dataset: meta.title,
    dataset_version: meta.dataset_version,
    doi: meta.doi_url,
    license: "CC BY 4.0 (data), public-domain BLS source figures",
    sources: meta.sources.map((s) => s.name),
    checked_on: meta.checked_on,
    docs: `${origin}/`,
  };
}

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: { ...baseHeaders("application/json; charset=utf-8"), ...extra },
  });
}

function ok(data, origin, extraMeta = {}) {
  const count = Array.isArray(data) ? data.length : undefined;
  return json({ data, meta: { ...(count === undefined ? {} : { count }), ...extraMeta, attribution: attribution(origin) } });
}

function error(status, code, message) {
  const headers = status === 400 || status === 404 ? { "cache-control": "public, max-age=300" } : { "cache-control": "no-store" };
  const res = json({ error: { status, code, message } }, status, headers);
  res.headers.delete("etag");
  return res;
}

class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function bool(value, fallback) {
  if (value === null || value === "") return fallback;
  const v = value.toLowerCase();
  if (["true", "1", "yes"].includes(v)) return true;
  if (["false", "0", "no"].includes(v)) return false;
  throw new HttpError(400, "invalid_parameter", "boolean parameters must be true or false");
}

function int(value, name, { min = 0, max = Infinity, fallback } = {}) {
  if (value === null || value === "") return fallback;
  if (!/^\d+$/.test(value)) throw new HttpError(400, "invalid_parameter", `${name} must be a non-negative integer`);
  const n = Number(value);
  if (n < min || n > max) throw new HttpError(400, "invalid_parameter", `${name} must be between ${min} and ${max}`);
  return n;
}

function order(value) {
  const v = value || "desc";
  if (v !== "asc" && v !== "desc") throw new HttpError(400, "invalid_parameter", "order must be asc or desc");
  return v;
}

function metric(value, fallback = "annual_median") {
  const m = value || fallback;
  if (!METRIC_NAMES.includes(m)) {
    throw new HttpError(400, "invalid_parameter", `metric must be one of ${METRIC_NAMES.join(", ")}`);
  }
  return m;
}

const ALLOWED = {
  "/v1/states": ["include_territories", "include_national", "sort", "order"],
  "/v1/metros": ["state", "type", "q", "sort", "order", "limit", "offset"],
  "/v1/projections": ["state", "occupation"],
  "/v1/industries": ["level"],
  "/v1/rankings/states": ["metric", "order", "limit", "include_territories"],
  "/v1/rankings/metros": ["metric", "order", "limit", "state", "type"],
  "/v1/compare": ["states", "metrics"],
  "/v1/wage-position": ["amount", "area", "basis"],
  "/v1/states/:code/projections": ["occupation"],
  "/v1/states/:code/metros": ["type", "sort", "order"],
};

function checkParams(route, params) {
  const allowed = ALLOWED[route] ?? [];
  for (const key of params.keys()) {
    if (key.startsWith("utm_") || key.startsWith("_")) continue; // tracking / cache-busting params
    if (!allowed.includes(key)) {
      throw new HttpError(400, "unknown_parameter", `unknown query parameter: ${key}${allowed.length ? ` (allowed: ${allowed.join(", ")})` : ""}`);
    }
  }
}

function sortRows(rows, params, defaultOrder = "desc") {
  const sort = params.get("sort");
  if (!sort) return rows;
  const m = metric(sort);
  const ranked = new Map(
    wrapLib(() =>
      rows[0] && "primary_state" in rows[0]
        ? lib.rankMetros(m, { order: order(params.get("order") || defaultOrder) })
        : lib.rankStates(m, { order: order(params.get("order") || defaultOrder), includeTerritories: true }),
    ).map((r, i) => [r.code, i]),
  );
  return rows.slice().sort((a, b) => (ranked.get(a.code) ?? Infinity) - (ranked.get(b.code) ?? Infinity));
}

function wrapLib(fn) {
  try {
    return fn();
  } catch (err) {
    if (err instanceof HttpError) throw err;
    if (err && err.code === "NOT_FOUND") throw new HttpError(404, "not_found", err.message);
    if (err && err.code === "BAD_REQUEST") throw new HttpError(400, "invalid_parameter", err.message);
    throw err;
  }
}

function route(url) {
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const p = url.searchParams;
  const origin = url.origin;
  const parts = path.split("/").filter(Boolean).map(decodeURIComponent);

  if (path === "/v1" || path === "/v1/meta") {
    checkParams("/v1/meta", p);
    return ok(
      {
        ...meta,
        api_version: API_VERSION,
        metrics: METRIC_NAMES,
        endpoints: [
          "/v1/meta", "/v1/states", "/v1/states/{code}", "/v1/states/{code}/metros", "/v1/states/{code}/projections",
          "/v1/metros", "/v1/metros/{code}", "/v1/projections", "/v1/occupations", "/v1/occupations/{code}",
          "/v1/industries", "/v1/rankings/states", "/v1/rankings/metros", "/v1/compare", "/v1/wage-position",
        ],
      },
      origin,
    );
  }

  if (path === "/v1/states") {
    checkParams(path, p);
    const rows = lib.listStates({
      includeTerritories: bool(p.get("include_territories"), true),
      includeNational: bool(p.get("include_national"), false),
    });
    return ok(sortRows(rows, p), origin);
  }

  if (parts[0] === "v1" && parts[1] === "states" && parts.length >= 3 && parts.length <= 4) {
    const state = wrapLib(() => lib.getState(parts[2]));
    if (parts.length === 3) {
      checkParams("/v1/states/:code", p);
      return ok(state, origin);
    }
    if (parts[3] === "projections") {
      checkParams("/v1/states/:code/projections", p);
      return ok(wrapLib(() => lib.projections({ state: state.code, occupation: p.get("occupation") || undefined })), origin);
    }
    if (parts[3] === "metros") {
      checkParams("/v1/states/:code/metros", p);
      const rows = wrapLib(() => lib.listMetros({ state: state.code, type: p.get("type") || undefined }));
      return ok(sortRows(rows, p), origin);
    }
  }

  if (path === "/v1/metros") {
    checkParams(path, p);
    const limit = int(p.get("limit"), "limit", { min: 1, max: MAX_LIMIT, fallback: DEFAULT_METRO_LIMIT });
    const offset = int(p.get("offset"), "offset", { min: 0, max: 100000, fallback: 0 });
    const all = sortRows(
      wrapLib(() => lib.listMetros({ state: p.get("state") || undefined, type: p.get("type") || undefined, query: p.get("q") || undefined })),
      p,
    );
    return ok(all.slice(offset, offset + limit), origin, { total: all.length, limit, offset });
  }

  if (parts[0] === "v1" && parts[1] === "metros" && parts.length === 3) {
    checkParams("/v1/metros/:code", p);
    return ok(wrapLib(() => lib.getMetro(parts[2])), origin);
  }

  if (path === "/v1/projections") {
    checkParams(path, p);
    return ok(wrapLib(() => lib.projections({ state: p.get("state") || undefined, occupation: p.get("occupation") || undefined })), origin);
  }

  if (path === "/v1/occupations") {
    checkParams(path, p);
    return ok(lib.occupations(), origin);
  }

  if (parts[0] === "v1" && parts[1] === "occupations" && parts.length === 3) {
    checkParams("/v1/occupations/:code", p);
    return ok(wrapLib(() => lib.getOccupation(parts[2])), origin);
  }

  if (path === "/v1/industries") {
    checkParams(path, p);
    return ok(wrapLib(() => lib.industries({ level: p.get("level") || undefined })), origin);
  }

  if (path === "/v1/rankings/states") {
    checkParams(path, p);
    const m = metric(p.get("metric"));
    const rows = wrapLib(() =>
      lib.rankStates(m, {
        order: order(p.get("order")),
        limit: int(p.get("limit"), "limit", { min: 1, max: 60 }),
        includeTerritories: bool(p.get("include_territories"), false),
      }),
    );
    return ok(rows, origin, { metric: m });
  }

  if (path === "/v1/rankings/metros") {
    checkParams(path, p);
    const m = metric(p.get("metric"));
    const rows = wrapLib(() =>
      lib.rankMetros(m, {
        order: order(p.get("order")),
        limit: int(p.get("limit"), "limit", { min: 1, max: MAX_LIMIT, fallback: 25 }),
        state: p.get("state") || undefined,
        type: p.get("type") || undefined,
      }),
    );
    return ok(rows, origin, { metric: m });
  }

  if (path === "/v1/compare") {
    checkParams(path, p);
    const list = (p.get("states") || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (list.length < 2 || list.length > 10) throw new HttpError(400, "invalid_parameter", "states must list 2 to 10 comma-separated states, e.g. states=CA,TX,NY");
    const metrics = p.get("metrics") ? p.get("metrics").split(",").map((s) => metric(s.trim())) : undefined;
    return ok(wrapLib(() => lib.compare(list, { metrics })), origin);
  }

  if (path === "/v1/wage-position") {
    checkParams(path, p);
    const raw = p.get("amount");
    if (!raw || !/^\d+(\.\d+)?$/.test(raw)) throw new HttpError(400, "invalid_parameter", "amount is required, e.g. amount=95000 (annual USD) or amount=45.5 (hourly USD)");
    const basis = p.get("basis") || undefined;
    return ok(wrapLib(() => lib.wagePosition(Number(raw), p.get("area") || "US", { basis })), origin);
  }

  return null;
}

function apiCatalog(origin) {
  // RFC 9727 api-catalog (linkset+json)
  return {
    linkset: [
      {
        anchor: `${origin}/v1`,
        "service-desc": [{ href: `${origin}/openapi.json`, type: "application/vnd.oai.openapi+json" }],
        "service-doc": [{ href: `${origin}/`, type: "text/html" }],
        "service-meta": [{ href: `${origin}/v1/meta`, type: "application/json" }],
        status: [{ href: `${origin}/health`, type: "application/json" }],
      },
    ],
  };
}

function apisJson(origin) {
  return {
    name: "US RN Labor Market",
    description: "Free, keyless JSON API for US registered nurse wages, employment and job outlook by state and metro area (BLS OEWS May 2025, 2024-34 projections).",
    url: `${origin}/apis.json`,
    created: "2026-11-29",
    modified: "2026-11-29",
    specificationVersion: "0.19",
    tags: ["healthcare", "nursing", "labor market", "wages", "open data", "BLS"],
    apis: [
      {
        name: "US RN Labor Market",
        description: "RN wages, employment and projections by US state and metro area.",
        humanURL: `${origin}/`,
        baseURL: `${origin}/v1`,
        tags: ["nursing", "salary", "BLS", "OEWS"],
        properties: [
          { type: "OpenAPI", url: `${origin}/openapi.json` },
          { type: "Documentation", url: `${origin}/` },
        ],
      },
    ],
    maintainers: [{ FN: "Roundly", email: "data@roundlyhq.com", url: "https://roundlyhq.com/" }],
  };
}

function publicOrigin(url) {
  // Behind Cloudflare the public scheme is always https; keep http only for local dev.
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]";
  return local ? url.origin : `https://${url.host}`;
}

// The API lives on a path of the main site: https://roundlyhq.com/data/api/...
export const BASE_PATH = "/data/api";

export async function handle(request) {
  const raw = new URL(request.url);
  const origin = publicOrigin(raw);
  if (raw.pathname === BASE_PATH) {
    return new Response(null, { status: 301, headers: { ...CORS, location: `${origin}${BASE_PATH}/${raw.search}` } });
  }
  const inBase = raw.pathname.startsWith(`${BASE_PATH}/`);
  // Route-relative view of the request: pathname without the base path, origin = API root.
  const url = {
    pathname: inBase ? raw.pathname.slice(BASE_PATH.length) : `/__outside__${raw.pathname}`,
    searchParams: raw.searchParams,
    origin: `${origin}${BASE_PATH}`,
    fullPath: raw.pathname,
  };
  const method = request.method.toUpperCase();

  if (method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (method !== "GET" && method !== "HEAD") {
    return error(405, "method_not_allowed", "only GET, HEAD and OPTIONS are supported");
  }

  let res;
  try {
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (path === "/" || path === "/docs") {
      res = new Response(docsPage(url.origin, meta), { headers: baseHeaders("text/html; charset=utf-8") });
    } else if (path === "/openapi.json") {
      res = json(buildOpenApi(url.origin));
    } else if (path === "/health") {
      res = json({ status: "ok", api_version: API_VERSION, dataset_version: meta.dataset_version }, 200, { "cache-control": "no-store" });
    } else if (path === "/.well-known/api-catalog") {
      res = new Response(JSON.stringify(apiCatalog(url.origin), null, 2), {
        headers: { ...baseHeaders('application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"') },
      });
    } else if (path === "/apis.json") {
      res = json(apisJson(url.origin));
    } else {
      res = route(url);
    }
    if (!res) res = error(404, "not_found", `no route for ${url.fullPath}; see ${url.origin}/ for the endpoint list`);
  } catch (err) {
    if (err instanceof HttpError) res = error(err.status, err.code, err.message);
    else {
      console.error(err);
      res = error(500, "internal_error", "unexpected error");
    }
  }

  const inm = request.headers.get("if-none-match");
  if (res.status === 200 && inm && inm.split(",").map((t) => t.trim()).includes(ETAG)) {
    return new Response(null, { status: 304, headers: res.headers });
  }
  if (method === "HEAD") return new Response(null, { status: res.status, headers: res.headers });
  return res;
}
