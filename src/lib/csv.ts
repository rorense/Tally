/**
 * Escapes one CSV field. Text starting with `=`, `+`, `-` or `@` would run as a
 * formula when opened, so it gets a leading apostrophe, which Excel shows in the
 * cell. Numbers are left alone so a negative amount stays numeric. The .xlsx
 * export writes inline strings, which are never parsed as formulas.
 */
export function csvEscape(value: string | number): string {
  if (typeof value === 'number') return String(value);
  const guarded = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n]/.test(guarded) ? `"${guarded.replace(/"/g, '""')}"` : guarded;
}
