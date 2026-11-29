import test from "node:test";
import assert from "node:assert/strict";
import * as rn from "../src/index.js";

test("dataset metadata", () => {
  assert.equal(rn.dataset.doi, "10.5281/zenodo.24524984");
  assert.equal(rn.dataset.license, "CC-BY-4.0");
  assert.deepEqual(rn.dataset.counts, { states: 55, metros: 525, projections: 303, industries: 98, occupations: 6 });
});

test("listStates filters", () => {
  assert.equal(rn.listStates().length, 54); // 50 states + DC + 3 territories
  assert.equal(rn.listStates({ includeTerritories: false }).length, 51);
  assert.equal(rn.listStates({ includeNational: true }).length, 55);
});

test("getState accepts code, name, FIPS", () => {
  for (const input of ["CA", "ca", "California", " california ", "06", 6]) {
    assert.equal(rn.getState(input).code, "CA");
  }
  assert.equal(rn.getState("CA").wages.annual.median, 140270);
  assert.equal(rn.getState("District of Columbia").code, "DC");
  assert.equal(rn.getState("U.S.").code, "US");
  assert.equal(rn.national().employment, 3379720);
  assert.equal(rn.national().wages.annual.median, 97550);
});

test("getState errors", () => {
  assert.throws(() => rn.getState("Atlantis"), /unknown state/);
  assert.throws(() => rn.getState(""), /state is required/);
});

test("returned records are copies", () => {
  const ca = rn.getState("CA");
  ca.wages.annual.median = 1;
  assert.equal(rn.getState("CA").wages.annual.median, 140270);
});

test("metros", () => {
  assert.equal(rn.listMetros().length, 525);
  assert.equal(rn.listMetros({ type: "metropolitan" }).length, 388);
  assert.equal(rn.listMetros({ type: "nonmetropolitan" }).length, 137);
  const sj = rn.getMetro("41940");
  assert.equal(sj.name, "San Jose-Sunnyvale-Santa Clara, CA");
  assert.equal(sj.wages.annual.median, 216740);
  assert.equal(rn.getMetro("san jose-sunnyvale-santa clara, ca").code, "41940");
  const dc = rn.listMetros({ state: "WV" }).map((m) => m.code);
  assert.ok(dc.includes("47900"), "cross-state metro is listed under every state it touches");
  assert.ok(rn.searchMetros("houston").length >= 1);
  assert.equal(rn.searchMetros("a", { limit: 3 }).length, 3);
  assert.throws(() => rn.getMetro("00000"), /unknown metro/);
  assert.throws(() => rn.listMetros({ type: "rural" }), /type must be/);
});

test("projections", () => {
  assert.equal(rn.projections().length, 303);
  const rnUs = rn.projections({ state: "US", occupation: "RN" });
  assert.equal(rnUs.length, 1);
  assert.equal(rnUs[0].employment_base, 3391000);
  assert.equal(rn.projections({ occupation: "29-1141" }).length, 55);
  assert.equal(rn.projections({ occupation: "nurse practitioners" }).length, 54);
  assert.equal(rn.projections({ state: "TX" }).length >= 4, true);
  assert.equal(rn.getState("CA").projections_2024_2034.employment_change_pct, 13.5);
  assert.throws(() => rn.projections({ occupation: "doctor" }), /unknown occupation/);
});

test("occupations and industries", () => {
  assert.equal(rn.occupations().length, 6);
  assert.equal(rn.getOccupation("CRNA").code, "29-1151");
  assert.equal(rn.getOccupation("RN").projections_2025_2035.change_pct, 5.6);
  assert.equal(rn.industries().length, 98);
  assert.equal(rn.industries({ level: "sector" }).length, 16);
  assert.equal(rn.industries({ level: "4-digit" }).length, 82);
});

test("rankStates", () => {
  const top = rn.rankStates("annual_median", { limit: 3 });
  assert.deepEqual(top.map((r) => r.code), ["CA", "HI", "OR"]);
  assert.equal(top[0].rank, 1);
  const bottom = rn.rankStates("annual_median", { order: "asc", limit: 1 });
  assert.equal(bottom.length, 1);
  assert.ok(bottom[0].value < 97550);
  assert.equal(rn.rankStates("annual_median").length, 51);
  assert.throws(() => rn.rankStates("happiness"), /unknown metric/);
  assert.throws(() => rn.rankStates("employment", { limit: 0 }), /limit/);
});

test("rankMetros", () => {
  const top = rn.rankMetros("annual_median", { limit: 1 });
  assert.equal(top[0].code, "41940");
  const tx = rn.rankMetros("employment", { state: "TX", limit: 2 });
  assert.equal(tx.length, 2);
  assert.throws(() => rn.rankMetros("openings_per_100"), /only published for states/);
});

test("compare", () => {
  const res = rn.compare(["CA", "TX", "New York"]);
  assert.deepEqual(res.rows.map((r) => r.code), ["CA", "TX", "NY"]);
  assert.equal(res.highest.annual_median, "CA");
  assert.equal(res.rows[0].annual_median_vs_us_pct, 43.8);
  assert.throws(() => rn.compare(["CA"]), /at least two/);
});

test("wagePosition", () => {
  const pos = rn.wagePosition(97550, "US");
  assert.equal(pos.percentile_estimate, 50);
  assert.equal(pos.band, "p25-p50");
  assert.equal(rn.wagePosition(40, "CA").basis, "hourly");
  assert.equal(rn.wagePosition(40, "CA").band, "below p10");
  assert.equal(rn.wagePosition(300000, "41940").band, "above p90");
  assert.throws(() => rn.wagePosition(-1), /positive/);
});
