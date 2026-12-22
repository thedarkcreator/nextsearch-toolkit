# Quick start

Use Node.js 22 or newer and a Next.js App Router project. The toolkit is ESM. The included demo is tested with Next.js 16.

## 1. Install

Install the package once the [npm registry listing](https://www.npmjs.com/package/nextsearch-toolkit) is available.

~~~sh
npm install nextsearch-toolkit
~~~

For a checkout-based installation, follow the [tarball instructions](../README.md#install).

## 2. Add metadata to a page

Set the production site URL in your deployment environment. For local development, this example falls back to localhost.

~~~tsx
// app/page.tsx
import type { Metadata } from 'next';
import { createMetadata } from 'nextsearch-toolkit';

export const metadata: Metadata = createMetadata({
  siteUrl: process.env.SITE_URL ?? 'http://localhost:3000',
  title: 'Acme Field Guide',
  description: 'Practical guides for maintaining your garden.',
});

export default function Home() {
  return <main><h1>Acme Field Guide</h1></main>;
}
~~~

For a site served under a path such as `/garden/`, use a corresponding canonical `path` or absolute page URL. A leading slash resolves from the origin.

## 3. Audit the rendered page

Start your Next.js app, then run:

~~~sh
curl --fail --silent --show-error http://localhost:3000/ -o page.html
npx nextsearch audit page.html
~~~

The example has no social image or JSON-LD, so the audit may report warnings. Use `--strict` in CI when your project expects every check to pass. Use `--json` for machine-readable findings.

See [usage examples](examples.md) for crawler files and structured data.
