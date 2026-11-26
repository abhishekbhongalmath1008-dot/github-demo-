"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { recoverFragments } = require("./recovery");

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "127.0.0.1";
const MAX_BODY_BYTES = 1024 * 1024;
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};
const STATIC_FILES = {
  "/": "index.html",
  "/index.html": "index.html",
  "/workspace": "workspace.html",
  "/workspace/": "workspace.html",
  "/workspace.html": "workspace.html",
  "/styles.css": "styles.css",
  "/workspace.js": "workspace.js",
};

function sendJson(response, statusCode, data) {
  response.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  response.end(JSON.stringify(data));
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
      if (Buffer.byteLength(body) > MAX_BODY_BYTES) {
        reject(new Error("Request body is larger than 1 MB."));
        request.resume();
      }
    });
    request.on("end", () => {
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("Request body must be valid JSON."));
      }
    });
    request.on("error", reject);
  });
}

function serveStatic(response, filename, isHead) {
  fs.readFile(path.join(__dirname, filename), (error, content) => {
    if (error) {
      response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      response.end("Not found");
      return;
    }
    response.writeHead(200, {
      "content-type": MIME_TYPES[path.extname(filename)] || "application/octet-stream",
      "x-content-type-options": "nosniff",
    });
    response.end(isHead ? undefined : content);
  });
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);

  if (request.method === "POST" && url.pathname === "/api/recover") {
    try {
      const payload = await readJson(request);
      sendJson(response, 200, recoverFragments(payload && payload.fragments));
    } catch (error) {
      sendJson(response, 400, { status: "impossible", reason: error.message });
    }
    return;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { allow: "GET, HEAD, POST" });
    response.end();
    return;
  }

  const filename = STATIC_FILES[url.pathname];
  if (!filename) {
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    response.end("Not found");
    return;
  }
  serveStatic(response, filename, request.method === "HEAD");
});

server.listen(PORT, HOST, () => {
  console.log(`Student Index Recovery is running at http://${HOST}:${PORT}`);
});
