// Generates src/core.cjs from src/core.js so CommonJS users get the same code.
import { readFileSync, writeFileSync } from "node:fs";
const src = readFileSync(new URL("../src/core.js", import.meta.url), "utf8");
const out =
  "\"use strict\";\n// GENERATED from core.js by scripts/gen-cjs.mjs. Do not edit.\n" +
  src
    .replace(/^export const METRIC_NAMES/m, "const METRIC_NAMES")
    .replace(/^export function createLibrary/m, "function createLibrary") +
  "\nmodule.exports = { createLibrary, METRIC_NAMES };\n";
if (/^export /m.test(out)) throw new Error("unconverted export left in core.cjs");
writeFileSync(new URL("../src/core.cjs", import.meta.url), out);
console.log("wrote src/core.cjs");
