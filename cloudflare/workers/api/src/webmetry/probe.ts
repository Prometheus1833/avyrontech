import { publicPage } from "../../../../../src/shared/complianceAudit";
import type { Lab, Field } from "../../../../../src/shared/webmetry";

// Never implement this with fetch(target) after a separate DNS lookup. The approved
// transport must connect to exactly the selected address, validating TLS for url.host.
export interface Probe {
  simulated?: true;
  search?(
    source: import("./providers").SearchSource,
    url: string,
    handle: string,
    signal: AbortSignal,
  ): Promise<import("./providers").SearchResult | undefined>;
  resolve(host: string, signal: AbortSignal): Promise<string[]>;
  connect(
    url: string,
    address: string,
    init: {
      redirect: "manual";
      credentials: "omit";
      signal: AbortSignal;
      headers: Record<string, string>;
    },
  ): Promise<Response>;
  renderedTextLength?(
    url: string,
    signal: AbortSignal,
  ): Promise<number | undefined>;
  lab?(
    url: string,
    device: "mobile" | "desktop",
    signal: AbortSignal,
  ): Promise<Lab | undefined>;
  field?(
    url: string,
    device: "mobile" | "desktop",
    signal: AbortSignal,
  ): Promise<Field | undefined>;
}
export function normalize(raw: string, base?: string) {
  const url = publicPage(raw, base);
  const u = new URL(url);
  const path = decodeURIComponent(u.pathname);
  if (
    [...path].some((c) => c.charCodeAt(0) < 32) ||
    /[%@\\?#]|(?:^|\/)(?:admin|private|auth|login|logout|wp-admin|api|account|cont|profil|checkout|cart|cos|reset|token|payment|order|password|session|intern)(?:[./_-]|$)|[a-z0-9_-]{48,}/i.test(
      path,
    ) ||
    /(^|\.)(avyron\.ro|avyron\.eu|localhost|arpa|localdomain|metadata\.google\.internal)$/i.test(
      u.hostname,
    )
  )
    throw Error("destination");
  return url;
}
// IPv4 only until the isolated transport can also attest IPv6 addresses.
export function routable(ip: string) {
  if (!/^(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){3}$/.test(ip)) return false;
  const bytes = ip.split(".").map(Number),
    [a, b, c] = bytes;
  return (
    bytes.every((n) => n < 256) &&
    a > 0 &&
    a < 224 &&
    ![10, 127].includes(a) &&
    !(a === 100 && b >= 64 && b <= 127) &&
    !(a === 169 && b === 254) &&
    !(a === 172 && b >= 16 && b <= 31) &&
    !(a === 192 && [0, 88, 168].includes(b)) &&
    !(a === 198 && [18, 19, 51].includes(b)) &&
    !(a === 203 && b === 0 && c === 113)
  );
}
export async function resolve(probe: Probe, url: string, signal: AbortSignal) {
  const ips = await probe.resolve(new URL(normalize(url)).hostname, signal);
  if (!ips.length || !ips.every(routable)) throw Error("destination");
  return ips[0];
}
export async function bounded(response: Response, limit: number) {
  if (!response.body || Number(response.headers.get("content-length")) > limit)
    throw Error("size");
  const reader = response.body.getReader(),
    decoder = new TextDecoder();
  let size = 0,
    text = "";
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) return text + decoder.decode();
    size += chunk.value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw Error("size");
    }
    text += decoder.decode(chunk.value, { stream: true });
  }
}
export function allowedByRobots(text: string, path: string) {
  let relevant = false,
    group = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.split("#")[0].trim(),
      i = line.indexOf(":");
    if (i < 0) continue;
    const key = line.slice(0, i).trim().toLowerCase(),
      value = line.slice(i + 1).trim();
    if (key === "user-agent") {
      relevant =
        (!group && relevant) || ["*", "webmetry"].includes(value.toLowerCase());
      group = false;
    } else if (["allow", "disallow"].includes(key)) {
      group = true;
      if (
        relevant &&
        key === "disallow" &&
        value &&
        (value.includes("*") || path.startsWith(value.replace(/\$$/, "")))
      )
        return false;
    }
  }
  return true;
}
export function reader(
  probe: Probe,
  first: string,
  signal: AbortSignal,
  limit: number,
) {
  let remaining = limit;
  async function request(url: string) {
    if (--remaining < 0 || signal.aborted) throw Error("budget");
    const address = await resolve(probe, url, signal);
    const response = await probe.connect(url, address, {
      redirect: "manual",
      credentials: "omit",
      signal,
      headers: {
        Accept: "text/html,text/plain,application/xml",
        "User-Agent": "Webmetry/1.0",
      },
    });
    if (response.redirected) throw Error("redirect");
    return response;
  }
  let robots: string | undefined;
  return {
    maps: () =>
      (robots || "")
        .split(/\r?\n/)
        .flatMap((line) => {
          const value = /^sitemap:\s*(\S+)/i.exec(line.trim())?.[1];
          if (!value) return [];
          try {
            return [normalize(value, first)];
          } catch {
            return [];
          }
        })
        .slice(0, 3),
    calls: () => Math.min(limit, limit - remaining),
    async read(input: string, xml = false) {
      if (robots === undefined) {
        const res = await request(normalize("/robots.txt", first));
        if (res.status === 404) robots = "";
        else if (
          res.status === 200 &&
          res.headers.get("content-type")?.startsWith("text/plain")
        )
          robots = await bounded(res, 64000);
        else throw Error("robots");
      }
      const chain: string[] = [];
      let url = normalize(input, first);
      while (chain.length <= 3) {
        if (!allowedByRobots(robots, new URL(url).pathname))
          throw Error("robots");
        chain.push(url);
        const res = await request(url);
        if ([301, 302, 303, 307, 308].includes(res.status)) {
          const location = res.headers.get("location");
          await res.body?.cancel();
          if (!location) throw Error("redirect");
          url = normalize(new URL(location, url).href, first);
          continue;
        }
        const mime = res.headers
          .get("content-type")
          ?.split(";")[0]
          .toLowerCase();
        if (res.status !== 200) {
          await res.body?.cancel();
          return {
            status: res.status,
            chain,
            final: url,
            html: "",
            robots: "",
          };
        }
        if (
          !mime ||
          !(
            xml
              ? ["application/xml", "text/xml"]
              : ["text/html", "application/xhtml+xml"]
          ).includes(mime)
        )
          throw Error("mime");
        return {
          status: 200,
          chain,
          final: url,
          html: await bounded(res, xml ? 128000 : 350000),
          robots: res.headers.get("x-robots-tag")?.slice(0, 128) || "",
        };
      }
      throw Error("redirect");
    },
  };
}
