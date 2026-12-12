import { AppError } from '../middleware/errorHandler.js';

const DEFAULT_CATALOG = {
  'SKU-LAPTOP-01': {
    sku: 'SKU-LAPTOP-01',
    name: 'Mechanical Keyboard',
    category: 'peripherals',
    unitPrice: 89.99,
    currency: 'USD',
    stock: 15,
  },
  'SKU-MOUSE-02': {
    sku: 'SKU-MOUSE-02',
    name: 'Wireless Mouse',
    category: 'peripherals',
    unitPrice: 39.99,
    currency: 'USD',
    stock: 25,
  },
  'SKU-CABLE-03': {
    sku: 'SKU-CABLE-03',
    name: 'USB-C Braided Cable',
    category: 'accessories',
    unitPrice: 14.99,
    currency: 'USD',
    stock: 50,
  },
  'SKU-LIMITED-99': {
    sku: 'SKU-LIMITED-99',
    name: 'Collector Desk Mat',
    category: 'accessories',
    unitPrice: 49.99,
    currency: 'USD',
    stock: 2,
  },
};

let catalog = structuredClone(DEFAULT_CATALOG);

/**
 * Resets the in-memory catalog to its initial seed state (used by tests).
 */
export function resetInventory() {
  catalog = structuredClone(DEFAULT_CATALOG);
}

/**
 * Lists all catalog products with derived availability flag.
 * @param {string} [category]
 */
export function listProducts(category) {
  const items = Object.values(catalog).map((p) => ({
    ...p,
    inStock: p.stock > 0,
  }));

  if (!category) return items;
  return items.filter((p) => p.category.toLowerCase() === category.toLowerCase());
}

/**
 * Looks up a product by SKU.
 * @param {string} sku
 */
export function getProduct(sku) {
  const product = catalog[sku];
  if (!product) return null;
  return { ...product, inStock: product.stock > 0 };
}

/**
 * Validates and reserves stock for all requested line items atomically.
 * @param {Array<{ sku: string, quantity: number }>} requestedItems
 * @returns {Array<{ sku: string, name: string, unitPrice: number, quantity: number }>}
 */
export function reserveItems(requestedItems) {
  if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
    throw new AppError(400, 'INVALID_ITEMS', 'Request body must include a non-empty items array');
  }

  const resolved = requestedItems.map(({ sku, quantity }) => {
    if (!sku || typeof sku !== 'string') {
      throw new AppError(400, 'INVALID_SKU', 'Each item must specify a valid string sku');
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new AppError(400, 'INVALID_QUANTITY', `Quantity for ${sku} must be a positive integer`);
    }

    const product = catalog[sku];
    if (!product) {
      throw new AppError(404, 'PRODUCT_NOT_FOUND', `Product with SKU "${sku}" was not found`);
    }
    if (product.stock < quantity) {
      throw new AppError(
        409,
        'INSUFFICIENT_STOCK',
        `Insufficient stock for ${sku}: requested ${quantity}, available ${product.stock}`
      );
    }

    return { product, quantity };
  });

  // Deduct stock only after all items pass validation
  return resolved.map(({ product, quantity }) => {
    product.stock -= quantity;
    return {
      sku: product.sku,
      name: product.name,
      unitPrice: product.unitPrice,
      quantity,
    };
  });
}
