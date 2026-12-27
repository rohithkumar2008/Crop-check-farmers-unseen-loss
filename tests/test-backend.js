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
check("4 fields load incl. Nittin satellite field", getFields().length === 4);
check("Nittin Sentinel-2 field zones add to 100",
  Object.values(getField("field-4").zones).reduce((a, b) => a + b, 0) === 100 &&
  getField("field-4").satellite_date === "2026-11-30");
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

// Temperature / weather inside the backend disease check.
const humidSpot = checkLeaf("tomato", ["brown spots"], null,
  { temperature: 30, humidity: 85, rainChance: 20 });
check("high humidity boosts seriousness medium to high",
  humidSpot.seriousness === "high" && spot.seriousness === "medium");
check("high humidity boosts confidence a little",
  checkLeaf("chilli", ["holes"], null,
    { temperature: 30, humidity: 85, rainChance: 20 }).confidence >
  checkLeaf("chilli", ["holes"]).confidence);
check("backend weather note Tamil + English, disease spreads fast",
  humidSpot.weather_note_ta.includes("ஈரப்பதம்") &&
  humidSpot.weather_note_en.includes("spread fast"));
check("backend returns temperature, humidity, rain fields",
  humidSpot.temperature === 30 && humidSpot.humidity === 85 &&
  humidSpot.rain_chance === 20 && humidSpot.weather.temperature === 30);

const rainySpot = checkLeaf("tomato", ["brown spots"], null,
  { temperature: 29, humidity: 70, rainChance: 80 });
check("rain chance 60+ = backend says do not spray today",
  rainySpot.spray_timing_en.includes("Do not spray today") &&
  rainySpot.spray_timing_ta.includes("தெளிக்காதீர்கள்"));

const hotSpot = checkLeaf("tomato", ["brown spots"], null,
  { temperature: 39, humidity: 50, rainChance: 10 });
check("temperature 38+ = heat stress water advice from backend",
  hotSpot.weather_note_en.includes("heat stress") &&
  hotSpot.weather_note_ta.includes("வெப்ப"));

const plainSpot = checkLeaf("tomato", ["brown spots"]);
check("no weather passed = old behaviour unchanged",
  plainSpot.seriousness === "medium" && plainSpot.weather === undefined &&
  plainSpot.weather_note_en === undefined);
const healthyHumid = checkLeaf("tomato", ["green"], { green: 80 },
  { temperature: 30, humidity: 90, rainChance: 10 });
check("healthy leaf seriousness not boosted by humidity",
  healthyHumid.seriousness === "low");

console.log("\n" + passed + " backend tests passed.");
