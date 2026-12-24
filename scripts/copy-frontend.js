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
console.log("Copied the Vite app into public/ for Vercel static delivery.");
