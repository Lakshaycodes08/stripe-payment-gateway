// src/modules/cart/cart.controller.ts

import { FastifyRequest, FastifyReply } from 'fastify';
import { AddToCartBody } from '../../types';
import * as cartService from './cart.service';

// ============================================================
// ADD ITEM TO CART
// POST /cart
// Body: { user_id, product_id, quantity }
// ============================================================
export async function addToCart(
  request: FastifyRequest<{ Body: AddToCartBody }>,
  reply: FastifyReply
) {
  const cart = await cartService.addItemToCart(request.body);

  return reply.status(200).send({
    success: true,
    data: cart,
  });
}

// ============================================================
// GET CART
// GET /cart/:userId
// ============================================================
export async function getCart(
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

  const cart = await cartService.getCartWithItems(userId);

  return reply.status(200).send({
    success: true,
    data: cart,
  });
}