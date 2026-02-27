// src/modules/payments/stripe.client.ts

import axios from 'axios';
import { config } from '../../config/env';
import { StripePaymentIntent } from '../../types';

// ============================================================
// STRIPE API BASE URL
// All Stripe REST API calls go to this base URL.
// We're NOT using the Stripe npm package —
// we're calling the API directly with Axios.
// This is exactly what the SDK does internally anyway.
// ============================================================
const STRIPE_API_URL = 'https://api.stripe.com/v1';

// ============================================================
// STRIPE AXIOS INSTANCE
// We create a dedicated axios instance for Stripe calls.
// This lets us set default headers once instead of
// repeating them in every function.
//
// WHY BASIC AUTH?
// Stripe uses HTTP Basic Auth where:
// username = your secret key
// password = empty string
// axios auth: { username, password } handles this automatically
// ============================================================
const stripeAxios = axios.create({
  baseURL: STRIPE_API_URL,
  auth: {
    username: config.stripe.secretKey,
    password: '', // Stripe only needs username (secret key)
  },
  headers: {
    // ============================================================
    // WHY application/x-www-form-urlencoded?
    // Stripe's REST API does NOT accept JSON body.
    // It only accepts form-encoded data.
    // This is different from most modern APIs.
    // ============================================================
    'Content-Type': 'application/x-www-form-urlencoded',
  },
});

// ============================================================
// CREATE PAYMENT INTENT
// A PaymentIntent represents ONE payment attempt.
// We create it on our server, then send client_secret
// to the frontend so they can complete the payment.
//
// PARAMETERS:
// amount       — in cents (we calculate this server-side)
// currency     — 'usd', 'inr', etc.
// idempotencyKey — prevents duplicate PaymentIntents on retry
//
// WHY IDEMPOTENCY KEY?
// If network fails after Stripe creates the intent but before
// we get the response, our server might retry.
// Without idempotency key → two PaymentIntents → double charge.
// With idempotency key → Stripe returns same intent → safe.
// ============================================================
export async function createPaymentIntent(
  amount: number,
  currency: string,
  idempotencyKey: string
): Promise<StripePaymentIntent> {

  try {
    const response = await stripeAxios.post(
      '/payment_intents',
      // ============================================================
      // URLSearchParams converts our data to form-encoded format
      // Instead of: { amount: 1999, currency: 'usd' }
      // It sends: amount=1999&currency=usd
      // That's what Stripe expects
      // ============================================================
      new URLSearchParams({
        amount: amount.toString(),
        currency: currency,
        // automatic_payment_methods tells Stripe to handle
        // payment method selection automatically
        'automatic_payment_methods[enabled]': 'true',
      }).toString(),
      {
        headers: {
          // ============================================================
          // IDEMPOTENCY KEY HEADER
          // This is how we tell Stripe "if you already processed
          // a request with this key, just return that result"
          // Stripe stores results for 24 hours per key
          // ============================================================
          'Idempotency-Key': idempotencyKey,
        },
      }
    );

    return response.data as StripePaymentIntent;

  } catch (error: any) {
    // ============================================================
    // STRIPE ERROR HANDLING
    // Stripe returns errors in a specific format:
    // { error: { message: '...', type: '...', code: '...' } }
    // We extract the message and throw it as our AppError
    // ============================================================
    const stripeError = error?.response?.data?.error?.message
      || 'Failed to create PaymentIntent';

    throw new Error(`Stripe error: ${stripeError}`);
  }
}

// ============================================================
// RETRIEVE PAYMENT INTENT
// Used to check the current status of a payment.
// Useful for verifying payment status if webhook is delayed.
// ============================================================
export async function retrievePaymentIntent(
  paymentIntentId: string
): Promise<StripePaymentIntent> {

  try {
    const response = await stripeAxios.get(
      `/payment_intents/${paymentIntentId}`
    );
    return response.data as StripePaymentIntent;

  } catch (error: any) {
    const stripeError = error?.response?.data?.error?.message
      || 'Failed to retrieve PaymentIntent';
    throw new Error(`Stripe error: ${stripeError}`);
  }
}