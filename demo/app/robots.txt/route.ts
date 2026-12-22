import { createRobotsTxt } from 'nextsearch-toolkit';
import { siteUrl } from '../../site';

export const dynamic = 'force-static';

export function GET() {
  const sitemap = new URL('/sitemap.xml', siteUrl).href;
  return new Response(createRobotsTxt([{ userAgents: ['*'], allow: ['/'] }], [sitemap]), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
