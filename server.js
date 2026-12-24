// Vercel detects this root Express entrypoint and runs the whole API as one Function.
require("express");
const fs = require("node:fs");
const path = require("node:path");
const app = require("./backend/server");

const builtFrontend = path.join(__dirname, "backend", "deploy", "index.html");
app.get(/^(?!\/api(?:\/|$)).*/, (req, res) => {
  if (!fs.existsSync(builtFrontend)) {
    return res.status(503).send("The frontend build is missing. Check the Vercel build logs.");
  }
  res.sendFile(builtFrontend);
});

if (require.main === module) {
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log("Smart Parking API listening on port " + port));
}

module.exports = app;
