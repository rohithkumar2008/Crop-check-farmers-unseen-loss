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
  const warn = LANG === "ta" ? r.after_7_days_ta : r.after_7_days_en;
  app().innerHTML = `
    ${screenHead(t("resultTitle"), "share", "history")}
    <div class="card result-card">
      <img src="${state.photoUrl || IMG.leafDiseased}" alt="Leaf">
      <div class="result-info">
        <div class="result-crop">${t(state.crop)} • ${esc(state.field.village)}</div>
        <div class="result-name">${esc(mainName)}</div>
        <div class="result-name-sub">${esc(subName)}</div>
        <div class="sev-line"><span class="sev-dot ${r.seriousness}"></span>
          ${t("severity")}: <b>${t(r.seriousness)}</b>
          <span class="sev-pct">${r.confidence}% ${t("confidence")}</span></div>
        <div class="sev-bar"><div class="sev-fill" style="width:${sevPct}%"></div></div>
      </div>
    </div>
    <div class="advice-card">
      <div class="advice-head">${icon("leaf", 20)}<b>${LANG === "ta" ? t("adviceInTamil") : t("adviceInTamil")}</b>
        <span class="ta-pill">தமிழ்</span></div>
      <p class="advice-text">${esc(r.advice_ta)}</p>
      ${LANG === "en" ? `<p class="advice-en">${esc(advice)}</p>` : ""}
    </div>
    <div class="card actions-card">
      ${actionRow("scissors", "#1e9e4a", t("removeLeaves"), t("removeLeavesSub"))}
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
    <button class="next-card" onclick="go('leaf')">
      <span class="action-ic" style="background:#e6f5e8;color:#178a3c">${icon("shield", 20)}</span>
      <span class="menu-text"><b>${t("nextCheck")}</b><small>${t("nextCheckSub")}</small></span>
      <span class="chev">›</span>
    </button>
    <div class="two-btns">
      <button class="btn-green" onclick="listenAdvice()">${icon("speaker", 21)}
        <span>${LANG === "ta" ? t("listenTamil") : t("listenEnglish")}<small>${LANG === "ta" ? "Listen in Tamil" : "தமிழில் கேளுங்கள்"}</small></span></button>
      <button class="btn-white" onclick="askExpert()">${icon("user", 21)}
        <span>${t("askExpert")}</span></button>
    </div>
    <p id="listenMsg" class="muted center"></p>
    <div id="expertBox"></div>
    <p class="officer-line">${icon("shield", 17)} ${t("officerLine")}</p>
    <button class="big-btn alt" onclick="go('leaf')">${t("checkAnother")}</button>`;
  // Backend already used temperature/weather; only fetch if note missing.
  if (!r.weather_note_en) loadWeatherAdvice();
}
