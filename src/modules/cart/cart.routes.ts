// src/modules/cart/cart.routes.ts

import { FastifyInstance } from 'fastify';
import * as cartController from './cart.controller';

export async function cartRoutes(fastify: FastifyInstance) {

  // POST /cart — add item to cart
  fastify.post('/', cartController.addToCart);

  // GET /cart/:userId — get cart with items
  fastify.get('/:userId', cartController.getCart);
}
