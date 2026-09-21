export const assertSeedAllowed = (nodeEnv: string | undefined) => {
  if (nodeEnv === "production") {
    throw new Error("Demo seed is disabled when NODE_ENV=production; no database changes were made.");
  }
};
