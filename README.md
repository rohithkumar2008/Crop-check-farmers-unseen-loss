# Crop Check — Farmer's Unseen Loss

KG HackForge, Problem Statement 6. A mobile-view web application that helps
a farmer see crop problems early: **satellite view shows where the problem
area is, a smartphone leaf or stem photo confirms what the problem is, and advice
comes mainly in Tamil with a 7-day warning if ignored.**

## Screens
1. **Home** — check field, check leaf, my reports.
2. **Enter Location** — village name typing or GPS button, sample fields.
3. **Satellite Field View** — green healthy, yellow/brown dry, red
   diseased/stressed, dark green safe zones, health score, tap-zone guidance,
   and today's weather (temperature, humidity, rain chance) from the free
   Open-Meteo API.
4. **Leaf & Stem Check** — no scanning before the photo. Farmer clicks
   Take Photo or Upload from Gallery; only then scanning starts on the
   actual photo (scan line, grid, progress %). Plant part (leaf or
   stem), crop and disease are auto-detected from the photo — farmer
   does not select tomato/banana or leaf/stem manually (manual chips
   are optional correction only). Leaf detection uses two real
   pretrained AI models in the browser (Transformers.js, no key:
   MobileNetV2 PlantVillage for tomato/maize/chilli and a ViT crop
   model for paddy/maize) plus our own trained crop layer (trained on
   472 labelled photos, incl. Nittin dataset and field scenes) and leaf colour/shape analysis.
   Before detection, an image-quality check rejects blurry, very dark or
   tiny photos with a "take a clear photo" message (retake / upload /
   manual check options) instead of guessing a disease. Stem
   detection uses our own trained leaf-vs-stem part layer (trained on
   406 labelled leaf/stem photos) plus stem colour/texture rules for
   stem rot, bacterial wilt, stem borer damage and healthy stem; if
   the models cannot load (offline), colour/shape analysis alone gives
   the result and the app says so. Crops: tomato, banana, paddy,
   chilli, maize.
5. **Result** — auto-detected part (leaf/stem), crop and disease in Tamil plus English,
   confidence with detection basis, solution (what to do now), a
   step-by-step improvement plan (today / next 2-3 days / check again
   after 7 days),
   seriousness, solution steps, weather-based spray timing advice (rain
   expected = do not spray today; high humidity = disease spreads fast,
   act today), "what happens after 7 days if ignored" warning, and an
   a prominent agriculture-officer confirmation card (suspected result
   from a photo, confirm before strong medicine, share report to officer). "Remind me after 7 days"
   saves a recheck reminder on the phone (localStorage, with crop,
   disease and leaf thumbnail); Home/Advice shows days left, and on
   the due day a "Time to check again" banner opens the scanner for a
   before-after compare. No server push — the reminder shows when the
   app is opened, plus a browser notification on the due day only if
   the farmer allowed notifications.
6. **History / Reports** — past checks saved on the phone (localStorage).
7. **Shareable reports** — satellite field health report and leaf
   result report can be shared (native share sheet), sent by WhatsApp,
   or downloaded as a text file, in Tamil/English. The satellite
   screen also has an "Update satellite image" button that fetches
   fresh Esri World Imagery tiles (cache-bust, latest available image,
   not live) and re-runs the health % analysis for the same
   GPS/village land.

## How to run

Open the live link https://cropcheck.vercel.app on a phone, or open
`frontend/index.html` directly in a browser. No installation needed.

The backend logic is inside the project structure, in
`frontend/src/components/backend.js` (`checkLeaf`, `getFields`,
`getField`), reading the field and leaf problem data from
`database/sample-data/` (mirrored in
`frontend/src/components/sample-data.js` so the static live link works
without a server). There is no separate backend folder, because the
team structure does not have one — see
`docs/project-documentation/STRUCTURE-NOTE.md`.

## Tests

```bash
node tests/test-backend.js
node tests/test-weather.js
node tests/test-auto-detect.js
node tests/test-satellite.js
node tests/test-reminder.js
node tests/test-report.js
```

See `tests/test-checklist.md` for the manual phone-view checklist.

## Project structure
```text
crop-check/
├── frontend/src/
│   ├── pages/          → your 6 screens              (Akash)
│   ├── components/     → buttons, cards, map box     (Akash)
│   ├── styles/         → colours, fonts              (Akash)
│   └── assets/         → leaf and farm images        (Akash)
├── database/
│   └── sample-data/    → field + leaf problem data   (Nittin)
├── docs/
│   ├── screenshots/    → screen images               (Nivetha)
│   ├── diagrams/       → architecture picture        (Rohit)
│   └── project-documentation/ → PPT, user notes      (Nevethaa, Nivetha)
├── tests/              → test checklist              (Nittin)
├── README.md           → what it is, how to run      (Rohit)
└── .gitignore
```

## Team
- Akash Amalan — Team Lead, Frontend Developer & UI/UX Designer
- Rohithkumar — Backend Developer (backend logic, AI model integration, diagrams, README, testing)
- Nittin — data and testing
- Nevetha R S — lead presenter, PPT content
- Nivitha K — co-presenter, screenshots and user notes

## Honest demo limits
This is a hackathon prototype. The satellite screen's main panel is
Satellite Field Health: big overall health % plus healthy /
moderate / needs-attention-dry / other land percentages with bars,
measured in the browser from the colours of the real Esri World
Imagery tiles (free, attribution shown in app, CORS verified;
latest available image, not live real-time video). The centre 50%
land area in the dashed box is analysed pixel by pixel (strong
green = healthy, light green/yellow = moderate, dry brown = needs
attention, grey/blue = soil/built/water); percentages add to 100
and health score weights vegetation classes. A 3x3 grid over that
area names which place is unhealthy (e.g. north-east side,
top-right) with a red pin on the map and "go to that place and
take a leaf photo there", and which place is healthy. This is
estimated from satellite image colours, not exact NDVI. Farmer
flow: stand in the land, tap "Use My Location — Analyse My Land",
GPS centres tiles on the exact coords; GPS denied shows a clear
message with village-name typing fallback. Field-4 keeps its real
Sentinel-2 NDVI percentages (Nittin, see below) as the main panel.
Offline it falls back to labelled sample percentages/image. It is
not a live satellite health service. Real-tile check 27 Dec 2026
(zoom 16, centre 50%): Bodinayakanur town healthy 0 / moderate 67
/ needs 10 / other 23 (health 43, dry-season olive colours),
Thanjavur grid 34/53/9/4 (health 63), Cumbum valley 67/27/1/5
(health 84). Dark/light theme toggle is in the top-right corner
(sun/moon) on every screen and in Settings, saved on the phone.
Hand-held photos: skin/hand in the centre caps confidence at 62%
and marks not-fully-sure; a yellow-grain paddy panicle in hand
(green + thin strands + rice/wheat model support) is detected as
paddy, not banana (regression: was Banana Leaf Spot 95%, now
Paddy unsure 62% on the extracted screenshot photo). Banana wins
by elimination (no banana AI model), so banana results are capped
at 68% unless other-crop model support is strong; displayed crop
% is capped the same way, never 100%.
Weather uses the free Open-Meteo API (temperature, humidity, rain
chance) in the frontend weather card and backend spray-timing
advice. Settings has English/Tamil language and Light/Dark theme,
both saved on the phone. Leaf checking uses two pretrained
AI models in the browser (not trained by us): MobileNetV2 PlantVillage
(tomato, maize, bell pepper/chilli) and a ViT crop model
(cabrel09/crop_leaf_disease_detector, MIT; rice/paddy and maize).
On top of them, **we trained our own small crop layer** (logistic
regression in `frontend/src/components/auto-detect.js`) on 472 labelled
photos: 394 leaf photos from public Hugging Face datasets (banana 64, paddy 100,
tomato 40, maize 36, chilli 34) plus **120 labelled tomato leaf
photos from teammate Nittin's dataset** (20 each: bacterial spot,
early blight, late blight, leaf mold, yellow leaf curl virus,
healthy; source PlantVillage). Before adding Nittin's data the layer
scored 266/274 (97%) in 5-fold cross-check and 119/120 crop /
112/120 exact disease on Nittin's photos; retrained on all 394, the
5-fold cross-check was 393/394 crop correct. After a paddy field
photo was wrongly called banana at 95%, and paddy panicle photos
were still called banana at 68%, we added 78 banana/paddy/maize
field-scene photos (Wikimedia Commons + farmer bug-report photos)
and thin-blade/broad-leaf texture features (blade crossings, green
blob, edge) and retrained: 5-fold cross-check on 472 is
**423/472 crop correct (banana 72/93, paddy 116/130, maize
42/55)**. Field scenes are harder than dataset leaves; on the new
50 field photos the old layer scored 14/52 (banana false positives
18), the retrained layer 39/52 on its training set (banana false
positives 9) — cross-check is the honest estimate. Broad leaves
(big green blob, few blade crossings) are never confident
paddy/maize, pepper-like broad leaves with bell-pepper model
support map to chilli, and Leaf Spot is never output when spot
evidence is ~0%. When the
top-2 crops are close (e.g. banana vs paddy) or banana wins with
low model support, the app caps confidence at 68% and shows
"Not fully sure - please confirm the crop" instead of a confident
wrong answer.
Nittin's satellite data is also integrated: real Copernicus
Sentinel-2 L2A grid data (30 Nov 2026, Thanjavur area, 100 grid
cells, mean NDVI 0.61, mean NDMI 0.22) is field-4 in
`database/sample-data/` with attribution. Grid cells are image
tiles, not verified farm boundaries, and low NDVI is a stress
warning, not a disease diagnosis. Unwanted photos are gated: a face/object/blank photo shows
"Leaf is not detected" with no disease result (gate tuned on the
394 labelled leaf photos + 17 non-leaf photos: leaf accepted
386/394, non-leaf rejected 15/17, faces 7/7; dog-in-grass and
vegetable photos with real plants were accepted; a leaf held in
hand is accepted when green leaf dominates, face-only is rejected). Wrong/unwanted
leaves (apple, grape, round tree leaf etc.) also show "This leaf
is not detected / not in our supported crops" with no disease:
flagged 32/33 unsupported PlantVillage leaves, 3/394 supported.
Banana false positives on 378 labelled non-banana photos went
from 16 (12 confident) before to 0 after retraining + wrong-leaf
gate on the training/field set; cross-check is the honest estimate. Dataset photos are cleaner than real field photos, so field
accuracy will be lower; the farmer can correct the crop on the result
screen if it is wrong. Banana disease still comes from leaf colour
analysis (no free banana model we could verify in the browser).
First scan downloads both models (~31 MB, cached after); offline,
colour/shape analysis alone gives the result. Every result tells the
farmer to confirm with the agriculture officer before strong medicine.

Stem support: no free browser-runnable stem-disease model we could
verify exists, so **we trained our own leaf-vs-stem part layer**
(logistic regression on colour/texture features) on 406 labelled
photos (106 tomato bacterial-wilt stem crops from the Sichuan tomato
disease dataset, CC BY 4.0, plus 300 tomato/banana/paddy leaf crops).
5-fold cross-check: part correct 352/406 (87%: stem 76/106, leaf
276/300). Stem disease categories (stem rot, bacterial wilt, stem
borer, healthy stem) come from stem colour/texture rules calibrated
on those stem photos plus 120 banana-tree photos (fusarium wilt /
healthy): bacterial-wilt exact 74/106, fusarium called stem-rot
60/60, healthy exact 47/60. Stem-borer has no labelled photos we
could verify, so it needs very strong hole evidence and shows lower
confidence. Stem photos should fill the screen with one stem; the
farmer can correct leaf/stem on the result screen.

AI training/testing of our crop and part layers was done in Python;
the live app and backend logic are JavaScript (no Python server).
Officer support is confirmation guidance plus report sharing — there
is no officer contact system or dashboard in the app.

## Future scope
Real satellite health API for the farmer's location, training a full
leaf and stem image model on our own field photos (banana, paddy and
stem diseases included), Tamil voice advice, and an agriculture
officer dashboard.
