import type { ApiError } from "@otelpanel/contracts";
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

const findDatabaseErrorCode = (error: unknown): string | undefined => {
  let current = error;
  for (let depth = 0; depth < 4 && current && typeof current === "object"; depth += 1) {
    if ("code" in current && typeof current.code === "string") return current.code;
    current = "cause" in current ? current.cause : undefined;
  }
  return undefined;
};

export const errorHandler = (error: Error, request: FastifyRequest, reply: FastifyReply) => {
  if (error instanceof AppError) {
    return reply.status(error.statusCode).send({
      error: { code: error.code, message: error.message, requestId: request.id, details: error.details },
    });
  }

  if (error instanceof ZodError) {
    const issues = error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message }));
    return reply.status(400).send({
      error: {
        code: "VALIDATION_ERROR",
        message: issues[0]?.message ?? "Gönderilen bilgileri kontrol edin.",
        requestId: request.id,
        details: { issues },
      },
    });
  }

  const databaseCode = findDatabaseErrorCode(error);
  if (databaseCode === "23P01") {
    return reply.status(409).send({
      error: { code: "CONFLICT", message: "Seçilen oda bu tarih aralığında müsait değil.", requestId: request.id },
    });
  }

  if (databaseCode === "23505") {
    return reply.status(409).send({
      error: { code: "CONFLICT", message: "Aynı değere sahip bir kayıt zaten mevcut.", requestId: request.id },
    });
  }

  // Database errors can contain bound PII values in their parameter list, so only safe diagnostics are logged.
  request.log.error({ errorName: error.name, databaseCode, message: error.message.split("\n")[0] }, "Unhandled request error");
  return reply.status(500).send({
    error: { code: "INTERNAL_ERROR", message: "Beklenmeyen bir hata oluştu.", requestId: request.id },
  });
};
