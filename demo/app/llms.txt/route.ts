import { createLlmsTxt } from 'nextsearch-toolkit';
import { description, repository, siteUrl, title } from '../../site';

export const dynamic = 'force-static';

export function GET() {
  return new Response(createLlmsTxt({
    title,
    summary: description,
    sections: [{
      title: 'Documentation',
      links: [
        { title: 'Toolkit demo', url: new URL('/', siteUrl).href },
        { title: 'README', url: repository + '#readme' },
      ],
    }],
  }), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
