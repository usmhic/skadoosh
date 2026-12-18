import { expo } from "@better-auth/expo";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { anonymous, bearer } from "better-auth/plugins";
import type { Db, Sql } from "./db";
import type { Env } from "./env";
import { mergePlayer } from "./players";
import * as schema from "./schema";

/**
 * Sign-in. Everyone starts as a guest (an anonymous user, no details asked). Signing in with
 * Google or Apple keeps the guest's runs and points: in a browser the guest is folded into the
 * account on the way back from Google or Apple; the mobile app does the same through
 * POST /api/me/claim. Browsers use a cookie, the app sends the session token as a bearer token.
 */
export function createAuth(env: Env, db: Db, sql: Sql) {
  return betterAuth({
    appName: "skadoosh",
    secret: env.authSecret,
    baseURL: env.publicUrl,
    basePath: "/api/auth",
    database: drizzleAdapter(db, { provider: "pg", schema }),
    socialProviders: {
      ...(env.google && { google: env.google }),
      ...(env.apple && { apple: env.apple }),
    },
    user: {
      additionalFields: {
        nickname: { type: "string", required: false, input: false },
        country: { type: "string", required: false, input: false },
      },
    },
    account: {
      // A player who signs in with Google one day and Apple the next, with the same verified
      // email, lands on the same account.
      accountLinking: { enabled: true, trustedProviders: ["google", "apple"] },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 365,
      updateAge: 60 * 60 * 24,
    },
    rateLimit: {
      enabled: env.production,
      window: 60,
      max: 120,
      customRules: {
        "/sign-in/anonymous": { window: 60 * 60, max: 30 },
      },
    },
    trustedOrigins: [
      env.publicUrl,
      `${env.appScheme}://`,
      ...env.trustedOrigins,
    ],
    advanced: {
      useSecureCookies: env.publicUrl.startsWith("https://"),
    },
    plugins: [
      anonymous({
        emailDomainName: "guest.skadoosh.invalid",
        generateName: () => "Guest",
        onLinkAccount: ({ anonymousUser, newUser }) =>
          mergePlayer(sql, anonymousUser.user.id, newUser.user.id),
      }),
      bearer(),
      expo(),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
