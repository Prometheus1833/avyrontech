import { test } from "node:test";
import assert from "node:assert/strict";
import { changedUrls, publicPath, fingerprint } from "./indexnow.mjs";
const home = "https://avyron.ro/";
const registry = { PRERENDER_ROUTES: ["/", "/auth"], isNoindexPath: path => path === "/auth" };
test("only canonical public pages and published article paths", () => {
  assert.equal(publicPath(home,registry), "/");
  assert.equal(publicPath(home + "en/blog/qa",registry), "/en/blog/qa");
  for (const suffix of ["auth", "s/id", "api", "en?email=x", "blog/a/b", "#cta", "blog/../"]) {
    assert.throws(() => publicPath(home + suffix,registry));
  }
  assert.throws(() => publicPath("https://avyron.eu/", registry));
});
test("ignore bundle churn and reject robots exclusions and canonical conflicts", () => {
  const page = '<title>AVYRON</title><link rel="canonical" href="' + home + '"><main><h1>Site</h1></main>';
  const hash = fingerprint(home,page,new Headers());
  assert.equal(hash,fingerprint(home,page+'<script src="asset.js"></script>',new Headers()));
  assert.notEqual(hash,fingerprint(home,page.replace("Site","Store"),new Headers()));
  assert.throws(() => fingerprint(home,page,new Headers({"x-robots-tag":"noindex"})));
  assert.throws(() => fingerprint(home,page+'<meta name="robots" content="none">',new Headers()));
  assert.throws(() => fingerprint(home + "en", page, new Headers()));
});
test("diffs only content changes and verified removals", () => {
  assert.deepEqual(changedUrls({a:1,b:2,c:3,d:4},{a:1,b:5,e:6},new Set(["d"])),["b","d","e"]);
});
