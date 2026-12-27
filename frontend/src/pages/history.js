// Advice tab: past reports saved on the phone.
function pageHistory() {
  const list = getHistory();
  const items = list.length ? list.map((h) => `
    <div class="history-item">
      <img src="${IMG.leafDiseased}" alt="">
      <div class="menu-text">
        <b>${esc(LANG === "ta" ? h.disease_ta : h.disease_en)}</b>
        <small>${esc(h.crop)} • ${esc(h.village)} • ${esc(h.date)}</small>
        <small>${t("severity")}: ${t(h.seriousness) || esc(h.seriousness)}</small>
      </div>
      <span class="rc-dot ${h.seriousness === "low" ? "ok" : "warn"}">${h.seriousness === "low" ? "✓" : "●"}</span>
    </div>`).join("")
    : `<p class="muted" style="padding:8px 2px">${t("noReports")}</p>`;
  app().innerHTML = `
    ${screenHead(t("reportsTitle"), "history", "history")}
    <p class="muted" style="margin:2px 2px 6px">${t("reportsSub")}</p>
    ${reminderCardHtml()}
    <div class="card">${items}</div>
    ${list.length ? `<button class="big-btn alt" onclick="localStorage.removeItem('cropCheckHistory');go('history')">${t("clearReports")}</button>` : ""}
    <button class="big-btn" onclick="go('leaf')">${t("scanLeaf")}</button>`;
}
