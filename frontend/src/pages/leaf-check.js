// Screen 02 in the design photo: Leaf & Stem Disease Check.
// Flow (Rohithkumar): before photo NO scanning. Farmer taps Take Photo
// -> live camera shows INSIDE the scan box -> taps round shutter ->
// photo is captured in the same box -> GPS-machine-like scanning starts
// on the captured photo -> crop + disease auto-detected -> Result.
// Upload from Gallery also works. Manual crop/symptoms are optional
// correction only, never required.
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
  state.rejectedPhoto = false;
  state.manualCheck = false;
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
      <video id="camVideo" playsinline muted autoplay hidden></video>
      <div class="scan-frame"><i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i></div>
      <div class="cam-guide" id="camGuide" hidden>${t("keepLeafInBox")}</div>
      <button class="cam-close" id="camClose" onclick="stopCamera()" hidden
        aria-label="${t("closeCamera")}">✕</button>
      <button class="shutter-btn" id="shutterBtn" onclick="capturePhoto()" hidden
        aria-label="${t("takePhoto")}"><span></span></button>
      <div class="scan-grid"></div>
      <div class="scan-line"></div>
      <div class="scan-pulse"></div>
      <span class="scan-chip left" id="scanStatus">${icon("camera", 15)} ${t("readyToScan")}</span>
      <span class="scan-chip right" id="scanPct">${t("takeLeafPhoto")}</span>
      <div class="scan-progress"><div id="scanBar"></div></div>
    </div>
    <div class="two-btns">
      <button class="btn-green" onclick="openCamera()">${icon("camera", 24)}<span>${t("takePhoto")}</span></button>
      <label class="btn-white file-btn" onclick="stopCamera()">${icon("image", 24)}<span>${t("uploadGallery")}</span>
        <input type="file" id="photoGal" accept="image/*" hidden></label>
    </div>
    <input type="file" id="photoCam" accept="image/*" capture="environment" hidden>
    <div id="cameraMsg" class="camera-msg"></div>
    <div id="colourBox" class="colour-box"></div>
    <div id="detectBox"></div>
    <div class="tip-card">${icon("bulb", 26)}
      <div><b>${t("tipTitle")}</b><p>${t("tipText")}</p></div>
    </div>
    <details class="card correct-card" id="manualCard">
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
  // Centre Scan button lands here: if camera permission was already
  // granted, open the live camera in the box straight away (one tap
  // on Take Photo otherwise). No scanning before a photo is taken.
  if (navigator.permissions && navigator.permissions.query) {
    navigator.permissions.query({ name: "camera" })
      .then((p) => { if (p.state === "granted" && state.page === "leaf") openCamera(); })
      .catch(() => {});
  }
}

// ---- Live camera inside the scan box ----
let camStream = null;
let camOpening = false;
// Rear camera preferred, so farmer points the phone at the leaf.
function cameraConstraints() {
  return { audio: false, video: { facingMode: { ideal: "environment" },
    width: { ideal: 1280 }, height: { ideal: 960 } } };
}
// Captured photo size: keep camera shape, cap the long side at 1280.
function captureSize(videoWidth, videoHeight) {
  if (!videoWidth || !videoHeight) return { width: 640, height: 480 };
  const scale = Math.min(1, 1280 / Math.max(videoWidth, videoHeight));
  return { width: Math.round(videoWidth * scale),
    height: Math.round(videoHeight * scale) };
}
function cameraErrorKey(error) {
  return error && (error.name === "NotAllowedError" ||
    error.name === "PermissionDeniedError") ? "cameraDenied" : "cameraNotAvailable";
}
function showCameraError(key) {
  const box = document.getElementById("cameraMsg");
  if (!box) return;
  // Fallback stays available: phone camera app + gallery upload.
  box.innerHTML = `<div class="camera-error">${t(key)}
    <button class="big-btn alt" onclick="document.getElementById('photoCam').click()">${t("useCameraApp")}</button></div>`;
}
async function openCamera() {
  if (camStream || camOpening) return;
  const video = document.getElementById("camVideo");
  if (!video) return;
  if (!window.isSecureContext || !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia) {
    showCameraError("cameraNotAvailable");
    return;
  }
  camOpening = true;
  const status = document.getElementById("scanStatus");
  if (status) status.innerHTML = `${icon("camera", 15)} ${t("startingCamera")}`;
  try {
    try {
      camStream = await navigator.mediaDevices.getUserMedia(cameraConstraints());
    } catch (firstError) {
      if (cameraErrorKey(firstError) === "cameraDenied") throw firstError;
      camStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    }
  } catch (error) {
    camOpening = false;
    if (status) status.innerHTML = `${icon("camera", 15)} ${t("readyToScan")}`;
    showCameraError(cameraErrorKey(error));
    return;
  }
  camOpening = false;
  if (state.page !== "leaf" || !document.getElementById("camVideo")) {
    stopCamera(); // farmer already left the screen while camera opened
    return;
  }
  video.srcObject = camStream;
  try { await video.play(); } catch (e) { /* autoplay attr also set */ }
  const wrap = document.getElementById("scanWrap");
  wrap.classList.remove("scanning", "scanned");
  wrap.classList.add("camera-on");
  video.hidden = false;
  document.getElementById("camGuide").hidden = false;
  document.getElementById("camClose").hidden = false;
  document.getElementById("shutterBtn").hidden = false;
  document.getElementById("cameraMsg").innerHTML = "";
  status.innerHTML = `${icon("camera", 15)} ${t("cameraLive")}`;
  document.getElementById("scanPct").textContent = t("tapShutter");
}
// Stop camera tracks: after capture, on gallery switch, leaving page.
function stopCamera() {
  if (camStream) {
    camStream.getTracks().forEach((track) => track.stop());
    camStream = null;
  }
  const video = document.getElementById("camVideo");
  if (!video) return;
  video.srcObject = null;
  video.hidden = true;
  const wrap = document.getElementById("scanWrap");
  if (wrap) wrap.classList.remove("camera-on");
  ["camGuide", "camClose", "shutterBtn"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.hidden = true;
  });
}
// Round shutter: capture the live frame into the same box, then scan it.
function capturePhoto() {
  const video = document.getElementById("camVideo");
  if (!camStream || !video || !video.videoWidth) return;
  const size = captureSize(video.videoWidth, video.videoHeight);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  canvas.getContext("2d").drawImage(video, 0, 0, size.width, size.height);
  const finish = (photoUrl) => {
    stopCamera();
    state.photoUrl = photoUrl;
    document.getElementById("scanImg").src = photoUrl;
    scanPhoto(photoUrl);
  };
  if (canvas.toBlob) {
    canvas.toBlob((blob) => finish(blob ? URL.createObjectURL(blob)
      : canvas.toDataURL("image/jpeg", 0.9)), "image/jpeg", 0.9);
  } else {
    finish(canvas.toDataURL("image/jpeg", 0.9));
  }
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
  stopCamera();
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
  // Image quality check first: blurry/dark/tiny photo -> ask for a
  // clear photo instead of giving a wrong disease result.
  const quality = photoQuality(features, features.imgWidth, features.imgHeight);
  if (!quality.ok) {
    const waitQ = Math.max(0, 1200 - (Date.now() - started));
    await new Promise((resolve) => setTimeout(resolve, waitQ));
    clearInterval(timer);
    pctBox.textContent = "100%";
    bar.style.width = "100%";
    wrap.classList.remove("scanning");
    wrap.classList.add("scanned");
    state.detection = null;
    state.rejectedPhoto = true;
    state.symptoms = [];
    const qTitle = quality.issues.includes("dark") ? t("photoDark")
      : quality.issues.includes("small") ? t("photoSmall") : t("photoBlurry");
    pctBox.textContent = qTitle;
    status.innerHTML = `${icon("camera", 15)} ${qTitle}`;
    document.getElementById("colourBox").textContent = "";
    document.getElementById("detectBox").innerHTML = `
      <div class="detect-card reject-card">
        <b>${qTitle}</b>
        <p>${t("photoQualitySub")}</p>
        <button class="big-btn" onclick="openCamera()">${t("tryAgain")}</button>
        <button class="big-btn alt" onclick="document.getElementById('photoGal').click()">${t("uploadCropPhoto")}</button>
        <button class="big-btn alt" onclick="openManualCheck()">${t("checkManually")}</button>
      </div>`;
    return;
  }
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
  // Unwanted photo (face/object/blank): clear message, no disease,
  // no result screen, no history entry. Farmer can try again.
  if (detection.rejected) {
    state.detection = null;
    state.rejectedPhoto = true;
    state.symptoms = [];
    const msgTitle = detection.reason === "wrong-leaf"
      ? t("leafNotSupported") : t("leafNotDetected");
    const msgSub = detection.reason === "wrong-leaf"
      ? t("leafNotSupportedSub") : t("leafNotDetectedSub");
    pctBox.textContent = msgTitle;
    status.innerHTML = `${icon("leaf", 15)} ${msgTitle}`;
    document.getElementById("colourBox").textContent = "";
    document.getElementById("detectBox").innerHTML = `
      <div class="detect-card reject-card">
        <b>${msgTitle}</b>
        <p>${msgSub}</p>
        <button class="big-btn" onclick="openCamera()">${t("tryAgain")}</button>
        <button class="big-btn alt" onclick="document.getElementById('photoGal').click()">${t("uploadCropPhoto")}</button>
        <button class="big-btn alt" onclick="openManualCheck()">${t("checkManually")}</button>
      </div>`;
    return;
  }
  state.detection = detection;
  state.rejectedPhoto = false;
  state.manualCheck = false;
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
      ${detection.unsure ? `<div class="detect-disease">${t("notFullySure")}</div>` : ""}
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
      features.imgWidth = img.width;
      features.imgHeight = img.height;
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

// Alternative when leaf is not detected: farmer selects crop +
// symptoms himself. Result is clearly labelled manual check.
function openManualCheck() {
  state.manualCheck = true;
  state.rejectedPhoto = false;
  const card = document.getElementById("manualCard");
  if (card) {
    card.open = true;
    card.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

async function submitLeaf() {
  // Rejected unwanted photo: no disease result, even manually,
  // until a new leaf/stem photo is scanned and accepted.
  if (state.rejectedPhoto && !state.detection) return;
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
  const prevReminder = nearestReminder();
  state.compare = prevReminder
    ? compareChecks(prevReminder, state.result, state.crop) : null;
  if (prevReminder && reminderStatus(prevReminder) !== "upcoming") {
    cancelReminder(prevReminder.id); // recheck done; banner stops
  }
  saveHistory({ date: new Date().toLocaleString("en-IN"), crop: state.crop, part: state.detection ? state.detection.part : "leaf",
    village: state.field.village, disease_ta: state.result.disease_ta,
    disease_en: state.result.disease_en, seriousness: state.result.seriousness });
  go("result");
}
