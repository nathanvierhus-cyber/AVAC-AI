import "dotenv/config";
import { defineConfig } from "prisma/config";

// `prisma generate` runs during `npm install` and the production build, where the
// database may not be reachable (or the variable not set yet). It never
// connects, so a placeholder is fine there. Commands that do connect must have
// the real URL, so they fail with a clear message instead of a vague
// "connection refused" against the placeholder.
const CONNECTING = new Set(["migrate", "db", "studio"]);
const url = process.env.DATABASE_URL;

if (!url && process.argv.some((arg) => CONNECTING.has(arg))) {
  throw new Error(
    "DATABASE_URL is not set. Copy .env.example to .env locally, or set the variable on your host.",
  );
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: url ?? "postgresql://placeholder:placeholder@localhost:5432/placeholder",
  },
});
