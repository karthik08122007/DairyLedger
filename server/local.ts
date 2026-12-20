import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { handler } from "./http.js";
import { localDb } from "./local-db.js";
process.env.PORT ||= "4290";
const { run } = await localDb(process.env.TEST_DB ? undefined : ".local-data");
const api = handler(run, true);
const types: Record<string, string> = {
  js: "text/javascript",
  html: "text/html",
  css: "text/css",
  png: "image/png",
  woff2: "font/woff2",
  webmanifest: "application/manifest+json",
};
createServer(async (req, res) => {
  if (req.url === "/api/dairy") return api(req, res);
  const url = new URL(req.url!, "http://localhost");
  const file = resolve(
    "dist",
    "." + (url.pathname === "/" ? "/index.html" : url.pathname),
  );
  try {
    if (
      !file.startsWith(resolve("dist") + sep) ||
      !types[file.split(".").pop()!]
    )
      throw Error();
    res.setHeader("Content-Type", types[file.split(".").pop()!]);
    res.end(await readFile(file));
  } catch {
    res.statusCode = 404;
    res.end();
  }
}).listen(+process.env.PORT, "127.0.0.1", () =>
  console.log("Local PostgreSQL ready at http://127.0.0.1:" + process.env.PORT),
);
