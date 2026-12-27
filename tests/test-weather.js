// Weather advice tests (Nittin). Run from the project root:
//   node tests/test-weather.js
// Purpose: rain decides spray timing, humidity decides disease speed.
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const root = path.join(__dirname, "..");
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(
  path.join(root, "frontend/src/components/weather.js"), "utf8"), sandbox);
const { weatherAdvice } = sandbox;
const SAMPLE_WEATHER = vm.runInContext("SAMPLE_WEATHER", sandbox);

let passed = 0;
function check(name, condition) {
  if (!condition) throw new Error("FAILED: " + name);
  passed++;
  console.log("ok - " + name);
}

check("high rain chance = do not spray today",
  weatherAdvice({ temperature: 29, humidity: 90, rainChance: 80 }) === "rain");
check("rain chance 60 is the spray-stop limit",
  weatherAdvice({ temperature: 29, humidity: 50, rainChance: 60 }) === "rain");
check("high humidity, low rain = disease spreads fast, act today",
  weatherAdvice({ temperature: 30, humidity: 85, rainChance: 20 }) === "humid");
check("normal weather = normal spray timing",
  weatherAdvice({ temperature: 31, humidity: 65, rainChance: 20 }) === "normal");
check("sample weather fallback is labelled sample",
  SAMPLE_WEATHER.sample === true && SAMPLE_WEATHER.temperature > 0);
check("missing weather stays safe (normal)",
  weatherAdvice(null) === "normal");

console.log("\n" + passed + " weather tests passed.");
