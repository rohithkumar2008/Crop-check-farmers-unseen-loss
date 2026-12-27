// Screen 03 in the design photo: Disease Result with Tamil advice.
function actionRow(ic, colour, title, sub) {
  return `<div class="action-row">
    <span class="action-ic" style="background:${colour}">${icon(ic, 20)}</span>
    <div><b>${title}</b><p>${sub}</p></div></div>`;
}
function pageResult() {
  const r = state.result;
  if (!r) { go("leaf"); return; }
  const sevPct = { low: 30, medium: 68, high: 92 }[r.seriousness];
  const mainName = LANG === "ta" ? r.disease_ta : r.disease_en;
  const subName = LANG === "ta" ? r.disease_en : r.disease_ta;
  const advice = LANG === "ta" ? r.advice_ta : r.advice_en;
  const plan = (LANG === "ta" ? r.plan_ta : r.plan_en) || [];
  const auto = r.auto || null;
  const warn = LANG === "ta" ? r.after_7_days_ta : r.after_7_days_en;
  app().innerHTML = `
    ${screenHead(t("resultTitle"), "share", "history")}
    <div class="card result-card">
      <img src="${state.photoUrl || IMG.leafDiseased}" alt="Leaf">
      <div class="result-info">
        <div class="result-crop">${t(state.crop)}${auto ? " " + (auto.part === "stem" ? t("stemWord") : t("leafWord")) : ""} • ${esc(state.field.village)}</div>
        <div class="result-name">${esc(mainName)}</div>
        <div class="result-name-sub">${esc(subName)}</div>
        <div class="sev-line"><span class="sev-dot ${r.seriousness}"></span>
          ${t("severity")}: <b>${t(r.seriousness)}</b>
          <span class="sev-pct">${r.confidence}% ${t("confidence")}</span></div>
        <div class="sev-bar"><div class="sev-fill" style="width:${sevPct}%"></div></div>
      </div>
    </div>
    ${auto ? `<div class="card detect-basis"><b>${t("autoDetected")}: ${t(state.crop)} ${auto.part === "stem" ? t("stemWord") : t("leafWord")} • ${r.confidence}%</b>
      ${auto.unsure ? `<p class="unsure-note">${t("notFullySure")}</p>` : ""}
      <p class="muted">${t("basisTitle")}: ${esc(LANG === "ta" ? auto.basis_ta : auto.basis_en)}</p>
      <p class="muted">${t("wrongPart")}</p>
      <div class="chips">${["leaf", "stem"].map((part) =>
        `<button class="chip ${part === (auto.part || "leaf") ? "on" : ""}" onclick="correctPart('${part}')">${part === "stem" ? t("stemWord") : t("leafWord")}</button>`).join("")}</div>
      <p class="muted">${auto.unsure ? t("confirmCrop") : t("wrongCrop")}</p>
      <div class="chips">${["tomato", "banana", "paddy", "chilli", "maize"].map((c) =>
        `<button class="chip ${c === state.crop ? "on" : ""}" onclick="correctCrop('${c}')">${t(c)}</button>`).join("")}</div>
    </div>` : ""}
    ${!auto && state.manualCheck ? `<div class="card detect-basis">
      <b>${t("manualCheck")}: ${t(state.crop)}</b>
      <p class="muted">${t("manualCheckSub")}</p></div>` : ""}
    ${compareCardHtml()}
    <div class="advice-card">
      <div class="advice-head">${icon("leaf", 20)}<b>${t("solutionTitle")}</b>
        <span class="ta-pill">தமிழ்</span></div>
      <p class="advice-text">${esc(r.advice_ta)}</p>
      ${LANG === "en" ? `<p class="advice-en">${esc(advice)}</p>` : ""}
    </div>
    <div class="card plan-card">
      <div class="card-title">${auto && auto.part === "stem" ? t("planTitleStem") : t("planTitle")}</div>
      ${plan.map((step, i) => `<div class="plan-step"><span class="plan-num">${i + 1}</span><p>${esc(step)}</p></div>`).join("")}
    </div>
    <div class="card actions-card">
      ${auto && auto.part === "stem" ? actionRow("scissors", "#1e9e4a", t("removeStem"), t("removeStemSub")) : actionRow("scissors", "#1e9e4a", t("removeLeaves"), t("removeLeavesSub"))}
      ${actionRow("spray", "#1c7ed6", t("sprayGuide"), t("sprayGuideSub"))}
      ${actionRow("drop", "#f08c00", t("avoidWater"), t("avoidWaterSub"))}
      ${actionRow("cloud", "#1971c2", t("weatherAlert"),
        '<span id="weatherAdvice">' + esc(LANG === "ta"
          ? (r.weather_note_ta || t("weatherLoading"))
          : (r.weather_note_en || t("weatherLoading"))) + "</span>")}
    </div>
    <div class="warn-card">
      <span class="action-ic" style="background:#e8590c">${icon("warn", 20)}</span>
      <div><b>${t("warn7Title")}</b><p>${esc(warn)}</p></div>
    </div>
    <button class="next-card" id="reminderBtn" onclick="setSevenDayReminder()">
      <span class="action-ic" style="background:#e6f5e8;color:#178a3c">${icon("bell", 20)}</span>
      <span class="menu-text"><b>${t("remind7")}</b><small>${t("remind7Sub").replace("{date}", fmtDate(addDays(new Date(), 7).toISOString()))}</small></span>
      <span class="chev">›</span>
    </button>
    <p id="reminderMsg" class="muted center"></p>
    <div class="two-btns">
      <button class="btn-green" onclick="listenAdvice()">${icon("speaker", 21)}
        <span>${LANG === "ta" ? t("listenTamil") : t("listenEnglish")}<small>${LANG === "ta" ? "Listen in Tamil" : "தமிழில் கேளுங்கள்"}</small></span></button>
      <button class="btn-white" onclick="askExpert()">${icon("user", 21)}
        <span>${t("askExpert")}</span></button>
    </div>
    <p id="listenMsg" class="muted center"></p>
    <div id="expertBox"></div>
    <div class="card officer-card">
      <div class="advice-head">${icon("shield", 20)}<b>${t("officerTitle")}</b></div>
      <p>${t("officerSub")}</p>
      <p class="officer-line">${t("officerLine")}</p>
    </div>
    ${reportButtonsHtml("Leaf")}
    <button class="big-btn alt" onclick="go('leaf')">${t("checkAnother")}</button>`;
  // Backend already used temperature/weather; only fetch if note missing.
  if (!r.weather_note_en) loadWeatherAdvice();
}

// Optional correction only: farmer taps correct crop, result updates.
async function correctCrop(crop) {
  state.crop = crop;
  const weather = await getWeather();
  const auto = state.result.auto;
  const disease = SAMPLE_DATA.diseases.find((d) => d.id === state.result.disease_id);
  state.result = checkLeaf(crop, disease ? disease.symptoms : state.symptoms,
    state.colours, weather);
  if (auto) { auto.unsure = false; state.result.auto = auto; state.result.confidence = auto.confidence; }
  pageResult();
}

// Optional correction only: farmer taps leaf/stem, result updates.
async function correctPart(part) {
  const auto = state.result.auto;
  if (!auto || auto.part === part) return;
  const weather = await getWeather();
  let diseaseId, symptoms;
  if (part === "stem") {
    const stem = stemDiseaseFromColours(state.colours || {});
    diseaseId = stem.diseaseId; symptoms = stem.symptoms;
    auto.method = "stem-trained+colour";
  } else {
    const colour = diseaseFromColours(state.colours || {});
    diseaseId = colour.diseaseId; symptoms = colour.symptoms;
    auto.method = "colour+shape";
  }
  auto.part = part;
  auto.diseaseId = diseaseId;
  auto.symptoms = symptoms;
  state.symptoms = symptoms;
  state.result = checkLeaf(state.crop, symptoms, state.colours, weather);
  state.result.auto = auto;
  state.result.disease_id = diseaseId;
  state.result.confidence = auto.confidence;
  pageResult();
}
