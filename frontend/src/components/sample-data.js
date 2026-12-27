// Sample data mirror of database/sample-data/sample_data.json (Nittin).
// The backend logic in components/backend.js reads this data.
const SAMPLE_DATA = {
 "diseases": [
  {
   "advice_en": "Remove badly affected leaves. Avoid watering on leaves. Confirm with the agriculture officer before spraying medicine.",
   "advice_ta": "பாதிக்கப்பட்ட இலைகளை அகற்றவும். இலைகளில் தண்ணீர் படாமல் பாய்ச்சவும். மருந்து தெளிக்கும் முன் விவசாய அலுவலரிடம் உறுதி செய்யவும்.",
   "after_7_days_en": "Spots spread to nearby leaves and plants. Leaves dry and fall, fruit quality drops, and yield loss increases.",
   "after_7_days_ta": "புள்ளிகள் அருகில் உள்ள இலைகளுக்கும் செடிகளுக்கும் பரவும். இலைகள் காய்ந்து விழும், காயின் தரம் குறையும், மகசூல் இழப்பு அதிகரிக்கும்.",
   "crops": [
    "tomato",
    "paddy",
    "banana",
    "chilli"
   ],
   "id": "leaf-spot",
   "name_en": "Leaf Spot Disease",
   "name_ta": "இலை புள்ளி நோய்",
   "seriousness": "medium",
   "symptoms": [
    "brown spots",
    "black spots",
    "spots"
   ]
  },
  {
   "advice_en": "Check soil and fertilizer. Give balanced fertilizer as per agriculture officer advice. Check water level.",
   "advice_ta": "மண் மற்றும் உரத்தை சோதிக்கவும். விவசாய அலுவலர் ஆலோசனைப்படி சமச்சீர் உரம் கொடுக்கவும். தண்ணீர் அளவை சோதிக்கவும்.",
   "after_7_days_en": "Plants stay weak and grow slowly. New leaves also turn yellow and the final yield becomes smaller.",
   "after_7_days_ta": "செடிகள் பலவீனமாகவே இருக்கும், வளர்ச்சி மெதுவாகும். புதிய இலைகளும் மஞ்சளாகும், இறுதி மகசூல் குறையும்.",
   "crops": [
    "tomato",
    "banana",
    "paddy",
    "maize"
   ],
   "id": "yellow-leaf",
   "name_en": "Nutrient Deficiency / Yellow Leaf",
   "name_ta": "ஊட்டச்சத்து குறைவு / மஞ்சள் இலை",
   "seriousness": "low",
   "symptoms": [
    "yellow",
    "yellow leaves",
    "pale",
    "slow growth"
   ]
  },
  {
   "advice_en": "Check soil moisture today. Give water in the morning or evening. If wilting continues after watering, contact the agriculture officer quickly.",
   "advice_ta": "இன்றே மண் ஈரப்பதத்தை சோதிக்கவும். காலை அல்லது மாலை தண்ணீர் கொடுக்கவும். தண்ணீர் கொடுத்தும் வாடல் தொடர்ந்தால் விவசாய அலுவலரை விரைவாக தொடர்பு கொள்ளவும்.",
   "after_7_days_en": "Plants may dry fully and die in the stressed patch. Recovery becomes very difficult and that patch gives almost no yield.",
   "after_7_days_ta": "அழுத்தம் உள்ள பகுதியில் செடிகள் முழுவதும் காய்ந்து இறக்கலாம். மீட்பது மிகவும் கடினமாகும், அந்த பகுதியில் மகசூல் கிட்டத்தட்ட இருக்காது.",
   "crops": [
    "tomato",
    "banana",
    "chilli",
    "maize"
   ],
   "id": "wilting",
   "name_en": "Wilting / Water Stress",
   "name_ta": "வாடல் / நீர் அழுத்தம்",
   "seriousness": "high",
   "symptoms": [
    "wilting",
    "dry",
    "drooping",
    "curling"
   ]
  },
  {
   "advice_en": "Check under the leaves in the morning. Remove badly eaten leaves. Confirm the correct control method with the agriculture officer before spraying.",
   "advice_ta": "காலையில் இலைகளின் அடிப்பகுதியை சோதிக்கவும். மிகவும் சேதமான இலைகளை அகற்றவும். மருந்து தெளிக்கும் முன் சரியான கட்டுப்பாட்டு முறையை விவசாய அலுவலரிடம் உறுதி செய்யவும்.",
   "after_7_days_en": "Insects multiply and eat more leaves and young fruits. Damage spreads to the next rows and control cost goes up.",
   "after_7_days_ta": "பூச்சிகள் பெருகி இன்னும் அதிக இலைகளையும் இளம் காய்களையும் தின்னும். சேதம் அடுத்த வரிசைகளுக்கு பரவும், கட்டுப்பாட்டு செலவு அதிகரிக்கும்.",
   "crops": [
    "tomato",
    "paddy",
    "chilli",
    "maize",
    "banana"
   ],
   "id": "pest-attack",
   "name_en": "Pest Attack / Insect Damage",
   "name_ta": "பூச்சி தாக்குதல் / பூச்சி சேதம்",
   "seriousness": "high",
   "symptoms": [
    "holes",
    "insects",
    "eaten leaves",
    "white insects"
   ]
  },
  {
   "advice_en": "Remove badly affected leaves. Keep space between plants for air. Avoid wetting leaves in the evening. Confirm treatment with the agriculture officer.",
   "advice_ta": "பாதிக்கப்பட்ட இலைகளை அகற்றவும். காற்று வர செடிகளுக்கு இடையில் இடம் வைக்கவும். மாலையில் இலைகளை நனைக்க வேண்டாம். சிகிச்சையை விவசாய அலுவலரிடம் உறுதி செய்யவும்.",
   "after_7_days_en": "White powder covers more leaves. Leaves turn yellow and dry, and fruit size and quality reduce.",
   "after_7_days_ta": "வெள்ளை பொடி இன்னும் அதிக இலைகளில் பரவும். இலைகள் மஞ்சளாகி காயும், காயின் அளவும் தரமும் குறையும்.",
   "crops": [
    "tomato",
    "chilli",
    "banana"
   ],
   "id": "powdery-mildew",
   "name_en": "Powdery Mildew / White Powder Fungus",
   "name_ta": "வெள்ளை பொடி பூஞ்சை நோய்",
   "seriousness": "medium",
   "symptoms": [
    "white powder",
    "white patches",
    "powder"
   ]
  },
  {
   "advice_en": "Leaf looks healthy. Continue regular check every week.",
   "advice_ta": "இலை ஆரோக்கியமாக உள்ளது. வாரம் ஒரு முறை தொடர்ந்து சோதிக்கவும்.",
   "after_7_days_en": "No problem expected if watering and weekly checking continue. Early checking keeps small problems small.",
   "after_7_days_ta": "நீர் பாய்ச்சலும் வாராந்திர சோதனையும் தொடர்ந்தால் பிரச்சினை எதிர்பார்க்கப்படாது. முன்கூட்டிய சோதனை சிறிய பிரச்சினையை சிறியதாகவே வைக்கும்.",
   "crops": [
    "tomato",
    "banana",
    "paddy",
    "chilli",
    "maize"
   ],
   "id": "healthy",
   "name_en": "Healthy Leaf",
   "name_ta": "ஆரோக்கியமான இலை",
   "seriousness": "low",
   "symptoms": [
    "green",
    "healthy",
    "normal"
   ]
  },
  {
   "advice_en": "Remove badly rotted stems/plants and destroy them away from the field. Improve drainage so water does not stand near the stem base. Confirm with the agriculture officer before any medicine.",
   "advice_ta": "மிகவும் அழுகிய தண்டு/செடிகளை அகற்றி வயலுக்கு வெளியே அழிக்கவும். தண்டு அடியில் நீர் தேங்காமல் வடிகால் சரி செய்யவும். எந்த மருந்தும் முன் விவசாய அலுவலரிடம் உறுதி செய்யவும்.",
   "after_7_days_en": "Rot spreads up the stem, the plant falls and dies, and nearby plants in wet soil can also rot. Yield loss increases fast.",
   "after_7_days_ta": "அழுகல் தண்டில் மேலே பரவி செடி விழுந்து இறக்கும், ஈர மண்ணில் அருகில் உள்ள செடிகளும் அழுகலாம். மகசூல் இழப்பு வேகமாக அதிகரிக்கும்.",
   "crops": [
    "tomato",
    "banana",
    "paddy",
    "chilli",
    "maize"
   ],
   "id": "stem-rot",
   "name_en": "Stem Rot",
   "name_ta": "தண்டு அழுகல் நோய்",
   "seriousness": "high",
   "symptoms": [
    "stem rot",
    "brown stem",
    "rotting stem"
   ]
  },
  {
   "advice_en": "Remove wilting plants with roots and destroy them away from the field. Do not let water flow from sick plants to healthy plants. Confirm with the agriculture officer quickly - bacterial wilt spreads through soil and water.",
   "advice_ta": "வாடும் செடிகளை வேருடன் அகற்றி வயலுக்கு வெளியே அழிக்கவும். நோய் செடியில் இருந்து ஆரோக்கிய செடிக்கு நீர் பாய விடாதீர்கள். விவசாய அலுவலரிடம் விரைவாக உறுதி செய்யவும் - பாக்டீரியா வாடல் மண் மற்றும் நீர் வழியாக பரவும்.",
   "after_7_days_en": "More plants wilt suddenly even when soil is wet. The whole patch can die and the soil stays risky for the next crop.",
   "after_7_days_ta": "மண் ஈரமாக இருந்தும் இன்னும் அதிக செடிகள் திடீரென வாடும். முழு பகுதியும் இறக்கலாம், மண் அடுத்த பயிருக்கும் ஆபத்தாக இருக்கும்.",
   "crops": [
    "tomato",
    "banana",
    "chilli",
    "paddy"
   ],
   "id": "bacterial-wilt",
   "name_en": "Bacterial Wilt (Stem)",
   "name_ta": "பாக்டீரியா வாடல் (தண்டு)",
   "seriousness": "high",
   "symptoms": [
    "stem wilt",
    "wilting stem",
    "bacterial wilt"
   ]
  },
  {
   "advice_en": "Cut and destroy badly bored stems showing holes/dead heart. Check nearby stems for holes and frass. Confirm the correct control method with the agriculture officer before any spray.",
   "advice_ta": "ஓட்டை/இறந்த இதயம் காட்டும் மிகவும் துளைக்கப்பட்ட தண்டுகளை வெட்டி அழிக்கவும். அருகில் உள்ள தண்டுகளில் ஓட்டை உள்ளதா என சோதிக்கவும். எந்த மருந்தும் தெளிக்கும் முன் சரியான கட்டுப்பாட்டு முறையை விவசாய அலுவலரிடம் உறுதி செய்யவும்.",
   "after_7_days_en": "Larvae bore more stems, dead hearts and white heads increase, and grain/fruit filling drops in that patch.",
   "after_7_days_ta": "புழுக்கள் இன்னும் அதிக தண்டுகளை துளைக்கும், இறந்த இதயம் மற்றும் வெள்ளை கதிர் அதிகரிக்கும், அந்த பகுதியில் தானியம்/காய் நிரம்புவது குறையும்.",
   "crops": [
    "paddy",
    "maize",
    "banana",
    "chilli"
   ],
   "id": "stem-borer",
   "name_en": "Stem Borer Damage",
   "name_ta": "தண்டு துளைப்பான் சேதம்",
   "seriousness": "high",
   "symptoms": [
    "stem holes",
    "borer",
    "dead heart"
   ]
  },
  {
   "advice_en": "Stem looks healthy. Continue regular watering and weekly stem and leaf checking.",
   "advice_ta": "தண்டு ஆரோக்கியமாக உள்ளது. வழக்கமான நீர் பாய்ச்சலையும் வாராந்திர தண்டு மற்றும் இலை சோதனையையும் தொடரவும்.",
   "after_7_days_en": "No problem expected if watering, drainage and weekly checking continue.",
   "after_7_days_ta": "நீர் பாய்ச்சல், வடிகால் மற்றும் வாராந்திர சோதனை தொடர்ந்தால் பிரச்சினை எதிர்பார்க்கப்படாது.",
   "crops": [
    "tomato",
    "banana",
    "paddy",
    "chilli",
    "maize"
   ],
   "id": "healthy-stem",
   "name_en": "Healthy Stem",
   "name_ta": "ஆரோக்கியமான தண்டு",
   "seriousness": "low",
   "symptoms": [
    "healthy stem",
    "green stem"
   ]
  }
 ],
 "fields": [
  {
   "area_acres": 1.5,
   "crop": "Tomato",
   "farmer": "Sample Farmer A",
   "health_score": 62,
   "id": "field-1",
   "note_en": "Satellite view shows medium stress. Take a leaf photo from the north-east corner.",
   "note_ta": "செயற்கைக்கோள் பார்வையில் நடுத்தர அழுத்தம் தெரிகிறது. வடகிழக்கு மூலையில் இருந்து இலை புகைப்படம் எடுக்கவும்.",
   "satellite_date": "2026-12-25",
   "stress_level": "medium",
   "stress_patch": "North-east corner",
   "village": "Bodinayakanur",
   "latitude": 9.99,
   "longitude": 77.34,
   "zones": {
    "diseased": 17,
    "dry": 18,
    "healthy": 55,
    "safe": 10
   }
  },
  {
   "area_acres": 2.0,
   "crop": "Banana",
   "farmer": "Sample Farmer B",
   "health_score": 85,
   "id": "field-2",
   "note_en": "Field looks healthy. Continue normal watering and weekly leaf check.",
   "note_ta": "வயல் ஆரோக்கியமாக உள்ளது. வழக்கமான நீர் பாய்ச்சலை தொடரவும், வாரம் ஒரு முறை இலையை சோதிக்கவும்.",
   "satellite_date": "2026-12-25",
   "stress_level": "low",
   "stress_patch": "None",
   "village": "Theni",
   "latitude": 10.01,
   "longitude": 77.48,
   "zones": {
    "diseased": 4,
    "dry": 8,
    "healthy": 78,
    "safe": 10
   }
  },
  {
   "area_acres": 3.0,
   "crop": "Paddy",
   "farmer": "Sample Farmer C",
   "health_score": 38,
   "id": "field-3",
   "note_en": "Satellite view shows high stress. Check leaves today and contact the agriculture officer if spots spread.",
   "note_ta": "செயற்கைக்கோள் பார்வையில் அதிக அழுத்தம் தெரிகிறது. இன்றே இலைகளை சோதிக்கவும், புள்ளிகள் பரவினால் விவசாய அலுவலரை தொடர்பு கொள்ளவும்.",
   "satellite_date": "2026-12-24",
   "stress_level": "high",
   "stress_patch": "South side near water channel",
   "village": "Cumbum",
   "latitude": 9.73,
   "longitude": 77.29,
   "zones": {
    "diseased": 32,
    "dry": 26,
    "healthy": 34,
    "safe": 8
   }
  },
  {
   "area_acres": 1550,
   "crop": "Mixed crops (satellite grid)",
   "farmer": "Nittin dataset",
   "health_score": 61,
   "id": "field-4",
   "note_en": "Real Sentinel-2 satellite data from Nittin (30 Nov 2026): 100 grid cells, mean NDVI 0.61, 76 cells healthy, 22 moderate, 2 low. Grid cells are not verified farms; low NDVI is a stress warning, not a disease diagnosis. Take a leaf photo to confirm.",
   "note_ta": "நித்தின் கொடுத்த உண்மையான Sentinel-2 செயற்கைக்கோள் தரவு (30 நவ 2026): 100 கட்ட பகுதிகள், சராசரி NDVI 0.61, 76 ஆரோக்கியம், 22 நடுத்தரம், 2 குறைவு. இவை உறுதி செய்யப்பட்ட வயல்கள் அல்ல; குறைந்த NDVI அழுத்த எச்சரிக்கை மட்டுமே, நோய் உறுதி அல்ல. இலை புகைப்படம் எடுத்து உறுதி செய்யவும்.",
   "satellite_date": "2026-11-30",
   "source": "Copernicus Sentinel-2 L2A via Copernicus Browser (dataset by Nittin)",
   "stress_level": "medium",
   "stress_patch": "2 low-NDVI grid cells",
   "village": "Thanjavur area",
   "latitude": 10.633,
   "longitude": 79.106,
   "zones": {
    "diseased": 2,
    "dry": 22,
    "healthy": 76,
    "safe": 0
   }
  }
 ],
 "satellite_summary": {
  "source": "Copernicus Sentinel-2 L2A via Copernicus Browser",
  "dataset_by": "Nittin",
  "date": "2026-11-30",
  "grid_cells": 100,
  "mean_ndvi": 0.605,
  "mean_ndmi": 0.223,
  "ndvi_range": [
   0.17,
   0.809
  ],
  "healthy_cells": 76,
  "moderate_cells": 22,
  "low_cells": 2,
  "bounds": {
   "lat": [
    10.619274,
    10.646353
   ],
   "lon": [
    79.095812,
    79.116755
   ]
  },
  "caution": "Grid cells are image tiles, not verified farm boundaries. Low NDVI/NDMI is an early-warning indicator, not a disease diagnosis."
 }
};
