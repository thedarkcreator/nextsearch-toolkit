#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { auditHtml } from './audit.js';
import { createLlmsTxt, createRobotsTxt, createSitemap, validateJsonLd } from './index.js';

const help = [
  'Usage: nextsearch <command> <file> [--json] [--strict]',
  '',
  '  audit <html>        Audit rendered HTML; --strict treats warnings as failures',
  '  validate <json>     Validate JSON-LD document shape',
  '  sitemap <json>      Generate sitemap.xml from { siteUrl, entries }',
  '  robots <json>       Generate robots.txt from { groups, sitemaps? }',
  '  llms <json>         Generate llms.txt from { title, summary?, sections }',
  '',
  'Use - to read stdin. Audit and validate accept --json.',
].join('\n');

async function run(args: string[]): Promise<number> {
  const [command, file, ...flags] = args;
  if (!command || (args.length === 1 && ['--help', '-h'].includes(command))) {
    console.log(help);
    return 0;
  }
  if (!['audit', 'validate', 'sitemap', 'robots', 'llms'].includes(command) || !file || file.startsWith('--')) {
    throw new Error(help);
  }
  const allowed = command === 'audit' ? ['--json', '--strict'] : command === 'validate' ? ['--json'] : [];
  if (flags.some((flag) => !allowed.includes(flag))) throw new Error('Unexpected option.\n' + help);

  let input = '';
  if (file === '-') {
    process.stdin.setEncoding('utf8');
    for await (const chunk of process.stdin) input += chunk;
  } else {
    input = await readFile(file, 'utf8');
  }
  const json = flags.includes('--json');
  if (command === 'audit') {
    const report = auditHtml(input);
    const passed = report.passed && (!flags.includes('--strict') || report.findings.length === 0);
    if (json) console.log(JSON.stringify({ ...report, passed }, null, 2));
    else if (!report.findings.length) console.log('No findings.');
    else for (const finding of report.findings) console.log(finding.severity + ' [' + finding.code + '] ' + finding.message);
    return passed ? 0 : 1;
  }

  const data = JSON.parse(input);
  if (command === 'validate') {
    const issues = validateJsonLd(data);
    if (json) console.log(JSON.stringify(issues, null, 2));
    else if (!issues.length) console.log('JSON-LD shape is valid.');
    else for (const issue of issues) console.log(issue.path + ' ' + issue.message);
    return issues.length ? 1 : 0;
  }
  if (command === 'sitemap') process.stdout.write(createSitemap(data.siteUrl, data.entries));
  if (command === 'robots') process.stdout.write(createRobotsTxt(data.groups, data.sitemaps));
  if (command === 'llms') process.stdout.write(createLlmsTxt(data));
  return 0;
}

try {
  process.exitCode = await run(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 2;
}
