// Screen 02 in the design photo: Leaf & Stem Disease Check.
// Flow (Rohithkumar): before photo NO scanning. Farmer clicks Take
// Photo / Upload -> only then GPS-machine-like scanning starts on the
// actual photo -> crop + disease auto-detected -> Result + solution.
// Manual crop/symptoms are optional correction only, never required.
const CROPS = ["tomato", "banana", "paddy", "chilli", "maize"];
const SYMPTOMS = [["brown spots", "sBrown"], ["yellow leaves", "sYellow"],
  ["wilting", "sWilt"], ["holes", "sHoles"], ["white powder", "sWhite"],
  ["dry", "sDry"], ["green", "sGreen"]];

function recentCard(img, name, sub, ok) {
  return `<div class="recent-card"><img src="${img}" alt="">
    <div class="rc-body"><b>${name}</b>
    <span class="rc-dot ${ok ? "ok" : "warn"}">${ok ? "✓" : "●"}</span>
    <small>${sub}</small></div></div>`;
}
function pageLeaf() {
  state.symptoms = [];
  state.detection = null;
  preloadPlantModel(); // load AI model in background; not scanning yet
  const hist = getHistory().slice(0, 3);
  const recent = hist.length
    ? hist.map((h) => recentCard(IMG.leafDiseased,
        esc(LANG === "ta" ? h.disease_ta : h.disease_en),
        `${esc(h.crop)} • ${esc(h.date.split(",")[0])}`, h.seriousness === "low")).join("")
    : recentCard(IMG.leafHealthy, t("healthy"), `${t("tomato")} • ${t("today")}`, true)
      + recentCard(IMG.leafDiseased, "Leaf Spot", `${t("tomato")} • 2 ${t("daysAgo")}`, false)
      + recentCard(IMG.leafHealthy, t("healthy"), `${t("chilli")} • 5 ${t("daysAgo")}`, true);
  app().innerHTML = `
    ${screenHead(t("leafTitle"), "history", "history")}
    <div class="scan-wrap" id="scanWrap">
      <img id="scanImg" src="${IMG.leafDiseased}" alt="Leaf photo">
      <div class="scan-frame"></div>
      <div class="scan-grid"></div>
      <div class="scan-line"></div>
      <div class="scan-pulse"></div>
      <span class="scan-chip left" id="scanStatus">${icon("camera", 15)} ${t("readyToScan")}</span>
      <span class="scan-chip right" id="scanPct">${t("takeLeafPhoto")}</span>
      <div class="scan-progress"><div id="scanBar"></div></div>
    </div>
    <div class="two-btns">
      <label class="btn-green file-btn">${icon("camera", 24)}<span>${t("takePhoto")}</span>
        <input type="file" id="photoCam" accept="image/*" capture="environment" hidden></label>
      <label class="btn-white file-btn">${icon("image", 24)}<span>${t("uploadGallery")}</span>
        <input type="file" id="photoGal" accept="image/*" hidden></label>
    </div>
    <div id="colourBox" class="colour-box"></div>
    <div id="detectBox"></div>
    <div class="tip-card">${icon("bulb", 26)}
      <div><b>${t("tipTitle")}</b><p>${t("tipText")}</p></div>
    </div>
    <details class="card correct-card">
      <summary>${t("correctIfWrong")}</summary>
      <label class="lab" for="crop">${t("crop")}</label>
      <select id="crop">${CROPS.map((c) =>
        `<option value="${c}" ${c === state.crop ? "selected" : ""}>${t(c)}</option>`).join("")}</select>
      <div class="lab">${t("symptomsQ")}</div>
      <p class="muted">${t("symptomsSub")}</p>
      <div class="chips">${SYMPTOMS.map(([v, k]) =>
        `<button class="chip" data-s="${v}" onclick="toggleSymptom(this)">${t(k)}</button>`).join("")}</div>
      <button class="big-btn" onclick="submitLeaf()">${t("findDisease")}</button>
    </details>
    <div class="recent-head"><b>${t("recentChecks")}</b>
      <button onclick="go('history')">${t("seeAll")}</button></div>
    <div class="recent-row">${recent}</div>`;
  document.getElementById("photoCam").addEventListener("change", onPhoto);
  document.getElementById("photoGal").addEventListener("change", onPhoto);
}
function toggleSymptom(btn) {
  btn.classList.toggle("on");
  const value = btn.dataset.s;
  state.symptoms = btn.classList.contains("on")
    ? [...state.symptoms, value]
    : state.symptoms.filter((s) => s !== value);
}

// Photo clicked/selected: NOW scanning starts on the actual photo.
function onPhoto(event) {
  const file = event.target.files[0];
  if (!file) return;
  state.photoUrl = URL.createObjectURL(file);
  document.getElementById("scanImg").src = state.photoUrl;
  scanPhoto(state.photoUrl);
}

// GPS-machine-like scanning: moving line, grid, pulse, progress %,
// while real colour analysis + AI model run on the photo.
async function scanPhoto(photoUrl) {
  const wrap = document.getElementById("scanWrap");
  const status = document.getElementById("scanStatus");
  const pctBox = document.getElementById("scanPct");
  const bar = document.getElementById("scanBar");
  wrap.classList.add("scanning");
  status.innerHTML = `${icon("scan", 15)} ${t("scanningLeaf")}`;
  let pct = 0;
  const timer = setInterval(() => {
    pct = Math.min(92, pct + 4 + Math.random() * 6);
    pctBox.textContent = Math.round(pct) + "%";
    bar.style.width = pct + "%";
  }, 160);
  const started = Date.now();
  const features = await leafFeaturesFromPhoto(photoUrl);
  state.colours = features;
  const models = await classifyPhotoWithModels(photoUrl, 25000);
  const detection = combineDetection(features,
    models.plantResults, models.riceResults);
  // Keep the scan visible at least ~1.8 seconds so farmer sees it work.
  const wait = Math.max(0, 1800 - (Date.now() - started));
  await new Promise((resolve) => setTimeout(resolve, wait));
  clearInterval(timer);
  pctBox.textContent = "100%";
  bar.style.width = "100%";
  wrap.classList.remove("scanning");
  wrap.classList.add("scanned");
  state.detection = detection;
  state.crop = detection.crop;
  state.symptoms = detection.symptoms;
  const cropSel = document.getElementById("crop");
  if (cropSel) cropSel.value = detection.crop;
  document.getElementById("colourBox").textContent =
    `${t("leafColour")}: ${t("green")} ${features.green}% • ${t("yellow")} ${features.yellow}% • ${t("brown")} ${features.brown}%`;
  const disease = SAMPLE_DATA.diseases.find((d) => d.id === detection.diseaseId);
  const diseaseName = disease
    ? (LANG === "ta" ? disease.name_ta : disease.name_en) : detection.diseaseId;
  status.innerHTML = `${icon("leaf", 15)} ${t("autoDetected")}`;
  document.getElementById("detectBox").innerHTML = `
    <div class="detect-card">
      <b>${t("autoDetected")}: ${t(detection.crop)} ${detection.part === "stem" ? t("stemWord") : t("leafWord")}</b>
      <div class="detect-disease">${esc(diseaseName)} • ${detection.confidence}% ${t("confidence")}</div>
      <small>${detection.part === "stem" ? t("stemMethod") : detection.method === "ai+colour" ? t("aiMethod") : t("colourMethod")}</small>
      <button class="big-btn" onclick="submitLeaf()">${t("viewResult")}</button>
    </div>`;
  // Auto-open the result with solution after a short moment.
  setTimeout(() => { if (state.page === "leaf" && state.detection) submitLeaf(); }, 1600);
}

// Draw photo to a small canvas and analyse its pixels.
function leafFeaturesFromPhoto(photoUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const size = 120;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, size, size);
      const px = ctx.getImageData(0, 0, size, size).data;
      const features = analyseLeafPixels(px, size, size);
      // Real photo shape (long banana/paddy leaf vs broad leaf) for
      // our trained crop layer; canvas above is square for colours.
      features.aspect = Math.round(
        (Math.max(img.width, img.height) /
         Math.max(1, Math.min(img.width, img.height))) * 100) / 100;
      resolve(features);
    };
    img.onerror = () => resolve({ green: 40, yellow: 10, brown: 20, white: 2,
      dark: 5, coverage: 70, elongation: 1.3, spotAreas: 15 });
    img.src = photoUrl;
  });
}

async function submitLeaf() {
  const cropSel = document.getElementById("crop");
  if (!state.detection && cropSel) state.crop = cropSel.value;
  // Frontend temperature/weather goes into the backend disease check.
  const weather = await getWeather();
  state.result = checkLeaf(state.crop, state.symptoms, state.colours, weather);
  if (state.detection) {
    // Auto-detection confidence + basis replace the manual-score %.
    state.result.confidence = state.detection.confidence;
    state.result.auto = state.detection;
    state.result.disease_id = state.detection.diseaseId;
    const disease = SAMPLE_DATA.diseases.find(
      (d) => d.id === state.detection.diseaseId);
    if (disease && state.result.disease_en !== disease.name_en) {
      state.result = checkLeaf(state.crop, disease.symptoms, state.colours, weather);
      state.result.confidence = state.detection.confidence;
      state.result.auto = state.detection;
    }
  }
  saveHistory({ date: new Date().toLocaleString("en-IN"), crop: state.crop, part: state.detection ? state.detection.part : "leaf",
    village: state.field.village, disease_ta: state.result.disease_ta,
    disease_en: state.result.disease_en, seriousness: state.result.seriousness });
  go("result");
}
