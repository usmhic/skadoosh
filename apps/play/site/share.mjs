// Makes site/share.jpg, the picture shown when someone shares a link to the site: the top of the
// landing page with the fence in place. Run `pnpm site` first, then:
//
//   npx playwright@1.66 install chromium && npx -p playwright@1.66 node site/share.mjs
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = (path) => fileURLToPath(new URL(path, import.meta.url));
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1200, height: 630 },
  reducedMotion: 'reduce',
});
await page.goto(`file://${file('../dist-site/index.html')}`);
await page.addStyleTag({
  content: '.verdict, .masthead nav { display: none } .hero-text { padding-top: 84px }',
});
const posts = page.locator('[data-post]');
for (let i = 0; i < 4; i++) await posts.nth(0).press('ArrowUp');
for (let i = 0; i < 9; i++) await posts.nth(1).press('ArrowDown');
await page.evaluate(() => {
  document.activeElement.blur();
  return document.fonts.ready;
});
// The fence is redrawn on the next frame.
await page.waitForTimeout(300);
await page.screenshot({ path: file('share.jpg'), type: 'jpeg', quality: 88 });
await browser.close();
