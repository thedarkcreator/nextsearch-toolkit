export function webUrl(value: string, base?: URL): URL {
  const url = new URL(value, base);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw new TypeError('Expected an HTTP(S) URL without credentials');
  }
  return url;
}

export function pageUrl(value: string, base?: URL): URL {
  const url = webUrl(value, base);
  url.hash = '';
  return url;
}
