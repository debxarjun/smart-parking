// Root Express entrypoint: Vercel runs this app as one Node.js Function.
const express = require("express");
const path = require("node:path");
const app = require("./backend/server");

let frontendHtml;
try {
  frontendHtml = require("./frontendIndex.js");
} catch {
  const fs = require("node:fs");
  const builtFrontend = path.join(__dirname, "frontend", "dist", "index.html");
  if (!fs.existsSync(builtFrontend)) {
    throw new Error("Frontend build is missing. Run the Vercel build command first.");
  }
  frontendHtml = fs.readFileSync(builtFrontend, "utf8");
}

// Serve the Vite build files from the function bundle. The deployment also
// exposes public/ through Vercel's CDN, but this keeps assets available when
// the app is routed through the Express function.
app.use(express.static(path.join(__dirname, "frontend", "dist"), { index: false }));

// Client-side routes such as /login should receive the SPA entrypoint.
app.get(/^(?!\/api(?:\/|$)).*/, (req, res) => {
  res.type("html").send(frontendHtml);
});

if (require.main === module) {
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log("Smart Parking API listening on port " + port));
}

module.exports = app;
