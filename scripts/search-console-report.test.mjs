import test from "node:test";
import assert from "node:assert/strict";
import {searchReport} from "./search-console-report.mjs";
const range = {start:"2026-10-01",end:"2026-10-31"};
test("pins the property and distinguishes analytics from index inspection", async () => {
  const calls = [];
  const report = await searchReport({...range,inspect:"https://avyron.ro/"}, "fixture", async (url, init) => {
    calls.push(url);
    assert.equal(init.redirect, "error");
    if (calls.length === 1) return Response.json({siteUrl:"sc-domain:avyron.ro",permissionLevel:"siteOwner"});
    if (url.endsWith("index:inspect")) return Response.json({inspectionResult:{indexStatusResult:{verdict:"PASS"}}});
    assert.equal(JSON.parse(init.body).rowLimit,25);
    return Response.json({});
  });
  assert.equal(calls.length,4);
  assert.deepEqual(report.page,[]);
  assert.equal(report.inspection.verdict,"PASS");
});
test("fails before analytics when authorization, property or dates are invalid", async () => {
  const offline = () => { throw Error("unexpected request"); };
  await assert.rejects(searchReport(range,"",offline),/ACCESS_TOKEN/);
  await assert.rejects(searchReport({...range,start:"2026-02-31"},"fixture",offline),/date/);
  await assert.rejects(searchReport({...range,inspect:"https://other.example/"},"fixture",offline),/canonical/);
  let calls = 0;
  await assert.rejects(searchReport(range,"fixture",async () => {
    calls++;
    return Response.json({siteUrl:"sc-domain:other.example",permissionLevel:"siteOwner"});
  }),/Property/);
  assert.equal(calls,1);
});
