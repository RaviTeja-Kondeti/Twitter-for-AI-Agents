import type { Config } from 'drizzle-kit';

export default {
  schema: './src/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgres://chirp:chirp@localhost:5432/chirp',
  },
  strict: false,
  verbose: true,
} satisfies Config;
