// 7-day recheck reminder (Rohithkumar, backend logic on the phone).
// Saved in localStorage on this phone only. No server push: the app
// shows the reminder when opened; a browser notification is used only
// if the farmer allows it and the browser supports it.
const REMINDER_KEY = "cropCheckReminders";
const REMINDER_DAYS = 7;

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}
// Whole days from today (local date) until the due date.
function daysLeft(dueIso, now) {
  const due = new Date(dueIso); const today = new Date(now || Date.now());
  due.setHours(0, 0, 0, 0); today.setHours(0, 0, 0, 0);
  return Math.round((due - today) / 86400000);
}
function reminderStatus(reminder, now) {
  const left = daysLeft(reminder.dueAt, now);
  return left < 0 ? "overdue" : left === 0 ? "due" : "upcoming";
}
function makeReminder(result, crop, now, thumbnail) {
  const start = new Date(now || Date.now());
  return {
    id: "r" + start.getTime(),
    crop: crop,
    disease_en: result.disease_en, disease_ta: result.disease_ta,
    confidence: result.confidence, seriousness: result.seriousness,
    createdAt: start.toISOString(),
    dueAt: addDays(start, REMINDER_DAYS).toISOString(),
    thumbnail: thumbnail || null,
  };
}
// Before-after note data: previous check vs the new scan result.
function compareChecks(previous, result, crop) {
  if (!previous || !result) return null;
  return {
    prevCrop: previous.crop, prevDisease_en: previous.disease_en,
    prevDisease_ta: previous.disease_ta, prevConfidence: previous.confidence,
    prevDate: previous.createdAt, prevThumbnail: previous.thumbnail || null,
    newCrop: crop, newDisease_en: result.disease_en,
    newDisease_ta: result.disease_ta, newConfidence: result.confidence,
    sameDisease: previous.disease_en === result.disease_en,
  };
}
function getReminders() {
  try {
    const list = JSON.parse(localStorage.getItem(REMINDER_KEY) || "[]");
    return Array.isArray(list) ? list.sort((a, b) =>
      new Date(a.dueAt) - new Date(b.dueAt)) : [];
  } catch (e) { return []; }
}
function saveReminders(list) {
  localStorage.setItem(REMINDER_KEY, JSON.stringify(list.slice(0, 5)));
}
function addReminder(reminder) {
  // One active reminder per crop: a new check replaces the old one.
  const list = getReminders().filter((r) => r.crop !== reminder.crop);
  list.push(reminder);
  saveReminders(list);
  return reminder;
}
function cancelReminder(id) {
  saveReminders(getReminders().filter((r) => r.id !== id));
}
function nearestReminder() { return getReminders()[0] || null; }

// Small thumbnail so the reminder card shows the checked leaf.
// Blob photo URLs cannot be saved, so shrink the photo to a data URL.
function makeThumbnail(photoUrl) {
  return new Promise((resolve) => {
    if (!photoUrl) { resolve(null); return; }
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = 96; c.height = 96;
        c.getContext("2d").drawImage(img, 0, 0, 96, 96);
        resolve(c.toDataURL("image/jpeg", 0.6));
      } catch (e) { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = photoUrl;
  });
}

// Result-screen button: save reminder, ask notification permission
// only on this tap. Denied/unsupported = honest in-app-only message.
async function setSevenDayReminder() {
  const msg = document.getElementById("reminderMsg");
  if (!state.result) return;
  const thumb = await makeThumbnail(state.photoUrl);
  const reminder = addReminder(makeReminder(state.result, state.crop,
    Date.now(), thumb));
  let note = t("reminderSaved").replace("{date}", fmtDate(reminder.dueAt));
  if ("Notification" in window) {
    try {
      const perm = Notification.permission === "default"
        ? await Notification.requestPermission() : Notification.permission;
      note += " " + (perm === "granted" ? t("reminderNotifyOn")
        : t("reminderInAppOnly"));
    } catch (e) { note += " " + t("reminderInAppOnly"); }
  } else {
    note += " " + t("reminderInAppOnly");
  }
  if (msg) msg.textContent = note;
  const btn = document.getElementById("reminderBtn");
  if (btn) btn.disabled = true;
}
function cancelReminderTap(id) {
  cancelReminder(id);
  go(state.page || "home");
}
function fmtDate(iso) {
  return new Date(iso).toLocaleDateString(LANG === "ta" ? "ta-IN" : "en-IN",
    { day: "numeric", month: "short", year: "numeric" });
}

// Home / Advice card. Due or overdue = prominent banner; tap opens scanner.
function reminderCardHtml() {
  const r = nearestReminder();
  if (!r) return "";
  const status = reminderStatus(r);
  const left = daysLeft(r.dueAt);
  const disease = LANG === "ta" ? r.disease_ta : r.disease_en;
  const when = status === "overdue"
    ? t("reminderOverdue").replace("{days}", Math.abs(left))
    : status === "due" ? t("reminderDueToday")
    : t("reminderDaysLeft").replace("{days}", left);
  const title = status === "upcoming" ? t("reminderTitle") : t("reminderDueTitle");
  return `<div class="reminder-card ${status}">
    ${r.thumbnail ? `<img src="${r.thumbnail}" alt="">` : `<span class="menu-ic">${icon("bell", 24)}</span>`}
    <span class="menu-text"><b>${title}</b>
      <small>${t(r.crop)} • ${esc(disease)} • ${r.confidence}%</small>
      <small>${when} • ${t("reminderDueDate")}: ${fmtDate(r.dueAt)}</small>
      ${status !== "upcoming" ? `<small>${t("reminderDueSub")}</small>` : ""}
    </span>
    <span class="reminder-actions">
      <button class="reminder-scan" onclick="go('leaf')">${t("reminderScanNow")}</button>
      <button class="reminder-cancel" onclick="cancelReminderTap('${r.id}')">${t("reminderCancel")}</button>
    </span>
  </div>`;
}

// Before-after compare card on the new result screen.
function compareCardHtml() {
  const c = state.compare;
  if (!c) return "";
  const prev = LANG === "ta" ? c.prevDisease_ta : c.prevDisease_en;
  const nowName = LANG === "ta" ? c.newDisease_ta : c.newDisease_en;
  return `<div class="card compare-card">
    <div class="card-title">${t("compareTitle")}</div>
    <div class="compare-row">
      ${c.prevThumbnail ? `<img src="${c.prevThumbnail}" alt="">` : ""}
      <div><small>${t("compareBefore")} • ${fmtDate(c.prevDate)}</small>
        <p><b>${t(c.prevCrop)}</b> • ${esc(prev)} • ${c.prevConfidence}%</p>
        <small>${t("compareNow")}</small>
        <p><b>${t(c.newCrop)}</b> • ${esc(nowName)} • ${c.newConfidence}%</p></div>
    </div>
    <p class="muted">${c.sameDisease ? t("compareSame") : t("compareChanged")}</p>
  </div>`;
}

// If the app is opened on/after the due date and notifications were
// allowed, show one browser notification for that reminder.
function notifyDueReminder() {
  const r = nearestReminder();
  if (!r || reminderStatus(r) === "upcoming") return;
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const seenKey = "cropCheckNotified_" + r.id;
  if (localStorage.getItem(seenKey)) return;
  try {
    new Notification("Crop Check", { body: t("reminderDueTitle") });
    localStorage.setItem(seenKey, "1");
  } catch (e) { /* in-app banner still shows */ }
}
