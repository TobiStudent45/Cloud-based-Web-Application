// Road2Supercar add-on for the configurator page (kept separate so configurator.js stays untouched).
// Button "Fahrzeug fahren · Road2Supercar" next to "Mich im Auto sehen": saves the current configuration,
// remembers its id in the browser (localStorage) and opens /road2supercar with this car.

const root = document.querySelector("#car-configurator");
const road = root?.querySelector("#road-open");
const order = root?.querySelector("#order-car-configuration");

if (root && road && order) {
  // Ready as soon as a price exists: the same moment "Fahrzeug bestellen" becomes clickable.
  let busy = false;
  const sync = () => { if (!busy) road.disabled = order.disabled; };
  new MutationObserver(sync).observe(order, { attributes: true, attributeFilter: ["disabled"] });
  sync();

  road.addEventListener("click", async () => {
    if (road.disabled || !root.saveConfiguration) return;
    busy = true;
    road.disabled = true;
    road.textContent = "Wird gespeichert …";
    try {
      const snapshot = await root.saveConfiguration();
      try { localStorage.setItem("r2s-configuration", snapshot.id); } catch { /* storage may be blocked */ }
      location.href = "/road2supercar?configuration=" + encodeURIComponent(snapshot.id);
    } catch {
      busy = false;
      road.textContent = "Fahrzeug fahren · Road2Supercar";
      sync();
    }
  });
}
