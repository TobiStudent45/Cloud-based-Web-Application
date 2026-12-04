// AI feature add-on for the configurator page (kept separate so configurator.js stays untouched).
// Logic of the button "Du. Am Steuer. · Aureo AI" (#ai-open in configurator.ejs). On click it photographs
// the configured car from a fixed driver-side view with a transparent background and hands it, together
// with the chosen options, to the AI page via sessionStorage. ai-portrait.js knows where the driver's
// window of each model is in exactly this view.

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

  // toBlob() only delivers the on-screen size (the car is then ~400 px wide and blurry in the picture).
  // So the viewer is rendered several times larger for one shot and scaled down with CSS, so the
  // page does not visibly change. Same aspect ratio and camera = same framing as before.
  async function captureLarge(v) {
    const host = root.querySelector("#car-viewer-host");
    const { width, height } = v.getBoundingClientRect();
    const factor = Math.max(1, Math.min(4, 3200 / width));
    const ModelViewer = customElements.get("model-viewer");
    const minScale = ModelViewer.minimumRenderScale;
    const hostStyle = host.getAttribute("style");
    const viewerStyle = v.getAttribute("style");
    try {
      ModelViewer.minimumRenderScale = 1; // no automatic quality reduction for this shot
      host.style.cssText += `;position:relative;overflow:hidden;width:${width}px;height:${height}px`;
      v.style.cssText += `;position:absolute;left:0;top:0;width:${width * factor}px;height:${height * factor}px;transform:scale(${1 / factor});transform-origin:0 0`;
      await nextFrames();
      await new Promise((resolve) => setTimeout(resolve, 250));
      await nextFrames();
      return await createImageBitmap(await v.toBlob({ mimeType: "image/png", idealAspect: false }));
    } finally {
      ModelViewer.minimumRenderScale = minScale;
      hostStyle === null ? host.removeAttribute("style") : host.setAttribute("style", hostStyle);
      viewerStyle === null ? v.removeAttribute("style") : v.setAttribute("style", viewerStyle);
    }
  }

  // Cuts away the empty transparent area around the car and limits its width to 2400 px.
  function cropToCar(bitmap) {
    const full = document.createElement("canvas");
    full.width = bitmap.width;
    full.height = bitmap.height;
    const fctx = full.getContext("2d", { willReadFrequently: true });
    fctx.drawImage(bitmap, 0, 0);
    const { data } = fctx.getImageData(0, 0, full.width, full.height);
    let minX = full.width, minY = full.height, maxX = -1, maxY = -1;
    for (let y = 0; y < full.height; y++) {
      for (let x = 0; x < full.width; x++) {
        if (data[(y * full.width + x) * 4 + 3] > 8) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return full;
    const pad = Math.round(full.width * 0.01);
    minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
    maxX = Math.min(full.width - 1, maxX + pad); maxY = Math.min(full.height - 1, maxY + pad);
    const w = maxX - minX + 1, h = maxY - minY + 1;
    const scale = Math.min(1, 2400 / w);
    const out = document.createElement("canvas");
    out.width = Math.round(w * scale);
    out.height = Math.round(h * scale);
    const octx = out.getContext("2d");
    octx.imageSmoothingQuality = "high";
    octx.drawImage(full, minX, minY, w, h, 0, 0, out.width, out.height);
    return out;
  }

  button.addEventListener("click", async () => {
    const v = viewer();
    if (!v || !ready()) return;
    busy = true;
    button.disabled = true;
    try {
      // Fixed driver-side view. Set again if the configurator moved the camera in the meantime.
      for (let attempt = 0; attempt < 3; attempt++) {
        v.minCameraOrbit = "auto auto auto";
        v.maxFieldOfView = "auto";
        v.cameraTarget = "auto auto auto";
        v.fieldOfView = "auto";
        v.cameraOrbit = "270deg 85deg auto";
        v.jumpCameraToGoal();
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        await new Promise((resolve) => setTimeout(resolve, 150));
        const theta = (((v.getCameraOrbit().theta * 180) / Math.PI) % 360 + 360) % 360;
        if (Math.abs(theta - 270) < 2) break;
      }

      const canvas = cropToCar(await captureLarge(v));

      sessionStorage.setItem("aureo-ai-car", JSON.stringify({
        view: "side-v1",
        carId: root.querySelector('[data-car-id][aria-pressed="true"]')?.dataset.carId,
        carName: root.querySelector("#selected-car-name")?.textContent.trim(),
        configuration: selectedOptions(),
        image: canvas.toDataURL("image/png"),
      }));
      location.href = "/ai";
    } catch (error) {
      busy = false;
      button.textContent = "Bild fehlgeschlagen, nochmal versuchen";
    }
  });
}
