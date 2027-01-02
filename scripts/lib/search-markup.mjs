// Local publishing policy. Search engines may accept other breadcrumb formats.
export function checkSearchMarkup(document, canonical, isPublicUrl) {
  const issues = [];
  const types = new Set();
  if ([...document.title.trim()].length > 70) issues.push("title exceeds the 70-character editorial limit");
  // Empty alt is intentional for decorative images. A missing attribute is different.
  if (document.querySelector("img:not([alt])")) issues.push("image missing alt attribute");

  function inspect(node, topLevel = true) {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(child => inspect(child, topLevel));
    const names = [].concat(node["@type"] || []);
    if (topLevel) for (const name of names) types.add(name);
    if (names.includes("BreadcrumbList")) {
      const trail = node.itemListElement;
      if (!Array.isArray(trail) || trail.length < 2) {
        issues.push("BreadcrumbList needs at least two items");
      } else {
        const seen = new Set();
        trail.forEach((entry, i) => {
          if (entry?.["@type"] !== "ListItem" || entry.position !== i + 1 ||
              typeof entry.name !== "string" || !entry.name.trim()) {
            issues.push(`invalid breadcrumb at position ${i + 1}`);
          }
          const last = i === trail.length - 1;
          const item = entry?.item;
          if (last && item === undefined) return;
          const url = typeof item === "string" ? item : item?.["@id"];
          if (typeof url !== "string" || !isPublicUrl(url)) issues.push(`breadcrumb outside public URLs: ${url}`);
          if (seen.has(url)) issues.push(`repeated breadcrumb: ${url}`);
          seen.add(url);
          if (last && url !== canonical) issues.push("last breadcrumb differs from canonical");
        });
      }
    }
    // Never advertise ratings of our own business on our own pages.
    if (names.some(name => ["Organization", "LocalBusiness", "ProfessionalService"].includes(name)) &&
        ("aggregateRating" in node || "review" in node)) issues.push("self-serving organization review markup");
    for (const [key, child] of Object.entries(node)) inspect(child, key === "@graph");
  }
  for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
    let data;
    try {
      data = JSON.parse(script.textContent);
    } catch {
      issues.push("invalid JSON-LD");
      continue;
    }
    inspect(data);
  }
  return { issues, types };
}
