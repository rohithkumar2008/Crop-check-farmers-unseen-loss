// Screen: Home — brand hero like the top of the design photo.
function pageHome() {
  app().innerHTML = `
    ${brandBar()}
    <div class="hero">
      <div class="hero-logo">${LOGO.replace('logo-badge', 'logo-badge big')}
        <div><div class="hero-name">Crop Check</div>
        <div class="hero-sub">${t("farmerApp")}</div></div>
      </div>
      <p class="tagline">${t("tagline")}</p>
      <span class="pill">${icon("leaf", 15)} ${t("pill")}</span>
    </div>
    ${reminderCardHtml()}
    <img class="hero-img" src="${IMG.farm}" alt="Farm field">
    <h2 class="home-title">${t("welcome")}<br>${t("welcome2")}</h2>
    <button class="menu-card" onclick="go('satellite')">
      <img src="${IMG.satellite}" alt="">
      <span class="menu-text"><b>${t("checkField")}</b><small>${t("checkFieldSub")}</small></span>
      <span class="chev">›</span>
    </button>
    <button class="menu-card" onclick="go('leaf')">
      <img src="${IMG.leafDiseased}" alt="">
      <span class="menu-text"><b>${t("scanLeaf")}</b><small>${t("scanLeafSub")}</small></span>
      <span class="chev">›</span>
    </button>
    <button class="menu-card" onclick="go('history')">
      <span class="menu-ic">${icon("chat", 24)}</span>
      <span class="menu-text"><b>${t("myReports")}</b><small>${t("myReportsSub")}</small></span>
      <span class="chev">›</span>
    </button>
    <button class="menu-card" onclick="go('location')">
      <span class="menu-ic">${icon("gear", 24)}</span>
      <span class="menu-text"><b>${t("settings")}</b><small>${t("language")}: ${LANG === "ta" ? "தமிழ்" : "English"}</small></span>
      <span class="chev">›</span>
    </button>`;
}
