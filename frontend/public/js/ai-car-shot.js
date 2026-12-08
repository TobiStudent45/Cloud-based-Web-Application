// Shared by ai-configurator.js and ai.js: photographs a model-viewer car from the fixed driver-side
// view ("side-v1") with a transparent background, cut tight around the car.
// The configurator only takes a quick small shot (fast page change); the AI page later renders the
// same car again, sharp, in a hidden viewer while Gemini is working (see renderSharpCar).

const nextFrames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Fixed driver-side view. Set again if something moved the camera in the meantime.
export async function sideView(v) {
  for (let attempt = 0; attempt < 3; attempt++) {
    v.minCameraOrbit = "auto auto auto";
    v.maxFieldOfView = "auto";
    v.cameraTarget = "auto auto auto";
    v.fieldOfView = "auto";
    v.cameraOrbit = "270deg 85deg auto";
    v.jumpCameraToGoal();
    await nextFrames();
    if (attempt > 0) await wait(150);
    const theta = (((v.getCameraOrbit().theta * 180) / Math.PI) % 360 + 360) % 360;
    if (Math.abs(theta - 270) < 2) return;
  }
}

// toBlob() delivers the on-screen size. For a sharp shot the viewer is rendered larger for one
// frame and scaled back down with CSS, so the page does not visibly change.
async function capture(v, targetWidth) {
  const host = v.parentElement;
  const { width, height } = v.getBoundingClientRect();
  const factor = Math.max(1, Math.min(4, targetWidth / width));
  if (factor === 1) return createImageBitmap(await v.toBlob({ mimeType: "image/png", idealAspect: false }));
  const ModelViewer = customElements.get("model-viewer");
  const minScale = ModelViewer.minimumRenderScale;
  const hostStyle = host.getAttribute("style");
  const viewerStyle = v.getAttribute("style");
  try {
    ModelViewer.minimumRenderScale = 1; // no automatic quality reduction for this shot
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    host.style.cssText += `;overflow:hidden;width:${width}px;height:${height}px`;
    v.style.cssText += `;position:absolute;left:0;top:0;width:${width * factor}px;height:${height * factor}px;transform:scale(${1 / factor});transform-origin:0 0`;
    await nextFrames();
    await wait(60);
    return await createImageBitmap(await v.toBlob({ mimeType: "image/png", idealAspect: false }));
  } finally {
    ModelViewer.minimumRenderScale = minScale;
    hostStyle === null ? host.removeAttribute("style") : host.setAttribute("style", hostStyle);
    viewerStyle === null ? v.removeAttribute("style") : v.setAttribute("style", viewerStyle);
  }
}

// Cuts away the empty transparent area around the car (searched on a ~400 px copy for speed).
function cropToCar(bitmap) {
  const s = Math.min(1, 400 / bitmap.width);
  const small = document.createElement("canvas");
  small.width = Math.max(1, Math.round(bitmap.width * s));
  small.height = Math.max(1, Math.round(bitmap.height * s));
  const sctx = small.getContext("2d", { willReadFrequently: true });
  sctx.drawImage(bitmap, 0, 0, small.width, small.height);
  const { data } = sctx.getImageData(0, 0, small.width, small.height);
  let minX = small.width, minY = small.height, maxX = -1, maxY = -1;
  for (let y = 0; y < small.height; y++) {
    for (let x = 0; x < small.width; x++) {
      if (data[(y * small.width + x) * 4 + 3] > 4) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  let sx = 0, sy = 0, w = bitmap.width, h = bitmap.height;
  if (maxX >= 0) {
    const pad = Math.ceil(1 / s) + Math.round(bitmap.width * 0.01);
    sx = Math.max(0, Math.floor(minX / s) - pad);
    sy = Math.max(0, Math.floor(minY / s) - pad);
    w = Math.min(bitmap.width, Math.ceil((maxX + 1) / s) + pad) - sx;
    h = Math.min(bitmap.height, Math.ceil((maxY + 1) / s) + pad) - sy;
  }
  const scale = Math.min(1, 2400 / w);
  const out = document.createElement("canvas");
  out.width = Math.round(w * scale);
  out.height = Math.round(h * scale);
  const octx = out.getContext("2d");
  octx.imageSmoothingQuality = "high";
  octx.drawImage(bitmap, sx, sy, w, h, 0, 0, out.width, out.height);
  return out;
}

// PNG encoding with toBlob runs in the background instead of blocking the page like toDataURL.
function canvasToDataUrl(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) return reject(new Error("PNG fehlgeschlagen"));
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    }, "image/png");
  });
}

export async function shootCar(v, targetWidth) {
  return canvasToDataUrl(cropToCar(await capture(v, targetWidth)));
}

// Everything needed to rebuild the configured car elsewhere: model, scale, viewer aspect and the
// material values the configurator changes (colour, metal, roughness, clearcoat, removed texture).
export function describeCar(v) {
  const { width, height } = v.getBoundingClientRect();
  return {
    src: v.getAttribute("src"),
    scale: v.getAttribute("scale"),
    aspect: width / height,
    materials: v.model.materials.map((m) => {
      const p = m.pbrMetallicRoughness;
      return {
        name: m.name,
        baseColor: [...p.baseColorFactor],
        metallic: p.metallicFactor,
        roughness: p.roughnessFactor,
        clearcoat: m.clearcoatFactor,
        clearcoatRoughness: m.clearcoatRoughnessFactor,
        noTexture: Boolean(p.baseColorTexture) && !p.baseColorTexture.texture,
      };
    }),
  };
}

// AI page: loads the car again in an invisible viewer, applies the saved materials and takes a
// sharp side shot. Rejects if anything does not match, the caller then keeps the quick shot.
export async function renderSharpCar(car, targetWidth = 2400) {
  if (!car?.src || !Array.isArray(car.materials)) throw new Error("Keine 3D-Daten");
  await import("/vendor/model-viewer.min.js");
  const host = document.createElement("div");
  const height = 400;
  const width = Math.round(height * (car.aspect || 2));
  // inside the viewport (model-viewer only renders visible elements) but invisible and not clickable
  host.style.cssText = `position:fixed;left:0;top:0;width:${width}px;height:${height}px;opacity:0;pointer-events:none;z-index:-1`;
  host.setAttribute("aria-hidden", "true");
  const v = document.createElement("model-viewer");
  v.style.cssText = "display:block;width:100%;height:100%";
  v.setAttribute("shadow-intensity", "1");
  v.setAttribute("exposure", "1");
  v.setAttribute("loading", "eager");
  v.setAttribute("interaction-prompt", "none");
  v.setAttribute("camera-orbit", "270deg 85deg auto");
  if (car.scale) v.setAttribute("scale", car.scale);
  host.append(v);
  document.body.append(host);
  try {
    await new Promise((resolve, reject) => {
      v.addEventListener("load", resolve, { once: true });
      v.addEventListener("error", () => reject(new Error("3D-Modell nicht geladen")), { once: true });
      v.setAttribute("src", car.src);
    });
    const materials = v.model.materials;
    if (materials.length !== car.materials.length) throw new Error("Anderes 3D-Modell");
    car.materials.forEach((saved, i) => {
      const m = materials[i];
      if (m.name !== saved.name) throw new Error("Anderes 3D-Modell");
      const p = m.pbrMetallicRoughness;
      p.setBaseColorFactor(saved.baseColor);
      if (saved.noTexture && p.baseColorTexture) p.baseColorTexture.setTexture(null);
      p.setMetallicFactor(saved.metallic);
      p.setRoughnessFactor(saved.roughness);
      m.setClearcoatFactor(saved.clearcoat);
      m.setClearcoatRoughnessFactor(saved.clearcoatRoughness);
    });
    await sideView(v);
    return await shootCar(v, targetWidth);
  } finally {
    host.remove();
  }
}
