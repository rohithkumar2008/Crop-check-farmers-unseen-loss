# Crop Check — Farmer's Unseen Loss

KG HackForge, Problem Statement 6. A mobile-view web application that helps
a farmer see crop problems early: **satellite view shows where the problem
area is, a smartphone leaf photo confirms what the problem is, and advice
comes mainly in Tamil with a 7-day warning if ignored.**

## Screens
1. **Home** — check field, check leaf, my reports.
2. **Enter Location** — village name typing or GPS button, sample fields.
3. **Satellite Field View** — green healthy, yellow/brown dry, red
   diseased/stressed, dark green safe zones, health score, tap-zone guidance,
   and today's weather (temperature, humidity, rain chance) from the free
   Open-Meteo API.
4. **Leaf Check** — no scanning before the photo. Farmer clicks Take Photo
   or Upload from Gallery; only then scanning starts on the actual photo
   (scan line, grid, progress %). Crop and disease are auto-detected from
   the photo — farmer does not select tomato/banana manually (manual chips
   are optional correction only). Detection uses a real pretrained
   MobileNetV2 PlantVillage AI model in the browser (Transformers.js,
   Hugging Face `onnx-community/mobilenet_v2_1.0_224-plant-disease-identification-ONNX`,
   no key) plus leaf colour/shape analysis; if the model cannot load
   (offline), colour/shape analysis alone gives the result and the app
   says so. Crops: tomato, banana, paddy, chilli, maize.
5. **Result** — auto-detected crop and disease in Tamil plus English,
   confidence with detection basis, solution (what to do now), a
   step-by-step improvement plan (today / next 2-3 days / check again
   after 7 days),
   seriousness, solution steps, weather-based spray timing advice (rain
   expected = do not spray today; high humidity = disease spreads fast,
   act today), "what happens after 7 days if ignored" warning, and an
   agriculture-officer confirmation line.
6. **History / Reports** — past checks saved on the phone (localStorage).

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
This is a hackathon prototype. Satellite zones are sample data, and leaf
checking uses a pretrained PlantVillage AI model (not trained by us) plus
leaf colour/shape analysis, and is not a live satellite health service.
The AI model knows tomato, maize and bell pepper (chilli) classes; banana
and paddy are guessed from leaf shape and colour, so the farmer can
correct the crop on the result screen if it is wrong. Every result
tells the farmer to confirm with the agriculture officer before strong
medicine.

## Future scope
Real satellite health API for the farmer's location, our own trained leaf
image model covering banana and paddy also, Tamil voice advice, and an
agriculture officer dashboard.
