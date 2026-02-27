// src/plugins/errorHandler.ts

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';

// ============================================================
// CUSTOM ERROR CLASS
// This lets us throw errors with a specific HTTP status code
// from anywhere in our services.
//
// Example usage in a service:
//   throw new AppError('Product not found', 404)
//   throw new AppError('Not enough stock', 400)
//   throw new AppError('Unauthorized', 401)
//
// Without this, every error would return 500 (server error)
// even when the real problem is a bad request (400)
// ============================================================
export class AppError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number = 500) { //500 = default to server error if not specified
    super(message);          // call parent Error constructor
    this.statusCode = statusCode;
    this.name = 'AppError';  // makes it easy to identify in logs
  }
}

// ============================================================
// ERROR HANDLER PLUGIN
// Registered in app.ts using fastify.setErrorHandler()
// Fastify automatically calls this whenever any route throws
// ============================================================
export function errorHandler(fastify: FastifyInstance): void {
  fastify.setErrorHandler(
    (error: Error, request: FastifyRequest, reply: FastifyReply) => {

      // Log every error with the request context
      // In production you'd use a proper logger like Pino
      fastify.log.error({
        err: error,
        method: request.method,   // GET, POST, etc
        url: request.url,         // which endpoint failed
      });

      // ============================================================
      // IS IT OUR OWN CUSTOM ERROR?
      // If we threw AppError, we set the status code intentionally.
      // Use that status code in the response.
      // ============================================================
      if (error instanceof AppError) {
        return reply.status(error.statusCode).send({
          success: false,
          error: error.message,
        });
      }

      // ============================================================
      // IS IT A FASTIFY VALIDATION ERROR?
      // Fastify validates request bodies automatically if you define
      // a schema. When validation fails, it throws with statusCode 400.
      // ============================================================
      if ('statusCode' in error && (error as any).statusCode === 400) {
        return reply.status(400).send({
          success: false,
          error: 'Validation failed',
          message: error.message,
        });
      }

      // ============================================================
      // IS IT A MYSQL DUPLICATE ENTRY ERROR?
      // MySQL error code 1062 = duplicate entry (UNIQUE KEY violation)
      // Example: trying to create two active carts for same user
      // ============================================================
      if ((error as any).code === 'ER_DUP_ENTRY') {
        return reply.status(409).send({
          success: false,
          error: 'Duplicate entry — resource already exists',
        });
      }

      // ============================================================
      // EVERYTHING ELSE = UNEXPECTED SERVER ERROR
      // Don't leak internal error details to the client.
      // Log the real error, send a generic message.
      // This is important for security — stack traces reveal
      // your internal architecture to potential attackers.
      // ============================================================
      return reply.status(500).send({
        success: false,
        error: 'Internal server error',
      });
    }
  );
}