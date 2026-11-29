const test = require("node:test");
const assert = require("node:assert/strict");
const rn = require("../src/index.cjs");

test("CommonJS entry exposes the same API", () => {
  assert.equal(rn.getState("TX").name, "Texas");
  assert.equal(typeof rn.createLibrary, "function");
  assert.equal(rn.rankStates("annual_median", { limit: 1 })[0].code, "CA");
});
