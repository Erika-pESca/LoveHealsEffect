export function normalizeHashtag(raw: unknown): string {
  const cleaned = String(raw || "")
    .trim()
    .replace(/^#+/, "")
    .replace(/\s+/g, "")
    .replace(/[^\p{L}\p{N}_-]/gu, "")
    .toLowerCase();
  return cleaned ? `#${cleaned.slice(0, 32)}` : "";
}

export function extractHashtags(text?: string, explicitTags?: unknown[]): string[] {
  const set = new Set<string>();
  if (Array.isArray(explicitTags)) {
    for (const t of explicitTags) {
      const n = normalizeHashtag(t);
      if (n) set.add(n);
    }
  }
  const matches = String(text || "").match(/#[\p{L}\p{N}_-]+/gu) || [];
  for (const m of matches) {
    const n = normalizeHashtag(m);
    if (n) set.add(n);
  }
  return Array.from(set).slice(0, 10);
}
