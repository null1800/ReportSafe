import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/db/schema/index.ts',
  out: './src/db/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL || 'postgres://reportsafe:devpassword@localhost:5432/reportsafe',
  },
  extensionsFilters: ['postgis'],
  verbose: true,
  strict: true,
});
