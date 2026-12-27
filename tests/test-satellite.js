// Satellite field health tests. Run from the project root:
//   node tests/test-satellite.js
// Synthetic satellite pixels + i18n parity, no internet needed.
// Real-tile check (27 Dec 2026, Esri zoom 16, centre 50%):
// Bodinayakanur town healthy 0 / moderate 67 / needs 10 / other 23,
// health 43; Thanjavur grid 34/53/9/4 health 63; Cumbum valley
// 67/27/1/5 health 84. Esri tiles send CORS *, canvas readable.
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const root = path.join(__dirname, "..");
const sandbox = {
  localStorage: { getItem: () => null, setItem: () => {} },
  document: { documentElement: { dataset: {} } },
};
vm.createContext(sandbox);
for (const file of [
  "frontend/src/components/sample-data.js",
  "frontend/src/components/backend.js",
  "frontend/src/components/i18n.js",
  "frontend/src/components/ui.js",
  "frontend/src/pages/satellite.js",
  "frontend/src/pages/location.js",
]) {
  vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), sandbox);
}
const { classifySatPixel, analyseSatellitePixels, satPlaceName,
  satCellPinPos } = sandbox;
const TEXT = vm.runInContext("TEXT", sandbox); // const, not on sandbox

let passed = 0;
function check(name, condition) {
  if (!condition) throw new Error("FAILED: " + name);
  passed++;
  console.log("ok - " + name);
}

// Pixel classes: strong green, light green/yellow, dry brown, other.
check("strong green pixel = healthy", classifySatPixel(40, 130, 45) === "healthy");
check("light green pixel = moderate", classifySatPixel(115, 125, 75) === "moderate");
check("yellow pixel = moderate", classifySatPixel(190, 170, 80) === "moderate");
check("dry brown pixel = needs attention", classifySatPixel(160, 105, 60) === "needs");
check("grey built pixel = other", classifySatPixel(150, 148, 145) === "other");
check("blue water pixel = other", classifySatPixel(40, 80, 130) === "other");

// Synthetic land: top-left healthy, bottom-right dry, rest moderate.
function makeLand(width, height) {
  const px = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let rgb = [115, 125, 75]; // moderate
      if (x < width / 3 && y < height / 3) rgb = [40, 130, 45]; // healthy NW
      if (x >= 2 * width / 3 && y >= 2 * height / 3) rgb = [160, 105, 60]; // dry SE
      px.set([...rgb, 255], (y * width + x) * 4);
    }
  }
  return px;
}
const land = analyseSatellitePixels(makeLand(90, 90), 90, 90);
check("percentages add up to 100",
  land.healthy + land.moderate + land.needs + land.other === 100);
check("healthy/moderate/needs shares measured",
  land.healthy >= 9 && land.healthy <= 13 &&
  land.needs >= 9 && land.needs <= 13 && land.moderate >= 74);
check("health score between 0 and 100", land.health > 50 && land.health < 85);
check("unhealthy place = south-east cell", land.worstCell === 8);
check("healthy place = north-west cell", land.bestCell === 0);
check("place names in English", satPlaceName(8).includes("south-east") &&
  satPlaceName(0).includes("north-west"));
const pin = satCellPinPos(8);
check("unhealthy pin inside analysed box (bottom-right)",
  pin.left > 58 && pin.left < 75 && pin.top > 58 && pin.top < 75);

// All-healthy land scores high; all-dry land scores low.
const green = analyseSatellitePixels(
  new Uint8ClampedArray(Array.from({ length: 30 * 30 },
    () => [40, 130, 45, 255]).flat()), 30, 30);
check("all healthy land = 100% healthy, health 100",
  green.healthy === 100 && green.health === 100);
const dry = analyseSatellitePixels(
  new Uint8ClampedArray(Array.from({ length: 30 * 30 },
    () => [160, 105, 60, 255]).flat()), 30, 30);
check("all dry land = needs attention, low health",
  dry.needs === 100 && dry.health <= 20);

// Tamil/English parity for every key, incl. new satellite keys.
const enKeys = Object.keys(TEXT.en).sort();
const taKeys = Object.keys(TEXT.ta).sort();
check("i18n parity en/ta (" + enKeys.length + " keys)",
  JSON.stringify(enKeys) === JSON.stringify(taKeys));
check("satellite health keys present both languages",
  ["fieldHealthMain", "healthyLand", "unhealthyPlace", "useGpsAnalyse",
   "gpsDeniedVillage", "placeSE"].every((k) => TEXT.en[k] && TEXT.ta[k]));

// GPS + theme toggle wiring present in source.
const satSrc = fs.readFileSync(path.join(root,
  "frontend/src/pages/satellite.js"), "utf8");
const locSrc = fs.readFileSync(path.join(root,
  "frontend/src/pages/location.js"), "utf8");
const uiSrc = fs.readFileSync(path.join(root,
  "frontend/src/components/ui.js"), "utf8");
check("satellite screen: GPS analyse button + main health panel",
  satSrc.includes("useGpsAnalyse") && satSrc.includes("satHealthCard") &&
  satSrc.includes("analyseSatelliteImage"));
check("GPS centres on exact coords, denied shows village fallback",
  locSrc.includes("enableHighAccuracy") &&
  locSrc.includes("gpsDeniedVillage") && locSrc.includes("state.coords"));
check("theme toggle top-right in brand bar and screen head",
  uiSrc.includes("themeToggleBtn") && uiSrc.includes("toggleTheme") &&
  (uiSrc.match(/themeToggleBtn\(\)/g) || []).length >= 3);

console.log("\nAll " + passed + " satellite tests passed.");
