import { FastifyInstance } from 'fastify';
import * as paymentController from './payment.controller';

export async function paymentRoutes(fastify: FastifyInstance) {

  // POST /payments — create payment intent
  fastify.post('/', paymentController.createPayment);

  // GET /payments/history/:userId — payment history
  fastify.get('/history/:userId', paymentController.getPaymentHistory);
}