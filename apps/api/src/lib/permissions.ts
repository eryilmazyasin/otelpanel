import type { Role } from "@otelpanel/contracts";
import type { FastifyRequest } from "fastify";

import { AppError } from "./api-error.js";

export const requireRoles = (request: FastifyRequest, allowedRoles: readonly Role[]) => {
  if (!allowedRoles.includes(request.auth.role)) {
    throw new AppError(403, "FORBIDDEN", "Bu işlem için yetkiniz bulunmuyor.");
  }
};

export const requireProperty = (request: FastifyRequest, propertyId: string) => {
  if (request.auth.propertyId !== propertyId) {
    throw new AppError(403, "FORBIDDEN", "Bu tesis için yetkiniz bulunmuyor.");
  }
};
