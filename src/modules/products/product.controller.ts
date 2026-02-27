// src/modules/products/product.controller.ts

import { FastifyRequest, FastifyReply } from 'fastify';
import { CreateProductBody } from '../../types';
import * as productService from './product.service';

// ============================================================
// CREATE PRODUCT
// POST /products
// Body: { name, description?, price, stock }
// ============================================================
export async function createProduct(
  request: FastifyRequest<{ Body: CreateProductBody }>,
  reply: FastifyReply
) {
  // Service does all the work — controller just calls it
  const product = await productService.createProduct(request.body);

  // 201 = Created (not 200 — that's for GET)
  return reply.status(201).send({
    success: true,
    data: product,
  });
}

// ============================================================
// GET ALL PRODUCTS
// GET /products
// ============================================================
export async function getAllProducts(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const products = await productService.getAllProducts();

  return reply.status(200).send({
    success: true,
    data: products,
  });
}

// ============================================================
// GET PRODUCT BY ID
// GET /products/:id
// ============================================================
export async function getProductById(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  // URL params are always strings — convert to number
  const id = parseInt(request.params.id);

  if (isNaN(id)) {
    return reply.status(400).send({
      success: false,
      error: 'Product id must be a number',
    });
  }

  const product = await productService.getProductById(id);

  return reply.status(200).send({
    success: true,
    data: product,
  });
}