import { Router } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { getProduct, listProducts } from '../services/inventory.js';

export const productsRouter = Router();

/**
 * Auth-protected inventory summary endpoint for schema & drift testing.
 */
productsRouter.get('/inventory/summary', requireAuth, (req, res) => {
  const products = listProducts();
  const totalUnits = products.reduce((sum, item) => sum + item.stock, 0);

  res.status(200).json({
    requestedBy: req.user.email,
    totalSkus: products.length,
    totalUnits,
    lowStockSkus: products.filter((p) => p.stock <= 5).map((p) => p.sku),
  });
});

/**
 * Public catalog listing endpoint.
 */
productsRouter.get('/', (req, res) => {
  const { category } = req.query;
  const products = listProducts(typeof category === 'string' ? category : undefined);

  res.status(200).json({
    count: products.length,
    products,
  });
});

/**
 * Public single-product lookup by SKU.
 */
productsRouter.get('/:sku', (req, res, next) => {
  const product = getProduct(req.params.sku);
  if (!product) {
    return next(new AppError(404, 'PRODUCT_NOT_FOUND', `Product with SKU "${req.params.sku}" was not found`));
  }
  return res.status(200).json(product);
});
