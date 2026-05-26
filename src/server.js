import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPlaceRecord, PLACE_CATEGORIES } from "./placeSchema.js";
import { PlaceStore } from "./store.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");
const publicDir = path.join(projectRoot, "public");
const dataPath = process.env.PLACES_DATA_PATH ?? path.join(projectRoot, "data", "places.json");
const port = Number(process.env.PORT ?? 3000);

const store = new PlaceStore(dataPath);

export function createServer({ placeStore = store } = {}) {
  return http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url, `http://${request.headers.host}`);

      if (url.pathname === "/api/health" && request.method === "GET") {
        return sendJson(response, 200, { ok: true });
      }

      if (url.pathname === "/api/place-categories" && request.method === "GET") {
        return sendJson(response, 200, { categories: PLACE_CATEGORIES });
      }

      if (url.pathname === "/api/places" && request.method === "GET") {
        const category = url.searchParams.get("category");
        const places = await placeStore.listPlaces({ category });
        return sendJson(response, 200, { places });
      }

      if (url.pathname === "/api/places" && request.method === "POST") {
        const body = await readJsonBody(request);
        const result = createPlaceRecord(body);

        if (!result.valid) {
          return sendJson(response, 400, {
            code: "VALIDATION_ERROR",
            message: "地点信息不完整，请补全缺失项",
            errors: result.errors
          });
        }

        const place = await placeStore.addPlace(result.data);
        return sendJson(response, 201, { place });
      }

      if (request.method === "GET") {
        return serveStatic(url.pathname, response);
      }

      return sendJson(response, 404, {
        code: "NOT_FOUND",
        message: "未找到请求的资源"
      });
    } catch (error) {
      if (error.code === "INVALID_JSON") {
        return sendJson(response, 400, {
          code: "INVALID_JSON",
          message: "请求体必须是有效 JSON"
        });
      }

      console.error(error);
      return sendJson(response, 500, {
        code: "INTERNAL_SERVER_ERROR",
        message: "服务器暂时无法处理请求"
      });
    }
  });
}

async function readJsonBody(request) {
  let rawBody = "";
  for await (const chunk of request) {
    rawBody += chunk;
  }

  try {
    return rawBody ? JSON.parse(rawBody) : {};
  } catch {
    const error = new Error("Invalid JSON");
    error.code = "INVALID_JSON";
    throw error;
  }
}

async function serveStatic(pathname, response) {
  const safePathname = pathname === "/" ? "/index.html" : pathname;
  const filePath = path.join(publicDir, path.normalize(safePathname));

  if (!filePath.startsWith(publicDir)) {
    return sendJson(response, 403, {
      code: "FORBIDDEN",
      message: "禁止访问该路径"
    });
  }

  try {
    const content = await readFile(filePath);
    response.writeHead(200, { "Content-Type": getContentType(filePath) });
    response.end(content);
  } catch (error) {
    if (error.code === "ENOENT") {
      return sendJson(response, 404, {
        code: "NOT_FOUND",
        message: "未找到请求的资源"
      });
    }
    throw error;
  }
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8"
  });
  response.end(JSON.stringify(payload));
}

function getContentType(filePath) {
  if (filePath.endsWith(".html")) return "text/html; charset=utf-8";
  if (filePath.endsWith(".css")) return "text/css; charset=utf-8";
  if (filePath.endsWith(".js")) return "text/javascript; charset=utf-8";
  if (filePath.endsWith(".json")) return "application/json; charset=utf-8";
  return "application/octet-stream";
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  createServer().listen(port, () => {
    console.log(`London Guide admin running at http://localhost:${port}`);
  });
}
