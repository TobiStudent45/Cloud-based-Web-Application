// Road2Supercar add-on for the configurator page (kept separate so configurator.js stays untouched).
// The pricing module exposes the current saved configuration on the configurator element.
// This script shows the button "Mit diesem Auto auf die Strecke" and remembers the id in the
// browser (localStorage), so /road2supercar can also be opened directly later and still drives this car.

const root = document.querySelector("#car-configurator");
const road = document.querySelector("#road-open");

if (root && road) {
  const sync = () => {
    const id = root.dataset.savedConfiguration;
    if (!id) {
      road.hidden = true;
      return;
    }
    try { localStorage.setItem("r2s-configuration", id); } catch { /* storage may be blocked */ }
    road.href = "/road2supercar?configuration=" + encodeURIComponent(id);
    road.hidden = false;
  };
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ["data-saved-configuration"] });
  sync();
}
