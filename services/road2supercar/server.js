// road2supercar microservice: JSON only, internal port 3000, reached through the gateway at /api/road2supercar.
// The 3D show itself (forest, drive, exhibition) is drawn in the browser; the car data comes from the configurator.

const express = require("express");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const SERVICE_NAME = "road2supercar";

app.get("/health", (req, res) => {
  res.json({ status: "ok", service: SERVICE_NAME });
});

app.listen(PORT, () => {
  console.log(`[${SERVICE_NAME}] läuft auf Port ${PORT}`);
});
