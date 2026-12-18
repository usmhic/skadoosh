import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { cssVar, hex, oklch, palette, tokensCss } from "./index";

test("OKLCH converts to the sRGB a browser would draw", () => {
  assert.equal(hex(oklch(1, 0, 0)), "#ffffff");
  assert.equal(hex(oklch(0, 0, 0)), "#000000");
  // The brand coral and violet, checked against what Chrome draws.
  assert.equal(hex(oklch(0.47, 0.19, 282)), "#5140c0");
  assert.equal(hex(oklch(0.64, 0.18, 36)), "#e45934");
  assert.equal(hex(oklch(0, 0, 0, 0.5)), "#00000080");
});

test("names map to the web's variable names", () => {
  assert.equal(cssVar("brand1"), "--brand-1");
  assert.equal(cssVar("mutedForeground"), "--muted-foreground");
  assert.equal(cssVar("paint0"), "--paint-0");
});

test("both schemes have every colour", () => {
  assert.deepEqual(
    Object.keys(palette("dark")).sort(),
    Object.keys(palette("light")).sort(),
  );
});

test("tokens.css is up to date", () => {
  const file = readFileSync(new URL("../tokens.css", import.meta.url), "utf8");
  assert.equal(file, tokensCss(), "Run pnpm --filter @skaddosh/design css");
});
