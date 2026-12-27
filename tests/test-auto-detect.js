// Auto leaf detection tests (Nittin). Run from the project root:
//   node tests/test-auto-detect.js
// Synthetic leaf pixels + recorded real AI-model outputs, no internet.
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const root = path.join(__dirname, "..");
const sandbox = {};
vm.createContext(sandbox);
for (const file of [
  "frontend/src/components/sample-data.js",
  "frontend/src/components/backend.js",
  "frontend/src/components/auto-detect.js",
]) {
  vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), sandbox);
}
const { analyseLeafPixels, guessCropFromShape, diseaseFromColours,
  mapModelResults, combineDetection, checkLeaf, improvementPlan } = sandbox;

let passed = 0;
function check(name, condition) {
  if (!condition) throw new Error("FAILED: " + name);
  passed++;
  console.log("ok - " + name);
}

// Build synthetic leaf photo pixels: parts = [[r,g,b], share] rows.
function makePixels(parts, width, height) {
  const px = new Uint8ClampedArray(width * height * 4);
  let index = 0;
  for (const [rgb, share] of parts) {
    const n = Math.round(width * height * share);
    for (let k = 0; k < n && index < width * height; k++, index++) {
      px.set([rgb[0], rgb[1], rgb[2], 255], index * 4);
    }
  }
  while (index < width * height) { px.set([40, 140, 50, 255], index * 4); index++; }
  return px;
}
const GREEN = [40, 140, 50], BROWN = [140, 85, 35],
  YELLOW = [220, 190, 60], WHITE = [240, 240, 235];

// Clear diseased leaf: green + many brown spots -> leaf spot, high %.
const diseased = analyseLeafPixels(
  makePixels([[BROWN, 0.30], [GREEN, 0.60], [YELLOW, 0.10]], 60, 60), 60, 60);
check("brown % detected from photo", diseased.brown >= 25);
const d1 = diseaseFromColours(diseased);
check("auto disease = leaf spot, no manual symptom",
  d1.diseaseId === "leaf-spot" && d1.symptoms.includes("brown spots"));
check("clear diseased leaf confidence is high, not low", d1.confidence >= 75);

// Healthy leaf: mostly green -> healthy, high %.
const healthy = analyseLeafPixels(
  makePixels([[GREEN, 0.85], [YELLOW, 0.05], [WHITE, 0.10]], 60, 60), 60, 60);
const d2 = diseaseFromColours(healthy);
check("healthy leaf auto-detected", d2.diseaseId === "healthy" && d2.confidence >= 75);

// Yellow leaf and white powder leaf.
check("yellow leaf auto-detected", diseaseFromColours(analyseLeafPixels(
  makePixels([[YELLOW, 0.55], [GREEN, 0.45]], 60, 60), 60, 60)).diseaseId === "yellow-leaf");
check("white powder auto-detected", diseaseFromColours(analyseLeafPixels(
  makePixels([[WHITE, 0.35], [GREEN, 0.65]], 60, 60), 60, 60)).diseaseId === "powdery-mildew");

// Long thin leaf shape -> paddy/banana family, broad leaf -> tomato.
check("long leaf shape guessed paddy",
  guessCropFromShape({ elongation: 4 }).crop === "paddy");
check("broad leaf shape guessed tomato",
  guessCropFromShape({ elongation: 1.1 }).crop === "tomato");

// Real AI model output recorded 27 Dec 2026 on leaf-diseased.jpg:
// top class was Strawberry, but supported-crop total picks Tomato.
const model = mapModelResults([
  { label: "Strawberry with Leaf Scorch", score: 0.4225 },
  { label: "Tomato with Septoria Leaf Spot", score: 0.2496 },
  { label: "Healthy Tomato Plant", score: 0.0639 },
  { label: "Squash with Powdery Mildew", score: 0.0455 },
]);
check("AI model auto-detects tomato crop", model && model.crop === "tomato");
check("AI model disease maps to leaf spot", model.diseaseId === "leaf-spot");
check("unsure model answer is not forced",
  mapModelResults([{ label: "Grape with Black Rot", score: 0.9 }]) === null);

// Combined: AI + colour agreement gives strong confidence + basis.
const combined = combineDetection(diseased, model);
check("combined crop+disease auto, confidence high",
  combined.crop === "tomato" && combined.diseaseId === "leaf-spot" &&
  combined.confidence >= 80);
check("basis explains model + colours in Tamil and English",
  combined.basis_en.includes("AI model") && combined.basis_ta.includes("AI") &&
  combined.basis_en.includes("brown"));

// Offline fallback: colour+shape alone still gives crop + disease.
const offline = combineDetection(diseased, null);
check("offline fallback still auto-detects",
  offline.method === "colour+shape" && offline.diseaseId === "leaf-spot" &&
  offline.confidence >= 70);

// Result gives solution + improvement plan, Tamil and English.
const result = checkLeaf(combined.crop, combined.symptoms, diseased,
  { temperature: 31, humidity: 85, rainChance: 20 });
check("backend result has disease id + solution advice",
  result.disease_id === "leaf-spot" && result.advice_ta.length > 10);
check("improvement plan has 3 steps Tamil + English",
  result.plan_en.length === 3 && result.plan_ta.length === 3 &&
  result.plan_en[0].includes("Today") && result.plan_en[2].includes("7 days"));
check("every disease has an improvement plan",
  ["leaf-spot", "yellow-leaf", "wilting", "pest-attack",
   "powdery-mildew", "healthy"].every((id) =>
    improvementPlan(id).en.length === 3 && improvementPlan(id).ta.length === 3));

console.log("\nAll " + passed + " auto-detect tests passed.");
