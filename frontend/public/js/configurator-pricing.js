export const formatPrice = (cents) => new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(cents / 100);

function stable(value) {
  if (Array.isArray(value)) return "[" + value.map(stable).join(",") + "]";
  if (value && typeof value === "object") return "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + stable(value[key])).join(",") + "}";
  return JSON.stringify(value);
}
const fingerprint = ({ id, createdAt, ...quote }) => stable(quote);

export function createPricing(root) {
  const base = root.querySelector("#configuration-base-price");
  const extras = root.querySelector("#configuration-extras-price");
  const total = root.querySelector("#configuration-total-price");
  const header = root.querySelector("#configuration-total-header");
  const items = root.querySelector("#configuration-price-items");
  const order = root.querySelector("#order-car-configuration");
  const retry = root.querySelector("#retry-configuration-price");
  const download = root.querySelector("#download-car-configuration");
  const status = root.querySelector("#configuration-save-status");
  const saved = new Map();
  let state = null;
  let quote = null;
  let revision = 0;
  let timer;
  let quoteAbort;
  let saving = false;
  let ordering = false;
  let attempt = null;
  let downloadUrl = null;

  function message(text, error = false) {
    status.textContent = text;
    status.dataset.error = String(error);
  }
  function clearUrl() {
    const url = new URL(location.href);
    if (!url.searchParams.has("configuration")) return;
    url.searchParams.delete("configuration");
    history.replaceState(null, "", url.pathname + url.search + url.hash);
  }
  function showSaved(snapshot) {
    const url = new URL(location.href);
    url.searchParams.set("configuration", snapshot.id);
    history.replaceState(null, "", url.pathname + url.search + url.hash);
    root.dataset.savedConfiguration = snapshot.id;
  }
  function savedForCurrentQuote() {
    const entry = state && saved.get(state.key);
    return quote && entry && fingerprint(entry) === fingerprint(quote) ? entry : null;
  }
  function updateActions() {
    order.disabled = saving || !quote;
    order.textContent = ordering ? "Wird in den Warenkorb gelegt …" : "Fahrzeug bestellen";
  }
  function clearDownload() {
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl = null;
    download.removeAttribute("href");
    download.hidden = true;
  }
  function updateDownload() {
    clearDownload();
    if (!quote) return;
    const snapshot = savedForCurrentQuote() || quote;
    downloadUrl = URL.createObjectURL(new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" }));
    download.href = downloadUrl;
    download.download = "konfiguration-" + (snapshot.id || snapshot.vehicle.id) + ".json";
    download.hidden = false;
  }
  function renderQuote(result) {
    updateDownload();
    base.textContent = formatPrice(result.totals.basePriceCents);
    extras.textContent = formatPrice(result.totals.extrasPriceCents);
    total.textContent = header.textContent = formatPrice(result.totals.totalPriceCents);
    items.replaceChildren();
    for (const selection of result.selections) {
      const row = document.createElement("li");
      const label = document.createElement("span");
      label.textContent = selection.groupLabel + ": " + selection.choiceLabel;
      const cost = document.createElement("span");
      cost.textContent = selection.priceCents ? "+ " + formatPrice(selection.priceCents) : "Serie";
      row.append(label, cost);
      items.append(row);
    }
  }
  async function request(url, body, signal) {
    const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Die Anfrage konnte nicht verarbeitet werden.");
    return data;
  }
  function reset(text = "Preise werden vorbereitet …") {
    revision++;
    clearTimeout(timer);
    quoteAbort?.abort();
    state = null;
    quote = null;
    base.textContent = extras.textContent = total.textContent = header.textContent = "—";
    items.replaceChildren();
    clearDownload();
    retry.hidden = true;
    delete root.dataset.savedConfiguration;
    updateActions();
    message(text);
    clearUrl();
  }
  async function refresh() {
    if (!state) return;
    const current = ++revision;
    const selected = state;
    quoteAbort?.abort();
    const controller = new AbortController();
    quoteAbort = controller;
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const result = await request("/api/configurator/quote", selected.body, controller.signal);
      if (current !== revision) return;
      quote = result;
      renderQuote(result);
      retry.hidden = true;
      const existing = savedForCurrentQuote();
      if (existing) {
        showSaved(existing);
        message("Dein Fahrzeug ist bereit zum Bestellen. Du kannst die Auswahl auch als JSON herunterladen.");
      } else {
        message("Dein Fahrzeug ist bereit. Bestelle es oder lade deine Auswahl als JSON herunter.");
      }
      updateActions();
    } catch (error) {
      if (current !== revision) return;
      quote = null;
      clearDownload();
      retry.hidden = false;
      message("Preisberechnung fehlgeschlagen: " + error.message, true);
      updateActions();
    } finally { clearTimeout(timeout); }
  }
  function update(carId, selections) {
    const body = { carId, selections };
    const key = stable(body);
    if (state?.key === key && quote) return;
    reset("Preise werden berechnet …");
    state = { body, key };
    timer = setTimeout(refresh, 120);
  }
  retry.addEventListener("click", refresh);
  async function persistCurrentQuote() {
    const existing = savedForCurrentQuote();
    if (existing) return existing;
    const selected = state;
    const quoted = fingerprint(quote);
    if (!attempt || attempt.key !== selected.key || attempt.quote !== quoted) {
      attempt = { key: selected.key, quote: quoted, id: crypto.randomUUID() };
    }
    const requestId = attempt.id;
    const current = revision;
    const snapshot = await request("/api/configurator/configurations", { ...selected.body, requestId }, AbortSignal.timeout(15000));
    saved.set(selected.key, snapshot);
    if (current !== revision) throw new Error("Deine Auswahl hat sich geändert. Bitte versuche es mit der aktuellen Konfiguration erneut.");
    showSaved(snapshot);
    quote = snapshot;
    renderQuote(snapshot);
    return snapshot;
  }
  order.addEventListener("click", async () => {
    if (!quote || !state || saving) return;
    const current = revision;
    saving = ordering = true;
    updateActions();
    message("Dein Fahrzeug wird für den Warenkorb vorbereitet …");
    try {
      const snapshot = await persistCurrentQuote();
      if (current !== revision) throw new Error("Deine Auswahl hat sich geändert. Bitte erneut bestellen.");
      const cart = await request("/api/cart/items", { type: "configuration", configurationId: snapshot.id }, AbortSignal.timeout(15000));
      document.dispatchEvent(new CustomEvent("cart:changed", { detail: cart }));
      location.href = "/shoppingcart";
    } catch (error) {
      message("Fahrzeug konnte nicht hinzugefügt werden: " + error.message, true);
    } finally {
      saving = ordering = false;
      updateActions();
    }
  });

  async function save() {
    if (!quote || !state || saving) throw new Error("Die Konfiguration ist noch nicht bereit.");
    saving = true;
    updateActions();
    message("Deine Konfiguration wird gespeichert …");
    try {
      const snapshot = await persistCurrentQuote();
      message("Konfiguration gespeichert.");
      return snapshot;
    } catch (error) {
      message("Konfiguration konnte nicht gespeichert werden: " + error.message, true);
      throw error;
    } finally {
      saving = false;
      updateActions();
    }
  }

  return {
    update, reset, message, save,
    remember(snapshot) {
      const body = { carId: snapshot.vehicle.id, selections: Object.fromEntries(snapshot.selections.map((selection) => [selection.groupId, selection.choiceId])) };
      saved.set(stable(body), snapshot);
    },
  };
}
