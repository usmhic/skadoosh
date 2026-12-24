// Builds the static site: the landing page, and the games themselves under play/, with no server
// behind them. .github/workflows/pages.yml publishes it to GitHub Pages; any static host works.
//
//   pnpm site           writes apps/play/dist-site
//   pnpm site --serve   and serves it on http://localhost:4173
import { copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { build, createServer, preview } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'dist-site');
// Only for search engines and link previews; the pages themselves use relative links.
const siteUrl = (process.env.SITE_URL || 'https://usmhic.github.io/skadoosh').replace(/\/+$/, '');

process.env.VITE_SERVER = 'off';
await rm(out, { recursive: true, force: true });
await build({ root, logLevel: 'warn', build: { outDir: 'dist-site/play' } });

const server = await createServer({
  root,
  logLevel: 'warn',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false },
});
let body;
try {
  const { SitePage } = await server.ssrLoadModule('/src/site-page.tsx');
  body = renderToStaticMarkup(createElement(SitePage));
} finally {
  await server.close();
}

const css = (await readdir(join(out, 'play/assets'))).find((file) => /^index-.*\.css$/.test(file));
const title = 'skadoosh · six small games about how AI thinks';
const description =
  'Night Flock, Parrot School, Lost & Found, Foggy Valley, Hunch and Conveyor Panic: play a round, then see the real AI idea behind it. Free, in your browser, no account.';
const text = (value) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
await writeFile(
  join(out, 'index.html'),
  `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${text(description)}">
<meta name="theme-color" content="#9fcf6e">
<link rel="canonical" href="${siteUrl}/">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${text(description)}">
<meta property="og:url" content="${siteUrl}/">
<meta property="og:image" content="${siteUrl}/share.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="32x32" href="./play/brand/icon-32.png">
<link rel="apple-touch-icon" href="./play/brand/apple-touch-icon.png">
<link rel="stylesheet" href="./play/assets/${css}">
<link rel="stylesheet" href="./site.css">
<script src="./play/theme.js"></script>
<script src="./fence.js" defer></script>
</head>
<body>
<div id="root" class="site">${body}</div>
</body>
</html>
`,
);
await mkdir(out, { recursive: true });
for (const file of ['site.css', 'fence.js', 'share.jpg'])
  await copyFile(join(root, 'site', file), join(out, file));
// GitHub Pages shows this for any address that doesn't exist.
await writeFile(
  join(out, '404.html'),
  (await readFile(join(out, 'index.html'), 'utf8')).replaceAll('"./', `"${siteUrl}/`),
);
await writeFile(join(out, '.nojekyll'), '');
await writeFile(
  join(out, 'robots.txt'),
  `User-agent: *\nAllow: /\nSitemap: ${siteUrl}/sitemap.xml\n`,
);
await writeFile(
  join(out, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${siteUrl}/</loc></url><url><loc>${siteUrl}/play/</loc></url></urlset>\n`,
);
console.info(`Built the landing page and the games for ${siteUrl}`);

if (process.argv.includes('--serve')) {
  const site = await preview({
    root,
    configFile: false,
    build: { outDir: 'dist-site' },
    preview: { port: 4173 },
  });
  site.printUrls();
}
