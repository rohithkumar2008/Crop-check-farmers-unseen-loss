// Temperature / weather API (Open-Meteo, free, no key needed).
// Purpose in Crop Check: rain chance decides spray timing, and high
// humidity means disease can spread fast, so the farmer must act today.
const SAMPLE_WEATHER = { temperature: 31, humidity: 72, rainChance: 40, sample: true };
const DEFAULT_PLACE = { latitude: 11.0168, longitude: 76.9558 }; // Coimbatore area
let weatherCache = null;

// Simple decision: rain first, then humidity, else normal timing.
function weatherAdvice(weather) {
  if (!weather) return "normal";
  if (weather.rainChance >= 60) return "rain";
  if (weather.humidity >= 80) return "humid";
  return "normal";
}

// Get live weather for GPS place, else sample field place.
// If internet/API fails, return sample weather so the app never breaks.
async function getWeather() {
  if (weatherCache) return weatherCache;
  const place = (typeof state !== "undefined" && state.coords) || DEFAULT_PLACE;
  const url = "https://api.open-meteo.com/v1/forecast?latitude=" + place.latitude +
    "&longitude=" + place.longitude +
    "&current=temperature_2m,relative_humidity_2m,precipitation,weather_code" +
    "&daily=precipitation_probability_max&timezone=auto";
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!response.ok) throw new Error("weather api failed");
    const data = await response.json();
    weatherCache = {
      temperature: Math.round(data.current.temperature_2m),
      humidity: Math.round(data.current.relative_humidity_2m),
      rainChance: Math.round(data.daily.precipitation_probability_max[0] || 0),
      sample: false,
    };
  } catch (error) {
    weatherCache = SAMPLE_WEATHER;
  }
  return weatherCache;
}

// Satellite screen: small weather card (temperature, humidity, rain).
async function loadWeatherCard() {
  const box = document.getElementById("weatherCard");
  if (!box) return;
  const w = await getWeather();
  const sample = w.sample ? `<div class="weather-sample">${t("sampleWeather")}</div>` : "";
  box.innerHTML = `
    <div class="weather-head">${icon("cloud", 20)}<b>${t("weatherTitle")}</b></div>
    <div class="weather-row">
      <div><b>${w.temperature}°C</b><small>${t("temperature")}</small></div>
      <div><b>${w.humidity}%</b><small>${t("humidity")}</small></div>
      <div><b>${w.rainChance}%</b><small>${t("rainChance")}</small></div>
    </div>${sample}`;
}

// Result screen: weather decides the spray-timing advice.
async function loadWeatherAdvice() {
  const box = document.getElementById("weatherAdvice");
  if (!box) return;
  const w = await getWeather();
  const key = { rain: "sprayRain", humid: "sprayHumid", normal: "sprayNormal" }[weatherAdvice(w)];
  let text = t(key).replace("{rain}", w.rainChance)
    .replace("{humidity}", w.humidity).replace("{temp}", w.temperature);
  if (w.sample) text += " (" + t("sampleWeather") + ")";
  box.textContent = text;
}
