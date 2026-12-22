import { parse } from 'parse5';
import type { DefaultTreeAdapterMap } from 'parse5';
import { validateJsonLd } from './json-ld.js';
import { webUrl } from './url.js';

type Node = DefaultTreeAdapterMap['node'];
type Element = DefaultTreeAdapterMap['element'];

export interface AuditFinding {
  code: string;
  severity: 'error' | 'warning';
  message: string;
}

export interface AuditOptions {
  /** Include title and meta elements streamed into the body by Next.js. */
  allowStreamedMetadata?: boolean;
}

export interface AuditReport {
  passed: boolean;
  findings: AuditFinding[];
}

function elements(root: Node): Element[] {
  const result: Element[] = [];
  const stack: Node[] = [root];
  while (stack.length) {
    const node = stack.pop()!;
    if ('tagName' in node) result.push(node);
    if ('childNodes' in node) {
      for (let i = node.childNodes.length - 1; i >= 0; i--) stack.push(node.childNodes[i]!);
    }
  }
  return result;
}

function attr(element: Element, name: string): string | undefined {
  return element.attrs.find((attribute) => attribute.name === name)?.value;
}

function directText(element: Element): string {
  return element.childNodes.map((child) => 'value' in child ? child.value : '').join('');
}

export function auditHtml(html: string, options: AuditOptions = {}): AuditReport {
  const findings: AuditFinding[] = [];
  function add(code: string, severity: AuditFinding['severity'], message: string) {
    findings.push({ code, severity, message });
  }

  const nodes = elements(parse(html)).filter((node) => node.namespaceURI === 'http://www.w3.org/1999/xhtml');
  const head = nodes.find((node) => node.tagName === 'head');
  const headNodes = head ? elements(head).filter((node) => node.namespaceURI === 'http://www.w3.org/1999/xhtml') : [];
  const metadataNodes = options.allowStreamedMetadata ? nodes : headNodes;
  const titles = metadataNodes.filter((node) => node.tagName === 'title');
  if (!titles.some((node) => directText(node).trim())) add('title-missing', 'error', 'Add a page title.');
  if (titles.length > 1) add('title-duplicate', 'warning', 'Keep one page title.');

  const meta = metadataNodes.filter((node) => node.tagName === 'meta' && attr(node, 'itemprop') === undefined);
  function metaTags(attribute: 'name' | 'property', value: string) {
    return meta.filter((node) => attr(node, attribute)?.trim().toLowerCase() === value);
  }
  function hasContent(attribute: 'name' | 'property', value: string) {
    return metaTags(attribute, value).some((node) => attr(node, 'content')?.trim());
  }
  if (!hasContent('name', 'description')) add('description-missing', 'warning', 'Add a meta description.');
  if (metaTags('name', 'description').length > 1) {
    add('description-duplicate', 'warning', 'Keep one meta description.');
  }

  function isCanonical(node: Element) {
    return node.tagName === 'link' && attr(node, 'rel')?.toLowerCase().split(/\s+/).includes('canonical');
  }
  const canonical = headNodes.filter(isCanonical);
  if (!canonical.length) {
    if (nodes.some(isCanonical)) add('canonical-outside-head', 'warning', 'Place the canonical URL in the document head.');
    else add('canonical-missing', 'warning', 'Add an absolute canonical URL.');
  }
  if (canonical.length > 1) add('canonical-duplicate', 'error', 'Keep one canonical URL.');
  for (const link of canonical) {
    const href = attr(link, 'href')?.trim() ?? '';
    try {
      webUrl(href);
      if (href.includes('#')) throw new TypeError('Unexpected fragment');
    } catch {
      add('canonical-invalid', 'error', 'Use an absolute HTTP(S) canonical URL without a fragment.');
    }
  }

  function excludesIndexing(node: Element) {
    return attr(node, 'content')?.toLowerCase().split(',').some((directive) => {
      const tokens = directive.trim().split(/\s+/);
      const parameter = tokens.findIndex((token) => token.includes(':'));
      return tokens.slice(0, parameter === -1 ? undefined : parameter)
        .some((token) => token === 'noindex' || token === 'none');
    });
  }
  if (metaTags('name', 'robots').some(excludesIndexing)) {
    add('noindex', 'warning', 'The robots meta tag requests that crawlers exclude this page from indexing.');
  }
  for (const crawler of ['googlebot', 'bingbot']) {
    if (metaTags('name', crawler).some(excludesIndexing)) {
      add('crawler-noindex', 'warning', 'The ' + crawler + ' meta tag requests that this crawler exclude the page from indexing.');
    }
  }
  if (!nodes.some((node) => node.tagName === 'html' && attr(node, 'lang')?.trim())) {
    add('language-missing', 'warning', 'Declare the document language on the html element.');
  }
  if (!nodes.some((node) => node.tagName === 'h1')) add('h1-missing', 'warning', 'Add a primary heading.');
  const withoutAlt = nodes.filter((node) => node.tagName === 'img' && attr(node, 'alt') === undefined).length;
  if (withoutAlt) add('image-alt-missing', 'warning', 'Add alt attributes to ' + withoutAlt + ' image(s).');
  for (const property of ['og:title', 'og:description', 'og:image']) {
    if (!hasContent('property', property)) add('open-graph-missing', 'warning', 'Add ' + property + ' metadata.');
  }

  const scripts = nodes.filter((node) => node.tagName === 'script' &&
    attr(node, 'type')?.trim().toLowerCase() === 'application/ld+json');
  if (!scripts.length) add('json-ld-missing', 'warning', 'Consider adding structured data that describes the page.');
  for (const [index, script] of scripts.entries()) {
    let data: unknown;
    try {
      data = JSON.parse(directText(script));
    } catch {
      add('json-ld-syntax', 'error', 'JSON-LD block ' + (index + 1) + ' contains invalid JSON.');
      continue;
    }
    for (const issue of validateJsonLd(data)) {
      add('json-ld-shape', 'error', 'JSON-LD block ' + (index + 1) + ' at ' + issue.path + ' ' + issue.message + '.');
    }
  }
  return { passed: findings.every((finding) => finding.severity !== 'error'), findings };
}
