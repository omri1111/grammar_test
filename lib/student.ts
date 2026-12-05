export function sanitizeStudentName(raw?: string | null): string {
  if (!raw) return '';
  return raw
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);
}

/**
 * Normalizes any Unicode student name into a stable case-insensitive lookup key
 * so per-student history works reliably for Latin, Hebrew, Russian, Arabic, CJK, etc.
 */
export function normalizeStudentKey(raw?: string | null): string {
  const clean = sanitizeStudentName(raw).toLowerCase();
  if (!clean) return '';
  return clean
    .normalize('NFKC')
    .replace(/\s+/g, '_')
    .slice(0, 64);
}
