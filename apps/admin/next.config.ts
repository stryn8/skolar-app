import type { NextConfig } from 'next';

// The dashboard talks only to the Express API (never to database tables). Requests to /api/*
// are passed through to it, so the browser needs no CORS and the API URL stays server-side.
const apiUrl = process.env.API_URL ?? 'http://localhost:3001';

const config: NextConfig = {
  transpilePackages: ['@skolar/shared'],
  poweredByHeader: false,
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
    ];
  },
};

export default config;
