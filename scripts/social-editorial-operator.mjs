/** Native API client for an authenticated operator. Never stores credentials or self-approves. */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
export async function socialOperator(
  {
    command,
    project = "aip_avyron_web",
    file,
    id,
    revision,
    channel,
    account,
    placement,
    reference,
    decision = "approved",
    intentKey,
    base = "https://api.avyron.ro",
    token,
  },
  fetcher = fetch,
) {
  const url = new URL(base);
  if (
    url.protocol !== "https:" ||
    !["api.avyron.ro", "avyron.ro", "app.avyron.ro"].includes(url.hostname) ||
    url.username ||
    url.password ||
    url.pathname !== "/"
  )
    throw Error("Use the existing first-party AVYRON API.");
  if (!token)
    throw Error(
      "Native authenticated session required in AVYRON_ACCESS_TOKEN. Never paste a token into chat.",
    );
  const headers = {
    authorization: `Bearer ${token}`,
    "content-type": "application/json",
  };
  let path = `/api/ai-projects/${encodeURIComponent(project)}`,
    method = "GET",
    body;
  if (command === "agenda") {
    const slug = project === "aip_avyron_web" ? "avyron-web" : project;
    path = `/api/ai-projects/${encodeURIComponent(slug)}/social-manager?view=focus`;
  } else if (command === "connections")
    path += "/social-manager/meta-connection";
  else if (command === "meta-deliveries") {
    path += "/social-manager/meta-deliveries";
    if (id) path += "?" + new URLSearchParams({ contentId: id });
  } else if (command === "meta-schedule") {
    if (!id || !file || !reference?.trim())
      throw Error(
        "Exact material ID, confirmed delivery JSON and human approval reference are required.",
      );
    const raw = readFileSync(file);
    if (raw.byteLength > 16384)
      throw Error("Delivery confirmation is too large.");
    const delivery = JSON.parse(raw);
    if (delivery?.confirmed !== true)
      throw Error("Confirm the exact placement before scheduling.");
    path += `/social-manager/drafts/${encodeURIComponent(id)}/meta-deliveries`;
    method = "POST";
    body = JSON.stringify({ ...delivery, approvalReference: reference });
  } else if (command === "meta-cancel") {
    if (!id) throw Error("Exact delivery ID is required.");
    path += `/social-manager/meta-deliveries/${encodeURIComponent(id)}/cancel`;
    method = "POST";
  } else if (command === "threads-connection")
    path += "/social-manager/threads-connection";
  else if (command === "metricool-handoff") {
    if (
      !id ||
      !Number.isSafeInteger(revision) ||
      revision <= 0 ||
      channel !== "tiktok" ||
      !account?.trim() ||
      !placement?.trim()
    )
      throw Error(
        "Exact approved revision, eligible channel, account and placement are required.",
      );
    const query = new URLSearchParams({
      revision: String(revision),
      channel,
      account,
      placement,
    });
    path += `/social-manager/metricool-handoff/${encodeURIComponent(id)}?${query}`;
  } else if (command === "handoff") {
    if (!file || !intentKey)
      throw Error(
        "A reviewed JSON package and stable --intent key are required.",
      );
    const raw = readFileSync(file);
    if (raw.byteLength > 196608)
      throw Error(
        "Handoff metadata is too large. Store assets in the native private library.",
      );
    body = JSON.stringify(JSON.parse(raw));
    method = "POST";
    path += "/social-manager/drafts";
    headers["Idempotency-Key"] = intentKey;
  } else if (command === "review") {
    if (
      !id ||
      !Number.isSafeInteger(revision) ||
      !reference ||
      !["approved", "rejected", "pending_approval"].includes(decision)
    )
      throw Error(
        "Exact content ID, revision, human approval reference and decision are required.",
      );
    path += `/content/${encodeURIComponent(id)}`;
    method = "PATCH";
    body = JSON.stringify({
      status: decision,
      expectedUpdatedAt: revision,
      origin: "codex_chat",
      approvalReference: reference,
    });
  } else
    throw Error(
      "Supported commands: agenda, connections, threads-connection, handoff, review, meta-deliveries, meta-schedule, meta-cancel, metricool-handoff.",
    );
  const response = await fetcher(new URL(path, url), {
    method,
    headers,
    body,
    redirect: "error",
  });
  const result = await response.json();
  if (!response.ok)
    throw Error(
      `AVYRON ${response.status}: ${result.error?.code || "request_failed"}`,
    );
  return result;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [command, ...args] = process.argv.slice(2),
    options = { command, token: process.env.AVYRON_ACCESS_TOKEN };
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i].replace(/^--/, "");
    if (
      ![
        "project",
        "file",
        "id",
        "revision",
        "channel",
        "account",
        "placement",
        "reference",
        "decision",
        "intent",
        "base",
      ].includes(key) ||
      !args[i + 1]
    )
      throw Error("Invalid operator argument.");
    options[key === "intent" ? "intentKey" : key] =
      key === "revision" ? Number(args[i + 1]) : args[i + 1];
  }
  socialOperator(options)
    .then((result) => console.log(JSON.stringify(result, null, 2)))
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
