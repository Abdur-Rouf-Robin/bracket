import type { NextConfig } from 'next';

const backendInternal = process.env.BACKEND_INTERNAL_URL ?? 'http://127.0.0.1:4200';

const nextConfig: NextConfig = {
  transpilePackages: ['@bracket/shared'],
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  async redirects() {
    return [
      { source: '/developer', destination: '/settings/developer', permanent: false },
    ];
  },
  async rewrites() {
    return [
      { source: '/backend/:path*', destination: `${backendInternal}/:path*` },
    ];
  },
};

export default nextConfig;
