#!/usr/bin/env node
import { createReadStream } from 'node:fs';
import { auditHtml } from './audit.js';
import { createLlmsTxt, createRobotsTxt, createSitemap, validateJsonLd } from './index.js';

const commands = ['audit', 'validate', 'sitemap', 'robots', 'llms'];
const help = [
  'Usage: nextsearch <command> <file> [options]',
  '',
  '  audit <html>        Audit rendered HTML',
  '  validate <json>     Validate JSON-LD document shape',
  '  sitemap <json>      Generate sitemap.xml from { siteUrl, entries }',
  '  robots <json>       Generate robots.txt from { groups, sitemaps? }',
  '  llms <json>         Generate llms.txt from { title, summary?, sections }',
  '',
  'Options:',
  '  --json               Print machine-readable audit or validation results',
  '  --strict             Fail an audit when warnings are present',
  '  --streamed-metadata  Include Next.js title and meta elements streamed into the body',
  '  -h, --help           Show usage',
  '',
  'Use - to read stdin. Inputs are limited to 128 MiB.',
].join('\n');

async function readInput(file: string): Promise<string> {
  const stream = file === '-' ? process.stdin : createReadStream(file);
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of stream) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    bytes += buffer.length;
    if (bytes > 128 * 1024 * 1024) throw new RangeError('Input exceeds 128 MiB');
    chunks.push(buffer);
  }
  return Buffer.concat(chunks, bytes).toString('utf8').replace(/^\uFEFF/u, '');
}

async function run(args: string[]): Promise<number> {
  const [command, file, ...flags] = args;
  const helpFlags = ['--help', '-h'];
  if (!command || (args.length === 1 && helpFlags.includes(command)) ||
      (args.length === 2 && commands.includes(command) && file && helpFlags.includes(file))) {
    console.log(help);
    return 0;
  }
  if (!commands.includes(command) || !file || (file.startsWith('-') && file !== '-')) {
    throw new Error(help);
  }
  const allowed = command === 'audit' ? ['--json', '--strict', '--streamed-metadata']
    : command === 'validate' ? ['--json'] : [];
  if (flags.some((flag) => !allowed.includes(flag))) throw new Error('Unexpected option.\n' + help);

  const input = await readInput(file);
  const json = flags.includes('--json');
  if (command === 'audit') {
    const report = auditHtml(input, { allowStreamedMetadata: flags.includes('--streamed-metadata') });
    const passed = report.passed && (!flags.includes('--strict') || report.findings.length === 0);
    if (json) console.log(JSON.stringify({ ...report, passed }, null, 2));
    else if (!report.findings.length) console.log('No findings.');
    else for (const finding of report.findings) console.log(finding.severity + ' [' + finding.code + '] ' + finding.message);
    return passed ? 0 : 1;
  }

  let data;
  try {
    data = JSON.parse(input);
  } catch {
    throw new SyntaxError('Input contains invalid JSON');
  }
  if (command === 'validate') {
    const issues = validateJsonLd(data);
    if (json) console.log(JSON.stringify(issues, null, 2));
    else if (!issues.length) console.log('JSON-LD shape is valid.');
    else for (const issue of issues) console.log(issue.path + ' ' + issue.message);
    return issues.length ? 1 : 0;
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new TypeError('Generator configuration must be a JSON object');
  }
  if (command === 'sitemap') process.stdout.write(createSitemap(data.siteUrl, data.entries));
  if (command === 'robots') process.stdout.write(createRobotsTxt(data.groups, data.sitemaps));
  if (command === 'llms') process.stdout.write(createLlmsTxt(data));
  return 0;
}

try {
  process.exitCode = await run(process.argv.slice(2));
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message.replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/gu, ''));
  process.exitCode = 2;
}
