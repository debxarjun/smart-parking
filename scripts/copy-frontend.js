const fs = require("node:fs");
const path = require("node:path");

const source = path.join(__dirname, "..", "frontend", "dist");
const destination = path.join(__dirname, "..", "public");
const indexFile = path.join(source, "index.html");

if (!fs.existsSync(indexFile)) {
  throw new Error("Vite output is missing at frontend/dist/index.html");
}

fs.rmSync(destination, { recursive: true, force: true });
fs.cpSync(source, destination, { recursive: true });
const root = path.join(__dirname, "..");
const html = fs.readFileSync(indexFile, "utf8");
fs.writeFileSync(
  path.join(root, "frontendIndex.js"),
  "module.exports = " + JSON.stringify(html) + ";",
  "utf8",
);
console.log("Copied static assets into public/ and embedded the SPA entry for Express.");
