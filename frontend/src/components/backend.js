// Backend logic layer for Crop Check (Rohithkumar).
// Our project structure has no separate backend folder, so the backend
// logic lives here in components and reads the sample data that mirrors
// database/sample-data/sample_data.json (Nittin).
// Simple rule-based matching, easy to explain in viva:
//   crop match = 1 point, each symptom match = 2 points,
//   leaf colour from the photo can add 1 extra point.

// All sample fields for the satellite map screen.
function getFields() {
  return SAMPLE_DATA.fields;
}

// One field by id, or null if it is not found.
function getField(id) {
  return SAMPLE_DATA.fields.find((f) => f.id === id) || null;
}

// Score one disease rule against crop, symptoms and leaf colours.
function scoreDisease(disease, crop, symptoms, colours) {
  let score = disease.crops.includes(crop) ? 1 : 0;
  for (const s of symptoms) {
    for (const known of disease.symptoms) {
      if (known.includes(s) || s.includes(known)) score += 2;
    }
  }
  // Colour check from the leaf photo supports the symptom result.
  if (colours) {
    if (disease.id === "leaf-spot" && colours.brown > 18) score += 1;
    if (disease.id === "yellow-leaf" && colours.yellow > 22) score += 1;
    if (disease.id === "healthy" && colours.green > 60) score += 1;
  }
  return score;
}

// Main backend function: leaf photo symptoms in, disease result out.
function checkLeaf(crop, symptoms, colourPercent) {
  const picked = symptoms || [];
  let best = null;
  let bestScore = 0;
  for (const disease of SAMPLE_DATA.diseases) {
    const score = scoreDisease(disease, crop, picked, colourPercent);
    if (score > bestScore) {
      best = disease;
      bestScore = score;
    }
  }
  // No symptom matched: say so honestly, still give the 7-day warning.
  if (!best || bestScore <= 1) {
    return {
      status: "unknown",
      disease_ta: "அறிகுறிகளில் இருந்து தெளிவாக தெரியவில்லை",
      disease_en: "Not clear from symptoms",
      confidence: 30,
      seriousness: "medium",
      advice_ta: "பகல் வெளிச்சத்தில் தெளிவான இலை புகைப்படம் எடுத்து விவசாய அலுவலரை தொடர்பு கொள்ளவும்.",
      advice_en: "Take a clear leaf photo in daylight and contact the agriculture officer.",
      after_7_days_ta: "உண்மையான பிரச்சினை கவனிக்காமல் பரவினால், ஒரு வாரத்தில் இன்னும் அதிக செடிகள் பாதிக்கப்படலாம்.",
      after_7_days_en: "If the real problem spreads unseen, more plants can be affected within a week.",
      officer_confirm: true,
      source: "backend",
    };
  }
  return {
    status: "ok",
    disease_ta: best.name_ta,
    disease_en: best.name_en,
    confidence: Math.min(95, 50 + bestScore * 10),
    seriousness: best.seriousness,
    advice_ta: best.advice_ta,
    advice_en: best.advice_en,
    after_7_days_ta: best.after_7_days_ta,
    after_7_days_en: best.after_7_days_en,
    officer_confirm: true,
    source: "backend",
  };
}
