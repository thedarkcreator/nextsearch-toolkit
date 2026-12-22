import { pageUrl, webUrl } from './url.js';

export interface SitemapEntry {
  url: string;
  lastModified?: string | Date;
}

function xml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

function lastModified(value: string | Date): string {
  if (value instanceof Date) return value.toISOString();
  if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value)) {
    throw new TypeError('lastModified must be YYYY-MM-DD or a timestamp with an explicit time zone');
  }
  const day = value.slice(0, 10);
  if (new Date(day).toISOString().slice(0, 10) !== day) throw new TypeError('Invalid lastModified date');
  return value.length === 10 ? day : new Date(value).toISOString();
}

export function createSitemap(siteUrl: string, entries: readonly SitemapEntry[]): string {
  const base = pageUrl(siteUrl);
  if (entries.length === 0 || entries.length > 50_000) {
    throw new RangeError('A sitemap must contain between 1 and 50,000 entries');
  }
  const seen = new Set<string>();
  const rows = entries.map((entry) => {
    const url = pageUrl(entry.url, base);
    if (url.origin !== base.origin) throw new TypeError('Sitemap URLs must share the site origin');
    if (url.href.length >= 2048) throw new RangeError('Sitemap URLs must be shorter than 2,048 characters');
    if (seen.has(url.href)) throw new TypeError('Duplicate sitemap URL: ' + url.href);
    seen.add(url.href);
    const modified = entry.lastModified === undefined ? '' : '<lastmod>' + lastModified(entry.lastModified) + '</lastmod>';
    return '  <url><loc>' + xml(url.href) + '</loc>' + modified + '</url>';
  });
  const result = ['<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...rows, '</urlset>', ''].join('\n');
  if (new TextEncoder().encode(result).length > 52_428_800) throw new RangeError('Sitemap exceeds 50 MiB');
  return result;
}

export interface RobotsGroup {
  userAgents: readonly string[];
  allow?: readonly string[];
  disallow?: readonly string[];
}

function robotsPath(path: string): string {
  if (path !== '' && (!path.startsWith('/') || /[\s#\u0000-\u001f\u007f]/u.test(path))) {
    throw new TypeError('Robots paths must be empty or begin with / and contain no whitespace or #');
  }
  return path;
}

export function createRobotsTxt(groups: readonly RobotsGroup[], sitemaps: readonly string[] = []): string {
  const blocks = groups.map((group) => {
    if (!group.userAgents.length) throw new TypeError('Each robots group needs a user agent');
    const directives = group.userAgents.map((agent) => {
      if (!/^(?:\*|[a-zA-Z_-]+)$/.test(agent)) throw new TypeError('Invalid robots user agent');
      return 'User-agent: ' + agent;
    });
    directives.push(...(group.allow ?? []).map((path) => 'Allow: ' + robotsPath(path)));
    directives.push(...(group.disallow ?? []).map((path) => 'Disallow: ' + robotsPath(path)));
    if (!group.allow?.length && !group.disallow?.length) directives.push('Disallow:');
    return directives.join('\n');
  });
  if (sitemaps.length) blocks.push(sitemaps.map((url) => 'Sitemap: ' + pageUrl(url).href).join('\n'));
  return blocks.length ? blocks.join('\n\n') + '\n' : '';
}

export interface LlmsOptions {
  title: string;
  summary?: string;
  sections: readonly {
    title: string;
    links: readonly { title: string; url: string; description?: string }[];
  }[];
}

function markdown(value: string): string {
  return value.replace(/\s+/gu, ' ').trim().replace(/[\\<>&*_[\]\x60#!|~]/g, '\\$&');
}

export function createLlmsTxt(options: LlmsOptions): string {
  if (!options.title.trim()) throw new TypeError('llms.txt requires a title');
  const blocks = ['# ' + markdown(options.title)];
  if (options.summary?.trim()) blocks.push('> ' + markdown(options.summary));
  for (const section of options.sections) {
    if (!section.title.trim()) throw new TypeError('llms.txt section titles cannot be blank');
    const links = section.links.map((link) => {
      if (!link.title.trim()) throw new TypeError('llms.txt link titles cannot be blank');
      const destination = webUrl(link.url).href.replace(/[<>\\]/g, (char) => encodeURIComponent(char));
      return '- [' + markdown(link.title) + '](<' + destination + '>)' +
        (link.description?.trim() ? ': ' + markdown(link.description) : '');
    });
    blocks.push(['## ' + markdown(section.title), '', ...links].join('\n').trimEnd());
  }
  return blocks.join('\n\n') + '\n';
}
