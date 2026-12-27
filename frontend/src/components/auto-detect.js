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
//      regression classifier we trained on 472 labelled photos
//      (394 leaf photos: banana 64, paddy 100, tomato 40, maize 36,
//      chilli 34, public Hugging Face datasets incl. Nittin dataset;
//      plus 78 banana/paddy/maize field-scene photos, Wikimedia
//      Commons + farmer bug-report photos, added 27 Dec after paddy
//      panicle/field photos were called banana and maize field
//      photos were rejected or called banana).
//      Inputs are the two model scores + leaf colour/shape/texture
//      features (thin-blade transitions, broad green blob, edge).
//      5-fold cross-check on 472: 423/472 crop correct (banana
//      72/93, paddy 116/130, maize 42/55); field scenes are harder
//      than dataset leaves, so unsure cases are capped + confirm
//      chips. Weights are below as plain numbers.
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
  let dxSum = 0, dySum = 0, gMean = 0, lapSum = 0, lapCount = 0;
  for (let p = 0; p < total; p++) gMean += gray[p];
  gMean /= total;
  let gVar = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      gVar += (gray[p] - gMean) * (gray[p] - gMean);
      if (x + 1 < width) dxSum += Math.abs(gray[p + 1] - gray[p]);
      if (y + 1 < height) dySum += Math.abs(gray[p + width] - gray[p]);
      // Sharpness: Laplacian strength. Sharp leaf edges/veins give a
      // high value; a blurred photo smooths them away.
      if (x > 0 && x + 1 < width && y > 0 && y + 1 < height) {
        lapSum += Math.abs(4 * gray[p] - gray[p - 1] - gray[p + 1] -
          gray[p - width] - gray[p + width]);
        lapCount++;
      }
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
  // Thin-blade texture: paddy/maize blades cross a scan line many
  // times; broad banana/pepper leaves cross few times and form one
  // large green blob. Used by the trained crop layer + broad guard.
  let transRow = 0, transCol = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 1; x < width; x++) {
      if (isPlant[y * width + x] !== isPlant[y * width + x - 1]) transRow++;
    }
  }
  for (let x = 0; x < width; x++) {
    for (let y = 1; y < height; y++) {
      if (isPlant[y * width + x] !== isPlant[(y - 1) * width + x]) transCol++;
    }
  }
  // Largest connected green area (broad leaf = one big blob).
  // Downsampled grid keeps this fast on phone photos.
  const step = Math.max(1, Math.round(Math.max(width, height) / 120));
  const gw = Math.ceil(width / step), gh = Math.ceil(height / step);
  const gridGreen = new Uint8Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      gridGreen[gy * gw + gx] = isGreen[(gy * step) * width + gx * step];
    }
  }
  const seen = new Uint8Array(gw * gh);
  let greenBlobCells = 0;
  for (let start = 0; start < gw * gh; start++) {
    if (!gridGreen[start] || seen[start]) continue;
    let cells = 0;
    const stack = [start]; seen[start] = 1;
    while (stack.length) {
      const cell = stack.pop(); cells++;
      const cx = cell % gw, cy = (cell / gw) | 0;
      const near = [cx > 0 ? cell - 1 : -1, cx < gw - 1 ? cell + 1 : -1,
        cy > 0 ? cell - gw : -1, cy < gh - 1 ? cell + gw : -1];
      for (const n of near) {
        if (n >= 0 && gridGreen[n] && !seen[n]) { seen[n] = 1; stack.push(n); }
      }
    }
    if (cells > greenBlobCells) greenBlobCells = cells;
  }
  const round1 = (n) => Math.round(n * 10) / 10;
  return {
    transRow: round1(transRow / Math.max(1, height) * 120 / Math.max(1, width)),
    transCol: round1(transCol / Math.max(1, width) * 120 / Math.max(1, height)),
    greenBlob: round1(greenBlobCells / Math.max(1, gw * gh) * 100),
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
    brightness: round1(gMean),
    sharpness: round1(lapSum / Math.max(1, lapCount)),
    band: round1((band - plantMean) * 100),
  };
}

// Photo quality check (PPT image-quality claim): a blurry, very dark
// or tiny photo gives a wrong disease, so ask for a clear photo
// instead of guessing. Thresholds are conservative, calibrated on
// the app leaf images (sharp: brightness 104-116, sharpness 34-39;
// heavily blurred: sharpness 6-10; darkened to 25%: brightness
// 26-29) so good leaf photos are not rejected. imgWidth/imgHeight
// are the original photo size; features come from the 120px canvas.
function photoQuality(features, imgWidth, imgHeight) {
  const f = features || {};
  const issues = [];
  if (imgWidth && imgHeight &&
      Math.min(imgWidth, imgHeight) < 200) issues.push("small");
  if (typeof f.brightness === "number" && f.brightness < 42) {
    issues.push("dark");
  }
  if (typeof f.sharpness === "number" && f.sharpness < 7 &&
      (f.edge || 0) < 2.2) issues.push("blurry");
  return { ok: issues.length === 0, issues };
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
      strength: f.green >= 45 && f.brown < 10 && f.yellow < 18 && f.white < 20 ? f.green * 1.5 : 0 },
  ].sort((a, b) => b.strength - a.strength);
  let best = evidence[0];
  // Consistency guard: spot areas 0% + almost no brown/dark means
  // there is NO spot evidence, so never output Leaf Spot. A mostly
  // green leaf is healthy; yellow evidence decides otherwise.
  if (best.id === "leaf-spot" && f.spotAreas < 2 && f.brown < 3 &&
      f.dark < 6) {
    best = f.yellow >= 18
      ? evidence.find((e) => e.id === "yellow-leaf")
      : { id: "healthy", symptom: "green", strength: Math.max(30, f.green) };
  }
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

// Trained by us on 472 labelled photos (see header). Feature order:
// plant tomato/maize/chilli/other/top, rice paddy/maize/potato/wheat/
// invalid/top, green/yellow/brown/white/dark/coverage/spotAreas/aspect,
// plant potato, edge/vedge/sat/centreGreen, thin-blade transitions
// (row/col), broad green blob, yellow-green mix, grey std.
const TRAINED_CROPS = ["tomato", "banana", "paddy", "chilli", "maize"];
const TRAINED_MEAN = [0.3976,0.2601,0.1187,0.2236,0.7259,0.2607,0.1052,0.4037,0.1033,0.1076,0.8714,0.3995,0.0919,0.0919,0.0313,0.1175,0.5833,0.238,0.3417,0.0047,0.3418,0.3737,0.3786,0.5039,0.5549,0.5176,0.4095,0.0577,0.1595];
const TRAINED_STD = [0.4532,0.3975,0.2851,0.3254,0.2878,0.4144,0.2762,0.4675,0.2485,0.2563,0.2033,0.2708,0.1323,0.1125,0.0803,0.1132,0.2311,0.2206,0.0234,0.0473,0.1642,0.1269,0.1945,0.288,0.3874,0.3308,0.2826,0.0611,0.0501];
// One row per feature, one column per crop; last row is the bias.
const TRAINED_WEIGHTS = [
  [0.9043,-0.1697,-0.1696,-0.3833,-0.1817],
  [-0.35,-0.1317,0.3303,-0.1167,0.2681],
  [-0.5953,0.137,-0.4008,0.922,-0.0629],
  [-0.3106,0.2772,0.1839,-0.1313,-0.0193],
  [0.2383,-0.2587,0.0636,0.2524,-0.2957],
  [-0.1608,-0.0558,0.8226,-0.3216,-0.2843],
  [-0.1539,-0.0192,-0.683,-0.0102,0.8662],
  [0.7698,-0.3177,-0.4453,0.4794,-0.4861],
  [-0.4315,0.4348,-0.0551,-0.1405,0.1923],
  [-0.4833,0.315,0.23,-0.1865,0.1247],
  [0.266,-0.4583,0.192,-0.0521,0.0524],
  [-0.1979,0.4569,-0.1266,-0.0693,-0.0632],
  [-0.1432,-0.0614,0.0515,-0.1157,0.2688],
  [0.0634,0.0728,-0.1323,-0.1018,0.0979],
  [-0.2239,-0.0765,0.0526,-0.1447,0.3925],
  [0.1205,-0.1147,-0.3851,-0.0941,0.4734],
  [-0.2829,0.5356,-0.1832,-0.197,0.1275],
  [-0.0932,0.1725,-0.1134,0.0107,0.0235],
  [0.2463,-0.6406,0.1606,0.1185,0.1152],
  [-0.1101,-0.0485,0.4861,-0.0169,-0.3106],
  [-0.3954,-0.0839,0.0015,-0.0711,0.5489],
  [-0.3063,0.0713,-0.0716,-0.1277,0.4342],
  [-0.2822,0.4095,0.3145,-0.2088,-0.2331],
  [0.0957,0.3642,-0.2141,0.0888,-0.3345],
  [-0.0887,-0.2639,0.5674,-0.0687,-0.1461],
  [0.0357,0.5514,-0.7391,-0.0389,0.1909],
  [-0.0591,-0.4305,-0.041,0.0151,0.5156],
  [0.1111,0.3538,-0.3673,-0.0022,-0.0954],
  [-0.2387,0.4192,-0.1451,0.152,-0.1875],
  [0.3704,0.1686,1.4281,-1.315,-0.6522],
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
    features.spotAreas / 100, Math.min(features.elongation || features.aspect || 1, 3) / 3,
    sumScores(plantResults, "Potato"),
    // Defaults = training means, for old/partial feature objects.
    (features.edge === undefined ? 3.4 : features.edge) / 10,
    Math.min(features.vedge === undefined ? 1.1 : features.vedge, 3) / 3,
    (features.sat === undefined ? 38 : features.sat) / 100,
    (features.centreGreen === undefined ? 50 : features.centreGreen) / 100,
    (features.transRow === undefined ? 11 : features.transRow) / 20,
    (features.transCol === undefined ? 10 : features.transCol) / 20,
    (features.greenBlob === undefined ? 41 : features.greenBlob) / 100,
    Math.min(features.yellow || 0, features.green || 0) / 100,
    (features.gstd === undefined ? 16 : features.gstd) / 100];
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
  const cornAgree = (plantCorn >= 0.25 && riceCorn >= 0.2) ||
    (plantResults && plantResults[0] &&
     plantResults[0].label.includes("Corn (Maize)") && riceCorn >= 0.15);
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
  // Dry maize cob/field: yellow-brown, skin-like centre, but plant
  // model sees Corn and photo is mostly plant colours with texture.
  if (plantCorn >= 0.2 && coverage >= 50 && (f.yellow || 0) >= 25 &&
      (f.edge || 0) >= 4 && invalid < 0.5) score += 3;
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
// Hand in frame: skin fills the centre and green leaf does not.
// (Brown diseased spots alone also match skin colour, so centre
// green must be low - a spotted leaf filling the centre is no hand.)
function handInFrame(features) {
  return (features.centreSkin || 0) >= 35 &&
    (features.centreGreen === undefined || features.centreGreen < 30);
}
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
  let partGuess = trainedPartGuess(features);
  // Thin-blade field scene (many blade crossings, high plant
  // coverage) is leaves/panicles, not one stem: keep leaf part.
  if (partGuess.part === "stem" && (features.transRow || 0) >= 15 &&
      features.coverage >= 50) {
    partGuess = { part: "leaf", probability: partGuess.probability };
  }
  // Broad green leaf blob is a leaf, not a stem.
  if (partGuess.part === "stem" && (features.greenBlob || 0) >= 35 &&
      (features.transRow || 0) <= 11 && (features.green || 0) >= 30) {
    partGuess = { part: "leaf", probability: partGuess.probability };
  }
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
    // Broad-leaf guard also for stem branch: big green blob + few
    // crossings must not be confident paddy/maize.
    let broadStemUnsure = false;
    if ((features.greenBlob || 0) >= 35 && (features.transRow || 0) <= 11 &&
        (features.green || 0) >= 30 && (crop === "paddy" || crop === "maize")) {
      crop = sumScores(plantResults, "Bell Pepper") >= 0.15 ? "chilli" : "banana";
      broadStemUnsure = true;
    }
    let confidence = Math.max(52, Math.min(88, Math.round(
      (stem.confidence + 45 + partGuess.probability * 45) / 2)));
    if (broadStemUnsure) confidence = Math.min(confidence, 62);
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
      unsure = broadStemUnsure || cropMargin < 25 || (pair && cropMargin < 40) ||
        partGuess.probability < 0.6 ||
        (crop === "banana" && sumScores(plantResults, "Tomato") +
          sumScores(plantResults, "Corn (Maize)") +
          sumScores(plantResults, "Bell Pepper") < 0.55 &&
          sumScores(riceResults, "Rice___") +
          sumScores(riceResults, "Corn___") < 0.4);
      if (handInFrame(features)) {
        unsure = true; confidence = Math.min(confidence, 62);
      } else if (unsure) confidence = Math.min(confidence, cropMargin < 10 ? 62 : 68);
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
    const cornAgree = sumScores(plantResults, "Corn (Maize)") >= 0.25 &&
      sumScores(riceResults, "Corn___") >= 0.2;
    if (cornAgree && crop !== "maize") crop = "maize";
    // Broad-leaf guard: one big green blob + few blade crossings is
    // a broad leaf (banana/pepper/tomato/chilli family), NOT thin
    // paddy/maize blades. Never confident paddy/maize on broad
    // leaves; pick the best broad crop and mark unsure. Pepper-like
    // broad leaf with Bell Pepper model support maps to chilli.
    const broadLeaf = (features.greenBlob || 0) >= 35 &&
      (features.transRow || 0) <= 11 && (features.green || 0) >= 30;
    let broadUnsure = false;
    if (broadLeaf && (crop === "paddy" || crop === "maize") && !cornAgree) {
      const bellPepper = sumScores(plantResults, "Bell Pepper");
      const broadRanked = Object.entries(guess.probs)
        .filter(([c]) => ["tomato", "banana", "chilli"].includes(c))
        .sort((a, b) => b[1] - a[1]);
      crop = bellPepper >= 0.15 ? "chilli" : broadRanked[0][0];
      broadUnsure = true;
    }
    if (broadLeaf && crop !== "chilli" &&
        sumScores(plantResults, "Bell Pepper") >= 0.25 &&
        sumScores(plantResults, "Tomato") < 0.6) {
      crop = "chilli"; broadUnsure = true;
    }
    // Hand-held photo guard (paddy panicle in hand was Banana 95%):
    // skin/hand background must not push banana, and confidence is
    // never 95-100 with a hand in frame. Yellow grain + thin strands
    // + rice/wheat model support + green leaf = paddy panicle, even
    // if the trained layer / corn agreement said banana or maize.
    // Dry maize cob is excluded by low green %. Genuine banana in
    // hand stays banana but capped unsure (banana has no AI model).
    const handPresent = handInFrame(features);
    const riceWheat = sumScores(riceResults, "Rice___") +
      sumScores(riceResults, "Wheat___");
    let handUnsure = handPresent, handSecondCrop = null;
    if (handPresent && !broadLeaf && features.green >= 18 &&
        features.yellow >= 10 && (features.transRow || 0) >= 8 &&
        riceWheat >= 0.35 && crop !== "paddy") {
      handSecondCrop = crop;
      crop = "paddy";
    }
    let diseaseId = colour.diseaseId, label = null, labelScore = 0;
    const match = { tomato: "Tomato", chilli: "Bell Pepper",
      maize: "Corn (Maize)", paddy: "Rice___" }[crop];
    const top = match ? topOf(crop === "paddy" ? riceResults : plantResults, match) : null;
    if (top) {
      diseaseId = diseaseIdFromLabel(top.label);
      label = top.label; labelScore = top.score;
    }
    // Disease consistency: model/colour must not say Leaf Spot when
    // spot evidence is ~0 (pepper photo: spot 0%, green 53%).
    if (diseaseId === "leaf-spot" && features.spotAreas < 2 &&
        features.brown < 3 && features.dark < 6) {
      diseaseId = features.yellow >= 18 ? "yellow-leaf" : "healthy";
    }
    const agree = diseaseId === colour.diseaseId;
    // Confidence calibration: banana has no AI model of its own, so
    // it can win by elimination on field scenes. When the top-2
    // crops are close, or banana wins with low model support, we
    // are NOT fully sure: cap confidence and ask farmer to confirm
    // the crop instead of showing a confident wrong answer.
    const ranked = Object.entries(guess.probs).sort((a, b) => b[1] - a[1]);
    const secondCrop = handSecondCrop ||
      ranked.find(([c]) => c !== crop)[0];
    const margin = Math.abs((guess.probs[crop] || 0) -
      (guess.probs[secondCrop] || 0));
    const plantSupport = sumScores(plantResults, "Tomato") +
      sumScores(plantResults, "Corn (Maize)") +
      sumScores(plantResults, "Bell Pepper");
    const riceSupport = sumScores(riceResults, "Rice___") +
      sumScores(riceResults, "Corn___");
    const bananaPaddyPair = [crop, secondCrop].sort().join() === "banana,paddy";
    const modelsWeak = (!plantResults[0] || plantResults[0].score < 0.35) &&
      (!riceResults[0] || riceResults[0].score < 0.35);
    const unsure = broadUnsure || handUnsure || modelsWeak ||
      (crop === "maize" && sumScores(plantResults, "Corn (Maize)") < 0.2) ||
      (!cornAgree && (margin < 0.25 || (bananaPaddyPair && margin < 0.4) ||
      // Banana wins by elimination (no banana AI model): never
      // confident unless other-crop model support is also strong.
      (crop === "banana" && plantSupport < 0.55 && riceSupport < 0.4)));
    let confidence = Math.max(58, Math.min(96, Math.round(
      56 + (guess.probs[crop] || 0) * 36 + (agree ? 4 : 0))));
    if (unsure) confidence = Math.min(confidence,
      (margin < 0.1 || handPresent) ? 62 : 68);
    // Displayed crop % follows the same honest cap (never 100%).
    const cropPct = Math.min(unsure ? 68 : 96,
      Math.round((guess.probs[crop] || 0) * 100));
    return {
      part: "leaf", partProbability: partPct,
      crop, diseaseId, symptoms: colour.symptoms, confidence,
      method: "ai+colour", modelLabel: label,
      modelScore: Math.round(labelScore * 100), cropProbability: cropPct,
      unsure, secondCrop, cropMargin: Math.round(margin * 100),
      basis_en: "Our trained crop layer (trained on 472 labelled photos, " +
        "incl. Nittin dataset + field photos) + 2 AI models detected " + crop + " leaf (" + cropPct +
        "%)" + (label ? ", " + label : ", disease from leaf colours") +
        ". " + basisEn,
      basis_ta: "எங்கள் பயிற்சி பெற்ற பயிர் அடுக்கு (472 பெயரிடப்பட்ட " +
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
    let confidence = Math.max(62, Math.min(96, Math.round(
      60 + model.total * 45 + (agree ? 10 : 0) + Math.min(8, colour.strength / 12))));
    if (handInFrame(features)) {
      confidence = Math.min(confidence, 68); // hand in frame: not fully sure
    }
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
