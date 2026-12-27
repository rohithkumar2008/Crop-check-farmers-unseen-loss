// Backend logic layer for Crop Check (Rohithkumar).
// Our project structure has no separate backend folder, so the backend
// logic lives here in components and reads the sample data that mirrors
// database/sample-data/sample_data.json (Nittin).
// Simple rule-based matching, easy to explain in viva:
//   crop match = 1 point, each symptom match = 2 points,
//   leaf colour from the photo can add 1 extra point.
// Temperature / weather (from weather.js) also comes into the backend:
//   humidity 80% or more = disease spreads fast, seriousness goes up,
//   rain chance 60% or more = do not spray today,
//   temperature 38°C or more = heat stress, give water advice.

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

// Backend uses temperature / weather with a purpose, not decoration.
// weather = { temperature, humidity, rainChance } or null.
function applyWeather(result, weather) {
  if (!weather) return result; // no weather = old behaviour, unchanged
  const notesTa = [];
  const notesEn = [];
  // High humidity: fungus/disease spreads fast, so act today.
  if (weather.humidity >= 80 && result.disease_en !== "Healthy Leaf") {
    const levels = ["low", "medium", "high"];
    const next = Math.min(2, levels.indexOf(result.seriousness) + 1);
    result.seriousness = levels[next];
    result.confidence = Math.min(95, result.confidence + 5);
    notesTa.push("ஈரப்பதம் அதிகம் (" + weather.humidity +
      "%). இந்த ஈரப்பதத்தில் நோய் வேகமாக பரவும் - இன்றே நடவடிக்கை எடுக்கவும்.");
    notesEn.push("Humidity is high (" + weather.humidity +
      "%). Disease can spread fast in this humidity - act today.");
  }
  // Rain coming: spraying today wastes medicine, it will wash away.
  if (weather.rainChance >= 60) {
    result.spray_timing_ta = "இன்று மருந்து தெளிக்காதீர்கள் - மழை வரலாம் (" +
      weather.rainChance + "% வாய்ப்பு). மழை நின்ற பிறகு தெளிக்கவும்.";
    result.spray_timing_en = "Do not spray today - rain expected (" +
      weather.rainChance + "% chance). Spray after the rain stops.";
    notesTa.push(result.spray_timing_ta);
    notesEn.push(result.spray_timing_en);
  } else {
    result.spray_timing_ta = "இன்று தெளிக்க வானிலை சரியாக உள்ளது. காலை அல்லது மாலை தெளிக்கவும்.";
    result.spray_timing_en = "Weather is fine for spraying today. Spray in the morning or evening.";
  }
  // Very hot day: crop is under heat stress, water is important.
  if (weather.temperature >= 38) {
    notesTa.push("வெப்பநிலை அதிகம் (" + weather.temperature +
      "°C). செடிக்கு வெப்ப அழுத்தம் இருக்கும் - காலை அல்லது மாலை தண்ணீர் கொடுக்கவும், நண்பகலில் தெளிக்காதீர்கள்.");
    notesEn.push("Temperature is very high (" + weather.temperature +
      "°C). Crop is under heat stress - give water in the morning or evening, do not spray at noon.");
  }
  if (!notesEn.length) {
    notesTa.push("வானிலை சரியாக உள்ளது (" + weather.temperature + "°C, ஈரப்பதம் " +
      weather.humidity + "%). " + result.spray_timing_ta);
    notesEn.push("Weather is fine (" + weather.temperature + "°C, humidity " +
      weather.humidity + "%). " + result.spray_timing_en);
  }
  result.weather = weather;
  result.temperature = weather.temperature;
  result.humidity = weather.humidity;
  result.rain_chance = weather.rainChance;
  result.weather_note_ta = notesTa.join(" ");
  result.weather_note_en = notesEn.join(" ");
  return result;
}

// Main backend function: leaf photo symptoms in, disease result out.
// weather is optional: frontend passes temperature/humidity/rain.
function checkLeaf(crop, symptoms, colourPercent, weather) {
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
    return applyWeather({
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
    }, weather);
  }
  return applyWeather({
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
  }, weather);
}
