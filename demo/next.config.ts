import type { NextConfig } from 'next';

const site = new URL(process.env.SITE_URL ?? 'http://localhost:3000');

const config: NextConfig = {
  basePath: site.pathname.replace(/\/+$/, ''),
  ...(process.env.DEMO_STATIC_EXPORT === '1' ? { output: 'export' } : {}),
};

export default config;
