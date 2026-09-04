import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schema.js";

export const createDatabase = (url: string) => {
  const client = postgres(url, { max: 10, prepare: false });
  return { client, db: drizzle(client, { schema }) };
};

export type Database = ReturnType<typeof createDatabase>["db"];

export const withTenant = async <T>(
  db: Database,
  context: { tenantId: string; propertyId: string },
  callback: (transaction: Parameters<Parameters<Database["transaction"]>[0]>[0]) => Promise<T>,
) => db.transaction(async (transaction) => {
  await transaction.execute(sql`select set_config('app.tenant_id', ${context.tenantId}, true)`);
  await transaction.execute(sql`select set_config('app.property_id', ${context.propertyId}, true)`);
  return callback(transaction);
});
