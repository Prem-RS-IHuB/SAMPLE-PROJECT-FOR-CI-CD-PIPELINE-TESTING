/**
 * Runtime configuration with safe defaults for local development, Docker, and CI tests.
 */
export const env = {
  host: process.env.HOST ?? '0.0.0.0',
  port: Number(process.env.PORT ?? 3001),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  appEnv: process.env.APP_ENV ?? 'DEV',
  appVersion: process.env.APP_VERSION ?? 'v2.5.0-dev.14',
  jwtSecret: process.env.JWT_SECRET ?? 'dev-checkout-secret-key',
  taxRate: Number(process.env.TAX_RATE ?? 0.08),
  freeShippingThreshold: Number(process.env.FREE_SHIPPING_THRESHOLD ?? 100),
  shippingFee: Number(process.env.SHIPPING_FEE ?? 12.99),
};
