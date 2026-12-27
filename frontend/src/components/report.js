// Share / download reports (Rohithkumar, Backend Developer).
// Plain-text report the farmer can send to the agriculture officer or
// family: native share sheet, WhatsApp link, or a downloaded .txt file.
// No server: the report is built on the phone from the current result.
function reportDateLine(date) {
  const d = date || new Date();
  return d.toLocaleDateString(LANG === "ta" ? "ta-IN" : "en-IN",
    { day: "numeric", month: "short", year: "numeric" }) + ", " +
    d.toLocaleTimeString(LANG === "ta" ? "ta-IN" : "en-IN",
      { hour: "numeric", minute: "2-digit" });
}
function weatherReportLine(weather) {
  if (!weather) return "";
  let line = t("reportWeather") + ": " + weather.temperature + "°C, " +
    t("humidity") + " " + weather.humidity + "%, " +
    t("rainChance") + " " + weather.rainChance + "%";
  if (weather.sample) line += " (" + t("sampleWeather") + ")";
  return line;
}
// Satellite field health report text.
function buildSatelliteReport(data) {
  const a = data.analysis;
  const lines = [
    "🌱 " + t("reportSatTitle"),
    t("reportLocation") + ": " + data.place,
    t("reportDate") + ": " + reportDateLine(data.date),
    t("overallHealth") + ": " + a.health + "% (" + satHealthWord(a.health) + ")",
    t("healthyLand") + ": " + a.healthy + "%",
    t("moderateLand") + ": " + a.moderate + "%",
    t("needsLand") + ": " + a.needs + "%",
    t("otherLand") + ": " + a.other + "%",
  ];
  if (data.unhealthyPlace) {
    lines.push(t("unhealthyPlace").replace("{place}", data.unhealthyPlace));
    lines.push(t("reportGuidance") + ": " + t("goPhotoThere"));
  }
  const w = weatherReportLine(data.weather);
  if (w) lines.push(w);
  lines.push(t("reportSatNote"));
  lines.push("— Crop Check · https://cropcheck.vercel.app");
  return lines.join("\n");
}
// Leaf / stem disease result report text.
function buildLeafReport(data) {
  const r = data.result;
  const lines = [
    "🌿 " + t("reportLeafTitle"),
    t("reportLocation") + ": " + data.place,
    t("reportDate") + ": " + reportDateLine(data.date),
    t("reportCrop") + ": " + t(data.crop) +
      (data.part ? " " + (data.part === "stem" ? t("stemWord") : t("leafWord")) : ""),
    t("reportDisease") + ": " +
      (LANG === "ta" ? r.disease_ta : r.disease_en) + " / " +
      (LANG === "ta" ? r.disease_en : r.disease_ta),
    t("confidence") + ": " + r.confidence + "% · " +
      t("severity") + ": " + t(r.seriousness),
    t("solutionTitle") + ": " + (LANG === "ta" ? r.advice_ta : r.advice_en),
    t("warn7Title") + ": " + (LANG === "ta" ? r.after_7_days_ta : r.after_7_days_en),
  ];
  const w = weatherReportLine(data.weather);
  if (w) lines.push(w);
  lines.push(t("officerLine"));
  lines.push("— Crop Check · https://cropcheck.vercel.app");
  return lines.join("\n");
}
function whatsappReportUrl(text) {
  return "https://wa.me/?text=" + encodeURIComponent(text);
}
function downloadReport(text, filename) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
// Native share sheet if available, else copy to clipboard.
async function shareReportText(text, title, msgId) {
  const msg = msgId ? document.getElementById(msgId) : null;
  try {
    if (navigator.share) { await navigator.share({ title, text }); return; }
    throw new Error("no share sheet");
  } catch (e) {
    if (e && e.name === "AbortError") return; // farmer closed the sheet
    try {
      await navigator.clipboard.writeText(text);
      if (msg) msg.textContent = t("reportCopied");
    } catch (e2) { if (msg) msg.textContent = t("reportShareFailed"); }
  }
}
function reportButtonsHtml(kind) {
  return `<div class="report-btns">
    <button class="btn-green" onclick="share${kind}Report()">${icon("share", 19)} ${t("shareReport")}</button>
    <button class="btn-white" onclick="whatsapp${kind}Report()">WhatsApp</button>
    <button class="btn-white" onclick="download${kind}Report()">${t("downloadReport")}</button>
  </div><p id="${kind.toLowerCase()}ReportMsg" class="muted center"></p>`;
}

// --- Satellite report actions (uses the last analysis on screen) ---
let lastSatReport = null; // {analysis, place, unhealthyPlace, updatedAt}
async function satelliteReportText() {
  if (!lastSatReport) return null;
  const weather = await getWeather().catch(() => null);
  return buildSatelliteReport({ ...lastSatReport, weather });
}
async function shareSatelliteReport() {
  const text = await satelliteReportText();
  if (text) shareReportText(text, t("reportSatTitle"), "satelliteReportMsg");
}
async function whatsappSatelliteReport() {
  const text = await satelliteReportText();
  if (text) window.open(whatsappReportUrl(text), "_blank");
}
async function downloadSatelliteReport() {
  const text = await satelliteReportText();
  if (text) downloadReport(text, "crop-check-satellite-report.txt");
}

// --- Leaf result report actions ---
async function leafReportText() {
  const r = state.result;
  if (!r) return null;
  const weather = await getWeather().catch(() => null);
  return buildLeafReport({
    result: r, crop: state.crop,
    part: r.auto ? r.auto.part : null,
    place: state.field.village + ", " + t("tamilNadu"),
    weather,
  });
}
async function shareLeafReport() {
  const text = await leafReportText();
  if (text) shareReportText(text, t("reportLeafTitle"), "leafReportMsg");
}
async function whatsappLeafReport() {
  const text = await leafReportText();
  if (text) window.open(whatsappReportUrl(text), "_blank");
}
async function downloadLeafReport() {
  const text = await leafReportText();
  if (text) downloadReport(text, "crop-check-leaf-report.txt");
}
