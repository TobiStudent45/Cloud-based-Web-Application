# Architektur-Review & Verbesserungen

> Ergebnis einer technischen Tiefenprüfung des Prototyps gegen das Architekturdiagramm
> und die Prüfungsvorgaben (Chapter 0). Stand: geprüft auf frischem `docker compose up`
> mit gelöschten Volumes + vollständigem End-to-End-Kauftest.
>
> **Diese Datei ist als Arbeitsgrundlage für die Diagramm-Überarbeitung gedacht**
> (Template: `Architekturmodellierung_Template.pptx`, aktuelles Bild: `Architekturdiagramm Auto.png`).

---

## 1. Was am Diagramm geändert werden MUSS (Code ≠ Diagramm)

Der Code ist sauber umgesetzt — aber das Diagramm zeigt an drei Stellen etwas anderes als der
reale Prototyp. Für die volle Punktzahl müssen Diagramm und Code übereinstimmen. **Nicht den Code
ändern, sondern das Diagramm anpassen:**

### 1.1 AI-Feature: Redis-Kasten ENTFERNEN  🔴
- **Diagramm aktuell:** `AI Feature` → `Redis API` → `AI Feature Pictures` (Redis).
- **Code real:** Der AI-Service nutzt **kein Redis**. Hochgeladene Selfies werden **nur an Gemini
  weitergereicht und nie gespeichert** (bewusste Datenschutz-Entscheidung, siehe `services/ai/server.js`).
- **Änderung:** Den Redis-Kasten „AI Feature Pictures" und den `Redis API`-Pfeil am AI-Feature
  **löschen**. Der AI-Service behält nur den ausgehenden Pfeil nach **extern → Gemini (HTTP API)**.
- *(Alternative, falls ihr das Feature doch mit Cache bauen wollt: Redis im Code ergänzen. Aufwändiger —
  für die Abgabe reicht das Entfernen im Diagramm.)*

### 1.2 Shopping Cart: Pfeilrichtung zu Merchandise & Configurator UMDREHEN  🔴
- **Diagramm aktuell:** Pfeile zeigen **auf** den Shopping Cart (von Orders und Merchandise aus).
- **Code real:**
  - `Orders → Shopping Cart` ist **korrekt** (Orders liest den Cart beim Checkout und leert ihn danach). ✅ bleibt.
  - **ABER:** Der **Shopping Cart ruft aktiv `Merchandise` und `Car Configurator` auf** (um Preis/Bestand
    live zu validieren, bevor ein Artikel in den Cart kommt). Der Pfeil muss also **vom Cart ausgehen**,
    nicht auf ihn zeigen.
- **Änderung:** Zwei ausgehende Pfeile ergänzen:
  `Shopping Cart Service` → `Merchandise (HTTP API)` und
  `Shopping Cart Service` → `Car Configurator (HTTP API)`.
  Die bisherige Darstellung „Merchandise → Cart" entfernen.

### 1.3 „Product Pictures Store" / Homepage klarstellen  🟡
- **Code real:** Es gibt **keinen** eigenen Service dafür (der frühere `productinfo`-Service wurde entfernt).
  Die Homepage-/Produktbilder liegen in einem **öffentlichen MinIO-Bucket `product-pictures`**, den der
  **Browser direkt** lädt (nicht über das Gateway). Befüllt wird er einmalig vom `minio-init`-Job.
- **Änderung:** Den Kasten als reinen **Datenspeicher (S3 API / MinIO-Bucket)** zeichnen, **nicht** als
  eigenständigen Microservice mit HTTP-API. Der Pfeil geht **vom Nutzer/Browser direkt** zum Bucket
  (gestrichelt, wie bei YouTube/Gemini), parallel zum Gateway-Pfad.

---

## 2. Was im Diagramm BLEIBT (korrekt umgesetzt) ✅

- **3-Tier-Aufbau** (Presentation → Business Logic → Data) stimmt.
- **Web Shop Backend = API-Gateway**, einziger Eingang, reiner Proxy ohne Business-Logik. ✅
- **Browser → nur Gateway** (einzige Ausnahme: Product-Pictures direkt aus MinIO — siehe 1.3). ✅
- **Orders → Shopping Cart** (lesen + leeren beim Checkout). ✅
- **DB-per-Service** (getrennte DBs: `carmanufacturer`, `merchandise`, `orders`; getrennte MinIO-Buckets;
  Redis exklusiv für den Cart). ✅
- Service→Data-Tier: Orders→MySQL, Merchandise→MySQL+MinIO, Configurator→MySQL,
  Impressions→MinIO, Cart→Redis. ✅
- **External:** YouTube (Impressionen) und Gemini (AI) korrekt als externe HTTP-Ziele. ✅

---

## 3. Pflicht-Abgabe (Chapter 0) — was noch FEHLT

Die Abgabe ist **eine einzige ZIP** mit **drei** Teilen. Aktueller Stand:

| # | Pflichtteil | Status |
|---|---|---|
| 1 | **Architekturbeschreibung als PDF** (Diagramm + Doku der wichtigsten Entscheidungen) | ❌ fehlt |
| 2 | **Alle Prototyp-Dateien** (ohne `node_modules`) | ✅ vorhanden |
| 3 | **Statement-of-Work als PDF** (Beitrag jedes Teammitglieds) | ❌ fehlt |

- **Präsentation** ca. 15 Min + 5 Min Einzelinterview pro Person, Termin mit Prof. Breitenbücher,
  **vor dem 12.06.2026 am HHZ**.
- ZIP sauber bauen mit `git archive --format=zip HEAD -o abgabe.zip` → enthält **kein** `node_modules`
  und **kein** `.env`. Danach die beiden PDFs hinzufügen.

---

## 4. Code-Aufräumen (bereits erledigt / empfohlen)

- ✅ **`services/productinfo/` entfernt** (leerer, ungenutzter Rest-Ordner; nirgends referenziert).
- 🟡 **`.env` mit echtem Gemini-Key:** liegt lokal (nicht in Git), darf **nicht** in die ZIP.
  Key nach der Abgabe **rotieren**.
- 🟢 **package-lock.json inkonsistent, aber funktional OK:** `frontend` + `configurator` nutzen `npm ci`
  (brauchen Lock), die übrigen `npm install` (brauchen keinen). Kein Handlungsbedarf — bewusst so lassen.
- 🟢 README enthält persönliche GitHub-URL (`TobiStudent45`) — für eine anonyme Abgabe ggf. prüfen.

---

## 5. Wichtig für Test & Präsentation: IMMER frisch starten

MySQL führt die Init-SQL (`db/mysql/*.sql`) **nur bei leerem Daten-Volume** aus. Ein altes Volume kann
dazu führen, dass neue DBs (z. B. `orders`) fehlen → Checkout bricht mit HTTP 500.

**Vor jeder Präsentation / vor der Abgabe-Prüfung:**
```bash
docker compose down -v
docker compose up --build
```
Der Prof startet ohnehin frisch — bei ihm funktioniert alles. Nur ihr selbst dürft nicht auf einem
alten Volume präsentieren.

---

## 6. Funktional verifiziert (frischer Stack) ✅

- Kompletter Kauf: Fahrzeugkonfiguration + Merchandise → Bestellung (HTTP 201) → in MySQL persistiert
  → Cart danach geleert.
- MinIO-Bilder (Impressionen + Merchandise) + direkte Product-Pictures.
- 3D-Konfigurator (GLB-Modell, 7 Optionsgruppen).
- AI/Gemini live (gültiger Key, Modell antwortet, Validierung greift).
- Road2Supercar, Impressionen mit YouTube-Einbindung.

Alle in der Aufgabenstellung (Thema „Car Manufacturer") geforderten Features sind vorhanden und laufen.
