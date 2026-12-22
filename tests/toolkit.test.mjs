import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import {
  createLlmsTxt, createMetadata, createRobotsTxt, createSitemap, serializeJsonLd, validateJsonLd,
} from 'nextsearch-toolkit';
import { auditHtml } from 'nextsearch-toolkit/audit';

const site = 'https://example.com';
const schema = { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Example' };

test('metadata resolves page URLs, translations and social artwork', () => {
  const metadata = createMetadata({
    siteUrl: site, path: '/guide?q=one#steps', title: 'Guide', description: 'A guide',
    image: { url: '/cover.png', alt: 'Cover' }, languages: { fr: '/fr' }, noIndex: true,
  });
  assert.equal(metadata.alternates.canonical, site + '/guide?q=one');
  assert.equal(metadata.alternates.languages.fr, site + '/fr');
  assert.deepEqual(metadata.robots, { index: false, follow: true });
  assert.equal(metadata.openGraph.url, metadata.alternates.canonical);
  assert.deepEqual(metadata.twitter.images, [{ url: site + '/cover.png', alt: 'Cover' }]);
  assert.equal(metadata.twitter.card, 'summary_large_image');
  assert.throws(() => createMetadata({ siteUrl: site, path: 'javascript:alert(1)' }), /HTTP/);
});

test('JSON-LD accepts inherited context and reports invalid node paths', () => {
  const graph = { '@context': schema['@context'], '@graph': [{ '@type': ['WebSite', 'Thing'] }] };
  assert.deepEqual(validateJsonLd([graph, schema]), []);
  assert.deepEqual(validateJsonLd({ ...graph, '@graph': [{}] }).map((issue) => issue.path), ['$.@graph[0].@type']);
  assert.equal(validateJsonLd([]).length, 1);
  graph['@graph'].push(graph);
  assert.match(validateJsonLd(graph)[0].message, /Circular/);
});

test('JSON-LD script serialization preserves data and escapes closing tags', () => {
  const payload = { ...schema, name: '</script><script>example</script>' };
  const text = serializeJsonLd(payload);
  assert.ok(!text.includes('<'));
  assert.deepEqual(JSON.parse(text), payload);
  assert.throws(() => serializeJsonLd({ ...schema, '@type': [] }), /@type/);
});

test('sitemap normalizes URLs, escapes XML and enforces origin and dates', () => {
  const result = createSitemap(site, [
    { url: '/?x=1&y=2#section', lastModified: '2024-02-29' },
    { url: '/about', lastModified: new Date('2024-03-01T00:00:00Z') },
  ]);
  assert.ok(result.includes('<loc>https://example.com/?x=1&amp;y=2</loc>'));
  assert.ok(result.includes('<lastmod>2024-02-29</lastmod>'));
  assert.ok(result.includes('<lastmod>2024-03-01T00:00:00.000Z</lastmod>'));
  assert.throws(() => createSitemap(site, [{ url: 'https://elsewhere.example/' }]), /origin/);
  assert.throws(() => createSitemap(site, [{ url: '/' }, { url: '/#same' }]), /Duplicate/);
  assert.throws(() => createSitemap(site, [{ url: '/', lastModified: '2023-02-29' }]), /date/);
  assert.throws(() => createSitemap(site, []), /50,000/);
});

test('robots.txt keeps groups distinct and rejects injected directives', () => {
  const result = createRobotsTxt([
    { userAgents: ['ExampleBot'], disallow: ['/private'] },
    { userAgents: ['*'] },
  ], [site + '/sitemap.xml']);
  assert.equal(result, 'User-agent: ExampleBot\nDisallow: /private\n\nUser-agent: *\nDisallow:\n\nSitemap: https://example.com/sitemap.xml\n');
  assert.throws(() => createRobotsTxt([{ userAgents: ['*'], allow: ['/\nDisallow: /'] }]), /Robots paths/);
  assert.throws(() => createRobotsTxt([{ userAgents: ['*\n'] }]), /user agent/);
});

test('llms.txt emits Markdown links with fragments and normalizes multiline labels', () => {
  const result = createLlmsTxt({
    title: 'Docs', summary: 'First\nsecond',
    sections: [{ title: 'Optional', links: [{ title: '[Guide]', url: site + '/guide#start' }] }],
  });
  assert.equal(result, '# Docs\n\n> First second\n\n## Optional\n\n- [\\[Guide\\]](<https://example.com/guide#start>)\n');
  assert.throws(() => createLlmsTxt({ title: '', sections: [] }), /title/);
});

const completeHtml = '<!doctype html><html lang="en"><head><title>Example</title>' +
  '<meta name="description" content="Description"><link rel="canonical" href="https://example.com/">' +
  '<meta property="og:title" content="Example"><meta property="og:description" content="Description">' +
  '<meta property="og:image" content="https://example.com/cover.png"></head><body><h1>Example</h1>' +
  '<img alt="" src="/decoration.png"><script type="application/ld+json">' +
  serializeJsonLd(schema) + '</script></body></html>';

test('audit parses actual HTML and ignores markup in comments and templates', () => {
  assert.deepEqual(auditHtml(completeHtml), { passed: true, findings: [] });
  const bad = auditHtml('<!-- <title>Hidden</title> --><head><link rel="canonical" href="/relative">' +
    '<meta name="ROBOTS" content="none"><script type="application/ld+json">{</script></head>' +
    '<body><template><h1>Hidden</h1></template><img src="/photo.jpg">');
  assert.equal(bad.passed, false);
  for (const code of ['title-missing', 'canonical-invalid', 'noindex', 'json-ld-syntax', 'h1-missing', 'image-alt-missing']) {
    assert.ok(bad.findings.some((finding) => finding.code === code), code);
  }
});

function cli(args, input = '') {
  const result = spawnSync(process.execPath, ['dist/cli.js', ...args], { input, encoding: 'utf8' });
  if (result.error) throw result.error;
  return result;
}

test('CLI audit distinguishes warning-only input, strict failure and malformed usage', () => {
  assert.equal(cli(['audit', '-', '--strict'], completeHtml).status, 0);
  const warningOnly = '<title>Example</title>';
  assert.equal(cli(['audit', '-'], warningOnly).status, 0);
  const strict = cli(['audit', '-', '--strict', '--json'], warningOnly);
  assert.equal(strict.status, 1);
  assert.equal(JSON.parse(strict.stdout).passed, false);
  assert.equal(cli(['audit', '-', '--typo']).status, 2);
});

test('CLI validates structured data and generates each crawler file', () => {
  assert.equal(cli(['validate', '-', '--json'], JSON.stringify(schema)).stdout.trim(), '[]');
  assert.equal(cli(['validate', '-'], '{}').status, 1);
  assert.equal(cli(['validate', '-'], '{').status, 2);
  assert.match(cli(['sitemap', '-'], JSON.stringify({ siteUrl: site, entries: [{ url: '/' }] })).stdout, /<urlset/);
  assert.match(cli(['robots', '-'], '{"groups":[{"userAgents":["*"]}]}').stdout, /Disallow:/);
  assert.equal(cli(['llms', '-'], '{"title":"Example","sections":[]}').stdout, '# Example\n');
});

test('metadata omits absent social fields and rejects blank text or ambiguous URLs', () => {
  const options = { siteUrl: site, title: 'Guide', description: 'A guide' };
  const metadata = createMetadata(options);
  assert.deepEqual(metadata.twitter, { card: 'summary', title: 'Guide', description: 'A guide' });
  assert.deepEqual(metadata.alternates, { canonical: site + '/' });
  assert.ok(!Object.hasOwn(metadata.openGraph, 'siteName'));
  assert.throws(() => createMetadata({ ...options, title: '  ' }), /nonempty title/);
  assert.throws(() => createMetadata({ ...options, path: 'https:guide' }), /HTTP/);
  assert.throws(() => createMetadata({ ...options, siteUrl: 'https://user:secret@example.com' }), /HTTP/);
  assert.throws(() => createMetadata({ ...options, path: '/foo\nbar' }), /HTTP/);
});

test('JSON-LD validates singleton graphs, node references, and context arrays', () => {
  const graph = {
    '@context': [null, 'https://schema.org', { name: 'https://schema.org/name' }],
    '@graph': { '@id': '#site' },
  };
  assert.deepEqual(validateJsonLd(graph), []);
  assert.deepEqual(JSON.parse(serializeJsonLd(graph)), graph);
  assert.deepEqual(validateJsonLd({ ...graph, '@graph': [] }), []);
  assert.deepEqual(validateJsonLd({ ...graph, '@graph': { '@id': 12 } }).map((issue) => issue.path),
    ['$.@graph.@id']);
  assert.deepEqual(validateJsonLd({ ...graph, '@context': 42 }).map((issue) => issue.path), ['$.@context']);
  assert.deepEqual(validateJsonLd({ ...graph, '@context': [graph['@context'][1], null] }).map((issue) => issue.path),
    ['$.@context']);
  assert.equal(validateJsonLd({ ...schema, '@type': Array(1) })[0].path, '$.@type');
});

test('arbitrarily nested structured data produces a controlled validation issue', () => {
  let graph = {};
  for (let i = 0; i < 300; i++) graph = { '@graph': graph };
  const data = { '@context': schema['@context'], ...graph };
  assert.match(validateJsonLd(data)[0].message, /nesting exceeds/);
  assert.throws(() => serializeJsonLd(data), /nesting exceeds/);
  const html = '<title>Example</title><script type="application/ld+json">' +
    JSON.stringify(data) + '</script>';
  assert.ok(auditHtml(html).findings.some((finding) => finding.code === 'json-ld-shape'));
});

test('discovery generators reject malformed data and enforce crawler limits', () => {
  assert.throws(() => createSitemap(site, { length: 1 }), /array/);
  assert.throws(() => createSitemap(site, [null]), /needs a URL/);
  assert.throws(() => createSitemap(site, [{ url: '/', lastModified: '2026-01-01T24:00:00Z' }]), /lastModified/);
  assert.throws(() => createSitemap(site, [{ url: '/', lastModified: new Date('+010000-01-01') }]), /four-digit/);
  assert.throws(() => createSitemap(site, [{ url: '/' + 'x'.repeat(2100) }]), /2,048/);
  assert.throws(() => createRobotsTxt([{ userAgents: ['*'], disallow: ['/' + 'é'.repeat(260_000)] }]), /500 KiB/);
  assert.throws(() => createRobotsTxt([{ userAgents: ['*'], allow: '/' }]), /paths must be an array/);
  assert.throws(() => createLlmsTxt({ title: 'Docs', sections: [{ title: 'Guide', links: 'docs' }] }), /links must be an array/);
  assert.throws(() => createLlmsTxt({ title: 'Docs', sections: [{
    title: 'Guide', links: [{ title: 'Guide', url: 'javascript:alert(1)' }],
  }] }), /HTTP/);
});

test('audit can include streamed Next.js metadata while requiring a canonical in head', () => {
  const html = '<html lang="en"><head></head><body><h1>Example</h1><title>Streamed</title>' +
    '<meta name="description" content="Streamed description">' +
    '<link rel="canonical" href="https://example.com/"><meta name="googlebot" content="NOINDEX, follow">';
  assert.ok(auditHtml(html).findings.some((finding) => finding.code === 'title-missing'));
  const report = auditHtml(html, { allowStreamedMetadata: true });
  assert.equal(report.passed, true);
  assert.ok(!report.findings.some((finding) => ['title-missing', 'description-missing'].includes(finding.code)));
  assert.ok(report.findings.some((finding) => finding.code === 'canonical-outside-head'));
  assert.ok(report.findings.some((finding) => finding.code === 'crawler-noindex'));
  assert.ok(!auditHtml('<title>Example</title><meta name="robots" content="unavailable_after: noindex">')
    .findings.some((finding) => finding.code === 'noindex'));
  for (const href of ['https:example.com', 'https:///example.com', site + '/#']) {
    assert.ok(auditHtml('<title>Example</title><link rel="canonical" href="' + href + '">')
      .findings.some((finding) => finding.code === 'canonical-invalid'));
  }
});

test('CLI supports command help, a UTF-8 BOM, streamed metadata and clean errors', () => {
  assert.match(cli(['audit', '--help']).stdout, /Usage/);
  assert.equal(cli(['validate', '-'], '\uFEFF' + JSON.stringify(schema)).status, 0);
  const streamed = cli(['audit', '-', '--streamed-metadata'], '<body><title>Streamed</title>');
  assert.equal(streamed.status, 0);
  const invalid = cli(['robots', '-'], '{"groups":"invalid"}');
  assert.equal(invalid.status, 2);
  assert.equal(invalid.stdout, '');
  assert.match(invalid.stderr, /groups must be an array/);
  assert.equal(cli(['sitemap', '-'], 'null').status, 2);
  const invalidJson = cli(['validate', '-'], 'fixture text');
  assert.equal(invalidJson.status, 2);
  assert.equal(invalidJson.stderr.trim(), 'Input contains invalid JSON');
});
