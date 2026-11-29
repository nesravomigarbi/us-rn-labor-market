import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createLibrary } from "./core.js";

const here = dirname(fileURLToPath(import.meta.url));
const load = (name) => JSON.parse(readFileSync(join(here, "../data", `${name}.json`), "utf8"));

const lib = createLibrary({
  states: load("states"),
  metros: load("metros"),
  projections: load("projections"),
  industries: load("industries"),
  occupations: load("occupations"),
  meta: load("meta"),
});

export const {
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
} = lib;

export { createLibrary };
