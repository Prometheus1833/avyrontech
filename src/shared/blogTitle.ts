/** Editors can supply an already branded SEO title in the published article. */
export function blogPageTitle(title: string): string {
  return /(?:^|\s[|–—-]\s*)avyron\s*$/i.test(title) ? title.trim() : `${title.trim()} | Avyron`;
}
