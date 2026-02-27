import { FastifyInstance } from 'fastify';
import * as productController from './product.controller';

export async function productRoutes(fastify: FastifyInstance) {

  // POST /products — create a new product
  fastify.post('/', productController.createProduct);

  // GET /products — list all products
  fastify.get('/', productController.getAllProducts);

  // GET /products/:id — get single product
  fastify.get('/:id', productController.getProductById);
}