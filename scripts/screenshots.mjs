// Takes the README screenshots from running web and play containers.
// Used by .github/workflows/screenshots.yml; needs Playwright with Chromium installed in
// PLAYWRIGHT_DIR (the workflow installs it there, so the repo carries no browser dependency).
//   WEB_URL=http://localhost:3000 PLAY_URL=http://localhost:8080 node scripts/screenshots.mjs
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(join(process.env.PLAYWRIGHT_DIR ?? process.cwd(), 'noop.js'));
const { chromium } = require('playwright');

const web = process.env.WEB_URL ?? 'http://localhost:3000';
const play = process.env.PLAY_URL ?? 'http://localhost:8080';
const out = new URL('../docs/images/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });

// The first project in the seeded "rising" feed, read over the public tRPC API.
const input = encodeURIComponent(JSON.stringify({ json: { mode: 'rising', limit: 1 } }));
const feed = await fetch(`${web}/api/trpc/discover.feed?input=${input}`).then((r) => r.json());
const project = feed.result.data.json.items.find((item) => item.kind === 'project');

const shots = [
  { name: 'web-home', url: `${web}/` },
  { name: 'web-explore', url: `${web}/explore` },
  { name: 'web-travel', url: `${web}/travel` },
  ...(project ? [{ name: 'web-project', url: `${web}/projects/${project.id}` }] : []),
  // A seeded creator's portfolio (packages/db/src/seed.ts).
  { name: 'web-portfolio', url: `${web}/nora-vale` },
  { name: 'web-explore-phone', url: `${web}/explore`, phone: true },
  { name: 'play-gallery', url: `${play}/` },
  { name: 'play-gallery-phone', url: `${play}/`, phone: true },
  { name: 'play-frames', url: `${play}/#/frames` },
  { name: 'play-parrot', url: `${play}/#/parrot` },
  { name: 'play-leaders', url: `${play}/#/leaders` },
];

const browser = await chromium.launch();
for (const shot of shots) {
  const context = await browser.newContext(
    shot.phone
      ? {
          viewport: { width: 390, height: 844 },
          deviceScaleFactor: 2,
          isMobile: true,
          hasTouch: true,
        }
      : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  );
  const page = await context.newPage();
  await page.goto(shot.url, { waitUntil: 'networkidle' });
  // The games ask a first-time player for a name; accept the suggested one.
  const start = page.getByRole('button', { name: "Let's play" });
  if (await start.isVisible().catch(() => false)) {
    await start.click();
    await page.waitForLoadState('networkidle');
  }
  // Let fonts, images and entrance animations settle.
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(out, `${shot.name}.png`) });
  console.log(`docs/images/${shot.name}.png  ${shot.url}`);
  await context.close();
}
await browser.close();
