// Screen 01 in the design photo: Satellite Field Health Map.
// MAIN feature: satellite field health percentages, measured in the
// browser from the colours of the real Esri World Imagery tiles
// (free, no key, CORS Access-Control-Allow-Origin: * verified).
// Latest available image, NOT live video. Percentages are estimated
// from satellite image colours, not exact NDVI. Field-4 keeps its
// real Sentinel-2 NDVI numbers (Nittin dataset) as the main panel.
// Farmer flow: stand in the land, tap "Use My Location", GPS centres
// the tiles on that land and the centre area is analysed.
const SAT_ZOOM = 16;
const SAT_PLACES = ["placeNW", "placeN", "placeNE", "placeW", "placeCentre",
  "placeE", "placeSW", "placeS", "placeSE"]; // 3x3 grid, row by row
let satCache = {}; // "lat,lon" -> analysis result
let satVersion = 0; // cache-bust stamp set by "Update satellite image"
let satUpdatedAt = null; // when tiles were last fetched fresh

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
  const url = "https://server.arcgisonline.com/ArcGIS/rest/services/" +
    "World_Imagery/MapServer/tile/" + zoom + "/" + (c.y + dy) + "/" + (c.x + dx);
  // Refresh adds a version stamp so the browser fetches fresh tiles
  // instead of showing its cached copy (Esri cache is 1 day).
  return satVersion ? url + "?v=" + satVersion : url;
}
function satelliteTilesHtml(latitude, longitude) {
  let tiles = "";
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      tiles += `<img class="sat-tile" alt="" loading="lazy"
        src="${satelliteTileUrl(latitude, longitude, SAT_ZOOM, dx, dy)}"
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

// "Update satellite image": fetch fresh Esri tiles (cache-bust),
// re-run the health % analysis, keep the same GPS/village centre.
function updateSatelliteImage() {
  satVersion = Date.now();
  satUpdatedAt = new Date();
  satCache = {};
  pageSatellite(); // same centre from state, fresh tiles + analysis
}
function satUpdatedLine() {
  if (!satUpdatedAt) return "";
  const time = satUpdatedAt.toLocaleTimeString(
    LANG === "ta" ? "ta-IN" : "en-IN", { hour: "numeric", minute: "2-digit" });
  return t("satUpdatedAt").replace("{time}", time);
}

// --- Pixel classifier: one satellite pixel -> land class ---
// healthy = strong green vegetation, moderate = light green/yellow,
// needs = dry brown stressed land, other = soil/built/road/water/dark.
function classifySatPixel(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (b > r + 12 && b >= g - 5 && mx < 175) return "other"; // water/blue
  if (g > r + 16 && g > b + 10) return "healthy"; // strong green
  if (g > r + 3 && g > b + 5) return "moderate"; // light green
  if (mx - mn < 22) return "other"; // grey built/road/pale soil
  if (r > 105 && g > 90 && b < r - 32 && g >= r - 28) return "moderate"; // yellow
  if (r > g + 10 && r > b + 18) return "needs"; // dry brown
  if (g >= r - 3 && g > b) return "moderate";
  return "other";
}
// Analyse RGBA pixels of the centre land area. Also splits it into a
// 3x3 grid so the app can say WHICH PLACE is unhealthy / healthy.
function analyseSatellitePixels(data, width, height) {
  const keys = ["healthy", "moderate", "needs", "other"];
  const counts = { healthy: 0, moderate: 0, needs: 0, other: 0 };
  const cells = Array.from({ length: 9 }, () =>
    ({ healthy: 0, moderate: 0, needs: 0, other: 0, total: 0 }));
  let total = 0;
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      const i = (y * width + x) * 4;
      const cls = classifySatPixel(data[i], data[i + 1], data[i + 2]);
      counts[cls]++; total++;
      const gx = Math.min(2, Math.floor(x / width * 3));
      const gy = Math.min(2, Math.floor(y / height * 3));
      const cell = cells[gy * 3 + gx];
      cell[cls]++; cell.total++;
    }
  }
  // Percentages that always add up to exactly 100.
  const pct = {}, remainders = [];
  let used = 0;
  for (const k of keys) {
    const exact = total ? counts[k] * 100 / total : 0;
    pct[k] = Math.floor(exact); used += pct[k];
    remainders.push([exact - pct[k], k]);
  }
  remainders.sort((a, b) => b[0] - a[0]);
  for (let i = 0; used < 100 && i < remainders.length; i++, used++) {
    pct[remainders[i][1]]++;
  }
  // Health score from vegetation only (other = soil/built/water is
  // not crop): healthy counts full, moderate part, dry very little.
  const veg = counts.healthy + counts.moderate + counts.needs;
  const health = veg ? Math.round(100 *
    (counts.healthy + 0.65 * counts.moderate + 0.15 * counts.needs) / veg) : 0;
  let worstCell = 0, bestCell = 0, worstScore = -1, bestScore = -1;
  cells.forEach((cell, idx) => {
    if (!cell.total) return;
    const bad = (cell.needs + 0.5 * cell.moderate) / cell.total;
    const good = cell.healthy / cell.total;
    if (bad > worstScore) { worstScore = bad; worstCell = idx; }
    if (good > bestScore) { bestScore = good; bestCell = idx; }
  });
  return { ...pct, health, worstCell, bestCell, cells, total };
}

// Load the 9 tiles into a canvas and analyse the centre 50% land area
// (the dashed box on the map). Calls back with result or null.
function analyseSatelliteImage(latitude, longitude, done, force) {
  const key = latitude.toFixed(4) + "," + longitude.toFixed(4);
  if (!force && satCache[key]) { done(satCache[key]); return; }
  const canvas = document.createElement("canvas");
  canvas.width = 384; canvas.height = 384;
  const ctx = canvas.getContext("2d");
  let loaded = 0, failed = false;
  const finish = () => {
    if (failed) { done(null); return; }
    try {
      const img = ctx.getImageData(96, 96, 192, 192); // centre 50%
      const result = analyseSatellitePixels(img.data, 192, 192);
      satCache[key] = result;
      done(result);
    } catch (e) { done(null); } // canvas tainted / blocked
  };
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const tile = new Image();
      tile.crossOrigin = "anonymous"; // Esri sends CORS *, canvas stays readable
      tile.onload = () => {
        ctx.drawImage(tile, (dx + 1) * 128, (dy + 1) * 128, 128, 128);
        if (++loaded === 9) finish();
      };
      tile.onerror = () => { failed = true; if (++loaded === 9) finish(); };
      tile.src = satelliteTileUrl(latitude, longitude, SAT_ZOOM, dx, dy);
    }
  }
  setTimeout(() => { if (loaded < 9) { failed = true; loaded = 9; finish(); } }, 15000);
}

function satPlaceName(cellIndex) { return t(SAT_PLACES[cellIndex] || "placeCentre"); }
function satCellPinPos(cellIndex) {
  // Analysed box is centre 50% of the map (25%..75%); cell centres inside it.
  const gx = cellIndex % 3, gy = Math.floor(cellIndex / 3);
  return { left: 25 + (gx + 0.5) * 50 / 3, top: 25 + (gy + 0.5) * 50 / 3 };
}
function satHealthWord(health) {
  return health >= 75 ? t("good") : health >= 50 ? t("fair") : t("poor");
}
function satBarRow(label, pct, colour, zoneKey) {
  return `<button class="sat-bar-row" onclick="tapZone('${zoneKey}')">
    <span class="sat-bar-lab"><i style="background:${colour}"></i>${label}</span>
    <span class="sat-bar-track"><span class="sat-bar-fill"
      style="width:${pct}%;background:${colour}"></span></span>
    <b class="sat-bar-pct">${pct}%</b></button>`;
}
// The MAIN panel: big health % + healthy/moderate/needs/other bars.
function satHealthPanelHtml(a, sourceNote) {
  return `
    <div class="sat-health-top">
      <div class="ring sat-ring" style="background:conic-gradient(#1e9e4a ${a.health}%, #e3efe0 0)">
        <b>${a.health}%</b></div>
      <div class="sat-health-words">
        <div class="sat-health-title">${t("overallHealth")}</div>
        <div class="sat-health-word">${satHealthWord(a.health)}</div>
        <small class="muted">${sourceNote}</small>
      </div>
    </div>
    <div class="sat-stack" aria-hidden="true">
      <span style="width:${a.healthy}%;background:#22a447"></span><span
        style="width:${a.moderate}%;background:#f2b705"></span><span
        style="width:${a.needs}%;background:#e53935"></span><span
        style="width:${a.other}%;background:#9aa79c"></span>
    </div>
    ${satBarRow(t("healthyLand"), a.healthy, "#22a447", "healthy")}
    ${satBarRow(t("moderateLand"), a.moderate, "#f2b705", "dry")}
    ${satBarRow(t("needsLand"), a.needs, "#e53935", "diseased")}
    ${satBarRow(t("otherLand"), a.other, "#9aa79c", "safe")}`;
}
function satPlaceHtml(a) {
  return `
    <p class="sat-place bad">📍 <b>${t("unhealthyPlace").replace("{place}", satPlaceName(a.worstCell))}</b><br>
      <span>${t("goPhotoThere")}</span></p>
    <p class="sat-place good">📍 <b>${t("healthyPlace").replace("{place}", satPlaceName(a.bestCell))}</b><br>
      <span>${t("healthyPlaceGuide")}</span></p>`;
}
function satInsightText(a) {
  const key = a.health >= 75 ? "insightGood" : a.health >= 50 ? "insightMid" : "insightPoor";
  return t(key).replace("{healthy}", a.healthy).replace("{needs}", a.needs)
    .replace("{place}", satPlaceName(a.worstCell));
}

function pageSatellite() {
  const f = getField(state.field.id) || state.field; // backend data
  const gps = !!state.coords;
  const latitude = gps ? state.coords.latitude : (f.latitude || 9.99);
  const longitude = gps ? state.coords.longitude : (f.longitude || 77.34);
  const isNdviField = !gps && f.id === "field-4"; // real Sentinel-2 data
  const placeLine = gps
    ? `${t("yourLandGps")} • ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`
    : `${esc(f.village)}, ${t("tamilNadu")} • ${latitude.toFixed(3)}, ${longitude.toFixed(3)}`;
  app().innerHTML = `
    ${brandBar()}
    <h1 class="page-title">${t("satelliteTitle")}</h1>
    <p class="loc-line">${icon("pin", 16)} ${placeLine}</p>
    <button class="big-btn sat-gps-btn" onclick="useGps()">${icon("pin", 20)} ${t("useGpsAnalyse")}</button>
    <p class="muted sat-gps-msg" id="satGpsMsg">${gps ? t("gpsAnalysingLand") : t("gpsStandHint")}</p>
    <section class="card sat-health-card" id="satHealthCard">
      <h2 class="sat-health-head">${icon("pulse", 22)} ${t("fieldHealthMain")}</h2>
      <div id="satHealthBody"><p class="muted sat-analysing">${t("analysingSat")}</p></div>
      <div id="satPlaceBody"></div>
    </section>
    <div class="map-wrap">
      <img id="satFallbackImg" src="${IMG.satellite}" alt="Satellite NDVI field map" style="display:none">
      <div class="sat-tiles" id="satTiles">${satelliteTilesHtml(latitude, longitude)}</div>
      <div class="sat-analyse-box" aria-hidden="true"><span>${t("analysedArea")}</span></div>
      <span class="compass">N ${icon("pin", 15)}</span>
      <span class="layers-btn">${icon("layers", 19)}</span>
      <button class="map-pin sat-pin-bad" id="satPinBad" style="display:none"
        onclick="tapZone('diseased')" aria-label="Unhealthy area">📍</button>
      <button class="map-pin sat-pin-good" id="satPinGood" style="display:none"
        onclick="tapZone('healthy')" aria-label="Healthy area">📍</button>
      <div class="map-legend">
        <button onclick="tapZone('healthy')"><i style="background:#22a447"></i>${t("healthy")}</button>
        <button onclick="tapZone('dry')"><i style="background:#f2b705"></i>${t("moderate")}</button>
        <button onclick="tapZone('diseased')"><i style="background:#e53935"></i>${t("needsAttention")}</button>
      </div>
      <span class="ndvi-chip">⌗ ${t("ndviMap")}</span>
      <span class="sat-attrib">Esri, Maxar, Earthstar Geographics</span>
    </div>
    <p class="muted sat-note" id="satNote">${t("satelliteReal")} • ${t("satelliteNote")}</p>
    <p class="muted sat-note" id="satUpdatedLine">${satUpdatedLine()}</p>
    <button class="big-btn alt" onclick="updateSatelliteImage()">↻ ${t("updateSatImage")}</button>
    ${reportButtonsHtml("Satellite")}
    <div class="stat-row" id="satStatRow"></div>
    <button class="insight-card" onclick="go('leaf')">
      <span class="insight-ic">${icon("pulse", 24)}</span>
      <span class="menu-text"><b>${t("ndviInsight")}</b>
        <small id="zoneGuide">${t("analysingSat")}</small></span>
      <span class="chev">›</span>
    </button>
    <div class="weather-card" id="weatherCard">
      <div class="weather-head">${icon("cloud", 20)}<b>${t("weatherTitle")}</b></div>
      <p class="muted">${t("weatherLoading")}</p>
    </div>`;
  loadWeatherCard(); // temperature, humidity, rain chance today

  const showStats = (a) => {
    const row = document.getElementById("satStatRow");
    if (!row) return;
    row.innerHTML = `
      <div class="stat-card">
        <div class="ring" style="background:conic-gradient(#1e9e4a ${a.health}%, #e3efe0 0)">
          <b>${a.health}%</b></div>
        <div class="stat-lab">${t("overallHealth")}</div>
        <div class="stat-good">${satHealthWord(a.health)}</div>
      </div>
      <div class="stat-card">
        <span class="stat-ic green">${icon("bars", 24)}</span>
        <div class="stat-lab">${t("healthyArea")}</div>
        <div class="stat-big">${a.healthy}%</div>
        <div class="stat-good">${gps ? t("yourLandGps") : esc(f.village)}</div>
      </div>
      <div class="stat-card">
        <span class="stat-ic orange">${icon("warn", 24)}</span>
        <div class="stat-lab">${t("needsAttention")}</div>
        <div class="stat-big">${a.needs}%</div>
        <button class="stat-link" onclick="go('leaf')">${t("checkPlot")}</button>
      </div>`;
  };
  const showPinsAndPlace = (a) => {
    const place = document.getElementById("satPlaceBody");
    if (place) place.innerHTML = satPlaceHtml(a);
    const bad = document.getElementById("satPinBad");
    const good = document.getElementById("satPinGood");
    if (bad) { const p = satCellPinPos(a.worstCell);
      bad.style.left = p.left + "%"; bad.style.top = p.top + "%"; bad.style.display = "block"; }
    if (good && a.bestCell !== a.worstCell) { const p = satCellPinPos(a.bestCell);
      good.style.left = p.left + "%"; good.style.top = p.top + "%"; good.style.display = "block"; }
  };

  if (isNdviField) {
    // Main panel = real Sentinel-2 NDVI percentages from Nittin dataset.
    const ndvi = { healthy: f.zones.healthy, moderate: f.zones.dry,
      needs: f.zones.diseased, other: f.zones.safe || 0, health: f.health_score };
    const body = document.getElementById("satHealthBody");
    if (body) body.innerHTML = satHealthPanelHtml(ndvi, t("satRealNdviNote"));
    lastSatReport = { analysis: ndvi, place: placeLine, unhealthyPlace: null };
    showStats(ndvi);
    const guide = document.getElementById("zoneGuide");
    if (guide) guide.textContent = (LANG === "ta" ? f.note_ta : f.note_en);
  }
  analyseSatelliteImage(latitude, longitude, (a) => {
    if (state.page !== "satellite") return; // farmer moved to another screen
    const body = document.getElementById("satHealthBody");
    const guide = document.getElementById("zoneGuide");
    if (!a) { // offline / tiles blocked: honest sample fallback, labelled
      satelliteFallback();
      if (!isNdviField && body) {
        const sample = { healthy: f.zones.healthy, moderate: f.zones.dry,
          needs: f.zones.diseased, other: f.zones.safe || 0, health: f.health_score };
        body.innerHTML = satHealthPanelHtml(sample, t("satAnalysisFailed"));
        lastSatReport = { analysis: sample, place: placeLine, unhealthyPlace: null };
        showStats(sample);
      }
      if (guide && !isNdviField) guide.textContent =
        (LANG === "ta" ? f.note_ta : f.note_en) + " " + t("tapZone");
      return;
    }
    showPinsAndPlace(a); // which place is unhealthy / healthy, from image colours
    if (isNdviField && lastSatReport) {
      lastSatReport.unhealthyPlace = satPlaceName(a.worstCell);
    } else {
      lastSatReport = { analysis: a, place: placeLine,
        unhealthyPlace: satPlaceName(a.worstCell) };
    }
    if (!isNdviField) {
      if (body) body.innerHTML = satHealthPanelHtml(a, t("satEstimateNote"));
      showStats(a);
      if (guide) guide.textContent = satInsightText(a) + " " + t("tapZone");
    }
  });
}
function tapZone(key) {
  const guide = { healthy: t("zoneHealthy"), dry: t("zoneDry"),
    diseased: t("zoneDiseased"), safe: t("zoneSafe") }[key];
  const box = document.getElementById("zoneGuide");
  if (box) box.textContent = guide;
}
