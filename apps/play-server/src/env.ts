/**
 * Settings, all from the environment (see .env.example). Only DATABASE_URL is needed to start;
 * in production AUTH_SECRET and PUBLIC_URL are needed too, and each sign-in provider turns on
 * when both of its keys are set.
 */
export interface Env {
  port: number;
  databaseUrl: string;
  publicUrl: string;
  authSecret: string;
  google: { clientId: string; clientSecret: string } | null;
  apple: {
    clientId: string;
    clientSecret: string;
    appBundleIdentifier?: string;
  } | null;
  /** The mobile app's link scheme, so sign-in can hand back to the app. */
  appScheme: string;
  /** Extra origins allowed to call the API with cookies (comma-separated). */
  trustedOrigins: string[];
  distDir: string;
  production: boolean;
}

const DEV_SECRET = "skadoosh-local-development-only-not-a-secret";

export function readEnv(
  source: Record<string, string | undefined> = process.env,
  defaults: { distDir: string } = { distDir: "dist" },
): Env {
  const production = source.NODE_ENV === "production";
  const port = Number(source.PORT ?? 8080);
  const databaseUrl = source.DATABASE_URL ?? "";
  if (!databaseUrl)
    throw new Error(
      "DATABASE_URL is not set. It looks like postgres://user:password@host:5432/skadoosh",
    );
  const authSecret = source.AUTH_SECRET ?? "";
  if (production && authSecret.length < 32)
    throw new Error(
      "AUTH_SECRET must be 32 or more random characters (openssl rand -base64 32).",
    );
  const publicUrl = (source.PUBLIC_URL ?? `http://localhost:${port}`).replace(
    /\/+$/,
    "",
  );
  if (production && !source.PUBLIC_URL)
    throw new Error(
      "PUBLIC_URL must be the address players open, like https://games.example.com",
    );
  const pair = (id?: string, secret?: string) =>
    id && secret ? { clientId: id, clientSecret: secret } : null;
  const apple = pair(source.APPLE_CLIENT_ID, source.APPLE_CLIENT_SECRET);
  return {
    port,
    databaseUrl,
    publicUrl,
    authSecret: authSecret || DEV_SECRET,
    google: pair(source.GOOGLE_CLIENT_ID, source.GOOGLE_CLIENT_SECRET),
    apple: apple && {
      ...apple,
      appBundleIdentifier: source.APPLE_APP_BUNDLE_IDENTIFIER || undefined,
    },
    appScheme: source.APP_SCHEME || "skadoosh",
    trustedOrigins: (source.TRUSTED_ORIGINS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    distDir: source.DIST_DIR || defaults.distDir,
    production,
  };
}
