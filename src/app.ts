// src/app.ts

// ============================================================
// DOTENV MUST BE IMPORTED FIRST — BEFORE ANYTHING ELSE
// It loads .env file into process.env
// If config/env.ts is imported before this line,
// all variables will be undefined and app crashes
// ============================================================
import Fastify from 'fastify';
import cors from '@fastify/cors';

import { config } from './config/env';
import { connectDB } from './db/connection';
import { errorHandler } from './plugins/errorHandler';

// Import all module routes
import { productRoutes } from './modules/products/product.routes';
import { cartRoutes } from './modules/cart/cart.routes';
import { paymentRoutes } from './modules/payments/payment.routes';
import { webhookRoutes } from './modules/webhooks/webhook.routes';

// ============================================================
// CREATE FASTIFY INSTANCE
// logger: true enables Fastify's built-in Pino logger
// It logs every request automatically — method, url, status, time
// In production this is invaluable for debugging
// ============================================================
const fastify = Fastify({
  logger: true,
});

// ============================================================
// BOOTSTRAP FUNCTION
// We use an async function because:
// 1. Fastify plugin registration is async
// 2. DB connection is async
// 3. Server start is async
// Putting everything in one async function keeps it clean
// ============================================================
async function bootstrap(): Promise<void> {

  // ── STEP 1: Register CORS ──────────────────────────────────
  // Allows your frontend (running on a different port/domain)
  // to make requests to this API
  // In production, replace origin: '*' with your actual frontend URL
  await fastify.register(cors, {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  });

  // ── STEP 2: Register centralized error handler ─────────────
  // Must be registered before routes
  // so it can catch errors from all routes
  errorHandler(fastify);

  // ── STEP 3: Register all module routes ────────────────────
  // Each module registers its own routes with a prefix
  // prefix means all product routes start with /products
  // e.g. POST /products, GET /products
  await fastify.register(productRoutes, { prefix: '/products' });
  await fastify.register(cartRoutes,    { prefix: '/cart' });
  await fastify.register(paymentRoutes, { prefix: '/payments' });

  // ============================================================
  // WEBHOOK ROUTE IS SPECIAL — NO PREFIX CHANGE
  // Stripe calls a specific URL you configure in their dashboard
  // We'll use /webhooks/stripe
  // Also note: webhook needs raw body for signature verification
  // We handle that inside the webhook route itself
  // ============================================================
  await fastify.register(webhookRoutes, { prefix: '/webhooks' });

  // ── STEP 4: Connect to database ────────────────────────────
  // connectDB() tests the connection and crashes if DB is down
  // This runs BEFORE we start accepting requests
  await connectDB();

  // ── STEP 5: Start the server ───────────────────────────────
  await fastify.listen({
    port: config.port,
    host: config.host,
  });

  console.log(`🚀 Server running at http://${config.host}:${config.port}`);
}

// ============================================================
// START THE APP
// If bootstrap() throws at any point (DB down, port in use etc)
// we log the error and exit the process cleanly
// ============================================================
bootstrap().catch((error) => {
  console.error('❌ Failed to start server:', error);
  process.exit(1);
});
