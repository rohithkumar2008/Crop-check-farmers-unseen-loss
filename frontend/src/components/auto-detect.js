// Automatic leaf detection from the farmer's photo (Rohithkumar).
// Farmer does NOT select tomato/banana manually. After the photo is
// taken/uploaded, this file detects crop + disease by itself:
//   1. Two real pretrained AI models run in the browser through
//      Transformers.js CDN. No key, no server:
//      a) MobileNetV2 PlantVillage (38 classes) - tomato, maize,
//         bell pepper (chilli family).
//      b) ViT crop model (cabrel09, MIT) - rice/paddy and maize
//         classes the first model does not have.
//   2. OUR OWN TRAINED crop layer (27 Dec 2026): a small logistic-
//      regression classifier we trained on 420 labelled photos
//      (394 leaf photos: banana 64, paddy 100, tomato 40, maize 36,
//      chilli 34, public Hugging Face datasets incl. Nittin dataset;
//      plus 26 banana/paddy field-scene photos, Wikimedia Commons,
//      added 27 Dec after a paddy field photo was called banana).
//      Inputs are the two model scores + leaf colour/shape features.
//      5-fold cross-check on 420: 412/420 crop correct (banana
//      71/75, paddy 111/115). Weights are below as plain numbers.
//      The base models are pretrained by others; only this small
//      combining layer is trained by us - we say so honestly.
//   3. Leaf colour + shape analysis always runs and decides the
//      disease for banana (no free banana model we could verify).
//   4. If internet/CDN fails, colour+shape alone gives the result,
//      so the app never breaks. We say which method was used.
//   5. STEM support (27 Dec 2026): diseases also come in the stem.
//      No free stem model we could verify exists, so we trained our
//      own leaf-vs-stem part layer (logistic regression, colour +
//      texture features) on 406 labelled photos: 106 tomato bacterial
//      -wilt stem crops + 300 leaf crops (tomato/banana/paddy) from
//      public Hugging Face datasets. 5-fold cross-check: part correct
//      352/406 (87%: stem 76/106, leaf 276/300). Stem disease then
//      comes from stem colour/texture rules calibrated on those stem
//      photos + 120 banana-tree photos (fusarium wilt / healthy):
//      stem-rot, bacterial-wilt, stem-borer, healthy-stem. Honest
//      lower confidence than leaf AI; farmer can correct leaf/stem.
//   6. LEAF/STEM PRESENCE GATE (27 Dec 2026): a face/object photo
//      must NOT get a disease. Gate score from green centre, plant
//      coverage, skin-tone centre, saturation and the rice model's
//      "Invalid" score. Tuned on 394 labelled leaf photos + 17
//      non-leaf photos (7 faces, objects/scenes): leaf accepted
//      385/394, non-leaf rejected 16/17, faces rejected 7/7.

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
  // Texture/structure features for leaf-vs-stem part detection.
  // A stem photo is a vertical band with strong side edges; a leaf
  // photo is a broad green surface. Same features used in training.
  const gray = new Float32Array(total);
  const isPlant = new Uint8Array(total);
  const isGreen = new Uint8Array(total);
  const isBrownDark = new Uint8Array(total);
  const isSkin = new Uint8Array(total);
  let satSum = 0, skinPx = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4, p = y * width + x;
      const r = px[i], g = px[i + 1], b = px[i + 2];
      const hi = Math.max(r, g, b), lo = Math.min(r, g, b);
      gray[p] = (r + g + b) / 3;
      satSum += hi > 0 ? (hi - lo) / hi : 0;
      let kind = "other";
      if (hi > 205 && hi - lo < 38) kind = "white";
      else if (hi < 75) kind = "dark";
      else if (g > r + 12 && g >= b) kind = "green";
      else if (r > 135 && g > 105 && b < 135 && r >= g - 25) kind = "yellow";
      else if (r > g && g > b && r < 200) kind = "brown";
      if (kind === "green" || kind === "yellow" || kind === "brown") isPlant[p] = 1;
      if (kind === "green") isGreen[p] = 1;
      if (kind === "brown" || kind === "dark") isBrownDark[p] = 1;
      // Skin-tone rule (face/hand): red clearly above green/blue.
      // Yellow/brown diseased leaves can also match, so the gate
      // below combines this with green centre + model scores.
      if (r > 80 && g > 30 && b > 15 && r > g + 12 && r > b + 20 &&
          hi - lo > 18) { isSkin[p] = 1; skinPx++; }
    }
  }
  let dxSum = 0, dySum = 0, gMean = 0;
  for (let p = 0; p < total; p++) gMean += gray[p];
  gMean /= total;
  let gVar = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      gVar += (gray[p] - gMean) * (gray[p] - gMean);
      if (x + 1 < width) dxSum += Math.abs(gray[p + 1] - gray[p]);
      if (y + 1 < height) dySum += Math.abs(gray[p + width] - gray[p]);
    }
  }
  const dxMean = dxSum / Math.max(1, height * (width - 1));
  const dyMean = dySum / Math.max(1, (height - 1) * width);
  const colPlant = new Array(width).fill(0);
  const rowPlant = new Array(height).fill(0);
  let centreGreen = 0, centreBrown = 0, centreSkin = 0, centreCount = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      colPlant[x] += isPlant[p] / height;
      rowPlant[y] += isPlant[p] / width;
      if (x >= width / 3 && x < (2 * width) / 3) {
        centreCount++;
        centreGreen += isGreen[p];
        centreBrown += isBrownDark[p];
        centreSkin += isSkin[p];
      }
    }
  }
  const plantMean = leafPx / total;
  const colMean = colPlant.reduce((a, b) => a + b, 0) / width;
  const rowMean = rowPlant.reduce((a, b) => a + b, 0) / height;
  let band = 0;
  const bandW = Math.max(1, (width / 5) | 0);
  for (let start = 0; start + bandW <= width; start += 4) {
    let s = 0;
    for (let x = start; x < start + bandW; x++) s += colPlant[x];
    band = Math.max(band, s / bandW);
  }
  const round1 = (n) => Math.round(n * 10) / 10;
  return {
    green: pct(count.green), yellow: pct(count.yellow),
    brown: pct(count.brown), white: pct(count.white), dark: pct(count.dark),
    coverage: pct(leafPx),
    elongation: Math.round((Math.max(boxW, boxH) / Math.min(boxW, boxH)) * 10) / 10,
    spotAreas: leafCells ? Math.round((spots / leafCells) * 100) : 0,
    edge: round1(((dxMean + dyMean) / 2 / 255) * 100),
    vedge: Math.round((dxMean / Math.max(1, dyMean)) * 100) / 100,
    gstd: round1((Math.sqrt(gVar / total) / 255) * 100),
    colPeak: round1((Math.max(...colPlant) - colMean) * 100),
    rowPeak: round1((Math.max(...rowPlant) - rowMean) * 100),
    centreGreen: round1((centreGreen / Math.max(1, centreCount)) * 100),
    centreBrown: round1((centreBrown / Math.max(1, centreCount)) * 100),
    skin: pct(skinPx),
    centreSkin: round1((centreSkin / Math.max(1, centreCount)) * 100),
    sat: round1((satSum / total) * 100),
    band: round1((band - plantMean) * 100),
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

// ---------- 3. Our trained crop layer + combine everything ----------

// Trained by us on 420 labelled photos (see header). Feature order:
// plant tomato/maize/chilli/other/top, rice paddy/maize/potato/wheat/
// invalid/top, green/yellow/brown/white/dark/coverage/spotAreas/aspect.
const TRAINED_CROPS = ["tomato", "banana", "paddy", "chilli", "maize"];
const TRAINED_MEAN = [0.3873,0.2473,0.1143,0.2511,0.7024,0.2402,0.0937,0.381,0.1188,0.1521,0.8936,0.3732,0.0976,0.1002,0.032,0.1127,0.5712,0.2678,0.355];
const TRAINED_STD = [0.4465,0.3878,0.2799,0.3416,0.2964,0.4059,0.2667,0.4645,0.2801,0.3221,0.1828,0.2707,0.1294,0.1064,0.0637,0.1038,0.2242,0.2342,0.0384];
// One row per feature, one column per crop; last row is the bias.
const TRAINED_WEIGHTS = [
  [0.9869,0.1218,-0.4909,-0.4137,-0.2041],
  [-0.3067,-0.4912,0.4107,-0.1152,0.5024],
  [-0.6835,0.2159,-0.2612,0.9137,-0.1848],
  [-0.3816,0.2216,0.3894,-0.0771,-0.1523],
  [0.3661,-0.654,-0.2087,0.2798,0.2168],
  [-0.1797,-0.2268,0.8912,-0.3042,-0.1806],
  [-0.1788,0.0131,-0.6329,-0.0467,0.8453],
  [0.7978,-0.3494,-0.7333,0.444,-0.159],
  [-0.4959,0.6972,-0.0221,-0.0902,-0.089],
  [-0.3194,0.0565,0.5495,-0.1336,-0.153],
  [0.0395,-0.2944,0.1376,-0.0786,0.196],
  [-0.2375,0.4321,-0.0186,-0.0415,-0.1345],
  [-0.2047,0.1578,0.1581,-0.1854,0.0743],
  [0.1623,0.7835,-0.9017,-0.1195,0.0753],
  [-0.1291,0.0685,0.1188,-0.0161,-0.0421],
  [0.049,0.0906,-0.0222,-0.0035,-0.1139],
  [-0.3267,0.9801,-0.3569,-0.2109,-0.0857],
  [0.0076,-0.1752,0.1138,-0.0207,0.0745],
  [-0.0252,0.7692,-0.5194,-0.0585,-0.1661],
  [0.5389,0.4427,1.2077,-1.0721,-1.1173],
];
function sumScores(results, match) {
  return (Array.isArray(results) ? results : []).filter((r) => r.label.includes(match))
    .reduce((sum, r) => sum + r.score, 0);
}
function topOf(results, match) {
  const mine = (Array.isArray(results) ? results : []).filter((r) => r.label.includes(match));
  return mine.length ? mine.reduce((a, b) => (b.score > a.score ? b : a)) : null;
}
// Build the 19 training features from both models + colour/shape.
function trainedFeatures(features, plantResults, riceResults) {
  const pT = sumScores(plantResults, "Tomato");
  const pM = sumScores(plantResults, "Corn (Maize)");
  const pC = sumScores(plantResults, "Bell Pepper");
  return [pT, pM, pC, Math.max(0, 1 - pT - pM - pC),
    plantResults && plantResults[0] ? plantResults[0].score : 0,
    sumScores(riceResults, "Rice___"), sumScores(riceResults, "Corn___"),
    sumScores(riceResults, "Potato___"), sumScores(riceResults, "Wheat___"),
    sumScores(riceResults, "Invalid"),
    riceResults && riceResults[0] ? riceResults[0].score : 0,
    features.green / 100, features.yellow / 100, features.brown / 100,
    features.white / 100, features.dark / 100, features.coverage / 100,
    features.spotAreas / 100, Math.min(features.elongation || features.aspect || 1, 3) / 3];
}
// Run our trained layer: returns crop probabilities for all 5 crops.
function trainedCropGuess(features, plantResults, riceResults) {
  const x = trainedFeatures(features, plantResults, riceResults);
  const scores = TRAINED_CROPS.map((crop, c) => {
    let s = TRAINED_WEIGHTS[TRAINED_WEIGHTS.length - 1][c];
    for (let i = 0; i < x.length; i++) {
      s += ((x[i] - TRAINED_MEAN[i]) / TRAINED_STD[i]) * TRAINED_WEIGHTS[i][c];
    }
    return s;
  });
  const hi = Math.max(...scores);
  const exps = scores.map((s) => Math.exp(s - hi));
  const total = exps.reduce((a, b) => a + b, 0);
  const probs = {};
  TRAINED_CROPS.forEach((crop, c) => { probs[crop] = exps[c] / total; });
  const crop = TRAINED_CROPS[scores.indexOf(hi)];
  return { crop, probability: probs[crop], probs };
}

// ---------- 3b. Our trained leaf-vs-stem part layer ----------

// Trained by us on 406 labelled photos (106 tomato bacterial-wilt
// stem crops, 300 tomato/banana/paddy leaf crops; see header).
// Feature order: green/yellow/brown/white/dark/coverage/spotAreas/
// edge/vedge/gstd/colPeak/rowPeak/centreGreen/centreBrown/sat/band.
const PART_MEAN = [0.5859,0.0945,0.0569,0.0198,0.0971,0.7374,0.1484,0.0371,0.3302,0.1632,0.1939,0.2003,0.6215,0.1301,0.479,0.1316];
const PART_STD = [0.2815,0.1276,0.0689,0.0304,0.1124,0.1778,0.1716,0.0143,0.1238,0.0387,0.1137,0.1149,0.3104,0.1625,0.1512,0.0816];
const PART_WEIGHTS = [0.0397,0.914,-1.1951,-0.2104,-0.7348,-0.0286,0.9841,-0.6207,-1.783,1.1214,2.528,-0.6397,0.3299,0.1957,-0.7955,-1.318];
const PART_BIAS = -2.0316;
const PART_FEATURES = ["green","yellow","brown","white","dark","coverage",
  "spotAreas","edge","vedge","gstd","colPeak","rowPeak","centreGreen",
  "centreBrown","sat","band"];
// Returns { part: "leaf"|"stem", probability: stem probability 0-1 }.
// Threshold 0.45 gave best cross-check: 352/406 part correct.
function trainedPartGuess(features) {
  // Old/partial feature objects without texture features: keep the
  // previous leaf behaviour. Real photos always carry texture features
  // from analyseLeafPixels.
  if (features.edge === undefined || features.colPeak === undefined) {
    return { part: "leaf", probability: 0 };
  }
  let score = PART_BIAS;
  PART_FEATURES.forEach((name, i) => {
    let value = features[name] || 0;
    value = name === "vedge" ? Math.min(value, 3) / 3 : value / 100;
    score += ((value - PART_MEAN[i]) / PART_STD[i]) * PART_WEIGHTS[i];
  });
  const probability = 1 / (1 + Math.exp(-score));
  return { part: probability >= 0.45 ? "stem" : "leaf", probability };
}

// Stem problem from stem colours/texture. Rules calibrated on 106
// tomato bacterial-wilt stem photos + 60 banana fusarium-wilt and
// 60 healthy banana-tree photos: bacterial-wilt exact 74/106,
// fusarium called stem-rot 60/60, healthy exact 47/60. Stem-borer
// (dark holes) has no labelled photos we could verify, so it needs
// very strong hole evidence and lower confidence - said honestly.
function stemDiseaseFromColours(f) {
  const centreBrown = f.centreBrown || 0;
  if (f.green >= 65 && f.brown < 8 && f.dark < 8 && f.yellow < 15) {
    return { diseaseId: "healthy-stem", symptoms: ["healthy stem", "green stem"],
      confidence: Math.min(88, 58 + Math.round(f.green / 3)) };
  }
  if (f.brown + f.dark >= 30 || centreBrown >= 35 ||
      (f.brown >= 18 && f.spotAreas >= 40)) {
    return { diseaseId: "stem-rot", symptoms: ["stem rot", "brown stem"],
      confidence: Math.min(88, 56 + Math.round((f.brown + f.dark) / 2)) };
  }
  if (f.dark >= 18 && f.spotAreas >= 25 && f.brown < 12) {
    return { diseaseId: "stem-borer", symptoms: ["stem holes", "borer"],
      confidence: 62 };
  }
  return { diseaseId: "bacterial-wilt",
    symptoms: ["stem wilt", "wilting stem"],
    confidence: Math.min(84, 56 + Math.round(f.yellow / 2)) };
}

// Leaf/stem presence gate: is there really a leaf/stem in the photo?
// Face/skin, blank wall, hand, object, screenshot -> rejected, and
// the farmer sees "Leaf is not detected" with no disease result.
// Score tuned on labelled photos (see header). Borderline rescue:
// model very sure + not Invalid, vivid yellow banana leaf, or a
// trained stem part with plant coverage. Unsure -> reject with
// guidance rather than a fake disease.
function leafPresenceGate(features, plantResults, riceResults) {
  const f = features || {};
  const centreGreen = f.centreGreen || 0;
  const centreSkin = f.centreSkin || 0;
  const coverage = f.coverage || 0;
  const invalid = sumScores(riceResults, "Invalid");
  // Dry maize cob/leaf is yellow-brown and looks like skin colour,
  // but both AI models agree it is Corn -> accept (faces/wrong
  // leaves do not get Corn agreement from both models).
  const plantCorn = plantResults
    ? sumScores(plantResults, "Corn (Maize)") : 0;
  const riceCorn = riceResults ? sumScores(riceResults, "Corn___") : 0;
  const cornAgree = plantCorn >= 0.3 && riceCorn >= 0.3;
  const plantTop = plantResults && plantResults[0] ? plantResults[0].score : 0;
  let score = cornAgree ? 3 : 0;
  score += centreGreen >= 15 ? 3 : centreGreen >= 8 ? 2 : centreGreen >= 4 ? 1 : 0;
  score += coverage >= 50 ? 2 : coverage >= 30 ? 1 : 0;
  score += (f.green || 0) >= 20 ? 2 : (f.green || 0) >= 10 ? 1 : 0;
  score -= centreSkin >= 40 ? 3 : centreSkin >= 25 ? 2 : 0;
  if ((f.white || 0) >= 35) score -= 1;      // blank wall / screenshot
  if ((f.sat || 0) < 12) score -= 1;         // washed-out / blank photo
  if (coverage >= 70 && (f.sat || 0) >= 55) score += 2; // yellow banana leaf
  // Leaf held in hand: skin centre is high, but real green leaf
  // dominates the photo (face-only photos have almost no green).
  if ((f.green || 0) >= 15 && coverage >= 40) score += 3;
  if (plantTop >= 0.9 && invalid < 0.5) score += 2;     // model very sure
  // Crop field scene (maize/paddy field, low green coverage, high
  // texture): rice model Wheat score is strong, centre is not skin.
  const wheat = sumScores(riceResults, "Wheat");
  if (wheat >= 0.6 && coverage >= 25 && (f.edge || 0) >= 6 &&
      centreSkin < 25) score += 2;
  // Rice model "Invalid" is a strong unwanted-photo signal, unless
  // the centre is clearly green (banana leaves also score Invalid).
  if (invalid >= 0.85) score -= centreGreen < 15 ? 4 : 3;
  // Stem rescue: trained part layer says stem + real plant coverage,
  // but never when the centre is mostly skin (face/hand).
  const part = trainedPartGuess(f);
  if (part.part === "stem" && coverage >= 45 && centreSkin < 40) score += 3;
  return { detected: score >= 2, score,
    skinCentre: Math.round(centreSkin), invalid: Math.round(invalid * 100) };
}

// combineDetection(features, plantResults, riceResults): raw result
// lists from both models. Old single mapped-model call still works.
function combineDetection(features, plantResults, riceResults) {
  // Unwanted photo (face/object/blank): no crop, no disease, no result.
  const gate = leafPresenceGate(features, plantResults, riceResults);
  if (!gate.detected) {
    return { rejected: true, reason: "not-detected", part: null, crop: null, diseaseId: null,
      symptoms: [], confidence: 0, method: "not-detected", gate,
      modelLabel: null, modelScore: 0,
      basis_en: "Leaf is not detected in this photo.",
      basis_ta: "இந்த புகைப்படத்தில் இலை கண்டறியப்படவில்லை." };
  }
  // Wrong/unwanted leaf: a real leaf, but not one of our supported
  // crops (apple/grape/potato/round tree leaf...). Plant model top
  // class is an unsupported crop with high score and supported-crop
  // support is low -> honest message, no forced banana/disease.
  // Tuned: flagged 32/33 unsupported PlantVillage leaves, only
  // 3/394 supported leaves (banana) and 2/15 paddy field scenes.
  if (Array.isArray(plantResults) && plantResults.length &&
      Array.isArray(riceResults) && riceResults.length) {
    const top = plantResults[0];
    const supportedTop = ["Tomato", "Corn (Maize)", "Bell Pepper"]
      .some((m) => top.label.includes(m));
    const plantSupport = sumScores(plantResults, "Tomato") +
      sumScores(plantResults, "Corn (Maize)") +
      sumScores(plantResults, "Bell Pepper");
    const riceWheat = sumScores(riceResults, "Rice___") +
      sumScores(riceResults, "Corn___") + sumScores(riceResults, "Wheat");
    if (!supportedTop && top.score >= 0.5 && plantSupport < 0.25 &&
        riceWheat < 0.35) {
      return { rejected: true, reason: "wrong-leaf", part: null,
        crop: null, diseaseId: null, symptoms: [], confidence: 0,
        method: "not-supported", gate, modelLabel: top.label,
        modelScore: Math.round(top.score * 100),
        basis_en: "This leaf is not in our supported crops.",
        basis_ta: "இந்த இலை எங்கள் ஆதரவு பயிர்களில் இல்லை." };
    }
  }
  const shape = guessCropFromShape(features);
  const colour = diseaseFromColours(features);
  const basisEn = "Leaf colours: green " + features.green + "%, yellow " +
    features.yellow + "%, brown " + features.brown + "%, white " +
    features.white + "%. Spot areas " + features.spotAreas + "%.";
  const basisTa = "இலை நிறங்கள்: பச்சை " + features.green + "%, மஞ்சள் " +
    features.yellow + "%, பழுப்பு " + features.brown + "%, வெள்ளை " +
    features.white + "%. புள்ளி பகுதிகள் " + features.spotAreas + "%.";
  // Plant part first: leaf or stem? Our trained part layer decides.
  const partGuess = trainedPartGuess(features);
  const partPct = Math.round(partGuess.probability * 100);
  if (partGuess.part === "stem") {
    const stem = stemDiseaseFromColours(features);
    // Crop guess still comes from the trained crop layer / shape,
    // but stem disease comes from stem colour/texture rules.
    let crop = shape.crop;
    if (Array.isArray(plantResults) && Array.isArray(riceResults) &&
        plantResults.length && riceResults.length) {
      crop = trainedCropGuess(features, plantResults, riceResults).crop;
    }
    let confidence = Math.max(52, Math.min(88, Math.round(
      (stem.confidence + 45 + partGuess.probability * 45) / 2)));
    // Same calibration as leaf: close banana/paddy crop decision
    // (e.g. paddy field stalks) is not fully sure, cap confidence.
    let unsure = false, secondCrop = null, cropMargin = null;
    if (Array.isArray(plantResults) && Array.isArray(riceResults) &&
        plantResults.length && riceResults.length) {
      const guess = trainedCropGuess(features, plantResults, riceResults);
      const ranked = Object.entries(guess.probs).sort((a, b) => b[1] - a[1]);
      secondCrop = ranked[1][0];
      cropMargin = Math.round((ranked[0][1] - ranked[1][1]) * 100);
      const pair = [crop, secondCrop].sort().join() === "banana,paddy";
      unsure = cropMargin < 25 || (pair && cropMargin < 40) ||
        partGuess.probability < 0.6;
      if (unsure) confidence = Math.min(confidence, cropMargin < 10 ? 62 : 68);
    }
    return {
      part: "stem", partProbability: partPct, unsure, secondCrop, cropMargin,
      crop, diseaseId: stem.diseaseId, symptoms: stem.symptoms,
      confidence, method: "stem-trained+colour",
      modelLabel: null, modelScore: 0,
      basis_en: "Our trained leaf-vs-stem layer (trained on 406 " +
        "labelled leaf/stem photos) detected a stem (" + partPct +
        "% stem). Stem disease from stem colour/texture analysis. " +
        basisEn.replace("Leaf colours", "Stem colours"),
      basis_ta: "எங்கள் பயிற்சி பெற்ற இலை-தண்டு அடுக்கு (406 பெயரிடப்பட்ட " +
        "இலை/தண்டு புகைப்படங்களில் பயிற்சி) தண்டை கண்டறிந்தது (" +
        partPct + "% தண்டு). தண்டு நோய் தண்டு நிறம்/அமைப்பு " +
        "பகுப்பாய்வில் இருந்து. " + basisTa.replace("இலை நிறங்கள்", "தண்டு நிறங்கள்"),
    };
  }
  // Both models loaded: our trained layer picks the crop, then the
  // right model (or colour for banana) picks the disease.
  if (Array.isArray(plantResults) && Array.isArray(riceResults) &&
      plantResults.length && riceResults.length) {
    const guess = trainedCropGuess(features, plantResults, riceResults);
    let crop = guess.crop;
    // Both AI models agree Corn (dry maize cob/leaf): trust the
    // models over yellow-brown colours that look like banana.
    const cornAgree = sumScores(plantResults, "Corn (Maize)") >= 0.3 &&
      sumScores(riceResults, "Corn___") >= 0.3;
    if (cornAgree && crop !== "maize") crop = "maize";
    let diseaseId = colour.diseaseId, label = null, labelScore = 0;
    const match = { tomato: "Tomato", chilli: "Bell Pepper",
      maize: "Corn (Maize)", paddy: "Rice___" }[crop];
    const top = match ? topOf(crop === "paddy" ? riceResults : plantResults, match) : null;
    if (top) {
      diseaseId = diseaseIdFromLabel(top.label);
      label = top.label; labelScore = top.score;
    }
    const agree = diseaseId === colour.diseaseId;
    // Confidence calibration: banana has no AI model of its own, so
    // it can win by elimination on field scenes. When the top-2
    // crops are close, or banana wins with low model support, we
    // are NOT fully sure: cap confidence and ask farmer to confirm
    // the crop instead of showing a confident wrong answer.
    const ranked = Object.entries(guess.probs).sort((a, b) => b[1] - a[1]);
    const secondCrop = ranked[1][0];
    const margin = ranked[0][1] - ranked[1][1];
    const plantSupport = sumScores(plantResults, "Tomato") +
      sumScores(plantResults, "Corn (Maize)") +
      sumScores(plantResults, "Bell Pepper");
    const riceSupport = sumScores(riceResults, "Rice___") +
      sumScores(riceResults, "Corn___");
    const bananaPaddyPair = [crop, secondCrop].sort().join() === "banana,paddy";
    const unsure = !cornAgree && (margin < 0.25 || (bananaPaddyPair && margin < 0.4) ||
      (crop === "banana" && plantSupport < 0.3 && riceSupport < 0.3));
    let confidence = Math.max(58, Math.min(96, Math.round(
      56 + guess.probability * 36 + (agree ? 4 : 0))));
    if (unsure) confidence = Math.min(confidence, margin < 0.1 ? 62 : 68);
    const cropPct = Math.round(guess.probability * 100);
    return {
      part: "leaf", partProbability: partPct,
      crop, diseaseId, symptoms: colour.symptoms, confidence,
      method: "ai+colour", modelLabel: label,
      modelScore: Math.round(labelScore * 100), cropProbability: cropPct,
      unsure, secondCrop, cropMargin: Math.round(margin * 100),
      basis_en: "Our trained crop layer (trained on 420 labelled photos, " +
        "incl. Nittin dataset + field photos) + 2 AI models detected " + crop + " leaf (" + cropPct +
        "%)" + (label ? ", " + label : ", disease from leaf colours") +
        ". " + basisEn,
      basis_ta: "எங்கள் பயிற்சி பெற்ற பயிர் அடுக்கு (420 பெயரிடப்பட்ட " +
        "புகைப்படங்களில் பயிற்சி) + 2 AI மாதிரிகள் " + crop + " இலை (" +
        cropPct + "%) கண்டறிந்தன" +
        (label ? ", " + label : ", நோய் இலை நிறங்களிலிருந்து") + ". " + basisTa,
    };
  }
  const model = Array.isArray(plantResults)
    ? mapModelResults(plantResults) : plantResults;
  if (model) {
    const agree = model.diseaseId === colour.diseaseId;
    // Clear model + colour agreement = high %, still capped at 96.
    const confidence = Math.max(62, Math.min(96, Math.round(
      60 + model.total * 45 + (agree ? 10 : 0) + Math.min(8, colour.strength / 12))));
    return {
      part: "leaf", partProbability: partPct,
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
    part: "leaf", partProbability: partPct,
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
// Second pretrained model: rice/paddy + maize classes (MIT licence).
const RICE_MODEL_ID = "cabrel09/crop_leaf_disease_detector";
let transformersPromise = null;
const modelPromises = {};
function loadTransformers() {
  if (!transformersPromise) {
    transformersPromise = import(
      "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/+esm")
      .then((mod) => { mod.env.allowLocalModels = false; return mod; });
    transformersPromise.catch(() => { transformersPromise = null; });
  }
  return transformersPromise;
}
// Start loading early (leaf screen open) so scanning after the photo is
// fast. This is only model loading, not scanning the leaf.
function preloadModel(modelId) {
  if (typeof window === "undefined") return null;
  if (!modelPromises[modelId]) {
    modelPromises[modelId] = loadTransformers().then((mod) =>
      mod.pipeline("image-classification", modelId, { dtype: "fp32" }));
    modelPromises[modelId].catch(() => { modelPromises[modelId] = null; });
  }
  return modelPromises[modelId];
}
function preloadPlantModel() {
  preloadModel(PLANT_MODEL_ID);
  preloadModel(RICE_MODEL_ID);
}
// Classify the actual photo with BOTH models; each has its own timeout,
// failure of one/both returns null for it (colour fallback still works).
async function classifyPhotoWithModels(photoUrl, timeoutMs) {
  const run = async (modelId, topk) => {
    try {
      const work = (async () => {
        const classifier = await preloadModel(modelId);
        return classifier(photoUrl, { topk });
      })();
      const timeout = new Promise((resolve) =>
        setTimeout(() => resolve(null), timeoutMs || 25000));
      return await Promise.race([work, timeout]);
    } catch (error) {
      return null;
    }
  };
  const [plantResults, riceResults] = await Promise.all([
    run(PLANT_MODEL_ID, 38), run(RICE_MODEL_ID, 13)]);
  return { plantResults, riceResults };
}
