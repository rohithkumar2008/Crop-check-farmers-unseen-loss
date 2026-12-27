// Profile tab: Settings (language English / Tamil) + farm location.
function pageLocation() {
  const options = getFields().map((f) =>
    `<option value="${f.id}" ${f.id === state.field.id ? "selected" : ""}>${esc(f.village)} — ${esc(f.crop)} (${f.area_acres} ${t("acres")})</option>`).join("");
  app().innerHTML = `
    ${screenHead(t("profileTitle"), "gear", "location")}
    <div class="card">
      <div class="set-row">${icon("user", 24)}
        <div class="menu-text"><b>${t("language")}</b><small>${t("languageSub")}</small></div>
      </div>
      <div class="lang-switch">
        <button class="${LANG === "en" ? "on" : ""}" onclick="setLang('en')">English</button>
        <button class="${LANG === "ta" ? "on" : ""}" onclick="setLang('ta')">தமிழ்</button>
      </div>
      <div class="set-row" style="margin-top:14px">${icon("gear", 24)}
        <div class="menu-text"><b>${t("theme")}</b><small>${t("themeSub")}</small></div>
      </div>
      <div class="lang-switch">
        <button class="${THEME === "light" ? "on" : ""}" onclick="setTheme('light')">${t("lightMode")}</button>
        <button class="${THEME === "dark" ? "on" : ""}" onclick="setTheme('dark')">${t("darkMode")}</button>
      </div>
    </div>
    <img class="hero-img" src="${IMG.farm}" alt="Farm">
    <div class="card">
      <h3 class="card-title">${icon("pin", 20)} ${t("farmLocation")}</h3>
      <label class="lab" for="village">${t("villageName")}</label>
      <input type="text" id="village" placeholder="Bodinayakanur / Theni / Cumbum">
      <label class="lab" for="fieldPick">${t("sampleField")}</label>
      <select id="fieldPick">${options}</select>
      <p id="locMsg" class="muted"></p>
    </div>
    <button class="big-btn sat-gps-btn" onclick="useGps()">${icon("pin", 20)} ${t("useGpsAnalyse")}</button>
    <p class="muted sat-gps-msg">${t("gpsStandHint")}</p>
    <button class="big-btn alt" onclick="openField()">${t("showMap")}</button>
    <div class="card">
      <h3 class="card-title">${icon("leaf", 20)} ${t("aboutApp")}</h3>
      <p class="muted" style="font-size:15px">${t("aboutText")}</p>
    </div>`;
}
function openField() {
  const typed = document.getElementById("village").value.trim().toLowerCase();
  const byVillage = getFields().find((f) => f.village.toLowerCase() === typed);
  const picked = getField(document.getElementById("fieldPick").value);
  state.field = byVillage || picked;
  state.coords = null; // typed village: analyse that village, not old GPS
  go("satellite");
}
// Farmer stands in the land and turns on GPS: satellite tiles centre
// on the exact GPS coords and that land area is analysed.
function useGps() {
  const msg = document.getElementById("satGpsMsg") ||
    document.getElementById("locMsg");
  const say = (text) => { if (msg) msg.textContent = text; };
  if (!navigator.geolocation) { say(t("gpsDeniedVillage")); return; }
  say(t("finding"));
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      state.coords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      weatherCache = null; // weather for the new GPS place
      say(`${t("yourLandGps")}: ${pos.coords.latitude.toFixed(4)}, ` +
        `${pos.coords.longitude.toFixed(4)} — ${t("gpsAnalysingLand")}`);
      setTimeout(() => go("satellite"), 600);
    },
    () => { // GPS denied: clear message + village typing fallback
      say(t("gpsDeniedVillage"));
      if (state.page === "satellite") setTimeout(() => go("location"), 1600);
    },
    { enableHighAccuracy: true, timeout: 15000 });
}
