// src/modules/products/product.service.ts

import pool from '../../db/connection';
import { Product, CreateProductBody } from '../../types';
import { AppError } from '../../plugins/errorHandler';

// ============================================================
// CREATE A PRODUCT
// Inserts a new product into the products table.
// Price comes in as cents from the client (e.g. 1999 = $19.99)
// We trust this because only admins create products —
// but in a real app you'd have auth middleware here.
// ============================================================
export async function createProduct(data: CreateProductBody): Promise<Product> {
  const { name, description, price, stock } = data;

  const [result] = await pool.query(
    `INSERT INTO products (name, description, price, stock) 
     VALUES (?, ?, ?, ?)`,
    [name, description ?? null, price, stock]
  );

  // result.insertId gives us the auto-incremented ID MySQL assigned
  const insertId = (result as any).insertId;

  // Fetch and return the newly created product
  return getProductById(insertId);
}

// ============================================================
// GET ALL PRODUCTS
// Simple SELECT — returns all products in the store.
// In production you'd add pagination (LIMIT, OFFSET).
// ============================================================
export async function getAllProducts(): Promise<Product[]> {
  const [rows] = await pool.query(
    `SELECT * FROM products ORDER BY created_at DESC`
  );
  return rows as Product[];
}

// ============================================================
// GET SINGLE PRODUCT BY ID
// Used internally by other services too (e.g. cart service
// needs to fetch price when adding item to cart)
// Throws 404 if not found — errorHandler catches this.
// ============================================================
export async function getProductById(id: number): Promise<Product> {
  const [rows] = await pool.query(
    `SELECT * FROM products WHERE id = ?`,
    [id]
  );

  const products = rows as Product[];

  if (products.length === 0) {
    throw new AppError(`Product with id ${id} not found`, 404);
  }

  return products[0];
}