// src/config/env.ts
import dotenv from 'dotenv';

// Load .env file FIRST before reading any process.env values
dotenv.config();

function getEnvVariable(key: string): string {
  const value = process.env[key];
  if (!value || value.trim() === '') {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value.trim();
}

function getEnvNumber(key: string): number {
  const value = getEnvVariable(key);
  const num = Number(value);
  if (isNaN(num)) {
    throw new Error(`Environment variable ${key} must be a number, got: ${value}`);
  }
  return num;
}

export const config = {
  port: getEnvNumber('PORT'),
  host: getEnvVariable('HOST'),
  db: {
    host:     getEnvVariable('DB_HOST'),
    port:     getEnvNumber('DB_PORT'),
    user:     getEnvVariable('DB_USER'),
    password: getEnvVariable('DB_PASSWORD'),
    name:     getEnvVariable('DB_NAME'),
  },
  stripe: {
    secretKey:     getEnvVariable('STRIPE_SECRET_KEY'),
    webhookSecret: getEnvVariable('STRIPE_WEBHOOK_SECRET'),
  },
} as const;

export type Config = typeof config;