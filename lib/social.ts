/** Turn Instagram field (URL or @handle) into a safe https link */
export function instagramHref(raw: string | null | undefined): string | null {
  if (!raw?.trim()) return null;
  const s = raw.trim();
  if (s.startsWith('http://') || s.startsWith('https://')) return s;
  const handle = s.replace(/^@/, '');
  if (!handle) return null;
  return `https://www.instagram.com/${handle}/`;
}
