# Crop Check — PPT Content (Nevetha R S and Nivitha K)

KG HackForge, Problem Statement 6: **Farmer's Unseen Loss**.
Idea: **Satellite + smartphone camera + Tamil advice.**

## App uses (for Nevetha R S)
A farmer enters his field location and sees his full field from satellite
view, with healthy, dry, diseased, and safe areas marked in colour. He then
checks the stressed corner with a leaf photo from his smartphone. The app
gives the disease name mainly in Tamil with English below, the solution in
simple steps, and a warning of what will happen after 7 days if he ignores
it. This helps the farmer act early, before small damage becomes full crop
loss.

## Case
A tomato farmer sees a red stressed zone in one corner of his field on the
satellite view. He goes to that corner, takes a leaf photo, and the app
identifies leaf spot disease with medium seriousness. The solution tells him
to remove badly affected leaves and avoid watering on leaves, and the 7-day
warning tells him the spots will spread to nearby plants if ignored. He
confirms with the agriculture officer before spraying, so he spends money
only on the correct treatment, only where it is needed.

## Existing apps
- **Plantix** — diagnoses crop disease from a single phone photo; widely
  used by farmers.
- **NPSS (National Pest Surveillance System)** — India's government app;
  identifies pests and diseases from a photo across many crops with official
  advice.
- **OneSoil** — satellite vegetation monitoring; farmers can spot stress
  areas in field zones.
- **Agrio** — combines photo diagnosis with satellite field monitoring and
  regional pest alerts.

## Our difference
Existing apps mostly do one job — either photo diagnosis or satellite
monitoring. Crop Check joins both in one simple flow for a small farmer:
satellite shows *where* the problem is, the phone camera confirms *what* the
problem is, advice comes mainly in Tamil, and the 7-day warning shows *why
acting today matters*. No extra device cost — only satellite data and the
smartphone already in the farmer's pocket.

## Demo flow (2 minutes)
1. Home → Check my field.
2. Type village `Bodinayakanur` → satellite view with colour zones and
   health score 62/100. Tap the red zone.
3. Check a leaf → upload a leaf photo, tap brown spots, crop tomato.
4. Result: leaf spot disease in Tamil first, solution, 7-day warning,
   officer-confirmation line.
5. Reports: the check is saved in history.

## Team roles
- **Akash Amalan** — Team Lead, Frontend Developer & UI/UX Designer (pages, components, styles,
  assets).
- **Rohithkumar** — Backend Developer (backend logic, AI model
  integration, diagrams, README, testing).
- **Nittin** — Data + Testing (sample field and disease data, test
  checklist).
- **Nevetha R S** — Lead Presenter + Content/PPT (app uses, case, existing
  apps).
- **Nivitha K** — Co-Presenter + User Research (screenshots, user notes).

## Viva Q&A
- **Is the satellite data real?** For this demo, field zones are sample
  data. In real use, a satellite health service will give the zone data for
  the farmer's location. Our flow and screens are ready for that data.
- **Is the leaf check a trained AI model?** Not yet. This prototype uses a
  simple leaf colour check plus symptom matching rules. Future scope is a
  trained leaf image model.
- **Why Tamil first?** The farmer must understand the disease and solution
  without help. English is kept small below for officers and judges.
- **Why the 7-day warning?** Farmers delay action when damage looks small.
  Showing the loss after 7 days makes the unseen loss visible today.
- **Is the advice safe?** Every result says to confirm with the agriculture
  officer before strong medicine. The app is an early warning, not a final
  medicine decision.
- **Future scope?** Real satellite health API, trained leaf image model,
  weather alerts, Tamil voice advice, officer dashboard.

## User notes (Nivitha K)
- Big buttons and big Tamil text for easy use in sunlight and for older
  farmers.
- Works as a demo even without the backend running (sample data fallback).
- Reports are saved on the phone so spread can be compared week by week.
