// Automatic leaf detection from the farmer's photo (Rohithkumar).
// Farmer does NOT select tomato/banana manually. After the photo is
// taken/uploaded, this file detects crop + disease by itself:
//   1. Real pretrained AI model (MobileNetV2, PlantVillage 38 classes,
//      onnx-community on Hugging Face) runs in the browser through
//      Transformers.js CDN. No key, no server. It knows tomato, maize
//      and bell pepper (chilli family) classes, so we add up ("aggregate")
//      its scores for those crops.
//   2. Leaf colour + shape analysis of the same photo always runs:
//      green/yellow/brown/white %, spot areas, leaf elongation. This
//      covers banana/paddy shape and confirms the disease evidence.
//   3. If internet/CDN fails, colour+shape analysis alone gives the
//      result, so the app never breaks. We say which method was used.

// ---------- 1. Leaf colour + shape analysis (pure, testable) ----------

// Count colours and leaf shape from raw pixels (canvas ImageData).
function analyseLeafPixels(px, width, height) {
  const count = { green: 0, yellow: 0, brown: 0, white: 0, dark: 0, other: 0 };
  let minX = width, maxX = 0, minY = height, maxY = 0, leafPx = 0;
  const grid = 10, spotCells = new Array(grid * grid).fill(0);
  const cellLeaf = new Array(grid * grid).fill(0);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const r = px[i], g = px[i + 1], b = px[i + 2];
      const hi = Math.max(r, g, b), lo = Math.min(r, g, b);
      let kind = "other";
      if (hi > 205 && hi - lo < 38) kind = "white";           // white powder / pale
      else if (hi < 75) kind = "dark";                        // black spots
      else if (g > r + 12 && g >= b) kind = "green";          // healthy green
      else if (r > 135 && g > 105 && b < 135 && r >= g - 25) kind = "yellow";
      else if (r > g && g > b && r < 200) kind = "brown";     // brown/dry spots
      count[kind]++;
      if (kind === "green" || kind === "yellow" || kind === "brown") {
        leafPx++;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        const cell = Math.min(grid - 1, (y * grid / height) | 0) * grid +
          Math.min(grid - 1, (x * grid / width) | 0);
        cellLeaf[cell]++;
        if (kind === "brown") spotCells[cell]++;
      }
    }
  }
  const total = width * height;
  const pct = (n) => Math.round((n / total) * 100);
  const boxW = Math.max(1, maxX - minX), boxH = Math.max(1, maxY - minY);
  // A grid cell is a "spot area" when most of its leaf pixels are brown.
  let spots = 0, leafCells = 0;
  for (let c = 0; c < grid * grid; c++) {
    if (cellLeaf[c] > 0) leafCells++;
    if (cellLeaf[c] > 0 && spotCells[c] / cellLeaf[c] > 0.35) spots++;
  }
  return {
    green: pct(count.green), yellow: pct(count.yellow),
    brown: pct(count.brown), white: pct(count.white), dark: pct(count.dark),
    coverage: pct(leafPx),
    elongation: Math.round((Math.max(boxW, boxH) / Math.min(boxW, boxH)) * 10) / 10,
    spotAreas: leafCells ? Math.round((spots / leafCells) * 100) : 0,
  };
}

// Guess the crop from leaf shape only (long leaf vs broad leaf).
function guessCropFromShape(f) {
  const score = { tomato: 0, banana: 0, paddy: 0, chilli: 0, maize: 0 };
  if (f.elongation >= 3.2) { score.paddy += 3; score.maize += 2; score.banana += 1; }
  else if (f.elongation >= 2) { score.banana += 3; score.maize += 2; score.paddy += 1; }
  else if (f.elongation >= 1.4) { score.maize += 2; score.tomato += 1; score.chilli += 1; score.banana += 1; }
  else { score.tomato += 3; score.chilli += 2; }
  const ranked = Object.entries(score).sort((a, b) => b[1] - a[1]);
  return { crop: ranked[0][0], points: ranked[0][1], second: ranked[1][0] };
}

// Disease evidence from colours. Clear photo = higher confidence %,
// unclear photo = honest lower %. Returns disease id + symptoms.
function diseaseFromColours(f) {
  const evidence = [
    { id: "leaf-spot", symptom: "brown spots",
      strength: f.brown * 1.6 + f.spotAreas * 1.1 + f.dark * 0.8 },
    { id: "yellow-leaf", symptom: "yellow leaves", strength: f.yellow * 1.7 },
    { id: "powdery-mildew", symptom: "white powder", strength: Math.max(0, f.white - 10) * 2.6 },
    { id: "wilting", symptom: "dry",
      strength: (f.brown + f.yellow > 45 && f.green < 30) ? 55 : 0 },
    { id: "healthy", symptom: "green",
      strength: f.green >= 55 && f.brown < 10 && f.yellow < 18 && f.white < 15 ? f.green * 1.5 : 0 },
  ].sort((a, b) => b.strength - a.strength);
  const best = evidence[0];
  const symptoms = [];
  if (f.brown >= 10 || f.spotAreas >= 8) symptoms.push("brown spots");
  if (f.yellow >= 18) symptoms.push("yellow leaves");
  if (f.white >= 15) symptoms.push("white powder");
  if (!symptoms.length) symptoms.push(best.symptom);
  // Confidence grows with how clear the evidence is, capped honestly.
  const confidence = Math.max(45, Math.min(92, Math.round(52 + best.strength * 0.55)));
  return { diseaseId: best.id, symptoms, confidence, strength: Math.round(best.strength) };
}

// ---------- 2. Real AI model result mapping (pure, testable) ----------

// Model classes we can use directly; other crops are ignored in favour
// of shape analysis (model has no banana/paddy classes).
const MODEL_CROPS = [
  { match: "Tomato", crop: "tomato" },
  { match: "Corn (Maize)", crop: "maize" },
  { match: "Bell Pepper", crop: "chilli" },
];
function diseaseIdFromLabel(label) {
  const s = label.toLowerCase();
  if (s.includes("healthy")) return "healthy";
  if (s.includes("powdery")) return "powdery-mildew";
  if (s.includes("yellow") || s.includes("mosaic") || s.includes("curl")) return "yellow-leaf";
  if (s.includes("mite")) return "pest-attack";
  return "leaf-spot"; // spot, blight, rust, mold, bacterial spot, etc.
}
// Add up model scores per supported crop; pick best crop + its top class.
function mapModelResults(results) {
  if (!results || !results.length) return null;
  let best = null;
  for (const { match, crop } of MODEL_CROPS) {
    const mine = results.filter((r) => r.label.includes(match));
    if (!mine.length) continue;
    const total = mine.reduce((sum, r) => sum + r.score, 0);
    const top = mine.reduce((a, b) => (b.score > a.score ? b : a));
    if (!best || total > best.total) {
      best = { crop, total, label: top.label, labelScore: top.score,
        diseaseId: diseaseIdFromLabel(top.label) };
    }
  }
  // Model is too unsure about our crops: do not force its answer.
  if (!best || best.total < 0.12) return null;
  return best;
}

// ---------- 3. Combine AI model + colour/shape into one detection ----------

function combineDetection(features, model) {
  const shape = guessCropFromShape(features);
  const colour = diseaseFromColours(features);
  const basisEn = "Leaf colours: green " + features.green + "%, yellow " +
    features.yellow + "%, brown " + features.brown + "%, white " +
    features.white + "%. Spot areas " + features.spotAreas + "%.";
  const basisTa = "இலை நிறங்கள்: பச்சை " + features.green + "%, மஞ்சள் " +
    features.yellow + "%, பழுப்பு " + features.brown + "%, வெள்ளை " +
    features.white + "%. புள்ளி பகுதிகள் " + features.spotAreas + "%.";
  if (model) {
    const agree = model.diseaseId === colour.diseaseId;
    // Clear model + colour agreement = high %, still capped at 96.
    const confidence = Math.max(62, Math.min(96, Math.round(
      60 + model.total * 45 + (agree ? 10 : 0) + Math.min(8, colour.strength / 12))));
    return {
      crop: model.crop, diseaseId: model.diseaseId,
      symptoms: colour.symptoms, confidence, method: "ai+colour",
      modelLabel: model.label,
      modelScore: Math.round(model.labelScore * 100),
      basis_en: "AI model detected: " + model.label + " (" +
        Math.round(model.labelScore * 100) + "%). " + basisEn,
      basis_ta: "AI மாதிரி கண்டறிந்தது: " + model.label + " (" +
        Math.round(model.labelScore * 100) + "%). " + basisTa,
    };
  }
  return {
    crop: shape.crop, diseaseId: colour.diseaseId,
    symptoms: colour.symptoms, confidence: colour.confidence,
    method: "colour+shape", modelLabel: null, modelScore: 0,
    basis_en: "Leaf colour + shape analysis (AI model could not load). " + basisEn,
    basis_ta: "இலை நிறம் + வடிவ பகுப்பாய்வு (AI மாதிரி ஏற்ற முடியவில்லை). " + basisTa,
  };
}

// ---------- 4. Browser-only AI model loading (Transformers.js CDN) ----------

const PLANT_MODEL_ID =
  "onnx-community/mobilenet_v2_1.0_224-plant-disease-identification-ONNX";
let plantModelPromise = null;
// Start loading early (leaf screen open) so scanning after the photo is
// fast. This is only model loading, not scanning the leaf.
function preloadPlantModel() {
  if (typeof window === "undefined" || plantModelPromise) return plantModelPromise;
  plantModelPromise = (async () => {
    const mod = await import(
      "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/+esm");
    mod.env.allowLocalModels = false;
    return mod.pipeline("image-classification", PLANT_MODEL_ID, { dtype: "fp32" });
  })();
  plantModelPromise.catch(() => { plantModelPromise = null; });
  return plantModelPromise;
}
// Classify the actual photo; timeout/failure returns null (fallback).
async function classifyPhotoWithModel(photoUrl, timeoutMs) {
  try {
    const work = (async () => {
      const classifier = await preloadPlantModel();
      const results = await classifier(photoUrl, { topk: 38 });
      return mapModelResults(results);
    })();
    const timeout = new Promise((resolve) =>
      setTimeout(() => resolve(null), timeoutMs || 20000));
    return await Promise.race([work, timeout]);
  } catch (error) {
    return null;
  }
}
