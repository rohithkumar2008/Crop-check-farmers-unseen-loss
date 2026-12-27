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
  mapModelResults, combineDetection, trainedCropGuess, trainedPartGuess,
  stemDiseaseFromColours, leafPresenceGate, checkLeaf, improvementPlan,
  photoQuality } = sandbox;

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

// Our trained crop layer, real recorded model outputs 27 Dec 2026.
// Paddy photo: plant model wrongly says maize 98%, rice model says
// Rice Brown Spot ~100% -> trained layer must pick paddy (old pipeline
// got paddy 0/100; retrained with Nittin data, cross-check paddy 100/100).
const paddyFeatures = { green: 67, yellow: 13, brown: 2, white: 0, dark: 0,
  coverage: 82, elongation: 1, spotAreas: 4, aspect: 1 };
const paddyPlant = [{ label: "Corn (Maize) with Northern Leaf Blight", score: 0.978 },
  { label: "Corn (Maize) with Cercospora and Gray Leaf Spot", score: 0.009 }];
const paddyRice = [{ label: "Rice___Brown_Spot", score: 0.999 },
  { label: "Rice___Leaf_Blast", score: 0.001 }];
check("trained layer picks paddy, not maize",
  trainedCropGuess(paddyFeatures, paddyPlant, paddyRice).crop === "paddy");
const paddyDetect = combineDetection(paddyFeatures, paddyPlant, paddyRice);
check("paddy auto-detected with leaf-spot disease",
  paddyDetect.crop === "paddy" && paddyDetect.diseaseId === "leaf-spot" &&
  paddyDetect.basis_en.includes("472 labelled"));
// Banana photo (sigatoka): neither model has banana; trained layer
// learned the pattern (cross-check banana 61/64, old pipeline 0/64).
const bananaFeatures = { green: 12, yellow: 28, brown: 29, white: 2, dark: 12,
  coverage: 69, elongation: 1, spotAreas: 63, aspect: 1.33 };
const bananaPlant = [{ label: "Healthy Blueberry Plant", score: 0.228 },
  { label: "Bell Pepper with Bacterial Spot", score: 0.097 },
  { label: "Apple Scab", score: 0.087 },
  { label: "Tomato with Target Spot", score: 0.065 }];
const bananaRice = [{ label: "Wheat___Healthy", score: 0.932 },
  { label: "Invalid", score: 0.025 }, { label: "Rice___Brown_Spot", score: 0.014 }];
check("trained layer picks banana with no banana model",
  trainedCropGuess(bananaFeatures, bananaPlant, bananaRice).crop === "banana");
const bananaDetect = combineDetection(bananaFeatures, bananaPlant, bananaRice);
check("banana disease from leaf colours",
  bananaDetect.crop === "banana" && bananaDetect.diseaseId === "leaf-spot");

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

// Stem support: recorded real tomato bacterial-wilt stem crop features
// (27 Dec 2026, Sichuan tomato dataset Wilt_Stem box). Our trained
// leaf-vs-stem layer: 5-fold cross-check 352/406 part correct.
const stemFeatures = { green: 25, yellow: 7, brown: 5, white: 0, dark: 39,
  coverage: 37, elongation: 1, spotAreas: 22, edge: 2.6, vedge: 0.6,
  gstd: 23.2, colPeak: 43, rowPeak: 42.1, centreGreen: 34.2,
  centreBrown: 27.1, sat: 31.7, band: 29.3, aspect: 1 };
check("trained part layer detects stem photo",
  trainedPartGuess(stemFeatures).part === "stem");
check("trained part layer keeps leaf photo as leaf",
  trainedPartGuess(diseased).part === "leaf");
const stemDetect = combineDetection(stemFeatures, null, null);
check("stem auto-detected with stem disease, no manual part selection",
  stemDetect.part === "stem" && stemDetect.diseaseId === "stem-rot" &&
  stemDetect.basis_en.includes("406 labelled") &&
  stemDetect.basis_ta.includes("406"));
check("leaf detection still returns leaf part",
  combineDetection(diseased, null).part === "leaf");
// Stem disease categories from stem colours.
check("healthy stem detected", stemDiseaseFromColours(
  { green: 78, yellow: 6, brown: 2, dark: 2, spotAreas: 0, centreBrown: 2 })
  .diseaseId === "healthy-stem");
check("stem rot detected", stemDiseaseFromColours(
  { green: 20, yellow: 10, brown: 28, dark: 18, spotAreas: 55, centreBrown: 45 })
  .diseaseId === "stem-rot");
check("bacterial wilt stem detected", stemDiseaseFromColours(
  { green: 42, yellow: 24, brown: 6, dark: 6, spotAreas: 18, centreBrown: 10 })
  .diseaseId === "bacterial-wilt");
check("stem borer holes detected", stemDiseaseFromColours(
  { green: 48, yellow: 12, brown: 6, dark: 20, spotAreas: 32, centreBrown: 20 })
  .diseaseId === "stem-borer");
// Backend stem result: solution + stem improvement plan + weather.
const stemResult = checkLeaf("tomato", stemDetect.symptoms, stemFeatures,
  { temperature: 31, humidity: 85, rainChance: 70 });
check("backend stem result has Tamil name, advice, 7-day warning",
  stemResult.disease_id === "stem-rot" && stemResult.disease_ta.length > 3 &&
  stemResult.advice_ta.length > 10 && stemResult.after_7_days_en.length > 10);
check("stem improvement plan today/next/7-days Tamil + English",
  stemResult.plan_en.length === 3 && stemResult.plan_ta.length === 3 &&
  stemResult.plan_en[0].includes("Today") &&
  stemResult.plan_en[2].includes("7 days"));
check("every stem disease has an improvement plan",
  ["stem-rot", "bacterial-wilt", "stem-borer", "healthy-stem"].every((id) =>
    improvementPlan(id).en.length === 3 && improvementPlan(id).ta.length === 3));
check("weather spray timing preserved for stem result",
  stemResult.spray_timing_en.includes("Do not spray today"));

// Live camera inside scan box: pure capture-state helpers.
vm.runInContext(fs.readFileSync(
  path.join(root, "frontend/src/pages/leaf-check.js"), "utf8"), sandbox);
const { cameraConstraints, captureSize, cameraErrorKey } = sandbox;
check("camera prefers rear camera, no audio",
  cameraConstraints().video.facingMode.ideal === "environment" &&
  cameraConstraints().audio === false);
check("capture keeps camera shape, caps long side at 1280",
  captureSize(1920, 1080).width === 1280 &&
  captureSize(1920, 1080).height === 720 &&
  captureSize(800, 600).width === 800);
check("capture size falls back when camera size unknown",
  captureSize(0, 0).width === 640 && captureSize(0, 0).height === 480);
check("camera permission error shows denied message key",
  cameraErrorKey({ name: "NotAllowedError" }) === "cameraDenied" &&
  cameraErrorKey({ name: "NotFoundError" }) === "cameraNotAvailable" &&
  cameraErrorKey(null) === "cameraNotAvailable");

// Leaf/stem presence gate: unwanted photos get NO disease result.
// Recorded face photo features + model scores (face scan bug report):
// plant model wrongly said Bell Pepper 99%, rice model Invalid 99%.
const faceFeatures = { green: 0, yellow: 18, brown: 11, white: 19, dark: 8,
  coverage: 29, spotAreas: 20, centreGreen: 0, centreSkin: 38, skin: 51,
  sat: 33, edge: 3.6, colPeak: 5, centreBrown: 10 };
const facePlant = [{ label: "Bell Pepper with Bacterial Spot", score: 0.99 }];
const faceRice = [{ label: "Invalid", score: 0.99 }];
check("face photo rejected by gate, no leaf spot disease",
  leafPresenceGate(faceFeatures, facePlant, faceRice).detected === false &&
  combineDetection(faceFeatures, facePlant, faceRice).rejected === true &&
  combineDetection(faceFeatures, facePlant, faceRice).diseaseId === null);
// Blank wall / screenshot: white, low saturation, no green centre.
check("blank wall photo rejected",
  leafPresenceGate({ green: 0, yellow: 2, brown: 3, white: 78, dark: 0,
    coverage: 5, centreGreen: 0, centreSkin: 4, sat: 6, edge: 0.4 },
    null, null).detected === false);
// Skin-tone synthetic photo (hand/face colours) rejected offline too.
const skinPhoto = analyseLeafPixels(
  makePixels([[[205, 150, 115], 0.75], [[90, 60, 45], 0.25]], 60, 60), 60, 60);
check("skin-tone photo rejected, skin % measured",
  skinPhoto.skin >= 50 && skinPhoto.centreSkin >= 50 &&
  leafPresenceGate(skinPhoto, null, null).detected === false);
// Real leaf features still accepted, even when rice model says
// Invalid (banana is not a rice-model crop) if centre is green.
check("green leaf accepted despite Invalid score",
  leafPresenceGate({ green: 48, yellow: 8, brown: 6, white: 2, dark: 4,
    coverage: 62, centreGreen: 55, centreSkin: 2, sat: 45, edge: 3 },
    [{ label: "Tomato with Leaf Spot", score: 0.4 }],
    [{ label: "Invalid", score: 0.92 }]).detected === true);
check("diseased leaf synthetic photo accepted by gate",
  leafPresenceGate(diseased, null, null).detected === true);
check("healthy leaf synthetic photo accepted by gate",
  leafPresenceGate(healthy, null, null).detected === true);
// Borderline: low plant coverage but model very sure + not Invalid.
check("borderline leaf rescued when model very confident",
  leafPresenceGate({ green: 5, yellow: 3, brown: 8, white: 1, dark: 10,
    coverage: 16, centreGreen: 6, centreSkin: 3, sat: 25, edge: 2 },
    [{ label: "Tomato with Early Blight", score: 0.98 }],
    [{ label: "Invalid", score: 0.01 }]).detected === true);

// Banana vs paddy field photo (Mr Rohith bug report): paddy field
// with grain heads was called Banana 95%. Recorded model scores +
// colours from that photo; retrained layer must not be confident.
const paddyField = { green: 16, yellow: 34, brown: 6, white: 21, dark: 9,
  coverage: 56, spotAreas: 12, elongation: 1, centreGreen: 26,
  centreSkin: 18, sat: 52, edge: 6, colPeak: 32, vedge: 1.8,
  gstd: 20, rowPeak: 20, transRow: 18, transCol: 14, greenBlob: 18 };
const paddyFieldPlant = [
  { label: "Potato with Early Blight", score: 0.537 },
  { label: "Potato with Late Blight", score: 0.243 },
  { label: "Tomato with Late Blight", score: 0.037 },
  { label: "Corn (Maize) with Northern Leaf Blight", score: 0.032 }];
const paddyFieldRice = [
  { label: "Wheat___Brown_Rust", score: 0.315 },
  { label: "Invalid", score: 0.191 },
  { label: "Corn___Gray_Leaf_Spot", score: 0.166 },
  { label: "Wheat___Yellow_Rust", score: 0.145 },
  { label: "Rice___Leaf_Blast", score: 0.098 }];
const pf = combineDetection(paddyField, paddyFieldPlant, paddyFieldRice);
check("paddy field photo now detected as paddy, not banana",
  pf.rejected !== true && pf.crop === "paddy" && pf.part === "leaf");
// Clear paddy leaf: rice model sure -> paddy, high confidence allowed.
const clearPaddy = combineDetection(
  { green: 54, yellow: 2, brown: 1, white: 8, dark: 0, coverage: 57,
    spotAreas: 7, elongation: 1, centreGreen: 70, centreSkin: 1,
    sat: 50, edge: 2, colPeak: 12 },
  [{ label: "Healthy Corn (Maize) Plant", score: 0.56 },
   { label: "Corn (Maize) with Northern Leaf Blight", score: 0.04 }],
  [{ label: "Rice___Brown_Spot", score: 0.999 },
   { label: "Invalid", score: 0.0001 }]);
check("clear paddy leaf detected as paddy (borderline part capped)",
  clearPaddy.crop === "paddy" && clearPaddy.confidence <= 68);

// Wrong/unwanted leaf: round tree leaf (Mr Rohith screenshot) was
// called Banana 92%. Plant model top is Grape 84% (unsupported).
const roundLeaf = combineDetection(
  { green: 59, yellow: 1, brown: 1, white: 22, dark: 13, coverage: 61,
    spotAreas: 9, elongation: 1, centreGreen: 81, centreSkin: 1,
    sat: 26, edge: 4.2, colPeak: 20 },
  [{ label: "Healthy Grape Plant", score: 0.84 },
   { label: "Healthy Bell Pepper Plant", score: 0.04 },
   { label: "Healthy Tomato Plant", score: 0.02 }],
  [{ label: "Potato___Healthy", score: 0.35 },
   { label: "Corn___Gray_Leaf_Spot", score: 0.30 },
   { label: "Invalid", score: 0.23 }]);
check("wrong round leaf rejected as not supported, no banana disease",
  roundLeaf.rejected === true && roundLeaf.reason === "wrong-leaf" &&
  roundLeaf.crop === null && roundLeaf.diseaseId === null);
// Apple leaf (unsupported PlantVillage crop) also rejected.
const appleLeaf = combineDetection(
  { green: 45, yellow: 5, brown: 15, white: 2, dark: 8, coverage: 65,
    spotAreas: 25, elongation: 1.2, centreGreen: 55, centreSkin: 1,
    sat: 40, edge: 3, colPeak: 20 },
  [{ label: "Apple with Black Rot", score: 0.99 }],
  [{ label: "Invalid", score: 0.9 }]);
check("unsupported apple leaf rejected as wrong leaf",
  appleLeaf.rejected === true && appleLeaf.reason === "wrong-leaf");

// Paddy held in hand (Mr Rohith screenshot): skin centre high, but
// leaf dominates -> gate accepts, crop is paddy/unsure, never
// confident banana. Face-only photos above still rejected.
const paddyHand = combineDetection(
  { green: 20, yellow: 13, brown: 11, white: 39, dark: 8, coverage: 44,
    spotAreas: 21, elongation: 1, centreGreen: 6, centreSkin: 62,
    sat: 34, edge: 4.2, colPeak: 45, vedge: 1.7, gstd: 32, rowPeak: 16, transRow: 11.4, transCol: 6.5, greenBlob: 13 },
  [{ label: "Bell Pepper with Bacterial Spot", score: 0.383 },
   { label: "Tomato with Early Blight", score: 0.092 },
   { label: "Corn (Maize) with Cercospora and Gray Leaf Spot", score: 0.052 }],
  [{ label: "Invalid", score: 0.386 },
   { label: "Corn___Gray_Leaf_Spot", score: 0.315 },
   { label: "Wheat___Yellow_Rust", score: 0.143 },
   { label: "Rice___Leaf_Blast", score: 0.036 }]);
check("paddy in hand accepted, not confident banana",
  paddyHand.rejected !== true && paddyHand.confidence <= 68 &&
  (paddyHand.crop === "paddy" || paddyHand.unsure === true));

// Not-detected alternative: manual check opens crop/symptom section.
sandbox.state = { rejectedPhoto: true, manualCheck: false };
let manualCard = { open: false, scrollIntoView() {} };
sandbox.document = { getElementById: () => manualCard };
sandbox.openManualCheck();
check("manual alternative opens and clears rejected block",
  sandbox.state.manualCheck === true &&
  sandbox.state.rejectedPhoto === false && manualCard.open === true);

// Dry maize cob (Mr Rohith screenshot) was "Leaf is not detected":
// yellow-brown skin-like colours, but both models agree Corn.
const maizeCob = combineDetection(
  { green: 6, yellow: 40, brown: 29, white: 14, dark: 4, coverage: 75,
    spotAreas: 20, elongation: 1, centreGreen: 4, centreSkin: 80,
    sat: 45, edge: 6.7, colPeak: 24, vedge: 1.4, gstd: 22, rowPeak: 15, transRow: 11.7, transCol: 10.7, greenBlob: 4 },
  [{ label: "Corn (Maize) with Cercospora and Gray Leaf Spot", score: 0.217 },
   { label: "Corn (Maize) with Northern Leaf Blight", score: 0.111 },
   { label: "Corn (Maize) with Common Rust", score: 0.059 }],
  [{ label: "Corn___Gray_Leaf_Spot", score: 0.381 },
   { label: "Invalid", score: 0.328 },
   { label: "Wheat___Brown_Rust", score: 0.227 }]);
check("dry maize cob accepted as maize, not rejected",
  maizeCob.rejected !== true && maizeCob.crop === "maize");

// Maize field photo was Banana stem / Stem Rot high severity.
// Now: accepted as field scene, not confident banana stem rot.
const maizeField = combineDetection(
  { green: 6, yellow: 14, brown: 11, white: 26, dark: 29, coverage: 28,
    spotAreas: 38, elongation: 1, centreGreen: 7, centreSkin: 16,
    sat: 43, edge: 8.1, colPeak: 47, vedge: 1.7, gstd: 35, rowPeak: 25, transRow: 26.7, transCol: 17.7, greenBlob: 2 },
  [{ label: "Tomato with Early Blight", score: 0.246 },
   { label: "Tomato with Target Spot", score: 0.184 }],
  [{ label: "Wheat___Yellow_Rust", score: 0.695 },
   { label: "Invalid", score: 0.149 },
   { label: "Corn___Common_Rust", score: 0.097 }]);
check("maize field not confident banana stem rot",
  maizeField.rejected === true || maizeField.crop !== "banana" ||
  maizeField.confidence <= 68);


// Paddy panicle photo (Mr Rohith): was Banana 68% nutrient. Thin
// blades (transRow 18.8) + yellow grain + plant Potato score +
// rice Wheat score now give paddy top-1, leaf part.
const panicle = combineDetection(
  { green: 22, yellow: 39, brown: 6, white: 4, dark: 11, coverage: 67,
    spotAreas: 7, elongation: 1, centreGreen: 16, centreSkin: 26,
    sat: 66, edge: 6.1, vedge: 1.4, gstd: 21, colPeak: 27, rowPeak: 20,
    transRow: 18.8, transCol: 14.3, greenBlob: 18 },
  [{ label: "Potato with Early Blight", score: 0.38 },
   { label: "Potato with Late Blight", score: 0.24 },
   { label: "Corn (Maize) with Northern Leaf Blight", score: 0.09 }],
  [{ label: "Wheat___Yellow_Rust", score: 0.38 },
   { label: "Wheat___Brown_Rust", score: 0.21 },
   { label: "Invalid", score: 0.10 },
   { label: "Rice___Leaf_Blast", score: 0.09 }]);
check("paddy panicle photo detected as paddy leaf, not banana",
  panicle.rejected !== true && panicle.crop === "paddy" &&
  panicle.part === "leaf");
// Dry maize cob/field (Mr Rohith): was Leaf is not detected.
const maizeCob2 = combineDetection(
  { green: 2, yellow: 47, brown: 34, white: 6, dark: 3, coverage: 82,
    spotAreas: 62, elongation: 1, centreGreen: 1, centreSkin: 89,
    sat: 50, edge: 7.1, vedge: 1.5, gstd: 19, colPeak: 14, rowPeak: 15,
    transRow: 12.4, transCol: 9.7, greenBlob: 1 },
  [{ label: "Corn (Maize) with Cercospora and Gray Leaf Spot", score: 0.20 },
   { label: "Corn (Maize) with Northern Leaf Blight", score: 0.16 }],
  [{ label: "Wheat___Brown_Rust", score: 0.47 },
   { label: "Corn___Gray_Leaf_Spot", score: 0.32 },
   { label: "Invalid", score: 0.10 }]);
check("dry maize cob accepted as maize, gate does not reject",
  maizeCob2.rejected !== true && maizeCob2.crop === "maize");
// Broad green leaves (Mr Rohith): was Paddy 84% Healthy. Big green
// blob + few crossings must not be confident paddy/maize.
const broadLeafCase = combineDetection(
  { green: 49, yellow: 2, brown: 0, white: 0, dark: 20, coverage: 51,
    spotAreas: 0, elongation: 1, centreGreen: 55, centreSkin: 0,
    sat: 45, edge: 3.3, vedge: 1.1, gstd: 30, colPeak: 30, rowPeak: 40,
    transRow: 9.2, transCol: 7.5, greenBlob: 60 },
  [{ label: "Tomato with Leaf Mold", score: 0.35 },
   { label: "Tomato with Early Blight", score: 0.33 }],
  [{ label: "Rice___Healthy", score: 0.55 },
   { label: "Invalid", score: 0.20 }]);
check("broad leaf not confident paddy (broad crop or unsure cap)",
  broadLeafCase.rejected === true ||
  (broadLeafCase.crop !== "paddy" && broadLeafCase.confidence <= 68));
// Pepper/broad leaf (Mr Rohith): green 53%, spot 0%, was Banana
// Leaf Spot. Disease guard: no spot evidence -> not Leaf Spot.
const pepperCase = combineDetection(
  { green: 53, yellow: 0, brown: 0, white: 6, dark: 5, coverage: 53,
    spotAreas: 0, elongation: 1, centreGreen: 60, centreSkin: 0,
    sat: 45, edge: 3.9, vedge: 1, gstd: 30, colPeak: 15, rowPeak: 40,
    transRow: 8.5, transCol: 8.4, greenBlob: 50 },
  [{ label: "Healthy Bell Pepper Plant", score: 0.30 },
   { label: "Tomato Yellow Leaf Curl Virus", score: 0.22 }],
  [{ label: "Invalid", score: 0.35 },
   { label: "Wheat___Healthy", score: 0.24 }]);
check("pepper broad leaf maps to chilli, disease not leaf spot at spot 0%",
  pepperCase.rejected !== true && pepperCase.crop === "chilli" &&
  pepperCase.diseaseId !== "leaf-spot");
check("colour disease guard: spot 0% green leaf is healthy",
  diseaseFromColours({ green: 53, yellow: 0, brown: 0, white: 6,
    dark: 5, spotAreas: 0 }).diseaseId === "healthy");
// Thin vs broad texture features from synthetic pixels.
const striped = analyseLeafPixels(makePixels(
  [[GREEN, 0.5], [WHITE, 0.5]], 60, 60), 60, 60);
// Paddy panicle IN HAND regression (Mr Rohith screenshot 27 Dec):
// was Banana leaf Leaf Spot 95%. Extracted photo features + real
// model outputs: skin 36%, centre skin 70%, green 37%, yellow 23%,
// rice Rice+Wheat 54%. Must be paddy/unsure capped, never banana 95.
const paddyHandPanicle = combineDetection(
  { green: 37, yellow: 23, brown: 16, white: 1, dark: 9, coverage: 76,
    spotAreas: 26, elongation: 1.4, centreGreen: 2, centreSkin: 70,
    skin: 36, sat: 57, edge: 4.4, vedge: 1, gstd: 18, colPeak: 22,
    rowPeak: 17, transRow: 10.6, transCol: 9.8, greenBlob: 21 },
  [{ label: "Tomato with Bacterial Spot", score: 0.29 },
   { label: "Corn (Maize) with Cercospora and Gray Leaf Spot", score: 0.16 },
   { label: "Corn (Maize) with Northern Leaf Blight", score: 0.11 },
   { label: "Bell Pepper with Bacterial Spot", score: 0.06 }],
  [{ label: "Wheat___Brown_Rust", score: 0.30 },
   { label: "Rice___Leaf_Blast", score: 0.24 },
   { label: "Corn___Common_Rust", score: 0.16 },
   { label: "Corn___Gray_Leaf_Spot", score: 0.14 },
   { label: "Invalid", score: 0.08 }]);
check("paddy panicle in hand not confident banana (cap 62, unsure)",
  paddyHandPanicle.rejected !== true &&
  paddyHandPanicle.crop === "paddy" &&
  paddyHandPanicle.unsure === true &&
  paddyHandPanicle.confidence <= 62 &&
  (paddyHandPanicle.cropProbability || 0) <= 68);
// Banana by elimination (no banana model) is never 95% confident.
check("banana by elimination capped unsure, never 95%",
  bananaDetect.crop !== "banana" || bananaDetect.confidence <= 68);

check("texture features present (transitions + green blob)",
  striped.transRow !== undefined && striped.greenBlob !== undefined);


// Real satellite tiles + dark theme + weather API still present.
vm.runInContext(fs.readFileSync(
  path.join(root, "frontend/src/pages/satellite.js"), "utf8"), sandbox);
const tile = sandbox.satelliteTileXY(9.99, 77.34, 15);
check("satellite tile maths for Bodinayakanur",
  tile.x > 23000 && tile.x < 24000 && tile.y > 15000 && tile.y < 16000);
check("Esri World Imagery tile URL format",
  sandbox.satelliteTileUrl(9.99, 77.34, 15, 0, 0).includes(
    "server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/15/"));
check("satellite tiles html has 9 tiles + fallback handler",
  (sandbox.satelliteTilesHtml(9.99, 77.34).match(/sat-tile/g) || []).length === 9 &&
  sandbox.satelliteTilesHtml(9.99, 77.34).includes("satelliteFallback"));
const i18nSrc = fs.readFileSync(
  path.join(root, "frontend/src/components/i18n.js"), "utf8");
check("dark theme saved in localStorage, default light",
  i18nSrc.includes('cropCheckTheme') && i18nSrc.includes('"light"') &&
  i18nSrc.includes("dataset.theme"));
const weatherSrc = fs.readFileSync(
  path.join(root, "frontend/src/components/weather.js"), "utf8");
check("weather API Open-Meteo frontend + spray timing present",
  weatherSrc.includes("api.open-meteo.com") &&
  weatherSrc.includes("loadWeatherCard") &&
  weatherSrc.includes("loadWeatherAdvice"));

// Image quality check: good leaf passes, blurry/dark/small rejected.
// Sharp checkerboard leaf texture vs smooth gradient (blurry).
function checkerPixels(w, h, dark) {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const on = (x + y) % 2 === 0;
    const rgb = dark ? (on ? [8, 30, 10] : [5, 18, 6])
      : (on ? [40, 150, 50] : [25, 95, 35]);
    px.set([rgb[0], rgb[1], rgb[2], 255], (y * w + x) * 4);
  }
  return px;
}
function gradientPixels(w, h) {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const g = 90 + Math.round(60 * x / w);
    px.set([40, g, 45, 255], (y * w + x) * 4);
  }
  return px;
}
const sharpLeaf = analyseLeafPixels(checkerPixels(120, 120, false), 120, 120);
check("quality features present (brightness + sharpness)",
  sharpLeaf.brightness > 42 && sharpLeaf.sharpness > 7);
check("good clear leaf photo passes quality check",
  photoQuality(sharpLeaf, 1280, 960).ok === true);
const blurryLeaf = analyseLeafPixels(gradientPixels(120, 120), 120, 120);
check("blurry photo rejected by quality check",
  photoQuality(blurryLeaf, 1280, 960).issues.includes("blurry"));
const darkLeaf = analyseLeafPixels(checkerPixels(120, 120, true), 120, 120);
check("dark photo rejected by quality check",
  photoQuality(darkLeaf, 1280, 960).issues.includes("dark"));
check("tiny photo rejected by quality check",
  photoQuality(sharpLeaf, 160, 120).issues.includes("small"));
check("normal phone size not called small",
  !photoQuality(sharpLeaf, 640, 480).issues.includes("small"));
// Officer guidance + quality messages exist in both languages.
const leafSrc = fs.readFileSync(
  path.join(root, "frontend/src/pages/leaf-check.js"), "utf8");
const resultSrc = fs.readFileSync(
  path.join(root, "frontend/src/pages/result.js"), "utf8");
check("quality gate wired before models with retake/manual options",
  leafSrc.includes("photoQuality(features") &&
  leafSrc.includes("photoQualitySub") &&
  leafSrc.includes("openManualCheck()"));
check("officer confirmation card prominent on result",
  resultSrc.includes("officer-card") && resultSrc.includes("officerTitle") &&
  resultSrc.includes("officerSub"));
check("quality + officer i18n keys in English and Tamil",
  ["photoBlurry", "photoDark", "photoSmall", "photoQualitySub",
   "officerTitle", "officerSub"].every((k) =>
    (i18nSrc.match(new RegExp(k + ":", "g")) || []).length === 2));
const readmeSrc = fs.readFileSync(path.join(root, "README.md"), "utf8");
check("README screen section says 472, not stale 394",
  readmeSrc.includes("472 labelled photos, incl. Nittin") &&
  readmeSrc.includes("Python"));

console.log("\nAll " + passed + " auto-detect tests passed.");
