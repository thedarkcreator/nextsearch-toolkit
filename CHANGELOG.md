# Changelog

## v1.0.0 — Pending release approval

The first stable release of NextSearch Toolkit provides TypeScript utilities and an offline CLI for search and content discovery in Next.js projects.

- Generate canonical URLs, language alternates, indexing directives, and Open Graph and Twitter metadata.
- Validate the shape of web JSON-LD documents and serialize them for embedding in HTML script elements. The validator handles graph objects, graph arrays, context arrays, and identifier references.
- Generate sitemap XML, robots.txt, and llms.txt from application data or JSON configuration. The sitemap and robots generators check crawler file size limits.
- Audit rendered pages through the library or CLI. Strict mode fails on warnings, JSON output supports automation, and an option includes metadata streamed by the Next.js App Router.
- Use the Next.js 16 demo to see the metadata and discovery files in a production build.

The package uses ESM and requires Node.js 22 or newer. JSON-LD validation covers document shape and runs offline. Audit results reflect the supplied HTML and do not include HTTP headers, JavaScript execution, or crawler indexing decisions.
