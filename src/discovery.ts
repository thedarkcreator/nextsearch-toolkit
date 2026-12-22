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
  if (value instanceof Date) {
    const timestamp = value.toISOString();
    if (timestamp.length !== 24) throw new RangeError('lastModified must use a four-digit year');
    return timestamp;
  }
  if (typeof value !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}(?:T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value)) {
    throw new TypeError('lastModified must be YYYY-MM-DD or a timestamp with an explicit time zone');
  }
  const day = value.slice(0, 10);
  if (new Date(day).toISOString().slice(0, 10) !== day) throw new TypeError('Invalid lastModified date');
  return value.length === 10 ? day : lastModified(new Date(value));
}

export function createSitemap(siteUrl: string, entries: readonly SitemapEntry[]): string {
  const base = pageUrl(siteUrl);
  if (!Array.isArray(entries)) throw new TypeError('Sitemap entries must be an array');
  if (entries.length === 0 || entries.length > 50_000) {
    throw new RangeError('A sitemap must contain between 1 and 50,000 entries');
  }
  const seen = new Set<string>();
  const header = '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
  const footer = '</urlset>\n';
  const rows = [header];
  const encoder = new TextEncoder();
  let bytes = encoder.encode(header + footer).length;
  for (const entry of entries) {
    if (!entry || typeof entry.url !== 'string') throw new TypeError('Each sitemap entry needs a URL');
    const url = pageUrl(entry.url, base);
    if (url.origin !== base.origin) throw new TypeError('Sitemap URLs must share the site origin');
    if (url.href.length >= 2048) throw new RangeError('Sitemap URLs must be shorter than 2,048 characters');
    if (seen.has(url.href)) throw new TypeError('Duplicate sitemap URL');
    seen.add(url.href);
    const modified = entry.lastModified === undefined ? '' : '<lastmod>' + lastModified(entry.lastModified) + '</lastmod>';
    const row = '  <url><loc>' + xml(url.href) + '</loc>' + modified + '</url>\n';
    bytes += encoder.encode(row).length;
    if (bytes > 52_428_800) throw new RangeError('Sitemap exceeds 50 MiB');
    rows.push(row);
  }
  return rows.concat(footer).join('');
}

export interface RobotsGroup {
  userAgents: readonly string[];
  allow?: readonly string[];
  disallow?: readonly string[];
}

function robotsPath(path: string): string {
  if (typeof path !== 'string') throw new TypeError('Robots paths must be strings');
  if (path !== '' && (!path.startsWith('/') || /[\s#\u0000-\u001f\u007f]/u.test(path))) {
    throw new TypeError('Robots paths must be empty or begin with / and contain no whitespace or #');
  }
  return path;
}

export function createRobotsTxt(groups: readonly RobotsGroup[], sitemaps: readonly string[] = []): string {
  if (!Array.isArray(groups)) throw new TypeError('Robots groups must be an array');
  if (!Array.isArray(sitemaps)) throw new TypeError('Robots sitemaps must be an array');
  const blocks = Array.from(groups, (group: RobotsGroup) => {
    if (!group || !Array.isArray(group.userAgents) || !group.userAgents.length) {
      throw new TypeError('Each robots group needs a nonempty array of user agents');
    }
    const directives = Array.from(group.userAgents, (agent) => {
      if (typeof agent !== 'string' || !/^(?:\*|[a-zA-Z_-]+)$/.test(agent)) {
        throw new TypeError('Invalid robots user agent');
      }
      return 'User-agent: ' + agent;
    });
    for (const [name, paths] of [['Allow', group.allow], ['Disallow', group.disallow]] as const) {
      if (paths === undefined) continue;
      if (!Array.isArray(paths)) throw new TypeError(name + ' paths must be an array');
      for (const path of paths) directives.push((name + ': ' + robotsPath(path)).trimEnd());
    }
    if (directives.length === group.userAgents.length) directives.push('Disallow:');
    return directives.join('\n');
  });
  if (sitemaps.length) blocks.push(Array.from(sitemaps, (url) => 'Sitemap: ' + pageUrl(url).href).join('\n'));
  const result = blocks.length ? blocks.join('\n\n') + '\n' : '';
  if (new TextEncoder().encode(result).length > 500 * 1024) throw new RangeError('robots.txt exceeds 500 KiB');
  return result;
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
  if (typeof options?.title !== 'string' || !options.title.trim()) throw new TypeError('llms.txt requires a title');
  if (!Array.isArray(options.sections)) throw new TypeError('llms.txt sections must be an array');
  if (options.summary !== undefined && typeof options.summary !== 'string') {
    throw new TypeError('llms.txt summary must be a string');
  }
  const blocks = ['# ' + markdown(options.title)];
  if (options.summary?.trim()) blocks.push('> ' + markdown(options.summary));
  for (const section of options.sections) {
    if (typeof section?.title !== 'string' || !section.title.trim()) {
      throw new TypeError('llms.txt section titles cannot be blank');
    }
    if (!Array.isArray(section.links)) throw new TypeError('llms.txt section links must be an array');
    const links = Array.from(section.links, (link: LlmsOptions['sections'][number]['links'][number]) => {
      if (typeof link?.title !== 'string' || !link.title.trim()) {
        throw new TypeError('llms.txt link titles cannot be blank');
      }
      if (link.description !== undefined && typeof link.description !== 'string') {
        throw new TypeError('llms.txt link descriptions must be strings');
      }
      const destination = webUrl(link.url).href.replace(/[<>\\]/g, (char) => encodeURIComponent(char));
      return '- [' + markdown(link.title) + '](<' + destination + '>)' +
        (link.description?.trim() ? ': ' + markdown(link.description) : '');
    });
    blocks.push(['## ' + markdown(section.title), '', ...links].join('\n').trimEnd());
  }
  return blocks.join('\n\n') + '\n';
}
