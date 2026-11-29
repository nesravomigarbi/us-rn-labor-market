"use strict";
// GENERATED from core.js by scripts/gen-cjs.mjs. Do not edit.
// Core query logic for us-rn-labor-market. Pure functions over the bundled
// JSON; no I/O, so the same file runs in Node, browsers and Cloudflare Workers.

const METRICS = {
  annual_median: (r) => r.wages?.annual?.median ?? null,
  annual_mean: (r) => r.wages?.annual?.mean ?? null,
  annual_p10: (r) => r.wages?.annual?.p10 ?? null,
  annual_p25: (r) => r.wages?.annual?.p25 ?? null,
  annual_p75: (r) => r.wages?.annual?.p75 ?? null,
  annual_p90: (r) => r.wages?.annual?.p90 ?? null,
  hourly_median: (r) => r.wages?.hourly?.median ?? null,
  hourly_mean: (r) => r.wages?.hourly?.mean ?? null,
  employment: (r) => r.employment ?? null,
  jobs_per_1000: (r) => r.jobs_per_1000 ?? null,
  location_quotient: (r) => r.location_quotient ?? null,
  rn_to_all_occupations_median_ratio: (r) => r.rn_to_all_occupations_median_ratio ?? null,
  projected_change_pct: (r) => r.projections_2024_2034?.employment_change_pct ?? null,
  avg_annual_openings: (r) => r.projections_2024_2034?.avg_annual_openings ?? null,
  openings_per_100: (r) => r.projections_2024_2034?.annual_openings_per_100_employed ?? null,
};

const STATE_ONLY_METRICS = new Set([
  "rn_to_all_occupations_median_ratio",
  "projected_change_pct",
  "avg_annual_openings",
  "openings_per_100",
]);

const METRIC_NAMES = Object.freeze(Object.keys(METRICS));

const NATIONAL_ALIASES = new Set(["us", "usa", "u.s.", "u.s.a.", "united states", "national", "00", "0", "99"]);

function fold(value) {
  return String(value)
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/g, " ");
}

function clone(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function lookupError(kind, value, hint) {
  const err = new Error(`unknown ${kind}: ${value}${hint ? ` (${hint})` : ""}`);
  err.code = "NOT_FOUND";
  return err;
}

function argError(message) {
  const err = new Error(message);
  err.code = "BAD_REQUEST";
  return err;
}

function checkMetric(metric) {
  if (!Object.prototype.hasOwnProperty.call(METRICS, metric)) {
    throw argError(`unknown metric: ${metric} (use one of ${METRIC_NAMES.join(", ")})`);
  }
  return METRICS[metric];
}

function checkOrder(order) {
  if (order !== "asc" && order !== "desc") {
    throw argError("order must be 'asc' or 'desc'");
  }
}

function checkLimit(limit) {
  if (limit === undefined || limit === null) return undefined;
  const n = Number(limit);
  if (!Number.isInteger(n) || n < 1) throw argError("limit must be a positive integer");
  return n;
}

function rankBy(rows, getter, order, limit) {
  checkOrder(order);
  const scored = rows
    .map((row) => ({ row, value: getter(row) }))
    .filter((item) => item.value !== null && item.value !== undefined);
  scored.sort((a, b) => (order === "desc" ? b.value - a.value : a.value - b.value));
  const out = [];
  let rank = 0;
  let prev;
  scored.forEach((item, i) => {
    if (i === 0 || item.value !== prev) rank = i + 1;
    prev = item.value;
    out.push({ rank, code: item.row.code, name: item.row.name, value: item.value });
  });
  return limit ? out.slice(0, limit) : out;
}

/**
 * Estimate where an annual (or hourly) wage falls in an area's distribution
 * by linear interpolation between the published percentiles.
 */
function wagePositionFor(record, amount, basis) {
  const w = record.wages?.[basis];
  if (!w || w.median == null) {
    throw argError(`no ${basis} wage distribution published for ${record.name}`);
  }
  const points = [
    [10, w.p10],
    [25, w.p25],
    [50, w.median],
    [75, w.p75],
    [90, w.p90],
  ].filter(([, v]) => v != null);
  let percentile;
  let band;
  if (amount < points[0][1]) {
    percentile = null;
    band = `below p${points[0][0]}`;
  } else if (amount > points[points.length - 1][1]) {
    percentile = null;
    band = `above p${points[points.length - 1][0]}`;
  } else {
    for (let i = 0; i < points.length - 1; i += 1) {
      const [p0, v0] = points[i];
      const [p1, v1] = points[i + 1];
      if (amount >= v0 && amount <= v1) {
        percentile = v1 === v0 ? p0 : Math.round((p0 + ((amount - v0) / (v1 - v0)) * (p1 - p0)) * 10) / 10;
        band = `p${p0}-p${p1}`;
        break;
      }
    }
  }
  return {
    area_code: record.code,
    area_name: record.name,
    basis,
    amount,
    median: w.median,
    vs_median_pct: Math.round(((amount - w.median) / w.median) * 1000) / 10,
    percentile_estimate: percentile,
    band,
    method: "linear interpolation between published OEWS percentiles (p10, p25, median, p75, p90)",
  };
}

function createLibrary(data) {
  const { states, metros, projections: projectionRows, industries: industryRows, occupations: occupationRows, meta } = data;

  const stateByCode = new Map(states.map((s) => [s.code, s]));
  const stateByKey = new Map();
  for (const s of states) {
    stateByKey.set(fold(s.code), s.code);
    stateByKey.set(fold(s.name), s.code);
    stateByKey.set(s.fips, s.code);
    stateByKey.set(String(Number(s.fips)), s.code);
  }
  const metroByCode = new Map(metros.map((m) => [m.code, m]));
  const metroByName = new Map(metros.map((m) => [fold(m.name), m]));
  const occByKey = new Map();
  for (const o of occupationRows) {
    occByKey.set(fold(o.code), o.code);
    occByKey.set(fold(o.title), o.code);
    occByKey.set(fold(o.code.replace("-", "")), o.code);
    for (const alias of o.aliases) occByKey.set(fold(alias), o.code);
  }

  function normalizeState(input) {
    if (input === undefined || input === null || String(input).trim() === "") {
      throw argError("state is required (postal code, FIPS code or name)");
    }
    const key = fold(input);
    if (NATIONAL_ALIASES.has(key)) return "US";
    const code = stateByKey.get(key) ?? stateByKey.get(key.replace(/\./g, ""));
    if (!code) throw lookupError("state", input, "use a postal code like CA, a FIPS code like 06, or a name");
    return code;
  }

  function normalizeOccupation(input) {
    if (input === undefined || input === null || String(input).trim() === "") {
      throw argError("occupation is required (SOC code like 29-1141 or alias like RN, NP, CRNA, CNM, LPN, CNA)");
    }
    const code = occByKey.get(fold(input));
    if (!code) throw lookupError("occupation", input, "use a SOC code like 29-1141 or RN, NP, CRNA, CNM, LPN, CNA");
    return code;
  }

  function listStates(options = {}) {
    const { includeTerritories = true, includeNational = false } = options;
    return states
      .filter((s) => (s.type === "national" ? includeNational : true))
      .filter((s) => (s.type === "territory" ? includeTerritories : true))
      .map(clone);
  }

  function getState(input) {
    return clone(stateByCode.get(normalizeState(input)));
  }

  function national() {
    return clone(stateByCode.get("US"));
  }

  function listMetros(options = {}) {
    const { state, type, query } = options;
    let rows = metros;
    if (state !== undefined && state !== null && state !== "") {
      const code = normalizeState(state);
      if (code !== "US") rows = rows.filter((m) => m.states.includes(code));
    }
    if (type !== undefined && type !== null && type !== "") {
      if (type !== "metropolitan" && type !== "nonmetropolitan") {
        throw argError("type must be 'metropolitan' or 'nonmetropolitan'");
      }
      rows = rows.filter((m) => m.type === type);
    }
    if (query !== undefined && query !== null && String(query).trim() !== "") {
      const q = fold(query);
      rows = rows.filter((m) => fold(m.name).includes(q));
    }
    return rows.map(clone);
  }

  function searchMetros(query, options = {}) {
    if (query === undefined || query === null || String(query).trim() === "") {
      throw argError("query is required");
    }
    const limit = checkLimit(options.limit);
    const rows = listMetros({ ...options, query });
    return limit ? rows.slice(0, limit) : rows;
  }

  function getMetro(input) {
    if (input === undefined || input === null || String(input).trim() === "") {
      throw argError("metro is required (OEWS area code like 41940 or exact area name)");
    }
    const m = metroByCode.get(String(input).trim()) ?? metroByName.get(fold(input));
    if (!m) throw lookupError("metro area", input, "use an OEWS area code like 41940 or an exact name like 'San Jose-Sunnyvale-Santa Clara, CA'");
    return clone(m);
  }

  function projections(options = {}) {
    let rows = projectionRows;
    if (options.state !== undefined && options.state !== null && options.state !== "") {
      const code = normalizeState(options.state);
      rows = rows.filter((p) => p.state_code === code);
    }
    if (options.occupation !== undefined && options.occupation !== null && options.occupation !== "") {
      const occ = normalizeOccupation(options.occupation);
      rows = rows.filter((p) => p.occupation_code === occ);
    }
    return rows.map(clone);
  }

  function occupations() {
    return occupationRows.map(clone);
  }

  function getOccupation(input) {
    const code = normalizeOccupation(input);
    return clone(occupationRows.find((o) => o.code === code));
  }

  function industries(options = {}) {
    const { level } = options;
    if (level !== undefined && level !== null && level !== "" && level !== "sector" && level !== "4-digit") {
      throw argError("level must be 'sector' or '4-digit'");
    }
    return industryRows.filter((i) => !level || i.level === level).map(clone);
  }

  function rankStates(metric = "annual_median", options = {}) {
    const getter = checkMetric(metric);
    const { order = "desc", includeTerritories = false } = options;
    const limit = checkLimit(options.limit);
    const rows = states.filter((s) => s.type === "state" || (includeTerritories && s.type === "territory"));
    return rankBy(rows, getter, order, limit).map((r) => ({ ...r, metric }));
  }

  function rankMetros(metric = "annual_median", options = {}) {
    const getter = checkMetric(metric);
    if (STATE_ONLY_METRICS.has(metric)) throw argError(`metric ${metric} is only published for states`);
    const { order = "desc", state, type } = options;
    const limit = checkLimit(options.limit);
    const rows = listMetros({ state, type });
    return rankBy(rows, getter, order, limit).map((r) => ({ ...r, metric }));
  }

  function compare(inputs, options = {}) {
    if (!Array.isArray(inputs) || inputs.length < 2) {
      throw argError("compare needs an array of at least two states");
    }
    const metrics = options.metrics ?? ["annual_median", "hourly_median", "employment", "jobs_per_1000", "projected_change_pct", "openings_per_100"];
    const getters = metrics.map((m) => [m, checkMetric(m)]);
    const us = stateByCode.get("US");
    const usMedian = METRICS.annual_median(us);
    const rows = inputs.map((input) => {
      const s = stateByCode.get(normalizeState(input));
      const values = Object.fromEntries(getters.map(([m, g]) => [m, g(s)]));
      const med = METRICS.annual_median(s);
      return {
        code: s.code,
        name: s.name,
        values,
        annual_median_vs_us_pct: med == null ? null : Math.round(((med - usMedian) / usMedian) * 1000) / 10,
      };
    });
    const leaders = Object.fromEntries(
      metrics.map((m) => {
        const withValue = rows.filter((r) => r.values[m] != null);
        if (withValue.length === 0) return [m, null];
        return [m, withValue.reduce((a, b) => (b.values[m] > a.values[m] ? b : a)).code];
      }),
    );
    return { metrics: metrics.slice(), rows, highest: leaders };
  }

  function wagePosition(amount, area = "US", options = {}) {
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) throw argError("amount must be a positive number");
    const basis = options.basis ?? (value < 1000 ? "hourly" : "annual");
    if (basis !== "annual" && basis !== "hourly") throw argError("basis must be 'annual' or 'hourly'");
    let record;
    const asString = String(area).trim();
    if (/^\d{5,7}$/.test(asString) && metroByCode.has(asString)) record = metroByCode.get(asString);
    else {
      try {
        record = stateByCode.get(normalizeState(area));
      } catch (err) {
        record = metroByName.get(fold(area));
        if (!record) throw err;
      }
    }
    return wagePositionFor(record, value, basis);
  }

  const dataset = Object.freeze(clone(meta));

  return {
    METRIC_NAMES,
    dataset,
    normalizeState,
    normalizeOccupation,
    listStates,
    getState,
    national,
    listMetros,
    searchMetros,
    getMetro,
    projections,
    occupations,
    getOccupation,
    industries,
    rankStates,
    rankMetros,
    compare,
    wagePosition,
  };
}


module.exports = { createLibrary, METRIC_NAMES };
