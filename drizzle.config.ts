import { defineConfig } from "drizzle-kit";

// drizzle-kit doesn't read Next's env files, so load .env.local (written by
// `neon env pull` / `vercel env pull`) without overriding variables already set.
try {
  process.loadEnvFile(".env.local");
} catch {
  // No .env.local: use the shell's environment.
}

// Schema changes go over the direct connection; Neon's pooled one (PgBouncer in
// transaction mode) can fail them. The app itself keeps the pooled DATABASE_URL.
export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "" },
});
