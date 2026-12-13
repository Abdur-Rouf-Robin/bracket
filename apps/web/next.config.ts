import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@bracket/shared'],
  async redirects() {
    return [
      { source: '/developer', destination: '/settings/developer', permanent: false },
    ];
  },
};

export default nextConfig;
