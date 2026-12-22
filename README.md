# NextSearch Toolkit

[![CI](https://github.com/thedarkcreator/nextsearch-toolkit/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/thedarkcreator/nextsearch-toolkit/actions/workflows/ci.yml)
[![npm registry](https://img.shields.io/npm/v/nextsearch-toolkit)](https://www.npmjs.com/package/nextsearch-toolkit)
[![MIT license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Documentation](https://img.shields.io/badge/docs-quick--start-blue)](docs/quick-start.md)

TypeScript utilities for search engine optimization (SEO), answer engine optimization (AEO), and generative engine optimization (GEO) in Next.js. Generate metadata and discovery files from application data, add JSON-LD to pages, and check rendered HTML in CI.

Requires Node.js 22 or newer. The toolkit is ESM and the core helpers have no Next.js or React dependency. The included demo verifies compatibility with the Next.js 16 App Router. Import the library using ESM.

## Start here

Try the [live Next.js demo](https://nextsearch-toolkit-demo.sinceremole4.chatgpt.site/), which serves the generated sitemap, robots.txt, and llms.txt files. For the tagged source and release notes, see [v1.0.0 on GitHub](https://github.com/thedarkcreator/nextsearch-toolkit/releases/tag/v1.0.0).

- [Quick start](docs/quick-start.md)
- [Usage examples](docs/examples.md)
- [Troubleshooting](docs/troubleshooting.md)
- [Project roadmap](docs/roadmap.md)

## Install

When the npm badge shows a version, install the registry package:

```sh
npm install nextsearch-toolkit
```

You can also build and install a tarball from the checkout:

```sh
npm ci
npm pack
npm install /absolute/path/to/nextsearch-toolkit-1.0.0.tgz
```

## Metadata and structured data

```tsx
import type { Metadata } from 'next';
import { createMetadata, serializeJsonLd } from 'nextsearch-toolkit';

export const metadata: Metadata = createMetadata({
  siteUrl: 'https://example.com',
  path: '/guide',
  title: 'Guide',
  description: 'Learn how to configure this project.',
  image: { url: '/guide.png', alt: 'Guide cover' },
  languages: { fr: '/fr/guide' },
});

const structuredData = serializeJsonLd({
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  name: 'Guide',
  url: 'https://example.com/guide',
});

export default function Page() {
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredData }} />
      <h1>Guide</h1>
    </main>
  );
}
```

`createMetadata` returns canonical and language alternates, Open Graph and Twitter metadata, and robots directives. Supply `noIndex` or `noFollow` where appropriate. URL values resolve using standard URL semantics. Use a leading slash for paths relative to the site origin.

`validateJsonLd(value)` returns an array of issues with paths and messages. It checks top-level nodes and nodes in `@graph`, including context shape, type declarations, and identifier references. Graph nesting is limited to 128 levels. It does not implement full JSON-LD expansion, retrieve remote contexts, validate Schema.org properties or arbitrary nested values, or check eligibility for rich results. `serializeJsonLd` checks the serialized shape and escapes `<` for safe embedding in HTML script text.

## Discovery files

Use Route Handlers such as `app/sitemap.xml/route.ts`, `app/robots.txt/route.ts`, and `app/llms.txt/route.ts`. The [demo](demo/app) includes all three.

| Function | Input | Output |
| --- | --- | --- |
| `createSitemap(siteUrl, entries)` | Page URLs with optional `lastModified` values | XML with same-origin URLs. Serve as `application/xml`. |
| `createRobotsTxt(groups, sitemaps?)` | User-agent groups with optional path rules and absolute sitemap URLs | Robots directives. Serve as `text/plain`. |
| `createLlmsTxt(options)` | A title, optional summary, and named sections of links | Markdown in the proposed llms.txt format. Serve as `text/plain`. |

Sitemaps require unique URLs and are limited to 50,000 entries and 50 MiB. For larger sites, split entries across files and publish a sitemap index. Robots rules communicate crawl preferences. The generator enforces a 500 KiB UTF-8 limit for Google compatibility. Rules preserve input order and support crawler path patterns such as `/*.pdf$`. Access control requires authentication or other server-side enforcement. The llms.txt proposal has limited adoption. Publishing it does not guarantee crawling, citations, ranking, or model inclusion.

## Auditing and CLI

```sh
curl --fail --silent --show-error https://example.com/ > page.html
npx nextsearch audit page.html --strict --json
npx nextsearch validate structured-data.json
npx nextsearch sitemap sitemap.config.json > sitemap.xml
npx nextsearch robots robots.config.json > robots.txt
npx nextsearch llms llms.config.json > llms.txt
```

The generators accept the following JSON inputs:

```text
sitemap  {"siteUrl":"https://example.com","entries":[{"url":"/","lastModified":"2026-01-01"}]}
robots   {"groups":[{"userAgents":["*"],"allow":["/"]}],"sitemaps":["https://example.com/sitemap.xml"]}
llms     {"title":"Example","sections":[{"title":"Docs","links":[{"title":"Guide","url":"https://example.com/guide"}]}]}
```

Pass `-` for stdin. The CLI accepts up to 128 MiB of UTF-8 input with an optional byte-order mark. Audit and validate support `--json`. Exit codes are `0` for success, `1` for findings that fail the command, and `2` for invalid usage, unreadable input, or malformed input JSON. Audit warnings fail the command only with `--strict`.

For HTML captured from a Next.js App Router page that streams metadata into the body, pass `--streamed-metadata`. The audit then includes streamed title and meta elements while still checking for a canonical link in the document head.

For programmatic use, pass `{ allowStreamedMetadata: true }` as the second argument to opt into the same behavior. Import `auditHtml` from `nextsearch-toolkit/audit`. It checks rendered HTML for titles, descriptions, canonicals, indexing directives, language, headings, image alt attributes, Open Graph metadata, and JSON-LD. It does not execute JavaScript, crawl links, or inspect response headers.

## Demo and development

```sh
npm ci
npm test
npm run demo:dev
npm run demo:build
npm run test:demo
npm pack --dry-run
```

Open the local demo at `http://localhost:3000`. Set `SITE_URL` to the public deployment URL before building so canonical URLs, social images, and discovery files use the right host and base path. Set `DEMO_STATIC_EXPORT=1` to export the demo to `demo/out`. The [GitHub Pages workflow](.github/workflows/pages.yml) deploys that export when Pages is enabled.

See [CHANGELOG.md](CHANGELOG.md) for release notes. See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidance and [SECURITY.md](SECURITY.md) for private vulnerability reporting. Licensed under the [MIT license](LICENSE).
