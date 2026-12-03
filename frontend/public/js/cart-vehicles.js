let viewerLibrary;

export async function renderVehiclePreviews(host, items) {
  const vehicles = items.filter(item => item.type === "configuration" && item.configuration?.vehicle);
  if (!vehicles.length) return;
  try {
    viewerLibrary ||= import("/vendor/model-viewer.min.js");
    await viewerLibrary;
  } catch { return; }
  for (const item of vehicles) {
    const target = [...host.querySelectorAll("[data-vehicle-key]")].find(element => element.dataset.vehicleKey === item.key);
    if (!target || target.querySelector("model-viewer")) continue;
    const car = item.configuration.vehicle;
    const viewer = document.createElement("model-viewer");
    viewer.setAttribute("src", "/api/configurator/cars/" + encodeURIComponent(car.id) + "/model");
    viewer.setAttribute("alt", item.title + " mit deiner gewählten Ausstattung");
    viewer.setAttribute("camera-orbit", "35deg 75deg 75%");
    viewer.setAttribute("shadow-intensity", "0.7");
    viewer.setAttribute("exposure", "1");
    viewer.setAttribute("interaction-prompt", "none");
    viewer.setAttribute("loading", "eager");
    viewer.setAttribute("reveal", "manual");
    viewer.setAttribute("tabindex", "-1");
    const progress = document.createElement("div");
    progress.setAttribute("slot", "progress-bar");
    viewer.append(progress);
    if (car.id === "urus") viewer.setAttribute("scale", "100 100 100");
    viewer.addEventListener("load", () => {
      for (const selection of item.configuration.selections || []) {
        const values = selection.values || {};
        for (const name of selection.materialNames || []) {
          const material = viewer.model.materials.find(candidate => candidate.name === name);
          if (!material) continue;
          const pbr = material.pbrMetallicRoughness;
          if (values.baseColor !== undefined) pbr.setBaseColorFactor(values.baseColor);
          if (values.removeBaseColorTexture && pbr.baseColorTexture) pbr.baseColorTexture.setTexture(null);
          if (values.metallic !== undefined) pbr.setMetallicFactor(values.metallic);
          if (values.roughness !== undefined) pbr.setRoughnessFactor(values.roughness);
          if (values.clearcoat !== undefined) material.setClearcoatFactor(values.clearcoat);
          if (values.clearcoatRoughness !== undefined) material.setClearcoatRoughnessFactor(values.clearcoatRoughness);
        }
      }
      viewer.dismissPoster();
      target.querySelector("svg")?.remove();
      target.dataset.loaded = "true";
    }, { once: true });
    target.append(viewer);
  }
}
