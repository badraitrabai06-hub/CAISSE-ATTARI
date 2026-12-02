import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applySaleToProducts,
  calculateCartTotals,
  calculateChange,
  computeDailySummaries,
  computeSalesAnalytics,
  filterSales,
  generateSalesCsv,
  getLocalDateKey,
  getTotalProductStock,
  parseBackupJson,
  restoreSaleToProducts,
  validateProductForm,
} from './posLogic';
import { createSeedDatabase, INITIAL_PRODUCTS } from '../data/seedData';
import type { CartItem } from '../types/pos';

test('calculateCartTotals computes subtotal, percentage discount, and fixed discount', () => {
  const items: CartItem[] = [
    {
      productId: 'p1',
      sku: 'CH-101',
      name: 'Baskets',
      image: '',
      size: '42',
      unitPrice: 349,
      quantity: 1,
      maxStock: 4,
    },
    {
      productId: 'p2',
      sku: 'VS-204',
      name: 'Veste',
      image: '',
      size: 'L',
      unitPrice: 490,
      quantity: 1,
      maxStock: 5,
    },
  ];

  const pct = calculateCartTotals(items, 'percent', 10);
  assert.equal(pct.subtotal, 839);
  assert.equal(pct.discountAmount, 83.9);
  assert.equal(pct.total, 755.1);
  assert.equal(pct.itemCount, 2);

  const fixed = calculateCartTotals(items, 'fixed', 50);
  assert.equal(fixed.discountAmount, 50);
  assert.equal(fixed.total, 789);

  // Discount cannot exceed subtotal
  const clamped = calculateCartTotals(items, 'fixed', 9999);
  assert.equal(clamped.discountAmount, 839);
  assert.equal(clamped.total, 0);
});

test('calculateChange computes change due and shortfall accurately', () => {
  const ok = calculateChange(755.1, 800);
  assert.equal(ok.isSufficient, true);
  assert.equal(ok.changeDue, 44.9);
  assert.equal(ok.shortfall, 0);

  const short = calculateChange(500, 450);
  assert.equal(short.isSufficient, false);
  assert.equal(short.changeDue, 0);
  assert.equal(short.shortfall, 50);
});

test('applySaleToProducts deducts exact size stock and restoreSaleToProducts restores it', () => {
  const sneakers = INITIAL_PRODUCTS[0];
  const initial42 = sneakers.sizes.find((s) => s.size === '42')!.quantity;
  const sold = [{ productId: sneakers.id, size: '42', quantity: 2 }];

  const afterSale = applySaleToProducts(INITIAL_PRODUCTS, sold);
  const after42 = afterSale[0].sizes.find((s) => s.size === '42')!.quantity;
  assert.equal(after42, initial42 - 2);
  assert.equal(getTotalProductStock(afterSale[0]), getTotalProductStock(sneakers) - 2);

  const restored = restoreSaleToProducts(afterSale, sold);
  assert.equal(restored[0].sizes.find((s) => s.size === '42')!.quantity, initial42);
});

test('computeSalesAnalytics excludes voided sales and computes payment breakdown', () => {
  const db = createSeedDatabase();
  db.sales[0].status = 'annulee'; // void sale-0004 (710 DH)
  const analytics = computeSalesAnalytics(db.sales, db.products);

  assert.equal(analytics.voidedCount, 1);
  assert.equal(analytics.completedCount, 3);
  assert.equal(analytics.totalRevenue, 580 + 420 + 722);
  assert.equal(analytics.byPaymentMethod.especes.count, 2);
  assert.equal(analytics.byPaymentMethod.virement.count, 1);
  assert.equal(analytics.byPaymentMethod.carte.count, 0);
});

test('filterSales filters by query, period, payment method, and exact date', () => {
  const db = createSeedDatabase();
  const byQuery = filterSales(db.sales, 'Youssef', 'all', 'all');
  assert.equal(byQuery.length, 1);
  assert.equal(byQuery[0].ticketNumber, 'TK-2026-0004');

  const byCard = filterSales(db.sales, '', 'all', 'carte');
  assert.equal(byCard.length, 1);

  const exactDateKey = getLocalDateKey(db.sales[2].createdAt);
  const byExactDate = filterSales(db.sales, '', 'date', 'all', Date.now(), exactDateKey);
  assert.ok(byExactDate.some((s) => s.id === db.sales[2].id));
});

test('computeDailySummaries groups sales by calendar day and sorts newest first', () => {
  const db = createSeedDatabase();
  const summaries = computeDailySummaries(db.sales, db.products);
  assert.ok(summaries.length >= 2);
  for (let i = 1; i < summaries.length; i++) {
    assert.ok(summaries[i - 1].dateKey >= summaries[i].dateKey);
  }
  const totalFromDays = summaries.reduce((sum, d) => sum + d.totalRevenue, 0);
  const analytics = computeSalesAnalytics(db.sales, db.products);
  assert.equal(Math.round(totalFromDays * 100), Math.round(analytics.totalRevenue * 100));
});

test('validateProductForm catches empty fields, duplicate SKU, and invalid prices', () => {
  const errors = validateProductForm(
    {
      name: '  ',
      sku: 'CH-101',
      category: 'Chaussures',
      price: 0,
      costPrice: -10,
      color: 'Blanc',
      image: '',
      sizes: [],
    },
    INITIAL_PRODUCTS,
  );

  assert.ok(errors.name);
  assert.ok(errors.sku);
  assert.ok(errors.price);
  assert.ok(errors.costPrice);
  assert.ok(errors.sizes);
});

test('generateSalesCsv and parseBackupJson round-trip valid data and reject malformed JSON', () => {
  const db = createSeedDatabase();
  const csv = generateSalesCsv(db.sales);
  assert.ok(csv.startsWith('Ticket;Date;Client;'));
  assert.ok(csv.includes('TK-2026-0004'));

  const validParsed = parseBackupJson(JSON.stringify(db));
  assert.ok(validParsed.data);
  assert.equal(validParsed.data!.products.length, 6);

  const invalidParsed = parseBackupJson('{not json');
  assert.ok(invalidParsed.error);
});
