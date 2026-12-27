// Report share/download tests. Run: node tests/test-report.js
const fs = require("fs");
const vm = require("vm");
const path = require("path");
const root = path.join(__dirname, "..");
const sandbox = {
  localStorage: { getItem: () => null, setItem: () => {} },
  document: { documentElement: { dataset: {} } },
  console,
};
vm.createContext(sandbox);
for (const file of [
  "frontend/src/components/sample-data.js",
  "frontend/src/components/backend.js",
  "frontend/src/components/weather.js",
  "frontend/src/components/i18n.js",
  "frontend/src/components/ui.js",
  "frontend/src/pages/satellite.js",
  "frontend/src/components/report.js",
]) vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), sandbox);
const { buildSatelliteReport, buildLeafReport, whatsappReportUrl } = sandbox;
let passed = 0;
function check(name, cond) {
  if (!cond) throw new Error("FAILED: " + name);
  passed++; console.log("ok - " + name);
}
const sat = buildSatelliteReport({
  analysis: { healthy: 53, moderate: 38, needs: 2, other: 6, health: 77 },
  place: "Theni, Tamil Nadu • 10.010, 77.477",
  unhealthyPlace: "north-east side (top-right)",
  weather: { temperature: 31, humidity: 52, rainChance: 10, sample: false },
  date: new Date("2026-12-27T18:00:00"),
});
check("satellite report has location/date/health/%s",
  sat.includes("Theni") && sat.includes("77%") && sat.includes("53%") &&
  sat.includes("38%") && sat.includes("2%"));
check("satellite report has unhealthy place + guidance + weather",
  sat.includes("north-east") && sat.includes("leaf photo") &&
  sat.includes("31°C") && sat.includes("52%"));
check("satellite report honest note (not live, not exact NDVI)",
  sat.includes("not live") && sat.includes("not exact NDVI"));
const leaf = buildLeafReport({
  result: { disease_en: "Leaf Spot Disease", disease_ta: "இலை புள்ளி நோய்",
    confidence: 82, seriousness: "medium",
    advice_en: "Remove affected leaves.", advice_ta: "பாதிக்கப்பட்ட இலைகளை அகற்றவும்.",
    after_7_days_en: "Spots will spread.", after_7_days_ta: "புள்ளிகள் பரவும்." },
  crop: "paddy", part: "leaf", place: "Bodinayakanur, Tamil Nadu",
  weather: null, date: new Date("2026-12-27T18:00:00"),
});
check("leaf report has crop/disease/confidence/solution/7-day",
  leaf.includes("Paddy") && leaf.includes("Leaf Spot") &&
  leaf.includes("82%") && leaf.includes("Remove affected") &&
  leaf.includes("Spots will spread"));
check("leaf report has officer confirmation line",
  leaf.toLowerCase().includes("agriculture officer"));
check("whatsapp url encodes report text",
  whatsappReportUrl("a b\nc") === "https://wa.me/?text=a%20b%0Ac");
// Tamil report builds without missing keys.
vm.runInContext('LANG = "ta"', sandbox);
const satTa = buildSatelliteReport({
  analysis: { healthy: 10, moderate: 20, needs: 60, other: 10, health: 30 },
  place: "Theni", unhealthyPlace: "x", weather: null,
  date: new Date("2026-12-27T18:00:00"),
});
check("tamil satellite report has tamil labels, no raw keys",
  satTa.includes("அறிக்கை") && !satTa.includes("reportSatTitle"));
// Refresh wiring present.
const satSrc = fs.readFileSync(path.join(root,
  "frontend/src/pages/satellite.js"), "utf8");
check("update button cache-busts tiles and re-analyses",
  satSrc.includes("updateSatelliteImage") && satSrc.includes("?v=") &&
  satSrc.includes("satCache = {}") && satSrc.includes("reportButtonsHtml"));
const resSrc = fs.readFileSync(path.join(root,
  "frontend/src/pages/result.js"), "utf8");
check("leaf result has share report buttons",
  resSrc.includes('reportButtonsHtml("Leaf")'));
console.log("\nAll " + passed + " report tests passed.");
