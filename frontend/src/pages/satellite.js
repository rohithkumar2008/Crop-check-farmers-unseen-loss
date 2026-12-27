// Screen 01 in the design photo: Satellite Field Health Map.
// Real satellite image: Esri World Imagery tiles (free, no key) for
// the entered/GPS location. Latest available image, NOT live video.
// NDVI zones are sample guidance overlay. Offline: generated image.
function satelliteTileXY(latitude, longitude, zoom) {
  const n = Math.pow(2, zoom);
  const x = Math.floor((longitude + 180) / 360 * n);
  const latRad = latitude * Math.PI / 180;
  const y = Math.floor((1 - Math.log(Math.tan(latRad) +
    1 / Math.cos(latRad)) / Math.PI) / 2 * n);
  return { x, y };
}
function satelliteTileUrl(latitude, longitude, zoom, dx, dy) {
  const c = satelliteTileXY(latitude, longitude, zoom);
  return "https://server.arcgisonline.com/ArcGIS/rest/services/" +
    "World_Imagery/MapServer/tile/" + zoom + "/" + (c.y + dy) + "/" + (c.x + dx);
}
function satelliteTilesHtml(latitude, longitude) {
  let tiles = "";
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      tiles += `<img class="sat-tile" alt="" loading="lazy"
        src="${satelliteTileUrl(latitude, longitude, 15, dx, dy)}"
        onerror="satelliteFallback()">`;
    }
  }
  return tiles;
}
function satelliteFallback() {
  const box = document.getElementById("satTiles");
  const note = document.getElementById("satNote");
  if (box) box.style.display = "none";
  const img = document.getElementById("satFallbackImg");
  if (img) img.style.display = "block";
  if (note) note.textContent = t("satelliteFallback");
}
function pageSatellite() {
  const f = getField(state.field.id) || state.field; // backend data
  const healthyAc = (f.area_acres * (f.zones.healthy + f.zones.safe) / 100).toFixed(1);
  const needsAc = (f.area_acres * f.zones.diseased / 100).toFixed(1);
  const healthWord = f.health_score >= 75 ? t("good") : f.health_score >= 50 ? t("fair") : t("poor");
  const note = LANG === "ta" ? f.note_ta : f.note_en;
  app().innerHTML = `
    ${brandBar()}
    <h1 class="page-title">${t("satelliteTitle")}</h1>
    <p class="loc-line">${icon("pin", 16)} ${esc(f.village)}, ${t("tamilNadu")}</p>
    <button class="farm-card" onclick="go('location')">
      <img src="${IMG.farm}" alt="">
      <span class="farm-text"><b>${t("myFarm")}</b>
        <small>${f.area_acres} ${t("acres")} • ${esc(f.crop)} • ${t("sown")}</small></span>
      <span class="chev">⌄</span>
    </button>
    <div class="map-wrap">
      <img id="satFallbackImg" src="${IMG.satellite}" alt="Satellite NDVI field map" style="display:none">
      <div class="sat-tiles" id="satTiles">${satelliteTilesHtml(
        (state.coords && state.coords.latitude) || f.latitude || 9.99,
        (state.coords && state.coords.longitude) || f.longitude || 77.34)}</div>
      <div class="ndvi-zones" aria-hidden="true">
        <span class="zone-patch healthy-patch"></span>
        <span class="zone-patch dry-patch"></span>
        <span class="zone-patch diseased-patch"></span>
      </div>
      <span class="compass">N ${icon("pin", 15)}</span>
      <span class="layers-btn">${icon("layers", 19)}</span>
      <button class="map-pin" style="left:52%;top:26%" onclick="tapZone('diseased')" aria-label="Needs attention">📍</button>
      <button class="map-pin" style="left:44%;top:52%" onclick="tapZone('healthy')" aria-label="Healthy">📍</button>
      <div class="map-legend">
        <button onclick="tapZone('healthy')"><i style="background:#22a447"></i>${t("healthy")}</button>
        <button onclick="tapZone('dry')"><i style="background:#f2b705"></i>${t("moderate")}</button>
        <button onclick="tapZone('diseased')"><i style="background:#e53935"></i>${t("needsAttention")}</button>
      </div>
      <span class="ndvi-chip">⌗ ${t("ndviMap")}</span>
      <span class="sat-attrib">Esri, Maxar, Earthstar Geographics</span>
    </div>
    <p class="muted sat-note" id="satNote">${t("satelliteReal")} • ${t("satelliteNote")}</p>
    <div class="stat-row">
      <div class="stat-card">
        <div class="ring" style="background:conic-gradient(#1e9e4a ${f.health_score}%, #e3efe0 0)">
          <b>${f.health_score}%</b></div>
        <div class="stat-lab">${t("overallHealth")}</div>
        <div class="stat-good">${healthWord}</div>
      </div>
      <div class="stat-card">
        <span class="stat-ic green">${icon("bars", 24)}</span>
        <div class="stat-lab">${t("healthyArea")}</div>
        <div class="stat-big">${healthyAc} ac</div>
        <div class="stat-good">▲ ${f.zones.healthy}%</div>
      </div>
      <div class="stat-card">
        <span class="stat-ic orange">${icon("warn", 24)}</span>
        <div class="stat-lab">${t("needsAttention")}</div>
        <div class="stat-big">${needsAc} ac</div>
        <button class="stat-link" onclick="go('leaf')">${t("checkPlot")}</button>
      </div>
    </div>
    <button class="insight-card" onclick="go('leaf')">
      <span class="insight-ic">${icon("pulse", 24)}</span>
      <span class="menu-text"><b>${t("ndviInsight")}</b>
        <small id="zoneGuide">${esc(note)} ${t("tapZone")}</small></span>
      <span class="chev">›</span>
    </button>
    <div class="weather-card" id="weatherCard">
      <div class="weather-head">${icon("cloud", 20)}<b>${t("weatherTitle")}</b></div>
      <p class="muted">${t("weatherLoading")}</p>
    </div>`;
  loadWeatherCard(); // temperature, humidity, rain chance today
}
function tapZone(key) {
  const guide = { healthy: t("zoneHealthy"), dry: t("zoneDry"),
    diseased: t("zoneDiseased"), safe: t("zoneSafe") }[key];
  const box = document.getElementById("zoneGuide");
  if (box) box.textContent = guide;
}
