import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { auditHtml } from 'nextsearch-toolkit/audit';

const require = createRequire(new URL('../demo/package.json', import.meta.url));

test('production demo serves auditable HTML and discovery files', { timeout: 30_000 }, async (t) => {
  const server = spawn(process.execPath, [
    require.resolve('next/dist/bin/next'), 'start', '--hostname', '127.0.0.1', '--port', '0',
  ], { cwd: new URL('../demo/', import.meta.url), stdio: ['ignore', 'pipe', 'pipe'] });
  const exit = once(server, 'close');
  t.after(async () => {
    server.kill();
    await exit;
  });

  let output = '';
  const origin = await new Promise((resolve, reject) => {
    server.on('error', reject);
    server.stderr.on('data', (chunk) => { output += chunk; });
    server.on('close', (code) => reject(new Error('Demo exited with ' + code + '\n' + output)));
    server.stdout.on('data', (chunk) => {
      output += chunk;
      const url = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
      if (url && output.includes('Ready')) resolve(url);
    });
    t.signal.addEventListener('abort', () => reject(t.signal.reason), { once: true });
  });

  async function request(path, contentType) {
    const response = await fetch(origin + path, { signal: t.signal });
    assert.equal(response.status, 200, path);
    assert.ok(response.headers.get('content-type')?.startsWith(contentType), path);
    return response;
  }

  const home = await request('/', 'text/html');
  assert.deepEqual(auditHtml(await home.text()), { passed: true, findings: [] });
  assert.match(await (await request('/robots.txt', 'text/plain')).text(), /Sitemap: .*\/sitemap\.xml/);
  assert.match(await (await request('/llms.txt', 'text/plain')).text(), /^# NextSearch Toolkit/);
  assert.match(await (await request('/sitemap.xml', 'application/xml')).text(), /<loc>https?:\/\/[^<]+<\/loc>/);
  const image = await request('/social.png', 'image/png');
  assert.equal(new Uint8Array(await image.arrayBuffer())[0], 137);
});
