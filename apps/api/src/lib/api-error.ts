import { apiErrorCodeSchema, type ApiError } from "@otelpanel/contracts";
import type { FastifyReply, FastifyRequest } from "fastify";
import { ZodError } from "zod";

type ErrorCode = ApiError["error"]["code"];

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export const sendData = <T>(request: FastifyRequest, data: T) => ({ data, meta: { requestId: request.id } });

const isAppError = (error: unknown): error is AppError => {
  if (!error || typeof error !== "object") return false;
  if (!("statusCode" in error) || typeof error.statusCode !== "number") return false;
  if (!("code" in error) || !apiErrorCodeSchema.safeParse(error.code).success) return false;
  return "message" in error && typeof error.message === "string";
};

const getZodIssues = (error: unknown) => {
  if (error instanceof ZodError) return error.issues;
  if (!error || typeof error !== "object" || !("name" in error) || error.name !== "ZodError") return null;
  if (!("issues" in error) || !Array.isArray(error.issues)) return null;
  return error.issues as ZodError["issues"];
};

const findDatabaseErrorCode = (error: unknown): string | undefined => {
  let current = error;
  for (let depth = 0; depth < 4 && current && typeof current === "object"; depth += 1) {
    if ("code" in current && typeof current.code === "string") return current.code;
    current = "cause" in current ? current.cause : undefined;
  }
  return undefined;
};

const findDatabaseErrorConstraint = (error: unknown): string | undefined => {
  let current = error;
  for (let depth = 0; depth < 4 && current && typeof current === "object"; depth += 1) {
    if ("constraint_name" in current && typeof current.constraint_name === "string") return current.constraint_name;
    if ("constraint" in current && typeof current.constraint === "string") return current.constraint;
    current = "cause" in current ? current.cause : undefined;
  }
  return undefined;
};

export const errorHandler = (error: Error, request: FastifyRequest, reply: FastifyReply) => {
  if (isAppError(error)) {
    return reply.status(error.statusCode).send({
      error: { code: error.code, message: error.message, requestId: request.id, details: error.details },
    });
  }

  const zodIssues = getZodIssues(error);
  if (zodIssues) {
    const issues = zodIssues.map((issue) => ({ path: issue.path.join("."), message: issue.message }));
    return reply.status(400).send({
      error: {
        code: "VALIDATION_ERROR",
        message: issues[0]?.message ?? "Gönderilen bilgileri kontrol edin.",
        requestId: request.id,
        details: { issues },
      },
    });
  }

  if ("statusCode" in error && error.statusCode === 413) {
    return reply.status(413).send({
      error: {
        code: "VALIDATION_ERROR",
        message: "Gönderilen veri izin verilen boyutu aşıyor.",
        requestId: request.id,
      },
    });
  }

  const databaseCode = findDatabaseErrorCode(error);
  if (databaseCode === "23P01") {
    const constraint = findDatabaseErrorConstraint(error);
    if (constraint === "seasonal_rates_room_type_period_excl") {
      return reply.status(409).send({
        error: { code: "CONFLICT", message: "Bu oda tipinde seçilen tarihler başka bir sezonla çakışıyor.", requestId: request.id },
      });
    }
    return reply.status(409).send({
      error: { code: "CONFLICT", message: "Seçilen oda bu tarih aralığında müsait değil.", requestId: request.id },
    });
  }

  if (databaseCode === "23505") {
    const constraint = findDatabaseErrorConstraint(error);
    if (constraint === "customers_tenant_email_uidx") {
      return reply.status(409).send({
        error: { code: "CUSTOMER_ALREADY_EXISTS", message: "Bu e-posta adresiyle kayıtlı bir misafir zaten var. Mevcut misafiri seçin veya farklı bir e-posta kullanın.", requestId: request.id },
      });
    }
    if (constraint === "customers_tenant_identity_uidx") {
      return reply.status(409).send({
        error: { code: "CUSTOMER_ALREADY_EXISTS", message: "Bu kimlik bilgisiyle kayıtlı bir misafir zaten var. Mevcut misafiri seçerek devam edin.", requestId: request.id },
      });
    }
    return reply.status(409).send({
      error: { code: "CONFLICT", message: "Aynı değere sahip bir kayıt zaten mevcut.", requestId: request.id },
    });
  }

  if (databaseCode === "23514") {
    return reply.status(409).send({
      error: { code: "CONFLICT", message: "Odanın yetişkin veya çocuk kapasitesi aşılamaz.", requestId: request.id },
    });
  }

  // Database errors can contain bound PII values in their parameter list, so only safe diagnostics are logged.
  request.log.error({ errorName: error.name, databaseCode, message: error.message.split("\n")[0] }, "Unhandled request error");
  return reply.status(500).send({
    error: {
      code: "INTERNAL_ERROR",
      message: "Beklenmeyen bir hata oluştu.",
      requestId: request.id,
      details: request.server.config.NODE_ENV === "production" ? undefined : { errorName: error.name, databaseCode },
    },
  });
};
