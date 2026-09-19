import { migrate } from "drizzle-orm/postgres-js/migrator";

import { createDatabase } from "./client.js";
import { assertMigrationSafety } from "./migration-safety.js";

assertMigrationSafety(process.env);

const databaseUrl = process.env.DATABASE_ADMIN_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_ADMIN_URL is required");
}

const { client, db } = createDatabase(databaseUrl);

try {
  await migrate(db, { migrationsFolder: new URL("../migrations/generated", import.meta.url).pathname });
} finally {
  await client.end();
}
