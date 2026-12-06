// An address typed into a link box: web and mail addresses only, with https:// added when
// no scheme was typed. Anything else with a scheme (javascript:, data:) is refused.
export function linkHref(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  if (/^(https?:|mailto:)/i.test(value)) return value;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return null;
  return `https://${value}`;
}
