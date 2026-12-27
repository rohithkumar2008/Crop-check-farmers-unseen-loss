// 7-day reminder tests (Nittin). Run from the project root:
//   node tests/test-reminder.js
// Purpose: date +7, days left, due/overdue, storage, cancel, compare.
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const root = path.join(__dirname, "..");
const store = {};
const sandbox = {
  localStorage: {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  },
};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(
  path.join(root, "frontend/src/components/reminder.js"), "utf8"), sandbox);
const { addDays, daysLeft, reminderStatus, makeReminder, compareChecks,
  getReminders, addReminder, cancelReminder, nearestReminder } = sandbox;

let passed = 0;
function check(name, condition) {
  if (!condition) throw new Error("FAILED: " + name);
  passed++;
  console.log("ok - " + name);
}

const result = { disease_en: "Leaf Spot Disease", disease_ta: "இலை புள்ளி நோய்",
  confidence: 82, seriousness: "medium" };
const start = new Date("2026-12-27T10:00:00");

check("due date is exactly 7 days later",
  addDays(start, 7).toDateString() === new Date("2027-01-03T10:00:00").toDateString());
const r = makeReminder(result, "paddy", start.getTime(), "data:image/jpeg;base64,x");
check("reminder saves crop, disease, confidence, thumbnail",
  r.crop === "paddy" && r.disease_en === "Leaf Spot Disease" &&
  r.confidence === 82 && r.thumbnail.startsWith("data:image"));
check("7 days left on the day it is set", daysLeft(r.dueAt, start) === 7);
check("status upcoming before due date", reminderStatus(r, start) === "upcoming");
check("status due on due date",
  reminderStatus(r, new Date("2027-01-03T09:00:00")) === "due");
check("status overdue after due date, 2 days late",
  reminderStatus(r, new Date("2027-01-05T09:00:00")) === "overdue" &&
  daysLeft(r.dueAt, new Date("2027-01-05T09:00:00")) === -2);
check("time of day does not change days left",
  daysLeft(r.dueAt, new Date("2026-12-30T23:59:00")) === 4);

addReminder(r);
check("reminder saved in storage", getReminders().length === 1 &&
  nearestReminder().id === r.id);
const r2 = makeReminder({ ...result, disease_en: "Healthy Leaf" },
  "paddy", start.getTime() + 1000, null);
addReminder(r2);
check("new reminder for same crop replaces old one",
  getReminders().length === 1 && nearestReminder().disease_en === "Healthy Leaf");
cancelReminder(r2.id);
check("cancel removes reminder", getReminders().length === 0 &&
  nearestReminder() === null);

const cmp = compareChecks(r, { disease_en: "Leaf Spot Disease",
  disease_ta: "இலை புள்ளி நோய்", confidence: 60 }, "paddy");
check("compare keeps previous vs new disease and confidence",
  cmp.prevConfidence === 82 && cmp.newConfidence === 60 && cmp.sameDisease === true);
check("compare detects changed result",
  compareChecks(r, { disease_en: "Healthy Leaf", disease_ta: "ஆரோக்கிய இலை",
    confidence: 90 }, "paddy").sameDisease === false);
check("compare is null without previous reminder",
  compareChecks(null, result, "paddy") === null);

console.log("\n" + passed + " reminder tests passed.");
