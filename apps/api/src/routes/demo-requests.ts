import type { FastifyPluginAsync } from "fastify";

import { createDemoRequestSchema } from "@otelpanel/contracts";
import { demoRequests } from "@otelpanel/db";

import { sendData } from "../lib/api-error.js";

const demoRequestRoutes: FastifyPluginAsync = async (app) => {
  app.post("/demo-requests", {
    config: { rateLimit: { max: 5, timeWindow: "1 minute" } },
  }, async (request, reply) => {
    const input = createDemoRequestSchema.parse(request.body);

    // Silently accept honeypot submissions to avoid confirming the spam check.
    if (!input.website) {
      await app.authDb.insert(demoRequests).values({
        contactName: input.contactName,
        hotelName: input.hotelName,
        email: input.email,
        phone: input.phone || null,
        roomCount: input.roomCount ?? null,
        message: input.message || null,
        consentAt: new Date(),
      });
    }

    return reply.status(202).send(sendData(request, { accepted: true }));
  });
};

export default demoRequestRoutes;
