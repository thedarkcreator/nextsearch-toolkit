const site = new URL(process.env.SITE_URL ?? 'http://localhost:3000');
const basePath = site.pathname.replace(/\/+$/, '');

export function demoPath(path: string): string {
  return basePath + path;
}

export function demoUrl(path: string): string {
  return new URL(demoPath(path), site.origin).href;
}

export const siteUrl = demoUrl('/');
export const title = 'NextSearch Toolkit';
export const description = 'Generate metadata, structured data and crawler files for Next.js. Audit rendered HTML in CI.';
export const repository = 'https://github.com/thedarkcreator/nextsearch-toolkit';
