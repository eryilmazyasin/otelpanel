import { buildApp } from "./app.js";

const app = await buildApp();

const close = async () => {
  await app.close();
  process.exit(0);
};

process.on("SIGINT", close);
process.on("SIGTERM", close);

await app.listen({ host: app.config.API_HOST, port: app.config.API_PORT });
