import { getState, rankStates, compare, wagePosition, type StateRecord, type Metric } from "us-rn-labor-market";

const ca: StateRecord = getState("CA");
const median: number | null = ca.wages.annual.median;
const metric: Metric = "annual_median";
const top = rankStates(metric, { limit: 5, order: "desc" });
const first: string = top[0].code;
const cmp = compare(["CA", "TX"]);
const pos = wagePosition(90000, "TX");
const p: number | null = pos.percentile_estimate;
export const used = [median, first, cmp.highest.annual_median, p];
