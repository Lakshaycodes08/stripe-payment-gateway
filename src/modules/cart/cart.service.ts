// src/modules/cart/cart.service.ts

import pool from '../../db/connection';
import { Cart, CartItem, CartWithItems, AddToCartBody } from '../../types';
import { AppError } from '../../plugins/errorHandler';

// ============================================================
// GET OR CREATE ACTIVE CART FOR USER
// Every user has ONE active cart at a time.
// If they don't have one → create it.
// If they do → return it.
// This is called "upsert" pattern.
// ============================================================
export async function getOrCreateCart(userId: number): Promise<Cart> {
  // Try to find existing active cart
  const [rows] = await pool.query(
    `SELECT * FROM carts WHERE user_id = ? AND status = 'active'`,
    [userId]
  );

  const carts = rows as Cart[];

  // If cart exists, return it
  if (carts.length > 0) {
    return carts[0];
  }

  // Otherwise create a new one
  const [result] = await pool.query(
    `INSERT INTO carts (user_id, status) VALUES (?, 'active')`,
    [userId]
  );

  const insertId = (result as any).insertId;

  const [newRows] = await pool.query(
    `SELECT * FROM carts WHERE id = ?`,
    [insertId]
  );

  return (newRows as Cart[])[0];
}

// ============================================================
// ADD ITEM TO CART
// Steps:
// 1. Get or create active cart for user
// 2. Fetch product to verify it exists and has stock
// 3. Snapshot the price RIGHT NOW from products table
// 4. Insert into cart_items OR update quantity if already exists
//
// WHY SNAPSHOT PRICE?
// Product price can change after user adds to cart.
// We store unit_price at time of adding — that's what they pay.
// ============================================================
export async function addItemToCart(data: AddToCartBody): Promise<CartWithItems> {
  const { user_id, product_id, quantity } = data;

  // Step 1 — get or create cart
  const cart = await getOrCreateCart(user_id);

  // Step 2 — fetch product, verify it exists
  const [productRows] = await pool.query(
    `SELECT * FROM products WHERE id = ?`,
    [product_id]
  );

  const products = productRows as any[];

  if (products.length === 0) {
    throw new AppError(`Product with id ${product_id} not found`, 404);
  }

  const product = products[0];

  // Step 3 — check stock
  if (product.stock < quantity) {
    throw new AppError(
      `Not enough stock. Available: ${product.stock}, Requested: ${quantity}`,
      400
    );
  }

  // Step 4 — insert or update cart item
  // ON DUPLICATE KEY UPDATE handles the case where
  // the same product is added to cart again — just update quantity
  await pool.query(
    `INSERT INTO cart_items (cart_id, product_id, quantity, unit_price)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`,
    [cart.id, product_id, quantity, product.price]
    // ↑ product.price is the SNAPSHOT — stored at time of adding
  );

  // Return full cart with items
  return getCartWithItems(user_id);
}

// ============================================================
// GET CART WITH ALL ITEMS
// Joins cart_items with products to get product names.
// Returns the full cart object with items array inside.
// ============================================================
export async function getCartWithItems(userId: number): Promise<CartWithItems> {
  // First get the active cart
  const cart = await getOrCreateCart(userId);

  // Then get all items in this cart, joined with product names
  const [rows] = await pool.query(
    `SELECT 
      ci.id,
      ci.cart_id,
      ci.product_id,
      ci.quantity,
      ci.unit_price,
      p.name as product_name
     FROM cart_items ci
     JOIN products p ON ci.product_id = p.id
     WHERE ci.cart_id = ?`,
    [cart.id]
  );

  // Calculate total amount
  const items = rows as CartItem[];
  const total = items.reduce((sum, item) => {
    return sum + (item.unit_price * item.quantity);
  }, 0);

  return {
    ...cart,
    items,
    // ============================================================
    // total is in cents — e.g. 99999 means $999.99
    // We add it here so frontend can display it
    // But we NEVER trust this number for charging —
    // payment service recalculates it from DB
    // ============================================================
    total,
  } as any;
}