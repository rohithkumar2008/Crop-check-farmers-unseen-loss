// Shared helpers, icons and app state (Akash Amalan / Rohithkumar).
const state = { field: getFields()[0], result: null, crop: "tomato",
  symptoms: [], page: "home", photoUrl: null, coords: null };
const app = () => document.getElementById("app");
const esc = (s) => String(s).replace(/[&<>\"]/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '\"': "&quot;" }[c]));

// Small line icons drawn as SVG, like the design photo.
const ICONS = {
  home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',
  map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zm0 0v14m6-12v14"/>',
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 3H4zM10 21a2 2 0 0 0 4 0"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m4 18 5-5 3 3 3-3 5 5"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 1 3.5 10.9c-.7.5-1 1.2-1 2.1h-5c0-.9-.3-1.6-1-2.1A6 6 0 0 1 12 3z"/>',
  pin: '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.6"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  history: '<path d="M4 12a8 8 0 1 1 2.3 5.6M4 12V6m0 6h6M12 8v4l3 2"/>',
  share: '<path d="M12 15V4m0 0L8 8m4-4 4 4M5 13v7h14v-7"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
  leaf: '<path d="M5 19C5 10 11 4 20 4c0 9-5 15-13 15M5 19c3-6 7-10 12-12"/>',
  pulse: '<path d="M3 12h4l2.5-6 4 11 2.5-5H21"/>',
  warn: '<path d="M12 4 2.5 20h19zM12 10v4m0 3v.5"/>',
  bars: '<path d="M5 20V11m7 9V4m7 16v-6"/>',
  scissors: '<circle cx="6" cy="6" r="2.6"/><circle cx="6" cy="18" r="2.6"/><path d="M8.2 7.8 20 19M8.2 16.2 20 5"/>',
  spray: '<path d="M10 8h4v12h-4zM11 8V5h5M18 3l1.5 1M19 6h2M17 8l1.5 1"/>',
  drop: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>',
  cloud: '<path d="M7 18a4.5 4.5 0 1 1 .8-8.9A5.5 5.5 0 0 1 18.5 11 3.8 3.8 0 0 1 17.5 18zM8 21l.7-2m4 .5.7-2m4 .5.7-2"/>',
  shield: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="m9 12 2 2 4-4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>',
  speaker: '<path d="M4 10v4h3l5 4V6l-5 4zM15.5 9.5a4 4 0 0 1 0 5m2.5-8a7.5 7.5 0 0 1 0 11"/>',
};
function icon(name, size) {
  return `<svg class="ic" width="${size || 22}" height="${size || 22}" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"
    stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}
const LOGO = `<span class="logo-badge">${icon("leaf", 20)}</span>`;

// Dark/light toggle, topmost right corner on every screen.
// Synced with Settings theme choice; saved on the phone.
function themeToggleBtn() {
  const dark = typeof THEME !== "undefined" && THEME === "dark";
  return `<button class="icon-btn theme-toggle" onclick="toggleTheme()"
    aria-label="${dark ? t("lightMode") : t("darkMode")}"
    title="${dark ? t("lightMode") : t("darkMode")}">${icon(dark ? "sun" : "moon", 23)}</button>`;
}
function toggleTheme() {
  setTheme(THEME === "dark" ? "light" : "dark"); // re-renders, settings stay synced
}
// Top row like design screen 1: logo + Crop Check ... bell + theme
function brandBar() {
  return `<div class="brand-bar">
    <button class="brand-left" onclick="go('home')">${LOGO}<span>Crop Check</span></button>
    <span class="brand-right">
      <button class="icon-btn" onclick="go('history')" aria-label="Alerts">${icon("bell", 23)}<i class="dot-red"></i></button>
      ${themeToggleBtn()}
    </span>
  </div>`;
}
// Centered title row like design screens 2 and 3.
function screenHead(title, rightIcon, rightPage) {
  return `<div class="screen-head">
    <button class="icon-btn" onclick="go('home')" aria-label="Back">‹</button>
    <h1>${title}</h1>
    <span class="brand-right">
      <button class="icon-btn" onclick="go('${rightPage}')" aria-label="${rightIcon}">${icon(rightIcon, 22)}</button>
      ${themeToggleBtn()}
    </span>
  </div>`;
}

// Bottom navigation exactly like the photo, labels in selected language.
function renderNav() {
  const item = (page, ic, label) =>
    `<button data-nav="${page}" onclick="go('${page}')">${icon(ic, 23)}<span>${label}</span></button>`;
  document.getElementById("bottomNav").innerHTML =
    item("home", "home", t("home")) +
    item("satellite", "map", t("fieldMap")) +
    `<button class="scan-btn" data-nav="leaf" onclick="go('leaf')" aria-label="${t("scan")}">${icon("scan", 27)}</button>` +
    item("history", "chat", t("advice")) +
    item("location", "user", t("profile"));
  markNav();
}
function markNav() {
  const navFor = { home: "home", satellite: "satellite", leaf: "leaf",
    result: "leaf", history: "history", location: "location" };
  document.querySelectorAll(".bottom-nav button").forEach((b) =>
    b.classList.toggle("active", b.dataset.nav === navFor[state.page]));
}

// Listen button speaks in the selected language.
function listenAdvice() {
  const box = document.getElementById("listenMsg");
  if (!("speechSynthesis" in window) || !state.result) {
    if (box) box.textContent = t("voiceOff");
    return;
  }
  const r = state.result;
  const say = new SpeechSynthesisUtterance(LANG === "ta"
    ? r.disease_ta + ". " + r.advice_ta
    : r.disease_en + ". " + r.advice_en);
  say.lang = LANG === "ta" ? "ta-IN" : "en-IN";
  speechSynthesis.cancel();
  speechSynthesis.speak(say);
  if (box) box.textContent = t("reading");
}
// Ask Expert: honest officer guidance, no fake contact number.
function askExpert() {
  const box = document.getElementById("expertBox");
  if (box) box.innerHTML = `<div class="officer">${icon("user", 18)} ${t("expertText")}</div>`;
}

// Disease matching is backend logic: see components/backend.js
// (checkLeaf, getFields, getField). Pages call it directly.
function saveHistory(entry) {
  const list = JSON.parse(localStorage.getItem("cropCheckHistory") || "[]");
  list.unshift(entry);
  localStorage.setItem("cropCheckHistory", JSON.stringify(list.slice(0, 30)));
}
function getHistory() {
  return JSON.parse(localStorage.getItem("cropCheckHistory") || "[]");
}
