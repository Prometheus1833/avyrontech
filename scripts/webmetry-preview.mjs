// Loopback only. No DB file, real user, test key, credential or remote network.
import { build } from "esbuild";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { resolve } from "node:path";
const out = resolve("node_modules/.webmetry");
await build({
  entryPoints: ["src/test/helpers/webmetry.ts", "src/worker/webmetry.ts"],
  entryNames: "[dir]/[name]",
  outbase: "src",
  outdir: out,
  platform: "node",
  bundle: true,
  format: "cjs",
  outExtension: { ".js": ".cjs" },
});
const load = createRequire(import.meta.url);
const { sandbox } = load(out + "/test/helpers/webmetry.cjs");
const { productResponse, productOperation, privateHeaders } = load(
  out + "/worker/webmetry.cjs",
);
const db = new DatabaseSync(":memory:");
const dir = "cloudflare/d1/migrations/";
for (const file of readdirSync(dir)
  .filter((x) => x.endsWith(".sql"))
  .sort())
  db.exec(readFileSync(dir + file, "utf8"));
const { app, env, tick } = sandbox(db);
globalThis.fetch = async () => {
  throw Error("network_disabled");
};
const port = Number(process.env.WEBMETRY_PORT || 4611);
const host = "127.0.0.1:" + port;
setInterval(
  () => void tick().catch(() => console.error("tick_failed")),
  60000,
).unref();
createServer(async (req, res) => {
  try {
    if (
      req.headers.host !== host ||
      (req.headers.origin && req.headers.origin !== "http://" + host) ||
      req.headers["sec-fetch-site"] === "cross-site" ||
      (req.method === "POST" && req.headers.origin !== "http://" + host)
    ) {
      res.writeHead(403);
      res.end();
      return;
    }
    const url = new URL(req.url, "https://webmetry.avyron.ro");
    if (url.origin !== "https://webmetry.avyron.ro") throw Error("origin");
    let response;
    if (
      (productOperation(url.pathname, req.method) ||
        (req.method === "POST" &&
          /^\/api\/(?:public\/compliance|compliance\/account)\/v2\/letter$/.test(
            url.pathname,
          ))) &&
      url.pathname !== "/api/contact/demo"
    ) {
      let body = "";
      for await (const part of req) {
        body += part;
        if (body.length > 8192) throw Error("size");
      }
      response = await app.request(
        url.href,
        {
          method: req.method,
          headers: {
            "Content-Type": req.headers["content-type"] || "",
            cookie: (req.headers.cookie || "")
              .split(/;\s*/)
              .filter((x) =>
                /^wm_test_(scan|share)_[a-f0-9-]{36}=[a-f0-9]{64}$/.test(x),
              )
              .join("; "),
          },
          body: body || undefined,
        },
        env,
      );
    } else {
      response = await productResponse(
        new Request(url, { method: req.method }),
        {
          fetch: async (r) => {
            const path = new URL(r.url).pathname;
            const root = existsSync("dist/client/_wm") ? "dist/client" : "dist";
            return new Response(readFileSync(root + path));
          },
        },
        true,
      );
    }
    const headers = Object.fromEntries(response.headers);
    if (headers.location)
      headers.location = headers.location.replace(url.origin, "http://" + host);
    res.writeHead(response.status, { ...privateHeaders, ...headers });
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.writeHead(400);
    res.end();
  }
}).listen(port, "127.0.0.1", () =>
  console.log("Synthetic Webmetry http://" + host),
);
