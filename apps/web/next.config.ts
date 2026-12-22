import type { NextConfig } from 'next';

// .env keeps one APP_URL; expose it to client code under the name Next.js inlines.
const appUrl = process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL;

// Baseline hardening for every response. A script CSP is left out on purpose: map tiles and
// Paddle checkout need an allowlist that should be tested in a browser before it is enforced.
const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Content-Security-Policy',
    value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
  },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), payment=(), geolocation=(self)' },
];

const config: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  env: appUrl ? { NEXT_PUBLIC_APP_URL: appUrl } : {},
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  transpilePackages: [
    '@skaddosh/ui',
    '@skaddosh/db',
    '@skaddosh/auth',
    '@skaddosh/api',
    '@skaddosh/contracts',
    '@skaddosh/i18n',
  ],
  // Circles were folded into gallery mediums; keep old links working.
  async redirects() {
    const circles: Record<string, string> = {
      'short-fiction': 'writing',
      poetry: 'writing',
      'essays-ideas': 'writing',
      'visual-art': 'art',
      'music-sound': 'music',
      'games-interactive': 'games',
      'film-scripts': 'film',
      'research-archives': 'research',
    };
    return [
      // Trips became travel collections (docs/travel.md).
      { source: '/trips', destination: '/travel', permanent: true },
      { source: '/trips/:id', destination: '/travel/:id', permanent: true },
      { source: '/circles', destination: '/', permanent: true },
      ...Object.entries(circles).map(([slug, medium]) => ({
        source: `/circles/${slug}`,
        destination: `/?medium=${medium}`,
        permanent: true,
      })),
      { source: '/circles/:slug', destination: '/', permanent: true },
    ];
  },
};
export default config;
