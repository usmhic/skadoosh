import CODES from "@skaddosh/play-core/countries.json";

/** Two-letter country codes the leaderboard accepts; the server checks the same list. */
export const COUNTRY_CODES: readonly string[] = CODES;

const names = (() => {
  try {
    return new Intl.DisplayNames(undefined, { type: "region" });
  } catch {
    return null;
  }
})();

export function countryName(code: string): string {
  return names?.of(code) ?? code;
}

/** Every country, by name in the reader's language. */
export function countriesByName(): Array<{ code: string; name: string }> {
  return COUNTRY_CODES.map((code) => ({ code, name: countryName(code) })).sort(
    (a, b) => a.name.localeCompare(b.name),
  );
}

/**
 * A first guess at where the player is, from the browser's own language settings. Nothing is
 * looked up and nothing leaves the device; the player can change it.
 */
export function guessCountry(): string {
  const tried = [...(navigator.languages ?? []), navigator.language];
  for (const tag of tried) {
    try {
      const region = new Intl.Locale(tag).region;
      if (region && COUNTRY_CODES.includes(region)) return region;
    } catch {
      // Not a tag Intl understands.
    }
  }
  try {
    const region = new Intl.Locale(navigator.language).maximize().region;
    if (region && COUNTRY_CODES.includes(region)) return region;
  } catch {
    // Fall through.
  }
  return "US";
}
