import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { auditHtml } from 'nextsearch-toolkit/audit';

const output = new URL('../demo/out/', import.meta.url);

function file(path) {
  return readFile(new URL(path, output), 'utf8');
}

test('static demo references its public project path', async () => {
  const site = new URL(process.env.SITE_URL ?? 'http://localhost:3000');
  const basePath = site.pathname.replace(/\/+$/, '');
  const home = site.origin + basePath + '/';
  const html = await file('index.html');
  assert.deepEqual(auditHtml(html), { passed: true, findings: [] });
  assert.ok(html.includes('rel="canonical" href="' + home + '"'));
  assert.ok(html.includes('content="' + home + 'social.png"'));

  for (const path of ['sitemap.xml', 'robots.txt', 'llms.txt']) {
    assert.ok(html.includes('href="' + basePath + '/' + path + '"'), path);
  }
  const style = html.match(/href="([^"]+\.css)"/)?.[1];
  assert.ok(style?.startsWith(basePath + '/_next/'));
  assert.ok((await file(style.slice(basePath.length + 1))).length > 0);

  assert.ok((await file('sitemap.xml')).includes('<loc>' + home + '</loc>'));
  assert.ok((await file('robots.txt')).includes('Sitemap: ' + home + 'sitemap.xml'));
  assert.ok((await file('llms.txt')).includes(home));
  const image = await readFile(new URL('social.png', output));
  assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
});
