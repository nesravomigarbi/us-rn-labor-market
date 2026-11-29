"use strict";
const { createLibrary } = require("./core.cjs");

const lib = createLibrary({
  states: require("../data/states.json"),
  metros: require("../data/metros.json"),
  projections: require("../data/projections.json"),
  industries: require("../data/industries.json"),
  occupations: require("../data/occupations.json"),
  meta: require("../data/meta.json"),
});

module.exports = { ...lib, createLibrary };
