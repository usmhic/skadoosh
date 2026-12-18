import { css } from "./color";
import { colors, motion, radius, type ColorName } from "./tokens";

/** "brand1" → "--brand-1", "mutedForeground" → "--muted-foreground". */
export function cssVar(name: ColorName): string {
  return `--${name.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`).replace(/(\D)(\d)/g, "$1-$2")}`;
}

function block(
  selector: string,
  scheme: "light" | "dark",
  extra: string[] = [],
): string {
  const lines = Object.entries(colors[scheme])
    .filter(([name]) => name !== "shadow")
    .map(([name, value]) => `  ${cssVar(name as ColorName)}: ${css(value)};`);
  return `${selector} {\n${[...lines, ...extra].join("\n")}\n}\n`;
}

/** The stylesheet the web reads its colours, radii and motion from. */
export function tokensCss(): string {
  const shared = [
    `  --shadow-print: 0 4px 0 var(--foreground);`,
    ...Object.entries(radius).map(([k, v]) => `  --radius-${k}: ${v}px;`),
    `  --motion-press: ${motion.press}ms;`,
    `  --motion-quick: ${motion.quick}ms;`,
    `  --motion-settle: ${motion.settle}ms;`,
    `  --motion-ease: ${motion.ease};`,
  ];
  const light = colors.light;
  const dark = colors.dark;
  return [
    "/* Generated from packages/design/src/tokens.ts by `pnpm --filter @skaddosh/design css`. Don't edit by hand. */\n",
    block(":root", "light", [
      `  --shadow-soft: 0 2px 0 ${css([light.ink[0], light.ink[1], light.ink[2], 0.14])};`,
      `  --shadow-lift: 0 4px 0 ${css(light.ink)};`,
      ...shared,
    ]),
    block(".dark", "dark", [
      `  --shadow-soft: 0 2px 0 ${css([0, 0, 0, 0.35])};`,
      `  --shadow-lift: 0 4px 0 ${css(dark.shadow)};`,
      `  --shadow-print: 0 4px 0 ${css(dark.shadow)};`,
    ]),
  ].join("\n");
}
