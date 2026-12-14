// Hostnin / Node.js 22 production entry point for DREEVV (runs `server.js` in public_html)
const http = require("node:http");
const path = require("node:path");
const fs = require("node:fs");
const next = require("next");

// Load .env automatically on Node.js 22 if present
const envPath = path.join(__dirname, ".env");
if (typeof process.loadEnvFile === "function" && fs.existsSync(envPath)) {
  try {
    process.loadEnvFile(envPath);
  } catch (err) {
    console.warn("[server.js] Could not load .env:", err.message);
  }
}

const dev = process.env.NODE_ENV === "development";
const hostname = process.env.HOSTNAME || "0.0.0.0";
const port = parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, dir: __dirname, hostname, port });
const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    const server = http.createServer((req, res) => {
      handle(req, res).catch((err) => {
        console.error("[server.js] Request error:", err);
        if (!res.headersSent) {
          res.statusCode = 500;
          res.end("Internal Server Error");
        }
      });
    });

    server.listen(port, hostname, () => {
      console.log(`> DREEVV server ready on http://${hostname}:${port}`);
    });
  })
  .catch((err) => {
    console.error("[server.js] Failed to start Next.js:", err);
    process.exit(1);
  });
