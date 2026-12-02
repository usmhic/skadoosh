import type { NextConfig } from "next";

// .env keeps one APP_URL; expose it to client code under the name Next.js inlines.
const appUrl = process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL;

const config: NextConfig = {
  output: "standalone",
  env: appUrl ? { NEXT_PUBLIC_APP_URL: appUrl } : {},
  transpilePackages: [
    "@skaddosh/ui",
    "@skaddosh/db",
    "@skaddosh/auth",
    "@skaddosh/api",
    "@skaddosh/contracts",
    "@skaddosh/i18n",
  ],
  // Circles were folded into gallery mediums; keep old links working.
  async redirects() {
    const circles: Record<string, string> = {
      "short-fiction": "writing",
      poetry: "writing",
      "essays-ideas": "writing",
      "visual-art": "art",
      "music-sound": "music",
      "games-interactive": "games",
      "film-scripts": "film",
      "research-archives": "research",
    };
    return [
      // Trips became travel collections (docs/TRAVEL.md).
      { source: "/trips", destination: "/travel", permanent: true },
      { source: "/trips/:id", destination: "/travel/:id", permanent: true },
      { source: "/circles", destination: "/", permanent: true },
      ...Object.entries(circles).map(([slug, medium]) => ({
        source: `/circles/${slug}`,
        destination: `/?medium=${medium}`,
        permanent: true,
      })),
      { source: "/circles/:slug", destination: "/", permanent: true },
    ];
  },
};
export default config;
