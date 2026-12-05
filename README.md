# Car Manufacturer — Aureo

Cloud-native Microservices Web-App (HHZ Reutlingen, Gruppenprojekt).
Ein fiktiver Automobilhersteller mit 3D-Fahrzeugkonfigurator, Merchandise-Shop,
Warenkorb & Bestellung, Impressionen, Road2Supercar-3D und einem KI-Feature (Google Gemini).

## Start

```bash
git clone https://github.com/TobiStudent45/Cloud-based-Web-Application.git
cd Cloud-based-Web-Application
cp .env.example .env          # danach GEMINI_API_KEY in der .env eintragen (für das KI Feature)
docker compose up --build
```

Danach die Web-App unter http://localhost öffnen. Der erste Start dauert etwas
(Images werden gebaut und die Seed-Daten geladen).

> **Hinweis:** Für das KI-Feature wird ein gültiger `GEMINI_API_KEY` benötigt.
> Ohne Key startet die Anwendung vollständig, nur das KI-Feature ist dann deaktiviert.

## Oberflächen

| Dienst          | URL                   |
| --------------- | --------------------- |
| Web-App         | http://localhost      |
| phpMyAdmin      | http://localhost:8081 |
| Redis Commander | http://localhost:8082 |
| MinIO Console   | http://localhost:9001 |

Login (Admin-Oberflächen): `hhzadmin` / `hhzadmin`

## Architektur (Kurzüberblick)

3-Tier-Microservice-Architektur. Der Browser spricht ausschließlich mit dem **Frontend**,
dieses leitet alle API-Aufrufe über das **API-Gateway** an die Services weiter.

- **Presentation:** Web Shop Frontend (EJS/JS)
- **Business Logic:** API-Gateway + Services (Orders, Shopping Cart, Merchandise, Car Configurator, Road2Supercar, AI, Impressions)
- **Data:** MySQL (Orders, Merchandise, Configurator), Redis (Warenkorb), MinIO (Bilder-Buckets)
- **Extern:** Google Gemini (KI), YouTube (Impressionen)

Produktbilder lädt der Browser direkt aus dem öffentlichen MinIO-Bucket `product-pictures`.
Details siehe `docs/Architekturdiagramm.pdf`.