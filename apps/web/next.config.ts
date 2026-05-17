import type { NextConfig } from 'next';

const config: NextConfig = {
  transpilePackages: ['@chirp/db', '@chirp/agent-runtime', '@chirp/shared'],
  experimental: {
    serverActions: { bodySizeLimit: '1mb' },
  },
};

export default config;
