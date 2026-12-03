// Operator-initiated read for AVYRON's own Search Console property.
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const property = "sc-domain:avyron.ro";
const api = "https://www.googleapis.com/webmasters/v3/sites/" + encodeURIComponent(property);

function date(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) throw Error("Expected date YYYY-MM-DD");
  const parsed = new Date(value + "T00:00:00Z");
  if (!Number.isFinite(parsed.getTime()) || !parsed.toISOString().startsWith(value))
    throw Error("Invalid date");
  return parsed;
}

export async function searchReport({ start, end, inspect }, token, fetcher = fetch) {
  if (!token) throw Error("Configure AVYRON_GSC_ACCESS_TOKEN with webmasters.readonly scope");
  if (date(start) > date(end)) throw Error("Start date must precede end date");
  let page;
  if (inspect) {
    page = new URL(inspect);
    if (page.protocol !== "https:" || !["avyron.ro", "surveys.avyron.ro"].includes(page.hostname)
      || page.port || page.username || page.password || page.hash || page.search)
      throw Error("Select a canonical HTTPS page of the AVYRON site");
  }
  async function request(url, body) {
    const response = await fetcher(url, {method:body ? "POST" : "GET",
      headers:{authorization:"Bearer " + token, "content-type":"application/json"},
      body:body ? JSON.stringify(body) : undefined, redirect:"error", signal:AbortSignal.timeout(15000)});
    if (!response.ok) {
      await response.body?.cancel();
      throw Error("Search Console HTTP " + response.status);
    }
    return response.json();
  }
  const site = await request(api);
  if (site.siteUrl !== property || !["siteOwner","siteFullUser","siteRestrictedUser"].includes(site.permissionLevel))
    throw Error("Property access unverified");
  const report = {property, start, end, source:"search_console", searchType:"web", dataState:"final"};
  for (const dimension of ["page", "query"]) {
    const result = await request(api + "/searchAnalytics/query", {
      startDate:start, endDate:end, type:"web", dataState:"final", dimensions:[dimension], rowLimit:25,
    });
    if (result.rows !== undefined && !Array.isArray(result.rows)) throw Error("Invalid analytics rows");
    report[dimension] = (result.rows ?? []).map(row => {
      if (!Array.isArray(row.keys) || typeof row.keys[0] !== "string"
        || ![row.clicks,row.impressions,row.ctr,row.position].every(Number.isFinite))
        throw Error("Invalid analytics result");
      return {value:row.keys[0],clicks:row.clicks,impressions:row.impressions,ctr:row.ctr,position:row.position};
    });
  }
  if (page) {
    const result = await request("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect",
      {inspectionUrl:page.href, siteUrl:property});
    const index = result.inspectionResult?.indexStatusResult;
    if (!index || typeof index.verdict !== "string") throw Error("Index inspection unavailable");
    report.inspection = {url:page.href,verdict:index.verdict,coverage:index.coverageState ?? null,
      lastCrawlTime:index.lastCrawlTime ?? null,googleCanonical:index.googleCanonical ?? null};
  }
  return {...report, measuredAt:new Date().toISOString()};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const {values} = parseArgs({options:{start:{type:"string"},end:{type:"string"},inspect:{type:"string"}}});
    console.log(JSON.stringify(await searchReport(values, process.env.AVYRON_GSC_ACCESS_TOKEN), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
