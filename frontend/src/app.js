// Simple screen router.
const PAGES = { home: pageHome, location: pageLocation, satellite: pageSatellite,
  leaf: pageLeaf, result: pageResult, history: pageHistory };
function go(page) {
  if (typeof stopCamera === "function") stopCamera(); // no battery drain
  state.page = page;
  PAGES[page]();
  markNav();
  window.scrollTo(0, 0);
}
renderNav();
go("home");
notifyDueReminder();
