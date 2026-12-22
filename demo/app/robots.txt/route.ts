import { createRobotsTxt } from 'nextsearch-toolkit';
import { demoPath, demoUrl } from '../../site';

export const dynamic = 'force-static';

export function GET() {
  const sitemap = demoUrl('/sitemap.xml');
  return new Response(createRobotsTxt([{ userAgents: ['*'], allow: [demoPath('/')] }], [sitemap]), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
