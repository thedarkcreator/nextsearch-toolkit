import { createSitemap } from 'nextsearch-toolkit';
import { siteUrl } from '../../site';

export const dynamic = 'force-static';

export function GET() {
  return new Response(createSitemap(siteUrl, [{ url: siteUrl }]), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}
