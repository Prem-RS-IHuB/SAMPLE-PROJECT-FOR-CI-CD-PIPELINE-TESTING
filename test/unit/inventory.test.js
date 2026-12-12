import { describe, it, expect, beforeEach } from 'vitest';
import { getProduct, listProducts, reserveItems, resetInventory } from '../../src/services/inventory.js';

describe('Inventory Service', () => {
  beforeEach(() => {
    resetInventory();
  });

  it('lists all products with inStock status and filters by category', () => {
    const all = listProducts();
    expect(all).toHaveLength(4);
    expect(all.every((p) => p.inStock === true)).toBe(true);

    const peripherals = listProducts('peripherals');
    expect(peripherals).toHaveLength(2);
    expect(peripherals.map((p) => p.sku)).toEqual(['SKU-LAPTOP-01', 'SKU-MOUSE-02']);
  });

  it('returns null when looking up an unknown SKU', () => {
    expect(getProduct('SKU-DOES-NOT-EXIST')).toBeNull();
  });

  it('reserves stock and deducts quantities on valid orders', () => {
    const reserved = reserveItems([
      { sku: 'SKU-LAPTOP-01', quantity: 2 },
      { sku: 'SKU-CABLE-03', quantity: 5 },
    ]);

    expect(reserved).toHaveLength(2);
    expect(getProduct('SKU-LAPTOP-01').stock).toBe(13);
    expect(getProduct('SKU-CABLE-03').stock).toBe(45);
  });

  it('does not deduct any stock when a later item has insufficient inventory', () => {
    expect(() =>
      reserveItems([
        { sku: 'SKU-MOUSE-02', quantity: 3 },
        { sku: 'SKU-LIMITED-99', quantity: 10 },
      ])
    ).toThrow('Insufficient stock for SKU-LIMITED-99');

    expect(getProduct('SKU-MOUSE-02').stock).toBe(25);
    expect(getProduct('SKU-LIMITED-99').stock).toBe(2);
  });

  it('throws on empty items, invalid SKU, or non-integer quantity', () => {
    expect(() => reserveItems([])).toThrow('non-empty items array');
    expect(() => reserveItems([{ sku: '', quantity: 1 }])).toThrow('valid string sku');
    expect(() => reserveItems([{ sku: 'SKU-MOUSE-02', quantity: 1.5 }])).toThrow('positive integer');
    expect(() => reserveItems([{ sku: 'SKU-UNKNOWN', quantity: 1 }])).toThrow('was not found');
  });
});
