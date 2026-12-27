// Temperature / weather API for Crop Check (Rohithkumar).
// Free Open-Meteo API, no key needed: https://open-meteo.com
// Inside our structure in components, like backend.js.
// If the phone is offline, sample weather is shown clearly and
// the app keeps working.

// Sample field village locations (latitude, longitude).
const VILLAGE_COORDS = {
  Bodinayakanur: [10.01, 77.35],
  Theni: [10.01, 77.48],
  Cumbum: [9.74, 77.29],
};
const DEFAULT_COORDS = [11.0168, 76.9558]; // Coimbatore area

// Farmer GPS location if he used it, else his sample field village.
function weatherCoords() {
  if (state.coords) return state.coords;
  return VILLAGE_COORDS[state.field.village] || DEFAULT_COORDS;
}

// Which advice line fits this weather? (Pure function, easy to test.)
function weatherAdviceKey(w) {
  if (w.rainChance >= 60 || w.rainNow > 0) return "weatherRain";
  if (w.humidity >= 80) return "weatherHumid";
  if (w.temp >= 36) return "weatherHot";
  return "weatherGood";
}

// Sample weather for offline use, clearly labelled in the app.
const SAMPLE_WEATHER = { temp: 31, humidity: 68, rainChance: 40, rainNow: 0, source: "sample" };

// Ask Open-Meteo for current temperature, humidity and rain chance.
async function getWeather() {
  if (state.weather) return state.weather;
  const [lat, lon] = weatherCoords();
  const url = "https://api.open-meteo.com/v1/forecast?latitude=" + lat +
    "&longitude=" + lon +
    "&current=temperature_2m,relative_humidity_2m,precipitation,weather_code" +
    "&daily=precipitation_probability_max&timezone=auto";
  try {
    const stop = new AbortController();
    setTimeout(() => stop.abort(), 6000); // do not wait forever
    const res = await fetch(url, { signal: stop.signal });
    if (!res.ok) throw new Error("weather api");
    const data = await res.json();
    state.weather = {
      temp: Math.round(data.current.temperature_2m),
      humidity: Math.round(data.current.relative_humidity_2m),
      rainNow: data.current.precipitation || 0,
      rainChance: (data.daily.precipitation_probability_max || [0])[0] || 0,
      source: "live",
    };
  } catch (e) {
    state.weather = SAMPLE_WEATHER; // offline: sample, app must not break
  }
  return state.weather;
}

// Small weather card shown on Satellite and Result screens.
function weatherCardHtml() {
  return `<div class="weather-card" id="weatherCard">
    <span class="insight-ic">${icon("cloud", 24)}</span>
    <div class="menu-text"><b>${t("weatherTitle")}</b>
      <small id="weatherText">${t("weatherLoading")}</small></div>
  </div>`;
}
async function loadWeatherCard() {
  const box = document.getElementById("weatherText");
  if (!box) return;
  const w = await getWeather();
  const source = w.source === "live" ? t("weatherLive") : t("weatherSample");
  box.innerHTML =
    `${t("temperature")} <b>${w.temp}°C</b> • ${t("humidity")} <b>${w.humidity}%</b> • ` +
    `${t("rainChance")} <b>${w.rainChance}%</b><br>${t(weatherAdviceKey(w))} (${source})`;
}
