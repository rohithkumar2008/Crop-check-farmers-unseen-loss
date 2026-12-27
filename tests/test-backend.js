// Backend logic tests (Nittin). Run from the project root:
//   node tests/test-backend.js
// Loads sample data + backend logic the same way the browser does.
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const root = path.join(__dirname, "..");
const sandbox = {};
vm.createContext(sandbox);
for (const file of [
  "frontend/src/components/sample-data.js",
  "frontend/src/components/backend.js",
  "frontend/src/components/weather.js",
]) {
  vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), sandbox);
}
const { checkLeaf, getFields, getField } = sandbox;

let passed = 0;
function check(name, condition) {
  if (!condition) throw new Error("FAILED: " + name);
  passed++;
  console.log("ok - " + name);
}

// Fields come from the backend logic layer.
check("3 sample fields load", getFields().length === 3);
check("one field by id", getField("field-1").crop === "Tomato");
check("zone percentages add to 100",
  Object.values(getField("field-1").zones).reduce((a, b) => a + b, 0) === 100);
check("missing field is null", getField("missing") === null);

// Disease matching with Tamil advice and 7-day warning.
const spot = checkLeaf("tomato", ["brown spots"], { brown: 30, green: 40, yellow: 5 });
check("tomato brown spots = leaf spot", spot.disease_en === "Leaf Spot Disease");
check("officer confirmation on", spot.officer_confirm === true);
check("Tamil advice present", spot.advice_ta.includes("விவசாய"));
check("7-day warning Tamil + English",
  Boolean(spot.after_7_days_ta) && Boolean(spot.after_7_days_en));

check("banana yellow leaves = nutrient deficiency",
  checkLeaf("banana", ["yellow leaves"]).disease_en.includes("Yellow"));
const pest = checkLeaf("chilli", ["holes"]);
check("chilli holes = pest attack, high seriousness",
  pest.disease_en.includes("Pest") && pest.seriousness === "high");
check("healthy green leaf",
  checkLeaf("tomato", ["green"], { green: 80 }).disease_en === "Healthy Leaf");

const unknown = checkLeaf("unknown-crop", ["something strange"]);
check("unknown symptoms stay honest with 7-day warning",
  unknown.status === "unknown" && Boolean(unknown.after_7_days_ta));

// Every disease rule has Tamil name, Tamil advice, 7-day warning.
const data = JSON.parse(fs.readFileSync(
  path.join(root, "database/sample-data/sample_data.json"), "utf8"));
check("every disease has Tamil + 7-day text", data.diseases.every((d) =>
  d.name_ta && d.advice_ta && d.after_7_days_ta && d.after_7_days_en));

// Weather advice rules (temperature API, components/weather.js).
check("rain expected = avoid spraying",
  sandbox.weatherAdviceKey({ temp: 30, humidity: 70, rainChance: 80, rainNow: 0 }) === "weatherRain");
check("high humidity = disease spreads fast",
  sandbox.weatherAdviceKey({ temp: 30, humidity: 85, rainChance: 10, rainNow: 0 }) === "weatherHumid");
check("very hot = water morning/evening",
  sandbox.weatherAdviceKey({ temp: 38, humidity: 50, rainChance: 0, rainNow: 0 }) === "weatherHot");
check("normal weather = fine",
  sandbox.weatherAdviceKey({ temp: 31, humidity: 60, rainChance: 20, rainNow: 0 }) === "weatherGood");

console.log("\n" + passed + " backend tests passed.");
