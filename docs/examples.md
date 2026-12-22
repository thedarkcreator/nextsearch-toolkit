# Usage examples

## Add JSON-LD to a page

Use the toolkit serializer to escape script-breaking characters before passing the result to React.

~~~tsx
import { serializeJsonLd } from 'nextsearch-toolkit';

const data = serializeJsonLd({
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  name: 'Seed starting guide',
  url: 'https://example.com/guides/seeds',
});

export default function Guide() {
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: data }} />
      <h1>Seed starting guide</h1>
    </main>
  );
}
~~~

## Serve a sitemap from Next.js

~~~ts
// app/sitemap.xml/route.ts
import { createSitemap } from 'nextsearch-toolkit';

export const dynamic = 'force-static';

export function GET() {
  const siteUrl = process.env.SITE_URL ?? 'http://localhost:3000';
  const sitemap = createSitemap(siteUrl, [{ url: '/' }, { url: '/guides/seeds' }]);
  return new Response(sitemap, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}
~~~

The demo shows working handlers for [robots.txt](../demo/app/robots.txt/route.ts) and [llms.txt](../demo/app/llms.txt/route.ts). The demo also supports deployment below a project path.

## Generate a crawler file from JSON

~~~sh
printf '%s\n' '{"siteUrl":"https://example.com","entries":[{"url":"/guides/seeds","lastModified":"2026-01-01"}]}' |
  npx nextsearch sitemap - > sitemap.xml
~~~

## Audit HTML in code

~~~ts
import { readFile } from 'node:fs/promises';
import { auditHtml } from 'nextsearch-toolkit/audit';

const html = await readFile('page.html', 'utf8');
const report = auditHtml(html, { allowStreamedMetadata: true });
if (!report.passed) process.exitCode = 1;
console.log(report.findings);
~~~

Use streamed metadata support for Next.js pages that place titles and meta tags in the response body. The audit still expects a canonical link in the head.
