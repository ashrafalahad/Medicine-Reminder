import http from "http";
import fs from "fs";
import { fileURLToPath } from "url";
import { dirname, join, extname } from "path";
import { Readable } from "stream";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
};

function getContentType(filePath) {
  const ext = extname(filePath).toLowerCase();
  return MIME_TYPES[ext] || "application/octet-stream";
}

async function startNodeServer() {
  const PORT = 3000;
  const distClient = join(__dirname, "dist/client");
  const serverJsPath = join(__dirname, "dist/server/server.js");

  let loadedServerEntry = null;

  async function getServerEntry() {
    if (!loadedServerEntry) {
      try {
        const serverModule = await import("./dist/server/server.js");
        loadedServerEntry = serverModule.default || serverModule;
      } catch (err) {
        console.error("[server.js] Critical: Server bundle load failed:", err);
        throw err;
      }
    }
    return loadedServerEntry;
  }

  // Pre-load on startup
  await getServerEntry().catch(() => {});

  const server = http.createServer(async (req, res) => {
    try {
      // 1. Try serving static client files
      if (req.method === "GET") {
        const parsedPathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);

        // Handle files in /assets/ subdirectory (should never fall back to SSR)
        if (parsedPathname.startsWith("/assets/")) {
          const filePath = join(distClient, parsedPathname);
          if (
            filePath.startsWith(distClient) &&
            fs.existsSync(filePath) &&
            fs.statSync(filePath).isFile()
          ) {
            const contentType = getContentType(filePath);
            res.writeHead(200, {
              "Content-Type": contentType,
              "Cache-Control": "public, max-age=31536000, immutable",
            });
            fs.createReadStream(filePath).pipe(res);
            return;
          } else {
            res.writeHead(404, { "Content-Type": "text/plain" });
            res.end("Asset not found");
            return;
          }
        }

        // Handle root files or index.html
        const filePath = join(distClient, parsedPathname === "/" ? "index.html" : parsedPathname);
        if (
          filePath.startsWith(distClient) &&
          fs.existsSync(filePath) &&
          fs.statSync(filePath).isFile()
        ) {
          const contentType = getContentType(filePath);
          res.writeHead(200, {
            "Content-Type": contentType,
            "Cache-Control": "no-cache, no-store, must-revalidate",
          });
          fs.createReadStream(filePath).pipe(res);
          return;
        }
      }

      // 2. Pass to TanStack Start's fetch handler
      const url = `http://${req.headers.host}${req.url}`;
      const fetchHeaders = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (Array.isArray(value)) value.forEach((v) => fetchHeaders.append(key, v));
        else if (value !== undefined) fetchHeaders.set(key, value);
      }
      const fetchReq = new Request(url, {
        method: req.method,
        headers: fetchHeaders,
        body: ["GET", "HEAD"].includes(req.method)
          ? undefined
          : new ReadableStream({
              start(controller) {
                req.on("data", (chunk) => controller.enqueue(chunk));
                req.on("end", () => controller.close());
                req.on("error", (err) => controller.error(err));
              },
            }),
        duplex: ["GET", "HEAD"].includes(req.method) ? undefined : "half",
      });

      const activeServerEntry = await getServerEntry();
      const fetchRes = await activeServerEntry.fetch(fetchReq, process.env, {});

      res.statusCode = fetchRes.status;
      fetchRes.headers.forEach((value, key) => {
        res.setHeader(key, value);
      });

      // Override Cache-Control for HTML pages to guarantee always getting the freshest HTML with new asset hashes
      const contentType = fetchRes.headers.get("content-type") || "";
      if (contentType.includes("text/html")) {
        res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        res.setHeader("Pragma", "no-cache");
        res.setHeader("Expires", "0");
      }

      if (fetchRes.body) {
        // Convert ReadableStream to Node stream
        Readable.fromWeb(fetchRes.body).pipe(res);
      } else {
        res.end();
      }
    } catch (err) {
      console.error(err);
      res.statusCode = 500;
      res.end("Internal Server Error");
    }
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Node server running at http://0.0.0.0:${PORT}`);
  });
}

startNodeServer();
