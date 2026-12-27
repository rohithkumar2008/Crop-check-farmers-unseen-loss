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
    <button class="big-btn" onclick="openField()">${t("showMap")}</button>
    <button class="big-btn alt" onclick="useGps()">${t("useGps")}</button>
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
  go("satellite");
}
function useGps() {
  const msg = document.getElementById("locMsg");
  if (!navigator.geolocation) { msg.textContent = t("gpsOff"); return; }
  msg.textContent = t("finding");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      msg.textContent = `${t("yourPlace")}: ${pos.coords.latitude.toFixed(3)}, ${pos.coords.longitude.toFixed(3)} — ${t("gpsNear")}`;
      state.coords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      weatherCache = null; // weather for the new GPS place
      state.field = getFields()[0];
      setTimeout(() => go("satellite"), 900);
    },
    () => { msg.textContent = t("gpsOff"); });
}
