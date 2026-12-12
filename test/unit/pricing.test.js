import { describe, it, expect } from 'vitest';
import { calculateOrderTotals, roundCurrency } from '../../src/services/pricing.js';

describe('Pricing Service', () => {
  it('rounds monetary values to two decimal places', () => {
    expect(roundCurrency(10.005)).toBe(10.01);
    expect(roundCurrency(19.994)).toBe(19.99);
  });

  it('calculates subtotal, tax, and shipping fee below the free-shipping threshold', () => {
    const result = calculateOrderTotals([{ unitPrice: 40, quantity: 2 }]);

    expect(result).toEqual({
      subtotal: 80,
      discount: 0,
      tax: 6.4,
      shipping: 12.99,
      total: 99.39,
    });
  });

  it('waives shipping when discounted subtotal meets the free-shipping threshold', () => {
    const result = calculateOrderTotals([{ unitPrice: 50, quantity: 2 }]);

    expect(result).toEqual({
      subtotal: 100,
      discount: 0,
      tax: 8,
      shipping: 0,
      total: 108,
    });
  });

  it('applies SAVE10 promo code before calculating tax and shipping', () => {
    const result = calculateOrderTotals([{ unitPrice: 50, quantity: 2 }], 'save10');

    expect(result).toEqual({
      subtotal: 100,
      discount: 10,
      tax: 7.2,
      shipping: 12.99,
      total: 110.19,
    });
  });

  it('throws when WELCOME20 is used below its $50 minimum subtotal', () => {
    expect(() => calculateOrderTotals([{ unitPrice: 25, quantity: 1 }], 'WELCOME20')).toThrow(
      'requires a minimum subtotal of $50'
    );
  });

  it('throws on unknown promo codes', () => {
    expect(() => calculateOrderTotals([{ unitPrice: 25, quantity: 1 }], 'FAKE99')).toThrow(
      'is not valid'
    );
  });
});
