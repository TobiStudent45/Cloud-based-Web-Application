# Car Manufacturer — Aureo

Cloud-native Microservices Web-App (HHZ Reutlingen, Gruppenprojekt).
Ein fiktiver Automobilhersteller mit 3D-Fahrzeugkonfigurator, Merchandise-Shop,
Warenkorb & Bestellung, Impressionen, Road2Supercar-3D und einem KI-Feature (Google Gemini).

## Start

```bash
git clone https://github.com/TobiStudent45/Cloud-based-Web-Application.git
cd Cloud-based-Web-Application
cp .env.example .env          # danach GEMINI_API_KEY in der .env eintragen (fuer das KI-Feature)
docker compose up --build
```

Danach die Web-App unter http://localhost oeffnen. Der erste Start dauert etwas
(Images werden gebaut und die Seed-Daten geladen).

> **Hinweis:** Fuer das KI-Feature wird ein gueltiger `GEMINI_API_KEY` benoetigt.
> Ohne Key startet die Anwendung vollstaendig, nur das KI-Feature ist dann deaktiviert.

## Oberflaechen

| Dienst          | URL                   |
| --------------- | --------------------- |
| Web-App         | http://localhost      |
| phpMyAdmin      | http://localhost:8081 |
| Redis Commander | http://localhost:8082 |
| MinIO Console   | http://localhost:9001 |

Login (Admin-Oberflaechen): `hhzadmin` / `hhzadmin`

## Architektur (Kurzueberblick)

3-Tier-Microservice-Architektur. Der Browser spricht ausschliesslich mit dem **Frontend**,
dieses leitet alle API-Aufrufe ueber das **API-Gateway** an die Services weiter.

- **Presentation:** Web Shop Frontend (EJS/JS)
- **Business Logic:** API-Gateway + Services (Orders, Shopping Cart, Merchandise, Car Configurator, Road2Supercar, AI, Impressions)
- **Data:** MySQL (Orders, Merchandise, Configurator), Redis (Warenkorb), MinIO (Bilder-Buckets)
- **Extern:** Google Gemini (KI), YouTube (Impressionen)

Produktbilder laedt der Browser direkt aus dem oeffentlichen MinIO-Bucket `product-pictures`.
Details siehe `docs/Architekturdiagramm.pdf`.

## Neu starten (frischer Zustand)

Die Datenbank-Init-Skripte (`db/mysql/*.sql`) laufen bei MySQL **nur einmalig auf einem
leeren Volume**. Wenn ein altes Volume existiert, koennen neue Datenbanken fehlen.
Fuer einen garantiert sauberen Start daher die Volumes zuruecksetzen:

```bash
docker compose down -v
docker compose up --build
```

## Troubleshooting

- **Checkout-Fehler `Access denied ... database 'orders'`** → altes MySQL-Volume.
  Loesung: `docker compose down -v` und neu starten (siehe oben).
- **Port belegt (80 / 9000 / 8081 ...)** → ein alter Stack laeuft noch: `docker compose down`.
- **KI-Feature meldet „kein GEMINI_API_KEY"** → Key in der `.env` eintragen und neu starten.
