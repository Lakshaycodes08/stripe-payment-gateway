// src/modules/webhooks/webhook.routes.ts

import { FastifyInstance } from 'fastify';
import * as webhookController from './webhook.controller';

export async function webhookRoutes(fastify: FastifyInstance) {

  // ============================================================
  // WEBHOOK ROUTE NEEDS RAW BODY
  // By default Fastify parses JSON bodies automatically.
  // For webhooks we need the RAW bytes for signature verification.
  // We use addContentTypeParser to capture raw body
  // before Fastify touches it.
  // ============================================================
  fastify.addContentTypeParser(
    'application/json',
    { parseAs: 'buffer' },
    function (req, body, done) {
      // Store raw buffer on request object
      (req as any).rawBody = body;

      try {
        // Also parse as JSON so other routes still work
        const json = JSON.parse(body.toString());
        done(null, json);
      } catch (err) {
        done(new Error('Invalid JSON'), undefined);
      }
    }
  );

  // POST /webhooks/stripe — Stripe calls this
  fastify.post('/stripe', webhookController.handleStripeWebhook);
}
