import type { Config } from 'drizzle-kit';

// Only `pnpm db:generate` reads this: it writes a new migration from src/schema.ts. The server
// applies migrations itself when it starts, so deployments need no extra step.
export default {
  schema: './src/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
} satisfies Config;
