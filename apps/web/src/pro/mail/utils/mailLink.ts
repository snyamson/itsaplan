// An address typed into a link box: web and mail addresses only, with https:// added when
// no scheme was typed. Anything else with a scheme (javascript:, data:) is refused.
export function linkHref(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  if (/^(https?:|mailto:)/i.test(value)) return value;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return null;
  return `https://${value}`;
}

// A picture is shown from its web address, so only secure web addresses are taken: no
// pictures held in the page itself (data:), and nothing with another scheme.
export function imageSrc(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  const href = /^https:\/\/./i.test(value)
    ? value
    : /^[a-z][a-z0-9+.-]*:/i.test(value)
      ? null
      : `https://${value}`;
  if (!href) return null;
  try {
    const url = new URL(href);
    return url.protocol === 'https:' && url.hostname ? href : null;
  } catch {
    return null;
  }
}
