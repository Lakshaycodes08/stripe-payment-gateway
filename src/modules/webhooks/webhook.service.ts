// src/modules/webhooks/webhook.service.ts

import crypto from 'crypto';
import pool from '../../db/connection';
import { config } from '../../config/env';
import { StripeWebhookEvent } from '../../types';
import { AppError } from '../../plugins/errorHandler';

// ============================================================
// VERIFY STRIPE WEBHOOK SIGNATURE
// This is the security layer of your webhook.
// Without this, ANYONE could send fake events to your endpoint
// and mark payments as succeeded without actually paying.
//
// HOW IT WORKS:
// 1. Stripe sends a header: 'Stripe-Signature'
//    It looks like: t=timestamp,v1=hash,v0=hash
// 2. We extract the timestamp and hash from that header
// 3. We recompute the hash using:
//    HMAC-SHA256(webhookSecret, timestamp + '.' + rawBody)
// 4. If our hash matches Stripe's hash → request is genuine
// 5. If not → reject it
//
// WHY RAW BODY?
// The signature is computed on the RAW request body bytes.
// If you parse JSON first, the body changes slightly and
// the signature won't match. We must verify BEFORE parsing.
// ============================================================
export function verifyStripeSignature(
  rawBody: Buffer,
  signatureHeader: string,
): StripeWebhookEvent {

  // ── STEP 1: Parse the Stripe-Signature header ──────────────
  // Header format: "t=1614556800,v1=abc123,v0=xyz789"
  const parts = signatureHeader.split(',');
  let timestamp = '';
  let v1Signature = '';

  for (const part of parts) {
    const [key, value] = part.split('=');
    if (key === 't') timestamp = value;
    if (key === 'v1') v1Signature = value;
  }

  if (!timestamp || !v1Signature) {
    throw new AppError('Invalid Stripe signature header', 400);
  }

  // ── STEP 2: Check timestamp to prevent replay attacks ──────
  // ============================================================
  // REPLAY ATTACK: Someone captures a valid webhook request
  // and sends it again later to trigger duplicate actions.
  // We reject requests older than 5 minutes.
  // ============================================================
  const currentTime = Math.floor(Date.now() / 1000);
  const webhookTime = parseInt(timestamp);

  if (currentTime - webhookTime > 300) { // 300 seconds = 5 minutes
    throw new AppError('Webhook timestamp too old — possible replay attack', 400);
  }

  // ── STEP 3: Recompute the signature ────────────────────────
  // ============================================================
  // Stripe's signing algorithm:
  // signedPayload = timestamp + '.' + rawBody
  // signature = HMAC-SHA256(webhookSecret, signedPayload)
  //
  // We do the same using Node's built-in 'crypto' module.
  // No Stripe SDK needed.
  // ============================================================
  const signedPayload = `${timestamp}.${rawBody.toString('utf8')}`;

  const expectedSignature = crypto
    .createHmac('sha256', config.stripe.webhookSecret)
    .update(signedPayload, 'utf8')
    .digest('hex');

  // ── STEP 4: Compare signatures using timingSafeEqual ───────
  // ============================================================
  // WHY timingSafeEqual instead of === ?
  // Regular string comparison (===) is vulnerable to
  // "timing attacks" — an attacker can measure how long
  // the comparison takes to guess the signature character
  // by character. timingSafeEqual always takes the same time
  // regardless of how many characters match.
  // ============================================================
  const expectedBuffer = Buffer.from(expectedSignature, 'hex');
  const receivedBuffer = Buffer.from(v1Signature, 'hex');

  if (expectedBuffer.length !== receivedBuffer.length ||
      !crypto.timingSafeEqual(expectedBuffer, receivedBuffer)) {
    throw new AppError('Stripe signature verification failed', 400);
  }

  // ── STEP 5: Parse and return the event ─────────────────────
  const event = JSON.parse(rawBody.toString('utf8')) as StripeWebhookEvent;
  return event;
}

// ============================================================
// HANDLE PAYMENT INTENT SUCCEEDED
// Called when Stripe confirms payment was successful.
//
// Uses MySQL TRANSACTION because we do TWO operations:
// 1. Update payment status to 'succeeded'
// 2. Update cart status to 'checked_out'
//
// WHY TRANSACTION?
// If operation 1 succeeds but operation 2 fails,
// payment shows succeeded but cart is still active.
// Transaction ensures BOTH succeed or BOTH rollback.
// Atomicity — all or nothing.
// ============================================================
async function handlePaymentSucceeded(paymentIntentId: string): Promise<void> {
  // Get a dedicated connection for the transaction
  const connection = await pool.getConnection();

  try {
    // Start transaction — all queries below are grouped
    await connection.beginTransaction();

    // Find the payment record
    const [paymentRows] = await connection.query(
      `SELECT * FROM payments WHERE stripe_payment_intent_id = ?`,
      [paymentIntentId]
    );

    const payments = paymentRows as any[];

    if (payments.length === 0) {
      throw new AppError('Payment record not found', 404);
    }

    const payment = payments[0];

    // Operation 1 — Update payment status
 await connection.query(
  `UPDATE payments SET status = 'succeeded' 
   WHERE stripe_payment_intent_id = ? AND status = 'pending'`,
  [paymentIntentId]
);

    // Operation 2 — Clear the cart (mark as checked_out)
  await connection.query(
  `UPDATE carts SET status = 'checked_out' 
   WHERE id = ? AND status = 'active'`,
  [payment.cart_id]
);
    // Both succeeded — commit the transaction
    await connection.commit();

    console.log(`✅ Payment succeeded: ${paymentIntentId}`);

  } catch (error) {
    // Something failed — rollback EVERYTHING
    // Neither operation will take effect
    await connection.rollback();
    console.error('❌ Transaction failed, rolled back:', error);
    throw error;

  } finally {
    // ALWAYS release connection back to pool
    // Whether success or failure
    connection.release();
  }
}

// ============================================================
// HANDLE PAYMENT INTENT FAILED
// Called when Stripe reports payment failure.
// Simpler than succeeded — just update status, don't clear cart
// (user might want to retry with different card)
// ============================================================
async function handlePaymentFailed(paymentIntentId: string): Promise<void> {
  await pool.query(
    `UPDATE payments SET status = 'failed' WHERE stripe_payment_intent_id = ?`,
    [paymentIntentId]
  );

  console.log(`❌ Payment failed: ${paymentIntentId}`);
}

// ============================================================
// PROCESS WEBHOOK EVENT
// Main entry point — routes event to correct handler
// ============================================================
export async function processWebhookEvent(event: StripeWebhookEvent): Promise<void> {
  switch (event.type) {

    case 'payment_intent.succeeded':
      await handlePaymentSucceeded(event.data.object.id);
      break;

    case 'payment_intent.payment_failed':
      await handlePaymentFailed(event.data.object.id);
      break;

    default:
      // Log unhandled events but don't throw
      // Stripe sends many event types — we only care about these two
      console.log(`Unhandled webhook event type: ${event.type}`);
  }
}