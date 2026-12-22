import { pageUrl, webUrl } from './url.js';

export interface MetadataOptions {
  siteUrl: string;
  path?: string;
  title: string;
  description: string;
  siteName?: string;
  image?: { url: string; alt?: string };
  languages?: Record<string, string>;
  noIndex?: boolean;
  noFollow?: boolean;
}

export function createMetadata(options: MetadataOptions) {
  const metadataBase = webUrl(options.siteUrl);
  const canonical = pageUrl(options.path ?? '/', metadataBase).href;
  const { title, description, siteName } = options;
  const images = options.image
    ? [{ url: webUrl(options.image.url, metadataBase).href, alt: options.image.alt }]
    : undefined;
  const languages = options.languages && Object.fromEntries(
    Object.entries(options.languages).map(([language, path]) => [language, pageUrl(path, metadataBase).href]),
  );
  return {
    metadataBase,
    title,
    description,
    alternates: { canonical, languages },
    robots: { index: !options.noIndex, follow: !options.noFollow },
    openGraph: { type: 'website' as const, title, description, url: canonical, siteName, images },
    twitter: {
      card: images ? 'summary_large_image' as const : 'summary' as const,
      title,
      description,
      images,
    },
  };
}
