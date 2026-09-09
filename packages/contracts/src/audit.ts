import { z } from "zod";

import { uuidSchema } from "./common.js";

export const auditLogEntrySchema = z.object({
  id: uuidSchema,
  action: z.string(),
  entityType: z.string(),
  entityId: uuidSchema.nullable(),
  actorName: z.string(),
  createdAt: z.iso.datetime(),
});

export type AuditLogEntry = z.infer<typeof auditLogEntrySchema>;
