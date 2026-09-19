export const assertMigrationSafety = (environment: NodeJS.ProcessEnv) => {
  if (environment.NODE_ENV !== "production") return;
  if (environment.MIGRATION_BACKUP_CONFIRMED !== "true") {
    throw new Error("Production migration requires MIGRATION_BACKUP_CONFIRMED=true after a verified backup.");
  }
};
