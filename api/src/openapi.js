// OpenAPI 3.1 description of the us-rn-labor-market API.
import { METRIC_NAMES } from "./core.js";

const nullableNumber = { type: ["number", "null"] };
const nullableInteger = { type: ["integer", "null"] };

const WageDistribution = {
  type: "object",
  properties: {
    mean: nullableNumber, p10: nullableNumber, p25: nullableNumber,
    median: nullableNumber, p75: nullableNumber, p90: nullableNumber,
  },
  required: ["mean", "p10", "p25", "median", "p75", "p90"],
};

const schemas = {
  WageDistribution,
  Wages: {
    type: "object",
    description: "Hourly and annual wage distribution in USD (BLS OEWS May 2025).",
    properties: {
      hourly: { $ref: "#/components/schemas/WageDistribution" },
      annual: { $ref: "#/components/schemas/WageDistribution" },
      mean_rse_pct: nullableNumber,
    },
    required: ["hourly", "annual", "mean_rse_pct"],
  },
  StateProjection: {
    type: ["object", "null"],
    properties: {
      employment_2024: nullableInteger, employment_2034: nullableInteger, employment_change: nullableInteger,
      employment_change_pct: nullableNumber, avg_annual_openings: nullableInteger,
      annual_openings_per_100_employed: nullableNumber,
    },
  },
  State: {
    type: "object",
    properties: {
      code: { type: "string", examples: ["CA"] },
      fips: { type: "string", examples: ["06"] },
      name: { type: "string", examples: ["California"] },
      type: { type: "string", enum: ["national", "state", "territory"] },
      employment: nullableInteger,
      employment_rse_pct: nullableNumber,
      jobs_per_1000: nullableNumber,
      location_quotient: nullableNumber,
      wages: { $ref: "#/components/schemas/Wages" },
      all_occupations_median: { type: "object", properties: { annual: nullableNumber, hourly: nullableNumber } },
      rn_to_all_occupations_median_ratio: nullableNumber,
      projections_2024_2034: { $ref: "#/components/schemas/StateProjection" },
      flags: { type: "array", items: { type: "string", enum: ["wage_not_available", "employment_not_available"] } },
    },
    required: ["code", "fips", "name", "type", "wages", "flags"],
  },
  Metro: {
    type: "object",
    properties: {
      code: { type: "string", description: "OEWS area code (CBSA code for metros)", examples: ["41940"] },
      name: { type: "string", examples: ["San Jose-Sunnyvale-Santa Clara, CA"] },
      type: { type: "string", enum: ["metropolitan", "nonmetropolitan"] },
      primary_state: { type: "string" },
      states: { type: "array", items: { type: "string" } },
      employment: nullableInteger,
      employment_rse_pct: nullableNumber,
      jobs_per_1000: nullableNumber,
      location_quotient: nullableNumber,
      wages: { $ref: "#/components/schemas/Wages" },
      flags: { type: "array", items: { type: "string" } },
    },
    required: ["code", "name", "type", "primary_state", "states", "wages", "flags"],
  },
  Projection: {
    type: "object",
    properties: {
      state_code: { type: "string" }, state_fips: { type: "string" }, state_name: { type: "string" },
      occupation_code: { type: "string", examples: ["29-1141"] }, occupation_title: { type: "string" },
      base_year: { type: "integer" }, projected_year: { type: "integer" },
      employment_base: nullableInteger, employment_projected: nullableInteger, employment_change: nullableInteger,
      employment_change_pct: nullableNumber, avg_annual_openings: nullableInteger,
      annual_openings_per_100_employed: nullableNumber, state_lmi_url: { type: ["string", "null"] },
    },
  },
  Occupation: {
    type: "object",
    properties: {
      code: { type: "string" }, title: { type: "string" }, aliases: { type: "array", items: { type: "string" } },
      oews_may2025: { type: "object", additionalProperties: nullableNumber },
      projections_2025_2035: { type: "object" },
    },
  },
  Industry: {
    type: "object",
    properties: {
      naics: { type: "string" }, title: { type: "string" }, level: { type: "string", enum: ["sector", "4-digit"] },
      employment: nullableInteger, employment_rse_pct: nullableNumber,
      wages: { $ref: "#/components/schemas/Wages" },
      pct_of_industry_employment: nullableNumber, pct_establishments_reporting: nullableNumber,
      share_of_all_rn_employment_pct: nullableNumber, flags: { type: "array", items: { type: "string" } },
    },
  },
  RankedRow: {
    type: "object",
    properties: {
      rank: { type: "integer" }, code: { type: "string" }, name: { type: "string" },
      value: { type: "number" }, metric: { type: "string" },
    },
  },
  Compare: {
    type: "object",
    properties: {
      metrics: { type: "array", items: { type: "string" } },
      rows: {
        type: "array",
        items: {
          type: "object",
          properties: {
            code: { type: "string" }, name: { type: "string" },
            values: { type: "object", additionalProperties: nullableNumber },
            annual_median_vs_us_pct: nullableNumber,
          },
        },
      },
      highest: { type: "object", additionalProperties: { type: ["string", "null"] } },
    },
  },
  WagePosition: {
    type: "object",
    properties: {
      area_code: { type: "string" }, area_name: { type: "string" }, basis: { type: "string", enum: ["annual", "hourly"] },
      amount: { type: "number" }, median: { type: "number" }, vs_median_pct: { type: "number" },
      percentile_estimate: nullableNumber, band: { type: "string" }, method: { type: "string" },
    },
  },
  Attribution: {
    type: "object",
    properties: {
      dataset: { type: "string" }, dataset_version: { type: "string" }, doi: { type: "string", format: "uri" },
      license: { type: "string" }, sources: { type: "array", items: { type: "string" } },
      checked_on: { type: "string", format: "date" }, docs: { type: "string", format: "uri" },
    },
  },
  Meta: {
    type: "object",
    properties: {
      count: { type: "integer" }, total: { type: "integer" }, limit: { type: "integer" }, offset: { type: "integer" },
      metric: { type: "string" }, attribution: { $ref: "#/components/schemas/Attribution" },
    },
    required: ["attribution"],
  },
  Error: {
    type: "object",
    properties: {
      error: {
        type: "object",
        properties: { status: { type: "integer" }, code: { type: "string" }, message: { type: "string" } },
        required: ["status", "code", "message"],
      },
    },
    required: ["error"],
  },
};

function envelope(dataSchema) {
  return {
    description: "OK",
    headers: {
      "Access-Control-Allow-Origin": { schema: { type: "string", const: "*" } },
      ETag: { schema: { type: "string" } },
    },
    content: {
      "application/json": {
        schema: {
          type: "object",
          properties: { data: dataSchema, meta: { $ref: "#/components/schemas/Meta" } },
          required: ["data", "meta"],
        },
      },
    },
  };
}
const list = (name) => envelope({ type: "array", items: { $ref: `#/components/schemas/${name}` } });
const one = (name) => envelope({ $ref: `#/components/schemas/${name}` });
const errors = {
  400: { $ref: "#/components/responses/BadRequest" },
  404: { $ref: "#/components/responses/NotFound" },
};

const q = (name, description, schema = { type: "string" }, extra = {}) => ({ name, in: "query", required: false, description, schema, ...extra });
const metricParam = (name = "metric") => q(name, "Metric to rank or sort by.", { type: "string", enum: METRIC_NAMES, default: "annual_median" });
const orderParam = q("order", "Sort order.", { type: "string", enum: ["asc", "desc"], default: "desc" });
const stateFilter = q("state", "Filter by state: postal code (CA), FIPS (06) or name.", { type: "string" }, { example: "TX" });
const occParam = q("occupation", "SOC code (29-1141) or alias: RN, NP, CRNA, CNM, LPN, CNA.", { type: "string" }, { example: "RN" });
const typeParam = q("type", "Area type.", { type: "string", enum: ["metropolitan", "nonmetropolitan"] });
const codePath = (description, example) => ({ name: "code", in: "path", required: true, description, schema: { type: "string" }, example });

export function buildOpenApi(origin = "https://roundlyhq.com/data/api") {
  const spec = {
    openapi: "3.1.0",
    info: {
      title: "US RN Labor Market API",
      version: "1.0.0",
      summary: "Registered nurse wages, employment and job outlook by US state and metro area.",
      description:
        "Free, keyless, read-only JSON API serving official U.S. registered nurse (RN, SOC 29-1141) labor market data: " +
        "BLS OEWS May 2025 wages and employment for the U.S., 50 states, DC, 3 territories and 525 metro and nonmetro areas; " +
        "Projections Central 2024-2034 state projections for six nursing occupations; BLS Employment Projections 2025-2035; " +
        "RN employment by industry. CORS is enabled for every origin. Data is CC BY 4.0 " +
        "(dataset DOI 10.5281/zenodo.24524984); BLS source figures are in the public domain.",
      contact: { name: "Roundly", email: "data@roundlyhq.com", url: "https://roundlyhq.com/" },
      license: { name: "CC BY 4.0 (data); MIT (code)", identifier: "CC-BY-4.0" },
    },
    externalDocs: { description: "Dataset on Zenodo", url: "https://doi.org/10.5281/zenodo.24524984" },
    servers: [{ url: origin }],
    security: [],
    tags: [
      { name: "States", description: "RN employment, wages and 2024-34 projections for the U.S., states, DC and territories." },
      { name: "Metros", description: "RN employment and wages for 388 metropolitan and 137 nonmetropolitan areas." },
      { name: "Projections", description: "Projections Central 2024-2034 state projections for six nursing occupations." },
      { name: "Occupations", description: "National OEWS wages and BLS 2025-2035 outlook for nursing occupations." },
      { name: "Industries", description: "National RN employment and wages by NAICS industry." },
      { name: "Analysis", description: "Rankings, comparisons and wage position estimates." },
      { name: "Meta", description: "Dataset version, sources, citation and counts." },
    ],
    paths: {
      "/v1/meta": {
        get: { tags: ["Meta"], operationId: "getMeta", summary: "Dataset metadata, sources, citation and counts", responses: { 200: envelope({ type: "object" }) } },
      },
      "/v1/states": {
        get: {
          tags: ["States"], operationId: "listStates", summary: "RN wages, employment and projections for every state",
          parameters: [
            q("include_territories", "Include Guam, Puerto Rico and the U.S. Virgin Islands.", { type: "boolean", default: true }),
            q("include_national", "Include the U.S. national row.", { type: "boolean", default: false }),
            metricParam("sort"), orderParam,
          ],
          responses: { 200: list("State"), 400: errors[400] },
        },
      },
      "/v1/states/{code}": {
        get: {
          tags: ["States"], operationId: "getState", summary: "One state (or US) by postal code, FIPS or name",
          parameters: [codePath("Postal code (CA), FIPS (06), name (California) or US.", "CA")],
          responses: { 200: one("State"), 404: errors[404] },
        },
      },
      "/v1/states/{code}/metros": {
        get: {
          tags: ["Metros"], operationId: "listStateMetros", summary: "Metro and nonmetro areas in a state (including cross-state metros)",
          parameters: [codePath("State code, FIPS or name.", "TX"), typeParam, metricParam("sort"), orderParam],
          responses: { 200: list("Metro"), 400: errors[400], 404: errors[404] },
        },
      },
      "/v1/states/{code}/projections": {
        get: {
          tags: ["Projections"], operationId: "listStateProjections", summary: "2024-2034 projections for nursing occupations in a state",
          parameters: [codePath("State code, FIPS or name.", "FL"), occParam],
          responses: { 200: list("Projection"), 404: errors[404] },
        },
      },
      "/v1/metros": {
        get: {
          tags: ["Metros"], operationId: "listMetros", summary: "Metro and nonmetro areas, paginated",
          parameters: [
            stateFilter, typeParam, q("q", "Case-insensitive name search.", { type: "string" }, { example: "houston" }),
            metricParam("sort"), orderParam,
            q("limit", "Page size.", { type: "integer", minimum: 1, maximum: 525, default: 100 }),
            q("offset", "Rows to skip.", { type: "integer", minimum: 0, default: 0 }),
          ],
          responses: { 200: list("Metro"), 400: errors[400], 404: errors[404] },
        },
      },
      "/v1/metros/{code}": {
        get: {
          tags: ["Metros"], operationId: "getMetro", summary: "One metro or nonmetro area by OEWS area code",
          parameters: [codePath("OEWS area code (CBSA code for metros).", "41940")],
          responses: { 200: one("Metro"), 404: errors[404] },
        },
      },
      "/v1/projections": {
        get: {
          tags: ["Projections"], operationId: "listProjections", summary: "2024-2034 state projections (RN, NP, CRNA, CNM, LPN/LVN, CNA)",
          parameters: [stateFilter, occParam],
          responses: { 200: list("Projection"), 404: errors[404] },
        },
      },
      "/v1/occupations": {
        get: { tags: ["Occupations"], operationId: "listOccupations", summary: "National wages and BLS 2025-2035 outlook for six nursing occupations", responses: { 200: list("Occupation") } },
      },
      "/v1/occupations/{code}": {
        get: {
          tags: ["Occupations"], operationId: "getOccupation", summary: "One occupation by SOC code or alias",
          parameters: [codePath("SOC code or alias (RN, NP, CRNA, CNM, LPN, CNA).", "NP")],
          responses: { 200: one("Occupation"), 404: errors[404] },
        },
      },
      "/v1/industries": {
        get: {
          tags: ["Industries"], operationId: "listIndustries", summary: "National RN employment and wages by industry",
          parameters: [q("level", "Industry level.", { type: "string", enum: ["sector", "4-digit"] })],
          responses: { 200: list("Industry"), 400: errors[400] },
        },
      },
      "/v1/rankings/states": {
        get: {
          tags: ["Analysis"], operationId: "rankStates", summary: "Rank states by a metric",
          parameters: [metricParam(), orderParam, q("limit", "Max rows.", { type: "integer", minimum: 1, maximum: 60 }), q("include_territories", "Include territories.", { type: "boolean", default: false })],
          responses: { 200: list("RankedRow"), 400: errors[400] },
        },
      },
      "/v1/rankings/metros": {
        get: {
          tags: ["Analysis"], operationId: "rankMetros", summary: "Rank metro areas by a wage or employment metric",
          parameters: [metricParam(), orderParam, q("limit", "Max rows.", { type: "integer", minimum: 1, maximum: 525, default: 25 }), stateFilter, typeParam],
          responses: { 200: list("RankedRow"), 400: errors[400], 404: errors[404] },
        },
      },
      "/v1/compare": {
        get: {
          tags: ["Analysis"], operationId: "compareStates", summary: "Compare 2-10 states side by side",
          parameters: [
            { name: "states", in: "query", required: true, description: "Comma-separated states.", schema: { type: "string" }, example: "CA,TX,NY" },
            q("metrics", "Comma-separated metrics.", { type: "string" }, { example: "annual_median,openings_per_100" }),
          ],
          responses: { 200: one("Compare"), 400: errors[400], 404: errors[404] },
        },
      },
      "/v1/wage-position": {
        get: {
          tags: ["Analysis"], operationId: "wagePosition", summary: "Estimate where a salary falls in an area's RN wage distribution",
          parameters: [
            { name: "amount", in: "query", required: true, description: "Annual USD (e.g. 95000) or hourly USD (e.g. 45.5).", schema: { type: "number", exclusiveMinimum: 0 }, example: 95000 },
            q("area", "State code, US, or OEWS metro area code.", { type: "string", default: "US" }, { example: "TX" }),
            q("basis", "Force annual or hourly; defaults to hourly below 1000.", { type: "string", enum: ["annual", "hourly"] }),
          ],
          responses: { 200: one("WagePosition"), 400: errors[400], 404: errors[404] },
        },
      },
    },
    components: {
      schemas,
      responses: {
        BadRequest: { description: "Invalid parameter", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
        NotFound: { description: "Unknown state, metro area or occupation", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
      },
    },
  };
  // Every endpoint validates its query string, so every operation can return 400.
  for (const item of Object.values(spec.paths)) {
    item.get.responses[400] ??= errors[400];
  }
  return spec;
}
