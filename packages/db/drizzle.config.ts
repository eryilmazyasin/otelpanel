import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./migrations/generated",
  dbCredentials: {
    url: process.env.DATABASE_ADMIN_URL ?? "postgres://otelpanel_admin:otelpanel_admin_password@localhost:5432/otelpanel",
  },
  strict: true,
});
