# Stripe Payment Gateway

A production-style payment integration backend built with Fastify, TypeScript, and MySQL - using Stripe REST API directly (no Stripe SDK).

## Tech Stack

- **Runtime**: Node.js
- **Framework**: Fastify
- **Language**: TypeScript
- **Database**: MySQL (mysql2/promise)
- **HTTP Client**: Axios
- **Payment**: Stripe REST API (no SDK)

## Project Structure
```
src/
├── config/         # Environment configuration
├── db/             # MySQL connection + migrations
├── modules/
│   ├── products/   # Product management
│   ├── cart/       # Cart management
│   ├── payments/   # Stripe PaymentIntent
│   └── webhooks/   # Stripe webhook handler
├── plugins/        # Fastify error handler
├── types/          # TypeScript interfaces
└── app.ts          # App entry point
```

## Features

- ✅ Add and list products
- ✅ Add items to cart
- ✅ Create Stripe PaymentIntent (server-side amount calculation)
- ✅ Store payment records in MySQL
- ✅ Handle Stripe webhooks (`payment_intent.succeeded`, `payment_intent.payment_failed`)
- ✅ Update payment status based on webhook events
- ✅ Clear cart on successful payment
- ✅ Payment history endpoint
- ✅ Idempotency key implementation
- ✅ Manual webhook signature verification using Node.js `crypto`
- ✅ MySQL transactions for payment + cart updates
- ✅ Centralized error handling
- ✅ Modular architecture

## API Endpoints

### Products
```
GET    /products         → List all products
POST   /products         → Add a product
```

### Cart
```
GET    /cart/:userId     → Get user cart
POST   /cart             → Add item to cart
```

### Payments
```
POST   /payments                    → Create PaymentIntent
GET    /payments/history/:userId    → Payment history
```

### Webhooks
```
POST   /webhooks/stripe  → Handle Stripe events
```

## Key Engineering Decisions

### Why calculate amount server-side?
The frontend never sends the price. The backend always calculates the total from the database. This prevents users from manipulating the price in the request.

### Why use webhooks?
`confirmPayment` on the frontend only tells the user the payment succeeded. Webhooks are Stripe's official server-to-server notification. They are the source of truth for updating our database.

### Why idempotency keys?
If a network request fails and retries, idempotency keys prevent creating duplicate PaymentIntents for the same cart. Stripe will return the same PaymentIntent if the same key is used.

### Why smallest currency unit (cents)?
Stripe requires amounts in the smallest currency unit to avoid floating point precision errors. `$9.99` is sent as `999`.

### How does webhook signature verification work?
Stripe signs every webhook with a HMAC-SHA256 signature using your webhook secret. We manually verify this using Node.js `crypto.timingSafeEqual()` — without relying on the Stripe SDK.

### Why MySQL transactions?
When a payment succeeds, we need to update the payment status AND clear the cart atomically. If one fails, both rollback. This prevents data inconsistency.

## Setup

### 1. Clone the repo
```bash
git clone https://github.com/Lakshaycodes08/stripe-payment-gateway.git
cd stripe-payment-gateway
```

### 2. Install dependencies
```bash
npm install
```

### 3. Create `.env` file
```env
PORT=3000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=stripe_payment_db
STRIPE_SECRET_KEY=sk_test_your_key
STRIPE_WEBHOOK_SECRET=whsec_your_secret
```

### 4. Run database migrations
```bash
mysql -u root -p < src/db/migrations/init.sql
```

### 5. Start the server
```bash
npm run dev
```

### 6. Listen for webhooks (Stripe CLI)
```bash
stripe listen --forward-to localhost:3000/webhooks/stripe
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| `PORT` | Server port (default: 3000) |
| `DB_HOST` | MySQL host |
| `DB_USER` | MySQL username |
| `DB_PASSWORD` | MySQL password |
| `DB_NAME` | Database name |
| `STRIPE_SECRET_KEY` | Stripe secret key (sk_test_) |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |

## Test Card
```
Card Number: 4242 4242 4242 4242
Expiry:      12/28
CVC:         123
```

## Author

Lakshay — [GitHub](https://github.com/Lakshaycodes08)
