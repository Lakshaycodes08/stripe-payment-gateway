// src/modules/payments/payment.controller.ts

import { FastifyRequest, FastifyReply } from 'fastify';
import { CreatePaymentBody } from '../../types';
import * as paymentService from './payment.service';

// ============================================================
// CREATE PAYMENT
// POST /payments
// Body: { user_id, cart_id }
// Notice: NO amount in body — calculated server-side
// ============================================================
export async function createPayment(
  request: FastifyRequest<{ Body: CreatePaymentBody }>,
  reply: FastifyReply
) {
  const result = await paymentService.createPayment(request.body);

  return reply.status(201).send({
    success: true,
    data: {
      payment: result.payment,
      // Send client_secret to frontend
      // Frontend uses this to complete payment with Stripe.js
      client_secret: result.clientSecret,
    },
  });
}

// ============================================================
// GET PAYMENT HISTORY
// GET /payments/history/:userId
// ============================================================
export async function getPaymentHistory(
  request: FastifyRequest<{ Params: { userId: string } }>,
  reply: FastifyReply
) {
  const userId = parseInt(request.params.userId);

  if (isNaN(userId)) {
    return reply.status(400).send({
      success: false,
      error: 'userId must be a number',
    });
  }

  const payments = await paymentService.getPaymentHistory(userId);

  return reply.status(200).send({
    success: true,
    data: payments,
  });
}