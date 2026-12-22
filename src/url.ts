export function webUrl(value: string, base?: URL): URL {
  const message = 'Expected an HTTP(S) URL without credentials';
  if (typeof value !== 'string' || !value || value.trim() !== value ||
      /[\u0000-\u001f\u007f\\]/u.test(value)) {
    throw new TypeError(message);
  }
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(value);
  if ((hasScheme || !base) && !/^https?:\/\/[^/?#]/i.test(value)) {
    throw new TypeError(message);
  }
  let url: URL;
  try {
    url = new URL(value, base);
  } catch {
    throw new TypeError(message);
  }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw new TypeError(message);
  }
  return url;
}

export function pageUrl(value: string, base?: URL): URL {
  const url = webUrl(value, base);
  url.hash = '';
  return url;
}
