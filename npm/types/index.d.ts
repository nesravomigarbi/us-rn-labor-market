export type StateCode = string;
export type AreaType = "national" | "state" | "territory";
export type MetroType = "metropolitan" | "nonmetropolitan";
export type IndustryLevel = "sector" | "4-digit";
export type SortOrder = "asc" | "desc";
export type Flag = "wage_not_available" | "employment_not_available";

export type Metric =
  | "annual_median"
  | "annual_mean"
  | "annual_p10"
  | "annual_p25"
  | "annual_p75"
  | "annual_p90"
  | "hourly_median"
  | "hourly_mean"
  | "employment"
  | "jobs_per_1000"
  | "location_quotient"
  | "rn_to_all_occupations_median_ratio"
  | "projected_change_pct"
  | "avg_annual_openings"
  | "openings_per_100";

/** Metrics published for metro areas (state-only metrics excluded). */
export type MetroMetric = Exclude<
  Metric,
  "rn_to_all_occupations_median_ratio" | "projected_change_pct" | "avg_annual_openings" | "openings_per_100"
>;

export interface WageDistribution {
  mean: number | null;
  p10: number | null;
  p25: number | null;
  median: number | null;
  p75: number | null;
  p90: number | null;
}

export interface Wages {
  /** USD per hour */
  hourly: WageDistribution;
  /** USD per year */
  annual: WageDistribution;
  /** Relative standard error of the mean wage, percent */
  mean_rse_pct: number | null;
}

export interface StateProjection {
  employment_2024: number | null;
  employment_2034: number | null;
  employment_change: number | null;
  employment_change_pct: number | null;
  avg_annual_openings: number | null;
  annual_openings_per_100_employed: number | null;
}

/** RN (SOC 29-1141) employment and wages, BLS OEWS May 2025, plus 2024-34 projections. */
export interface StateRecord {
  code: StateCode;
  fips: string;
  name: string;
  type: AreaType;
  employment: number | null;
  employment_rse_pct: number | null;
  jobs_per_1000: number | null;
  location_quotient: number | null;
  wages: Wages;
  all_occupations_median: { annual: number | null; hourly: number | null };
  rn_to_all_occupations_median_ratio: number | null;
  projections_2024_2034: StateProjection | null;
  flags: Flag[];
}

export interface MetroRecord {
  /** OEWS area code (CBSA code for metros) */
  code: string;
  name: string;
  type: MetroType;
  primary_state: StateCode;
  /** Every state the area touches, e.g. ["DC","VA","MD","WV"] */
  states: StateCode[];
  employment: number | null;
  employment_rse_pct: number | null;
  jobs_per_1000: number | null;
  location_quotient: number | null;
  wages: Wages;
  flags: Flag[];
}

export interface ProjectionRecord {
  state_code: StateCode;
  state_fips: string;
  state_name: string;
  occupation_code: string;
  occupation_title: string;
  base_year: number;
  projected_year: number;
  employment_base: number | null;
  employment_projected: number | null;
  employment_change: number | null;
  employment_change_pct: number | null;
  avg_annual_openings: number | null;
  annual_openings_per_100_employed: number | null;
  state_lmi_url: string | null;
}

export interface OccupationRecord {
  code: string;
  title: string;
  aliases: string[];
  oews_may2025: {
    employment: number | null;
    annual_mean: number | null;
    annual_p10: number | null;
    annual_median: number | null;
    annual_p90: number | null;
    hourly_median: number | null;
  };
  projections_2025_2035: {
    employment_2025_thousands: number | null;
    employment_2035_thousands: number | null;
    change_thousands: number | null;
    change_pct: number | null;
    annual_openings_thousands: number | null;
    labor_force_exits_thousands: number | null;
    occupational_transfers_thousands: number | null;
    openings_from_growth_pct: number | null;
    typical_entry_education: string;
  };
}

export interface IndustryRecord {
  naics: string;
  title: string;
  level: IndustryLevel;
  employment: number | null;
  employment_rse_pct: number | null;
  wages: Wages;
  pct_of_industry_employment: number | null;
  pct_establishments_reporting: number | null;
  share_of_all_rn_employment_pct: number | null;
  flags: Flag[];
}

export interface RankedRow {
  rank: number;
  code: string;
  name: string;
  value: number;
  metric: Metric;
}

export interface CompareResult {
  metrics: Metric[];
  rows: Array<{
    code: StateCode;
    name: string;
    values: Partial<Record<Metric, number | null>>;
    annual_median_vs_us_pct: number | null;
  }>;
  /** State code with the highest value for each metric */
  highest: Partial<Record<Metric, StateCode | null>>;
}

export interface WagePosition {
  area_code: string;
  area_name: string;
  basis: "annual" | "hourly";
  amount: number;
  median: number;
  vs_median_pct: number;
  /** null when the amount is below p10 or above p90 */
  percentile_estimate: number | null;
  band: string;
  method: string;
}

export interface DatasetMeta {
  name: string;
  title: string;
  dataset_version: string;
  doi: string;
  doi_url: string;
  checked_on: string;
  license: string;
  license_note: string;
  citation: string;
  maintainer: string;
  homepage: string;
  sources: Array<{ id: string; name: string; released?: string; url: string }>;
  counts: { states: number; metros: number; projections: number; industries: number; occupations: number };
  notes: string[];
}

export interface Library {
  METRIC_NAMES: readonly Metric[];
  dataset: Readonly<DatasetMeta>;
  normalizeState(input: string | number): StateCode;
  normalizeOccupation(input: string): string;
  listStates(options?: { includeTerritories?: boolean; includeNational?: boolean }): StateRecord[];
  getState(input: string | number): StateRecord;
  national(): StateRecord;
  listMetros(options?: { state?: string | number; type?: MetroType; query?: string }): MetroRecord[];
  searchMetros(query: string, options?: { state?: string | number; type?: MetroType; limit?: number }): MetroRecord[];
  getMetro(codeOrName: string): MetroRecord;
  projections(options?: { state?: string | number; occupation?: string }): ProjectionRecord[];
  occupations(): OccupationRecord[];
  getOccupation(codeOrAlias: string): OccupationRecord;
  industries(options?: { level?: IndustryLevel }): IndustryRecord[];
  rankStates(metric?: Metric, options?: { order?: SortOrder; limit?: number; includeTerritories?: boolean }): RankedRow[];
  rankMetros(metric?: MetroMetric, options?: { order?: SortOrder; limit?: number; state?: string | number; type?: MetroType }): RankedRow[];
  compare(states: Array<string | number>, options?: { metrics?: Metric[] }): CompareResult;
  wagePosition(amount: number, area?: string | number, options?: { basis?: "annual" | "hourly" }): WagePosition;
}

export const METRIC_NAMES: Library["METRIC_NAMES"];
export const dataset: Library["dataset"];
export const normalizeState: Library["normalizeState"];
export const normalizeOccupation: Library["normalizeOccupation"];
export const listStates: Library["listStates"];
export const getState: Library["getState"];
export const national: Library["national"];
export const listMetros: Library["listMetros"];
export const searchMetros: Library["searchMetros"];
export const getMetro: Library["getMetro"];
export const projections: Library["projections"];
export const occupations: Library["occupations"];
export const getOccupation: Library["getOccupation"];
export const industries: Library["industries"];
export const rankStates: Library["rankStates"];
export const rankMetros: Library["rankMetros"];
export const compare: Library["compare"];
export const wagePosition: Library["wagePosition"];

export interface LibraryData {
  states: StateRecord[];
  metros: MetroRecord[];
  projections: ProjectionRecord[];
  industries: IndustryRecord[];
  occupations: OccupationRecord[];
  meta: DatasetMeta;
}

/** Build a library over your own copy of the data (used by the browser/Worker entry). */
export function createLibrary(data: LibraryData): Library;
