// AI feature add-on for the configurator page (kept separate so configurator.js stays untouched).
// Logic of the button "Du. Am Steuer. · Aureo AI" (#ai-open in configurator.ejs). On click it photographs
// the configured car from a fixed driver-side view with a transparent background and hands it, together
// with the chosen options, to the AI page via sessionStorage. ai-portrait.js knows where the driver's
// window of each model is in exactly this view.

import { describeCar, shootCar, sideView } from "/js/ai-car-shot.js";

const root = document.querySelector("#car-configurator");
const button = root?.querySelector("#ai-open");

if (root && button) {
  const viewer = () => root.querySelector("#car-viewer-host model-viewer");
  const ready = () => Boolean(viewer()?.loaded) && root.querySelector("#car-status").hidden;

  let busy = false;
  // The configurator swaps the 3D viewer when another model is chosen, so the state is polled.
  setInterval(() => {
    if (!busy) button.disabled = !ready();
  }, 400);

  function selectedOptions() {
    return [...root.querySelectorAll("#configuration-summary-items > div")]
      .map((row) => `${row.querySelector("dt")?.textContent || ""}: ${row.querySelector("dd")?.textContent || ""}`)
      .filter((text) => text.length > 2);
  }

  const nextFrames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

  // Short overlay on the 3D stage while the picture is taken; it hides the jump to the side view.
  function showPreparing() {
    const stage = root.querySelector("#car-stage");
    const overlay = document.createElement("div");
    overlay.className = "ai-preparing";
    overlay.setAttribute("role", "status");
    overlay.innerHTML = "<span class=\"ai-preparing-spinner\" aria-hidden=\"true\"></span><strong>Du. Am Steuer.</strong><span>Dein Bild wird vorbereitet …</span>";
    stage.append(overlay);
    return overlay;
  }

  button.addEventListener("click", async () => {
    const v = viewer();
    if (!v || !ready()) return;
    busy = true;
    button.disabled = true;
    const overlay = showPreparing();
    try {
      // let the overlay fade in before the camera jumps and the heavy work starts
      await nextFrames();
      await sideView(v);
      // Quick shot at screen size only, so the page changes at once. The AI page renders the same
      // car again sharply from the saved 3D data (scene) while Gemini is working.
      const image = await shootCar(v, 0);
      const scene = describeCar(v);

      sessionStorage.setItem("aureo-ai-car", JSON.stringify({
        view: "side-v1",
        carId: root.querySelector('[data-car-id][aria-pressed="true"]')?.dataset.carId,
        carName: root.querySelector("#selected-car-name")?.textContent.trim(),
        configuration: selectedOptions(),
        image,
        scene,
      }));
      location.href = "/ai";
    } catch (error) {
      busy = false;
      overlay.remove();
      button.textContent = "Bild fehlgeschlagen, nochmal versuchen";
    }
  });
}
