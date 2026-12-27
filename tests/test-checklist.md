# Crop Check — Test Checklist (Nittin)

## Automated tests
Run from the project root:

```bash
node tests/test-backend.js
node tests/test-weather.js
node tests/test-auto-detect.js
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
- [ ] Leaf check before photo: NO scanning animation; ready message shows.
- [ ] Tap Take Photo → allow camera permission → LIVE camera preview
      shows inside the scan box itself (rear camera), guide frame +
      "Keep one leaf or stem inside the box" text visible.
- [ ] Tap round shutter button → photo captured in the same box, camera
      stops, scanning animation runs on the captured photo, result opens.
- [ ] Centre Scan bottom-nav button → scanner opens; camera auto-opens
      if permission already granted, else one tap on Take Photo.
- [ ] Deny camera permission → Tamil/English denied message + phone
      camera app / gallery fallback still works, app does not break.
- [ ] Close camera (✕) / switch to gallery / leave screen → camera
      preview stops (no camera indicator left on).
- [ ] Click Take Photo / Upload and select photo → only then scanning
      starts (scan line, grid, pulse, progress %) on the actual photo.
- [ ] After scan: part (leaf/stem) + crop + disease + confidence %
      auto-detected, farmer did not select crop/symptoms/part manually;
      result opens automatically.
- [ ] Stem photo: auto-detected as stem with stem disease (stem rot /
      bacterial wilt / stem borer / healthy stem), solution and stem
      improvement plan; wrong-part leaf/stem correction chips work.
- [ ] Leaf photo still auto-detects as leaf (no stem regression).
- [ ] Trained crop layer: banana and paddy leaf photos auto-detect as
      banana/paddy (not tomato/maize); basis line mentions our trained
      layer + 2 AI models. First scan needs internet for model download.
- [ ] Result: solution, improvement plan (today / next days / 7-day
      check), detection basis; wrong-crop correction chips work.
- [ ] Offline: AI model cannot load → colour/shape result still shows
      with honest method label, app does not break.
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

## Nittin dataset tests (from his test checklist workbook)
- [ ] Healthy tomato leaf photo → healthy prediction (held-out image).
- [ ] Bacterial spot / early blight / late blight / leaf mold /
      yellow leaf curl tomato photos → expected disease class.
- [ ] Low NDVI sample (field-4, Nittin Sentinel-2 data) → possible
      stress advice, not confirmed disease.
- [ ] Low NDMI sample → check moisture / irrigation advice.
- [ ] Missing satellite data → unavailable/sample message, no false result.
- [ ] Invalid or blurry image → low confidence / request clearer photo.
- [ ] Unsupported crop/disease photo → uncertainty shown, correction chips work.
- [ ] Field coordinates: Thanjavur area field-4 selected from location list.

## Leaf not detected gate
- [ ] Face photo scan -> "Leaf is not detected", no disease, no history entry.
- [ ] Blank wall / object / screenshot photo -> same message, Try Again
      reopens camera, Upload from Gallery works.
- [ ] Clear leaf and stem photos still give crop + disease result.
- [ ] Paddy field photo (grain heads) -> paddy or "Not fully sure"
      with confirm-crop chips, never confident banana 95%.
- [ ] Wrong leaf (apple/grape/round tree leaf) -> "This leaf is not
      detected / not in our supported crops", no banana disease.
