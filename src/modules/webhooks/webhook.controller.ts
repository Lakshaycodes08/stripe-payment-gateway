// src/modules/webhooks/webhook.controller.ts

import { FastifyRequest, FastifyReply } from 'fastify';
import { verifyStripeSignature, processWebhookEvent } from './webhook.service';

// ============================================================
// HANDLE STRIPE WEBHOOK
// POST /webhooks/stripe
//
// IMPORTANT: This endpoint receives raw body (Buffer)
// NOT parsed JSON. We need raw bytes for signature verification.
// Parsing JSON first would break signature verification.
// ============================================================
export async function handleStripeWebhook(
  request: FastifyRequest,
  reply: FastifyReply
) {
  // Get the Stripe-Signature header
  const signatureHeader = request.headers['stripe-signature'] as string;

  if (!signatureHeader) {
    return reply.status(400).send({
      success: false,
      error: 'Missing Stripe-Signature header',
    });
  }

  // ============================================================
  // request.rawBody contains the raw Buffer
  // We registered rawBody in the route options
  // ============================================================
  const rawBody = (request as any).rawBody as Buffer;

  if (!rawBody) {
    return reply.status(400).send({
      success: false,
      error: 'Missing request body',
    });
  }

  // Verify signature and parse event
  const event = verifyStripeSignature(rawBody, signatureHeader);

  // Process the event
  await processWebhookEvent(event);

  // ============================================================
  // ALWAYS return 200 to Stripe quickly.
  // If you return non-200, Stripe will retry the webhook
  // up to 3 days. That could cause duplicate processing.
  // ============================================================
  return reply.status(200).send({ received: true });
}