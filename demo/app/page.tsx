import type { Metadata } from 'next';
import { createMetadata, serializeJsonLd } from 'nextsearch-toolkit';
import { demoPath, demoUrl, description, repository, siteUrl, title } from '../site';

export const metadata: Metadata = createMetadata({
  siteUrl, path: siteUrl, title, description,
  image: { url: demoUrl('/social.png'), alt: 'NextSearch Toolkit' },
});

const data = serializeJsonLd({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: title,
  url: siteUrl,
  description,
});

const files = [
  { name: 'sitemap.xml', purpose: 'Lists canonical URLs for crawlers.' },
  { name: 'robots.txt', purpose: 'Publishes crawl rules and the sitemap URL.' },
  { name: 'llms.txt', purpose: 'Curates links for tools that support the proposal.' },
];

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: data }} />
      <header className="frame masthead">
        <a className="wordmark" href={demoPath('/')}>NextSearch</a>
        <a className="source" href={repository}>GitHub repository ↗</a>
      </header>
      <main className="frame">
        <section className="hero">
          <div>
            <p className="eyebrow">Open-source toolkit for Next.js</p>
            <h1>Make your site easier to discover.</h1>
            <p className="intro">{description}</p>
            <a className="button" href={repository + '#readme'}>Read the documentation ↗</a>
          </div>
          <div className="terminal">
            <div className="terminal-bar">Terminal</div>
            <pre>{'$ nextsearch audit page.html --strict\nNo findings.'}</pre>
            <p>Example audit output for a page that passes all checks.</p>
          </div>
        </section>
        <section aria-labelledby="outputs">
          <h2 id="outputs">Live crawler files</h2>
          <div className="cards">
            {files.map((file) => (
              <a key={file.name} className="card" href={demoPath('/' + file.name)}>
                <span>{file.name} <span aria-hidden="true">↗</span></span>
                <p>{file.purpose}</p>
              </a>
            ))}
          </div>
        </section>
      </main>
      <footer className="frame">NextSearch Toolkit · <a href={repository + '/blob/main/LICENSE'}>MIT license</a></footer>
    </>
  );
}
