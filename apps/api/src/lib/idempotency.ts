import { createHash } from "node:crypto";

import type { FastifyRequest } from "fastify";

import { AppError } from "./api-error.js";

export const createRequestHash = (value: unknown) => createHash("sha256")
  .update(JSON.stringify(value, (_key, item) => typeof item === "bigint" ? item.toString() : item))
  .digest("hex");

export const requireIdempotencyKey = (request: FastifyRequest) => {
  const key = request.headers["idempotency-key"];
  if (typeof key !== "string" || key.length < 8 || key.length > 120) {
    throw new AppError(400, "VALIDATION_ERROR", "Mutasyonlarda 8-120 karakterlik Idempotency-Key başlığı zorunludur.");
  }
  return key;
};
