import { readFile } from "node:fs/promises";

const configPath = process.argv[2];
const token = process.env.AVY_CF_MONITOR_TOKEN;
if (!configPath || !token) {
  console.error("Usage: AVY_CF_MONITOR_TOKEN=<token> node scripts/check-cloudflare-consumption.mjs <config.json>");
  process.exit(2);
}

const config = JSON.parse(await readFile(configPath, "utf8"));
const { accountId, queues, sync, trendyol } = config;
const isId = value => /^[a-f0-9]{32}$/i.test(value);
const positive = value => Number.isFinite(value) && value > 0;
const providers = ["oblio", "netopia", "revolut_merchant", "stripe"];
if (!isId(accountId) || !Array.isArray(queues) || !queues.length ||
    queues.some(queue => !isId(queue.id) || !/^[a-z0-9-]+$/.test(queue.name) ||
      (!queue.deadLetter && (!positive(queue.warnMinutes) || !(queue.criticalMinutes > queue.warnMinutes)))) ||
    (sync && (!/^[a-f0-9-]{36}$/i.test(sync.databaseId) ||
      !Object.keys(sync.maxAgeMinutes ?? {}).length ||
      Object.entries(sync.maxAgeMinutes).some(([provider, age]) => !providers.includes(provider) || !positive(age)))) ||
    (trendyol && (!/^[a-f0-9-]{36}$/i.test(trendyol.databaseId) ||
      ![trendyol.orders, trendyol.finance].every(threshold => positive(threshold?.warnMinutes) &&
        Number.isFinite(threshold.criticalMinutes) && threshold.criticalMinutes > threshold.warnMinutes)))) {
  throw new Error("invalid_monitor_config");
}

const account = `/accounts/${accountId}`;
const now = Date.now();
const at = new Date(now).toISOString();
const utcToday = `${at.slice(0, 10)}T00:00:00Z`;
const recent = new Date(now - 60 * 60_000).toISOString();
const recentBurst = new Date(now - 5 * 60_000).toISOString();
const alerts = [];
const unavailable = [];
const measurements = {};

async function read(path, body) {
  const response = await fetch("https://api.cloudflare.com/client/v4" + path, {
    method: body ? "POST" : "GET",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  const result = await response.json();
  if (!response.ok || result.success === false || result.errors?.length) {
    throw new Error(`cloudflare_api_${response.status}_${result.errors?.[0]?.code ?? "request_failed"}`);
  }
  return result.data ?? result.result;
}

function checkLimit(metric, value, warning, critical, details = {}) {
  if (!Number.isFinite(value)) throw new Error("metric_unavailable");
  if (value >= warning) alerts.push({ metric, level: value >= critical ? "critical" : "warning", value, ...details });
}

async function probe(name, load) {
  try {
    measurements[name] = await load();
  } catch (error) {
    unavailable.push({ metric: name, reason: error instanceof Error ? error.message : "read_failed" });
  }
}

async function monitorUsage() {
  const query = `{ viewer { accounts(filter: {accountTag: "${accountId}"}) {
    workers:workersInvocationsAdaptive(limit:1,filter:{datetime_geq:"${utcToday}",datetime_lt:"${at}"}) {sum{requests}}
    runtime:workersInvocationsAdaptive(limit:500,filter:{datetime_geq:"${recent}",datetime_lt:"${at}"}) {
      dimensions{scriptName status eventType} sum{errors requests}
    }
    queues:queueMessageOperationsAdaptiveGroups(limit:1,filter:{datetime_geq:"${utcToday}",datetime_lt:"${at}"}) {sum{billableOperations}}
    queueBurst:queueMessageOperationsAdaptiveGroups(limit:100,filter:{datetime_geq:"${recentBurst}",datetime_lt:"${at}"}) {dimensions{queueId} sum{billableOperations}}
    d1:d1AnalyticsAdaptiveGroups(limit:1,filter:{datetime_geq:"${utcToday}",datetime_lt:"${at}"}) {sum{rowsRead rowsWritten}}
  } } }`;
  const data = (await read("/graphql", { query }))?.viewer?.accounts?.[0];
  if (!data || ![data.workers, data.runtime, data.queues, data.queueBurst, data.d1].every(Array.isArray) ||
      data.runtime.length === 500 || data.queueBurst.length === 100) throw new Error("analytics_unavailable");
  const workers = data.workers[0]?.sum.requests ?? 0;
  const queueOperations = data.queues[0]?.sum.billableOperations ?? 0;
  const queueBreakdown5m = data.queueBurst.map(({ dimensions: { queueId }, sum }) => ({
    queue: queues.find(queue => queue.id === queueId)?.name ?? queueId,
    operations: sum.billableOperations,
  })).sort((a, b) => b.operations - a.operations);
  const queueOperations5m = queueBreakdown5m.reduce((total, entry) => total + entry.operations, 0);
  const rowsRead = data.d1[0]?.sum.rowsRead ?? 0;
  const rowsWritten = data.d1[0]?.sum.rowsWritten ?? 0;
  checkLimit("workers_invocations_utc_day", workers, 25_000, 80_000);
  checkLimit("queue_operations_utc_day", queueOperations, 6_500, 8_500);
  checkLimit("queue_operations_5m", queueOperations5m, 750, 1_500, { queues: queueBreakdown5m.slice(0, 3) });
  checkLimit("d1_rows_read_utc_day", rowsRead, 2_000_000, 4_000_000);
  checkLimit("d1_rows_written_utc_day", rowsWritten, 40_000, 80_000);
  for (const { dimensions: { scriptName, status, eventType }, sum } of data.runtime) {
    if (/^exceededCpu(?:Time)?$/i.test(status)) {
      checkLimit("cpu_limit_outcomes_1h", sum.requests, 1, 3, { scriptName, eventType });
    } else if (eventType === "cron") {
      checkLimit("cron_errors_1h", sum.errors, 1, 3, { scriptName, status });
    }
  }
  return { utcToday, workers, queueOperations, queueOperations5m, queueBreakdown5m, rowsRead, rowsWritten };
}

async function monitorQueue(queue) {
  const metrics = await read(`${account}/queues/${queue.id}/metrics`);
  const measuredAt = Date.now();
  const count = metrics?.backlog_count;
  if (!Number.isInteger(count) || count < 0) throw new Error("queue_backlog_unavailable");
  if (queue.deadLetter) checkLimit("dead_letter_count", count, 1, 1, { queue: queue.name });
  if (!count) return { count, ageMinutes: null };
  if (!positive(metrics.oldest_message_timestamp_ms) || metrics.oldest_message_timestamp_ms > measuredAt) {
    throw new Error("oldest_queue_message_timestamp_unavailable");
  }
  const ageMinutes = (measuredAt - metrics.oldest_message_timestamp_ms) / 60_000;
  if (!queue.deadLetter) {
    checkLimit("oldest_queue_message_minutes", ageMinutes, queue.warnMinutes, queue.criticalMinutes, { queue: queue.name });
  }
  return { count, ageMinutes };
}

async function monitorSync() {
  const monitored = Object.entries(sync.maxAgeMinutes);
  const statement = "SELECT provider,status,last_sync_at,last_error_code IS NOT NULL AS has_error " +
    `FROM financial_provider_connections WHERE vendor_id IS NULL AND provider IN (${monitored.map(() => "?").join(",")})`;
  const result = await read(`${account}/d1/database/${sync.databaseId}/query`, {
    sql: statement, params: monitored.map(([provider]) => provider),
  });
  if (!result?.[0]?.success || !Array.isArray(result[0].results)) throw new Error("sync_read_unavailable");
  const measuredAt = Date.now();
  return monitored.map(([provider, maxAge]) => {
    const row = result[0].results.find(entry => entry.provider === provider);
    const ageMinutes = row?.last_sync_at && row.last_sync_at <= measuredAt ? (measuredAt - row.last_sync_at) / 60_000 : null;
    const state = !row ? "missing" : row.has_error ? "error" : row.status !== "connected"
      ? "disconnected" : ageMinutes === null ? "no_success" : ageMinutes >= maxAge ? "stale" : "fresh";
    if (state !== "fresh") alerts.push({ metric: "last_successful_sync", level: "warning", provider, state });
    return { provider, state, lastSuccessfulAt: row?.last_sync_at ?? null };
  });
}

async function monitorTrendyol() {
  const result = await read(`${account}/d1/database/${trendyol.databaseId}/query`, {
    sql: "SELECT enabled, verified_at IS NOT NULL AS verified, last_order_sync_at, last_finance_sync_at " +
      "FROM trendyol_sync_state WHERE id=1",
  });
  if (!result?.[0]?.success || !Array.isArray(result[0].results)) throw new Error("sync_read_unavailable");
  const row = result[0].results[0];
  if (!row) throw new Error("trendyol_sync_state_missing");
  if (row.enabled !== 1) return { state: "disabled" };
  if (row.verified !== 1) alerts.push({ metric: "trendyol_connection_unverified", level: "critical" });
  const measuredAt = Date.now();
  const phases = {};
  for (const [phase, timestamp] of [["orders", row.last_order_sync_at], ["finance", row.last_finance_sync_at]]) {
    const successTime = Date.parse(timestamp);
    const ageMinutes = (measuredAt - successTime) / 60_000;
    const { warnMinutes, criticalMinutes } = trendyol[phase];
    if (!Number.isFinite(ageMinutes) || ageMinutes < 0) {
      alerts.push({ metric: "trendyol_sync_checkpoint_invalid", level: "warning", phase });
    } else {
      checkLimit("trendyol_last_success_minutes", ageMinutes, warnMinutes, criticalMinutes, { phase });
    }
    phases[phase] = { lastSuccessfulAt: timestamp, ageMinutes: ageMinutes >= 0 ? ageMinutes : null };
  }
  return { state: row.verified === 1 ? "enabled" : "unverified", ...phases };
}

await Promise.all([
  probe("usage", monitorUsage),
  ...queues.map(queue => probe(`queue:${queue.name}`, () => monitorQueue(queue))),
  ...(sync ? [probe("sync", monitorSync)] : []),
  ...(trendyol ? [probe("trendyol", monitorTrendyol)] : []),
]);
console.log(JSON.stringify({ checkedAt: at, measurements, alerts, unavailable }, null, 2));
process.exitCode = unavailable.length ? 2 : alerts.length ? 1 : 0;
