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
  if (weather.humidity >= 80 && !result.disease_en.startsWith("Healthy")) {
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


// Step-by-step improvement plan for the detected leaf (solution advice).
// Today / next days / check again after 7 days, in Tamil and English.
function improvementPlan(diseaseId) {
  const plans = {
    "leaf-spot": {
      en: ["Today: remove badly spotted leaves and destroy them away from the field. Do not wet the leaves while watering.",
        "Next 2-3 days: confirm the right spray with the agriculture officer, then spray in the morning or evening if weather allows.",
        "After 7 days: take a leaf photo again in this app and compare. New leaves should come clean."],
      ta: ["இன்று: அதிக புள்ளி உள்ள இலைகளை அகற்றி வயலுக்கு வெளியே அழிக்கவும். நீர் பாய்ச்சும் போது இலைகளை நனைக்காதீர்கள்.",
        "அடுத்த 2-3 நாட்கள்: சரியான மருந்தை விவசாய அலுவலரிடம் உறுதி செய்து, வானிலை சரியாக இருந்தால் காலை அல்லது மாலை தெளிக்கவும்.",
        "7 நாட்களில்: இந்த செயலியில் மீண்டும் இலை புகைப்படம் எடுத்து ஒப்பிடவும். புதிய இலைகள் சுத்தமாக வர வேண்டும்."] },
    "yellow-leaf": {
      en: ["Today: check soil moisture and when fertilizer was last given. Do not give extra fertilizer blindly.",
        "Next 2-3 days: give balanced fertilizer only as per agriculture officer advice and keep watering regular.",
        "After 7 days: take a leaf photo again. New leaves should turn more green if nutrition is corrected."],
      ta: ["இன்று: மண் ஈரப்பதத்தையும் கடைசியாக உரம் கொடுத்த நாளையும் சோதிக்கவும். அதிக உரம் கண்மூடித்தனமாக கொடுக்காதீர்கள்.",
        "அடுத்த 2-3 நாட்கள்: விவசாய அலுவலர் ஆலோசனைப்படி மட்டும் சமச்சீர் உரம் கொடுத்து, நீர் பாய்ச்சலை ஒழுங்காக வைக்கவும்.",
        "7 நாட்களில்: மீண்டும் இலை புகைப்படம் எடுக்கவும். ஊட்டச்சத்து சரியானால் புதிய இலைகள் அதிக பச்சையாக வரும்."] },
    "wilting": {
      en: ["Today: give water in the morning or evening near the roots. Check if the soil is dry below the surface.",
        "Next 2-3 days: keep soil moisture steady. If wilting continues after watering, contact the agriculture officer quickly.",
        "After 7 days: take a leaf photo again. Leaves should stand fresh, not droop."],
      ta: ["இன்று: காலை அல்லது மாலை வேருக்கு அருகில் நீர் கொடுக்கவும். மண்ணுக்கு கீழே உலர்ந்துள்ளதா என சோதிக்கவும்.",
        "அடுத்த 2-3 நாட்கள்: மண் ஈரப்பதத்தை நிலையாக வைக்கவும். நீர் கொடுத்தும் வாடல் தொடர்ந்தால் விவசாய அலுவலரை விரைவாக தொடர்பு கொள்ளவும்.",
        "7 நாட்களில்: மீண்டும் இலை புகைப்படம் எடுக்கவும். இலைகள் தொங்காமல் புத்துணர்ச்சியாக நிற்க வேண்டும்."] },
    "pest-attack": {
      en: ["Today: check under the leaves in the morning for insects. Remove badly eaten leaves.",
        "Next 2-3 days: confirm the correct control method with the agriculture officer before any spray.",
        "After 7 days: take a leaf photo again. New holes should stop appearing."],
      ta: ["இன்று: காலையில் இலைகளின் அடிப்பகுதியில் பூச்சிகள் உள்ளதா என சோதிக்கவும். மிகவும் சேதமான இலைகளை அகற்றவும்.",
        "அடுத்த 2-3 நாட்கள்: எந்த மருந்தும் தெளிக்கும் முன் சரியான கட்டுப்பாட்டு முறையை விவசாய அலுவலரிடம் உறுதி செய்யவும்.",
        "7 நாட்களில்: மீண்டும் இலை புகைப்படம் எடுக்கவும். புதிய ஓட்டைகள் வருவது நிற்க வேண்டும்."] },
    "powdery-mildew": {
      en: ["Today: remove badly white-covered leaves. Keep space between plants for air movement.",
        "Next 2-3 days: avoid wetting leaves in the evening. Confirm treatment with the agriculture officer before spraying.",
        "After 7 days: take a leaf photo again. White powder should not spread to new leaves."],
      ta: ["இன்று: அதிக வெள்ளை பொடி உள்ள இலைகளை அகற்றவும். காற்று வர செடிகளுக்கு இடையில் இடம் வைக்கவும்.",
        "அடுத்த 2-3 நாட்கள்: மாலையில் இலைகளை நனைக்காதீர்கள். தெளிக்கும் முன் சிகிச்சையை விவசாய அலுவலரிடம் உறுதி செய்யவும்.",
        "7 நாட்களில்: மீண்டும் இலை புகைப்படம் எடுக்கவும். வெள்ளை பொடி புதிய இலைகளுக்கு பரவக்கூடாது."] },
    "healthy": {
      en: ["Today: no medicine needed. Continue regular watering.",
        "Next days: check leaves once a week so small problems are caught early.",
        "After 7 days: take a leaf photo again and confirm it stays green and healthy."],
      ta: ["இன்று: மருந்து தேவையில்லை. வழக்கமான நீர் பாய்ச்சலை தொடரவும்.",
        "அடுத்த நாட்கள்: வாரம் ஒரு முறை இலைகளை சோதிக்கவும், சிறிய பிரச்சினை முன்கூட்டியே தெரியும்.",
        "7 நாட்களில்: மீண்டும் இலை புகைப்படம் எடுத்து பச்சையாக ஆரோக்கியமாக உள்ளதா என உறுதி செய்யவும்."] },
    "stem-rot": {
      en: ["Today: remove badly rotted stems/plants and destroy them away from the field. Improve drainage - no standing water near the stem base.",
        "Next 2-3 days: keep the stem base dry, avoid wounding stems while working, and confirm treatment with the agriculture officer before any medicine.",
        "After 7 days: take a stem photo again in this app. Brown rot should not climb higher on healthy stems."],
      ta: ["இன்று: மிகவும் அழுகிய தண்டு/செடிகளை அகற்றி வயலுக்கு வெளியே அழிக்கவும். வடிகால் சரி செய்யவும் - தண்டு அடியில் நீர் தேங்கக்கூடாது.",
        "அடுத்த 2-3 நாட்கள்: தண்டு அடியை உலர்வாக வைக்கவும், வேலை செய்யும் போது தண்டில் காயம் ஏற்படுத்தாதீர்கள், எந்த மருந்தும் முன் விவசாய அலுவலரிடம் சிகிச்சையை உறுதி செய்யவும்.",
        "7 நாட்களில்: இந்த செயலியில் மீண்டும் தண்டு புகைப்படம் எடுக்கவும். பழுப்பு அழுகல் ஆரோக்கிய தண்டுகளில் மேலே ஏறக்கூடாது."] },
    "bacterial-wilt": {
      en: ["Today: remove wilting plants with roots and destroy them away from the field. Stop water flowing from sick to healthy plants.",
        "Next 2-3 days: do not move soil/tools from the sick patch to healthy area without cleaning. Confirm next steps with the agriculture officer quickly.",
        "After 7 days: take a stem photo again and count wilting plants. New wilting should stop; if it spreads, officer visit is urgent."],
      ta: ["இன்று: வாடும் செடிகளை வேருடன் அகற்றி வயலுக்கு வெளியே அழிக்கவும். நோய் செடியில் இருந்து ஆரோக்கிய செடிக்கு நீர் பாய்வதை நிறுத்தவும்.",
        "அடுத்த 2-3 நாட்கள்: நோய் பகுதியில் இருந்து மண்/கருவிகளை சுத்தம் செய்யாமல் ஆரோக்கிய பகுதிக்கு கொண்டு செல்லாதீர்கள். அடுத்த நடவடிக்கையை விவசாய அலுவலரிடம் விரைவாக உறுதி செய்யவும்.",
        "7 நாட்களில்: மீண்டும் தண்டு புகைப்படம் எடுத்து வாடும் செடிகளை எண்ணவும். புதிய வாடல் நிற்க வேண்டும்; பரவினால் அலுவலர் வருகை அவசரம்."] },
    "stem-borer": {
      en: ["Today: cut and destroy badly bored stems with holes/dead heart. Check nearby stems for holes.",
        "Next 2-3 days: monitor in the morning for new dead hearts. Confirm the correct control method with the agriculture officer before any spray.",
        "After 7 days: take a stem photo again. New holes/dead hearts should stop appearing."],
      ta: ["இன்று: ஓட்டை/இறந்த இதயம் உள்ள மிகவும் துளைக்கப்பட்ட தண்டுகளை வெட்டி அழிக்கவும். அருகில் உள்ள தண்டுகளில் ஓட்டை உள்ளதா என சோதிக்கவும்.",
        "அடுத்த 2-3 நாட்கள்: காலையில் புதிய இறந்த இதயம் உள்ளதா என கவனிக்கவும். எந்த மருந்தும் தெளிக்கும் முன் சரியான கட்டுப்பாட்டு முறையை விவசாய அலுவலரிடம் உறுதி செய்யவும்.",
        "7 நாட்களில்: மீண்டும் தண்டு புகைப்படம் எடுக்கவும். புதிய ஓட்டை/இறந்த இதயம் வருவது நிற்க வேண்டும்."] },
    "healthy-stem": {
      en: ["Today: no medicine needed. Continue regular watering and drainage.",
        "Next days: check stems once a week for holes, brown patches or wilting.",
        "After 7 days: take a stem photo again and confirm it stays green and firm."],
      ta: ["இன்று: மருந்து தேவையில்லை. வழக்கமான நீர் பாய்ச்சலையும் வடிகாலையும் தொடரவும்.",
        "அடுத்த நாட்கள்: வாரம் ஒரு முறை தண்டுகளில் ஓட்டை, பழுப்பு பகுதி அல்லது வாடல் உள்ளதா என சோதிக்கவும்.",
        "7 நாட்களில்: மீண்டும் தண்டு புகைப்படம் எடுத்து பச்சையாக உறுதியாக உள்ளதா என உறுதி செய்யவும்."] },
  };
  return plans[diseaseId] || plans["leaf-spot"];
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
      disease_id: "unknown",
      plan_en: improvementPlan("leaf-spot").en,
      plan_ta: improvementPlan("leaf-spot").ta,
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
    disease_id: best.id,
    plan_en: improvementPlan(best.id).en,
    plan_ta: improvementPlan(best.id).ta,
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
