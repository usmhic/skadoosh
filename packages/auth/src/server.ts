/**
 * @skaddosh/auth/server
 * Import ONLY in server-side code (API routes, server components, middleware).
 */
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { expo } from "@better-auth/expo";
import { db, user, session, account, verification, kudosLedger } from "@skaddosh/db";
import {
  sendPasswordResetEmail,
  sendVerificationEmail,
} from "./mailer";

const configuredSecret = process.env.AUTH_SECRET;
const isBetterAuthDefaultSecret = configuredSecret === "better-auth-secret-12345678901234567890";
const isNextBuildPhase = process.env.NEXT_PHASE === "phase-production-build";
const buildPlaceholder = ["build", "only", "placeholder", "not", "a", "credential"].join("-");
const hasUsableSecret = Boolean(configuredSecret) && !isBetterAuthDefaultSecret;
// Fail closed: a production server must never sign sessions with a missing or well-known secret.
if (!hasUsableSecret && !isNextBuildPhase && process.env.NODE_ENV === "production") {
  throw new Error("AUTH_SECRET must be set to a unique random value in production.");
}
const authSecret = hasUsableSecret ? configuredSecret : isNextBuildPhase ? buildPlaceholder : configuredSecret;

/** Register a social provider only when both of its credentials are configured. */
function socialProvider(clientId?: string, clientSecret?: string) {
  return clientId && clientSecret ? { clientId, clientSecret } : undefined;
}
const google = socialProvider(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET);
const apple = socialProvider(process.env.APPLE_CLIENT_ID, process.env.APPLE_CLIENT_SECRET);

export const auth = betterAuth({
  secret: authSecret,
  baseURL: process.env.APP_URL,

  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user, session, account, verification },
  }),

  plugins: [expo()],

  emailAndPassword: {
    enabled:                  true,
    requireEmailVerification: true,
    sendResetPassword: async ({ user, url }) => {
      await sendPasswordResetEmail({ to: user.email, name: user.name, url });
    },
  },

  emailVerification: {
    sendVerificationEmail: async ({ user, url }) => {
      await sendVerificationEmail({ to: user.email, name: user.name, url });
    },
    autoSignInAfterVerification: true,
    sendOnSignUp: true,
  },

  socialProviders: {
    ...(google && { google }),
    ...(apple && { apple }),
  },

  // App-specific user fields. None are writable through Better Auth's sign-up or update-user
  // endpoints: the role is assigned by the server, and usernames go through users.updateProfile,
  // which enforces the format, reserved names, and uniqueness.
  user: {
    additionalFields: {
      role:     { type: "string", defaultValue: "reader", input: false },
      username: { type: "string", required: false,        input: false },
      bio:      { type: "string", required: false,        input: false },
    },
  },

  databaseHooks: {
    user: {
      create: {
        // Every new account starts with the signup grant (the column default). Record it in the
        // ledger so wallet history accounts for every Hot Kudo from the first day.
        after: async (created) => {
          const [row] = await db.$client<{ kudosBalance: number }[]>`
            select kudos_balance as "kudosBalance" from "user" where id = ${created.id}
          `;
          if (!row || row.kudosBalance <= 0) return;
          await db.insert(kudosLedger).values({
            userId: created.id,
            currency: "hot",
            delta: row.kudosBalance,
            kind: "signup_grant",
          });
        },
      },
    },
  },

  session: {
    expiresIn:   60 * 60 * 24 * 30,  // 30 days
    updateAge:   60 * 60 * 24,        // refresh daily
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },

  trustedOrigins: [
    process.env.APP_URL ?? "https://skadoosh.osas.cloud",
    process.env.EXPO_PUBLIC_API_URL,
    "skaddosh://",
  ].filter((v): v is string => Boolean(v)),
});

export type Session  = typeof auth.$Infer.Session;
export type AuthUser = typeof auth.$Infer.Session.user;
