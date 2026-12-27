// Screen 02 in the design photo: Leaf Disease Check.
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
    <div class="scan-wrap">
      <img id="scanImg" src="${state.photoUrl || IMG.leafDiseased}" alt="Leaf photo">
      <div class="scan-frame"></div><div class="scan-line"></div>
      <span class="scan-chip left">${icon("camera", 15)} ${t("scanning")}</span>
      <span class="scan-chip right">${icon("leaf", 15)} ${t("leafDetected")}</span>
    </div>
    <div class="two-btns">
      <label class="btn-green file-btn">${icon("camera", 24)}<span>${t("takePhoto")}</span>
        <input type="file" id="photoCam" accept="image/*" capture="environment" hidden></label>
      <label class="btn-white file-btn">${icon("image", 24)}<span>${t("uploadGallery")}</span>
        <input type="file" id="photoGal" accept="image/*" hidden></label>
    </div>
    <div id="colourBox" class="colour-box"></div>
    <div class="tip-card">${icon("bulb", 26)}
      <div><b>${t("tipTitle")}</b><p>${t("tipText")}</p></div>
    </div>
    <div class="card">
      <label class="lab" for="crop">${t("crop")}</label>
      <select id="crop">${CROPS.map((c) =>
        `<option value="${c}" ${c === state.crop ? "selected" : ""}>${t(c)}</option>`).join("")}</select>
      <div class="lab">${t("symptomsQ")}</div>
      <p class="muted">${t("symptomsSub")}</p>
      <div class="chips">${SYMPTOMS.map(([v, k]) =>
        `<button class="chip" data-s="${v}" onclick="toggleSymptom(this)">${t(k)}</button>`).join("")}</div>
    </div>
    <button class="big-btn" onclick="submitLeaf()">${t("findDisease")}</button>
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
// Uploaded/taken photo replaces the scan image; simple colour % check.
function onPhoto(event) {
  const file = event.target.files[0];
  if (!file) return;
  state.photoUrl = URL.createObjectURL(file);
  document.getElementById("scanImg").src = state.photoUrl;
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 60;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, 60, 60);
    const px = ctx.getImageData(0, 0, 60, 60).data;
    let green = 0, yellow = 0, brown = 0, total = 0;
    for (let i = 0; i < px.length; i += 4) {
      const [r, g, b] = [px[i], px[i + 1], px[i + 2]];
      total++;
      if (g > r && g > b) green++;
      else if (r > 150 && g > 120 && b < 110) yellow++;
      else if (r > g && g > b) brown++;
    }
    const pct = (n) => Math.round((n / total) * 100);
    state.colours = { green: pct(green), yellow: pct(yellow), brown: pct(brown) };
    document.getElementById("colourBox").textContent =
      `${t("leafColour")}: ${t("green")} ${pct(green)}% • ${t("yellow")} ${pct(yellow)}% • ${t("brown")} ${pct(brown)}%`;
    if (pct(brown) > 18 && !state.symptoms.includes("brown spots")) autoChip("brown spots");
    if (pct(yellow) > 22 && !state.symptoms.includes("yellow leaves")) autoChip("yellow leaves");
  };
  img.src = state.photoUrl;
}
function autoChip(value) {
  const btn = document.querySelector(`[data-s="${value}"]`);
  if (btn && !btn.classList.contains("on")) toggleSymptom(btn);
}
async function submitLeaf() {
  state.crop = document.getElementById("crop").value;
  // Frontend temperature/weather goes into the backend disease check.
  const weather = await getWeather();
  state.result = checkLeaf(state.crop, state.symptoms, state.colours, weather);
  saveHistory({ date: new Date().toLocaleString("en-IN"), crop: state.crop,
    village: state.field.village, disease_ta: state.result.disease_ta,
    disease_en: state.result.disease_en, seriousness: state.result.seriousness });
  go("result");
}
