import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve, join } from "node:path";

// Shared by skadoosh, expenn and freesolo: keep the three copies identical.
//
// Transparency rules:
// - Browser favicons (favicon.ico, icon-16/32/48, app/icon.png), the PWA "any"
//   icons, UI marks, logos, splash and Android adaptive foregrounds are
//   transparent so they sit cleanly on light and dark tabs and surfaces.
// - Apple touch icons, the iOS/Expo launcher icon, PWA "maskable" icons and the
//   social card are opaque: iOS fills transparency with black, and maskable
//   icons are cropped by the platform so they need a full-bleed background.

const root = fileURLToPath(new URL("..", import.meta.url));
const monorepo = existsSync(join(root, "apps/web"));
const web = join(root, monorepo ? "apps/web" : "web");
const outputRoot = resolve(process.env.BRAND_OUTPUT_DIR ?? root);
const outputWeb = join(outputRoot, monorepo ? "apps/web" : "web");
const outputMobile = join(outputRoot, monorepo ? "apps/mobile" : "mobile");
const require = createRequire(join(web, "package.json"));
const sharp = createRequire(require.resolve("next/package.json"))("sharp");
const product = monorepo
  ? "skaddosh"
  : JSON.parse(readFileSync(join(web, "package.json"))).name.startsWith("expenn")
    ? "Expenn"
    : "FreeSolo";
const brand = monorepo ? "brand/" : "";
// Every exported size comes from this master.
const source = join(
  web,
  "public",
  brand,
  product === "FreeSolo" ? "new-logo.png" : "logo.png",
);
const background =
  product === "Expenn"
    ? "#FFFFFF"
    : product === "skaddosh"
      ? "#FAF7F2"
      : "#092F46";

// Turns a white background into real transparency. Pixels at least `threshold`
// away from white stay fully opaque with their exact colour; anti-aliased edge
// pixels get partial alpha with white "unmixed" out, so there is no light halo
// on dark backgrounds. Idempotent on an already-transparent image.
async function whiteToAlpha(input, threshold = 64) {
  const { data, info } = await sharp(input)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const distance = Math.max(255 - data[i], 255 - data[i + 1], 255 - data[i + 2]);
    const k = Math.min(1, distance / threshold);
    if (k === 0) {
      data[i] = data[i + 1] = data[i + 2] = data[i + 3] = 0;
      continue;
    }
    if (k < 1) {
      for (let c = 0; c < 3; c++)
        data[i + c] = Math.max(0, Math.round(255 - (255 - data[i + c]) / k));
    }
    data[i + 3] = Math.round(data[i + 3] * k);
  }
  return sharp(data, { raw: info }).png().toBuffer();
}

let logo = readFileSync(source);
let mark;
if (product === "Expenn") {
  // The Expenn master is the symbol above the wordmark; make it transparent and
  // crop the symbol for compact icons.
  logo = await whiteToAlpha(logo);
  const { width, height } = await sharp(logo).metadata();
  mark = await sharp(
    await sharp(logo)
      .extract({
        left: Math.round(width * 0.29),
        top: Math.round(height * 0.2),
        width: Math.round(width * 0.42),
        height: Math.round(height * 0.42),
      })
      .png()
      .toBuffer(),
  )
    .trim()
    .png()
    .toBuffer();
} else {
  mark = await sharp(logo).trim().png().toBuffer();
}

async function square(size, padding = 0.12, opaque = false) {
  const artworkSize = Math.round(size * (1 - padding * 2));
  const artwork = await sharp(mark)
    .resize(artworkSize, artworkSize, { fit: "contain", background: "#00000000" })
    .png()
    .toBuffer();
  return sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: opaque ? background : "#00000000",
    },
  })
    .composite([{ input: artwork, gravity: "centre" }])
    .png()
    .toBuffer();
}

// Multi-resolution .ico holding PNG frames (supported by every current browser).
function ico(frames) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(frames.length, 4);
  let offset = 6 + 16 * frames.length;
  const entries = frames.map(({ size, png }) => {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += png.length;
    return entry;
  });
  return Buffer.concat([header, ...entries, ...frames.map((frame) => frame.png)]);
}

const FAVICON_PADDING = 0.02;
const MASKABLE_PADDING = 0.22; // keeps the artwork inside the 80% safe circle
const publicDir = join(outputWeb, "public", brand);
const mobileDir = join(outputMobile, "assets", brand);
const appDir = join(outputWeb, monorepo ? "src/app" : "app");
mkdirSync(publicDir, { recursive: true });
mkdirSync(mobileDir, { recursive: true });
mkdirSync(appDir, { recursive: true });

// Logos and marks (transparent).
if (product === "Expenn") {
  writeFileSync(join(publicDir, "logo.png"), logo);
  writeFileSync(join(mobileDir, "logo.png"), logo);
}
if (product === "FreeSolo") {
  // The full-colour master works on both themes. Preserve legacy paths used by clients.
  for (const dir of [publicDir, mobileDir]) {
    for (const name of ["logo.png", "logo-dark.png"])
      writeFileSync(join(dir, name), await square(512, 0.04));
  }
}
writeFileSync(join(publicDir, "mark.png"), await square(256, 0.04));
writeFileSync(join(mobileDir, "mark.png"), await square(256, 0.04));

// Browser favicons (transparent).
const favicons = {};
for (const size of [16, 32, 48]) {
  favicons[size] = await square(size, FAVICON_PADDING);
  writeFileSync(join(publicDir, `icon-${size}.png`), favicons[size]);
}
writeFileSync(join(appDir, "icon.png"), favicons[48]);
writeFileSync(
  join(appDir, "favicon.ico"),
  ico([16, 32, 48].map((size) => ({ size, png: favicons[size] }))),
);

// PWA icons: transparent "any", opaque full-bleed "maskable".
for (const size of [192, 512]) {
  writeFileSync(join(publicDir, `icon-${size}.png`), await square(size, 0.08));
  writeFileSync(
    join(publicDir, `icon-maskable-${size}.png`),
    await square(size, MASKABLE_PADDING, true),
  );
}

// Apple touch icon (opaque: iOS renders transparency as black).
const appleIcon = await square(180, 0.12, true);
writeFileSync(join(publicDir, "apple-touch-icon.png"), appleIcon);

// Mobile launcher (opaque), adaptive foreground and splash (transparent).
const appIcon = await square(1024, 0.12, true);
const adaptive = await square(1024, 0.22);
writeFileSync(join(mobileDir, "app-icon.png"), appIcon);
writeFileSync(join(mobileDir, "adaptive-icon-foreground.png"), adaptive);
writeFileSync(join(mobileDir, "splash-icon.png"), await square(512, 0.12));

if (!monorepo) {
  writeFileSync(join(outputWeb, "public/icon.png"), await square(192, 0.08));
  writeFileSync(join(appDir, "apple-icon.png"), appleIcon);
  writeFileSync(join(mobileDir, "icon.png"), appIcon);
  // Expo web favicon.
  writeFileSync(join(mobileDir, "favicon.png"), favicons[48]);
  const { data, info } = await sharp(adaptive)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) data[i] = data[i + 1] = data[i + 2] = 255;
  const monochrome = await sharp(data, { raw: info }).png().toBuffer();
  writeFileSync(
    join(mobileDir, "notification-icon.png"),
    await sharp(monochrome).resize(96, 96).png().toBuffer(),
  );
  writeFileSync(join(mobileDir, "android-icon-monochrome.png"), monochrome);
  if (product === "FreeSolo") {
    const solid = await sharp({
      create: { width: 1024, height: 1024, channels: 3, background },
    })
      .png()
      .toBuffer();
    writeFileSync(join(mobileDir, "adaptive-icon-foreground-clean.png"), adaptive);
    writeFileSync(join(mobileDir, "adaptive-icon-background.png"), solid);
    writeFileSync(join(mobileDir, "android-icon-foreground.png"), adaptive);
    writeFileSync(join(mobileDir, "android-icon-background.png"), solid);
  } else {
    writeFileSync(join(mobileDir, "adaptive-icon.png"), appIcon);
  }
}

// Social card (opaque).
const artwork = await sharp(mark)
  .resize(400, 400, { fit: "contain", background: "#00000000" })
  .png()
  .toBuffer();
writeFileSync(
  join(publicDir, "social-card.png"),
  await sharp({ create: { width: 1200, height: 630, channels: 3, background } })
    .composite([{ input: artwork, gravity: "centre" }])
    .png()
    .toBuffer(),
);

writeFileSync(
  join(outputWeb, "public/site.webmanifest"),
  JSON.stringify(
    {
      name: product,
      short_name: product,
      start_url: "/",
      display: "standalone",
      background_color: background,
      theme_color: background,
      icons: [192, 512].flatMap((size) => [
        {
          src: `/${brand}icon-${size}.png`,
          sizes: `${size}x${size}`,
          type: "image/png",
          purpose: "any",
        },
        {
          src: `/${brand}icon-maskable-${size}.png`,
          sizes: `${size}x${size}`,
          type: "image/png",
          purpose: "maskable",
        },
      ]),
    },
    null,
    2,
  ) + "\n",
);
console.log(`${product}: generated web and mobile brand assets`);
