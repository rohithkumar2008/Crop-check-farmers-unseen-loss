# Project Structure Note

**Rule given by Rohithkumar (27 December 2026): build this project only
in the structure he sent. Do not create our own structure.**

His exact structure:

```text
crop-check/
├── frontend/src/
│   ├── pages/          → 6 screens                   (Akash)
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

Notes:

- No extra folders. In particular, there is **no separate backend
  folder**, because his structure does not have one.
- The backend logic therefore lives inside his structure:
  `frontend/src/components/backend.js` (`checkLeaf`, `getFields`,
  `getField`), reading the field and leaf problem data from
  `database/sample-data/` (mirrored in
  `frontend/src/components/sample-data.js` so the static live link
  works without a server).
- If a new folder is ever needed, ask Rohithkumar first.
