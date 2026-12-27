# Crop Check — Test Checklist (Nittin)

## Automated tests
Run from the project root:

```bash
node tests/test-backend.js
node tests/test-weather.js
```

Checks backend logic in `frontend/src/components/backend.js`: sample
fields load, zone percentages add to 100, leaf spot / yellow leaf /
pest / healthy matching, unknown symptoms, and every disease has Tamil
name, Tamil advice, and a 7-day warning in Tamil and English.

## Manual phone-view checklist
- [ ] Home screen opens in phone width; Tamil text is big, English small below.
- [ ] Location: type `Theni` → satellite view shows the Theni banana field.
- [ ] Location: GPS button shows a message; sample field fallback works.
- [ ] Satellite view: green, dry, red, and safe zones visible with percentages.
- [ ] Tap each zone → guidance text changes.
- [ ] Leaf check: take/upload a leaf photo → preview and colour percentages show.
- [ ] Tap "brown spots" for tomato → result shows leaf spot disease.
- [ ] Result: Tamil disease name big, English below, solution, 7-day warning,
      officer-confirmation line.
- [ ] History: the check appears in reports; clear button removes reports.
- [ ] Backend logic (`frontend/src/components/backend.js`): result comes from `checkLeaf`.
- [ ] Settings: English default; switch to Tamil and back, alignment stays correct.
- [ ] Weather: satellite screen shows temperature, humidity, rain chance.
- [ ] Weather: result spray advice changes with rain / humidity; offline
      shows sample weather label and app still works.
- [ ] Temperature in backend: humidity 80%+ raises seriousness, rain
      chance 60%+ says do not spray today, temperature 38°C+ gives heat
      stress water advice; result shows backend weather note.
