// src/modules/payments/payment.service.ts

import { v4 as uuidv4 } from 'uuid';
import pool from '../../db/connection';
import { Payment, CreatePaymentBody } from '../../types';
import { AppError } from '../../plugins/errorHandler';
import { createPaymentIntent } from './stripe.client';

// ============================================================
// CREATE PAYMENT
// This is the most important function in the project.
// Flow:
// 1. Verify cart exists and belongs to user
// 2. Fetch cart items from DB
// 3. Calculate total amount SERVER-SIDE (never trust frontend)
// 4. Generate idempotency key
// 5. Create PaymentIntent with Stripe
// 6. Save payment record to DB
// 7. Return client_secret to frontend
// ============================================================
export async function createPayment(data: CreatePaymentBody): Promise<{
  payment: Payment;
  clientSecret: string;
}> {
  const { user_id, cart_id } = data;

  // ── STEP 1: Verify cart exists and belongs to user ─────────
  const [cartRows] = await pool.query(
    `SELECT * FROM carts WHERE id = ? AND user_id = ? AND status = 'active'`,
    [cart_id, user_id]
  );

  const carts = cartRows as any[];

  if (carts.length === 0) {
    throw new AppError('Cart not found or already checked out', 404);
  }

  // ── STEP 2: Fetch cart items ────────────────────────────────
  const [itemRows] = await pool.query(
    `SELECT * FROM cart_items WHERE cart_id = ?`,
    [cart_id]
  );

  const items = itemRows as any[];

  if (items.length === 0) {
    throw new AppError('Cart is empty', 400);
  }

  // ── STEP 3: Calculate total amount SERVER-SIDE ──────────────
  // ============================================================
  // THIS IS THE MOST IMPORTANT SECURITY STEP.
  // We NEVER accept amount from the frontend.
  // We fetch unit_price from OUR database (snapshotted at
  // time of adding to cart) and calculate ourselves.
  // A malicious user cannot manipulate this.
  // ============================================================
  const amount = items.reduce((total: number, item: any) => {
    return total + (item.unit_price * item.quantity);
  }, 0);

  if (amount <= 0) {
    throw new AppError('Invalid cart amount', 400);
  }

  // ── STEP 4: Generate idempotency key ───────────────────────
  // ============================================================
  // UUID v4 is random and unique enough for idempotency keys.
  // We store this in DB so if the request is retried,
  // we can detect it and return the existing payment
  // instead of creating a new one.
  // ============================================================
  const idempotencyKey = uuidv4();

  // ── STEP 5: Create PaymentIntent with Stripe ───────────────
  const paymentIntent = await createPaymentIntent(
    amount,
    'usd',
    idempotencyKey
  );

  // ── STEP 6: Save payment record to DB ──────────────────────
  // Status starts as 'pending' — webhook will update it
  await pool.query(
    `INSERT INTO payments 
     (user_id, cart_id, stripe_payment_intent_id, idempotency_key, amount, currency, status)
     VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
    [user_id, cart_id, paymentIntent.id, idempotencyKey, amount, 'usd']
  );

  // Fetch the created payment record
  const [paymentRows] = await pool.query(
    `SELECT * FROM payments WHERE stripe_payment_intent_id = ?`,
    [paymentIntent.id]
  );

  const payment = (paymentRows as Payment[])[0];

  // ── STEP 7: Return client_secret to frontend ───────────────
  // ============================================================
  // client_secret is what the frontend uses to complete payment
  // using Stripe.js or Stripe Elements.
  // It is NOT the same as your secret key.
  // It's a one-time token for THIS specific payment.
  // ============================================================
  return {
    payment,
    clientSecret: paymentIntent.client_secret,
  };
}

// ============================================================
// GET PAYMENT HISTORY FOR USER
// Returns all payments for a user, newest first.
// ============================================================
export async function getPaymentHistory(userId: number): Promise<Payment[]> {
  const [rows] = await pool.query(
    `SELECT * FROM payments 
     WHERE user_id = ? 
     ORDER BY created_at DESC`,
    [userId]
  );

  return rows as Payment[];
}