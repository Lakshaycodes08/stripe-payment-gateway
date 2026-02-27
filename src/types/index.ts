// src/types/index.ts

// ============================================================
// PRODUCT TYPES
// ============================================================

// Shape of a product row from the database
export interface Product {
  id: number;
  name: string;
  description: string | null; // nullable because description is optional
  price: number;              // in cents — e.g. 1999 means $19.99
  stock: number;
  created_at: Date;
}

// What the client sends when creating a product
export interface CreateProductBody {
  name: string;
  description?: string;  // optional
  price: number;         // client sends in cents
  stock: number;
}

// ============================================================
// CART TYPES
// ============================================================

export interface Cart {
  id: number;
  user_id: number;
  status: 'active' | 'checked_out'; // only two valid values
  created_at: Date;
  updated_at: Date;
}

// A cart item joined with product name for display
export interface CartItem {
  id: number;
  cart_id: number;
  product_id: number;
  quantity: number;
  unit_price: number;   // snapshot of price when item was added
  product_name?: string; // joined from products table
}

// What client sends when adding item to cart
export interface AddToCartBody {
  user_id: number;
  product_id: number;
  quantity: number;
}

// Full cart with all its items inside
export interface CartWithItems extends Cart {
  items: CartItem[];
}

// ============================================================
// PAYMENT TYPES
// ============================================================

export interface Payment {
  id: number;
  user_id: number;
  cart_id: number;
  stripe_payment_intent_id: string;
  idempotency_key: string;
  amount: number;   // in cents, calculated server-side
  currency: string;
  status: 'pending' | 'succeeded' | 'failed';
  created_at: Date;
  updated_at: Date;
}

// What client sends to create a payment
export interface CreatePaymentBody {
  user_id: number;
  cart_id: number;
  // Notice: NO amount here
  // Client never sends amount — we calculate it server-side
}

// What Stripe returns when we create a PaymentIntent
// These are the fields we care about from Stripe's response
export interface StripePaymentIntent {
  id: string;               // e.g. "pi_3OxxxxxxxxxxxxxxxxxxxxXX"
  client_secret: string;    // sent to frontend to complete payment
  amount: number;
  currency: string;
  status: string;
}

// ============================================================
// WEBHOOK TYPES
// ============================================================

// Shape of the event Stripe sends to your webhook endpoint
export interface StripeWebhookEvent {
  id: string;
  type: string;   // e.g. "payment_intent.succeeded"
  data: {
    object: StripePaymentIntent;  // the PaymentIntent that triggered the event
  };
}

// ============================================================
// GENERIC API RESPONSE TYPE
// ============================================================

// Every API response in this app follows this shape
// Makes your API predictable and easy to consume
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}