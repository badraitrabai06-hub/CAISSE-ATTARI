import type {
  CartItem,
  DiscountType,
  PaymentMethod,
  PeriodFilter,
  PosDatabase,
  Product,
  ProductCategory,
  Sale,
  SaleItem,
  SizeStock,
} from '../types/pos';

export interface CartTotals {
  subtotal: number;
  discountAmount: number;
  total: number;
  itemCount: number;
}

export interface ChangeResult {
  changeDue: number;
  isSufficient: boolean;
  shortfall: number;
}

export interface SalesAnalytics {
  totalRevenue: number;
  completedCount: number;
  voidedCount: number;
  averageBasket: number;
  totalUnitsSold: number;
  estimatedProfit: number;
  byPaymentMethod: Record<PaymentMethod, { count: number; total: number }>;
  topProducts: Array<{
    productId: string;
    name: string;
    sku: string;
    unitsSold: number;
    revenue: number;
  }>;
}

export interface DailySalesSummary {
  dateKey: string;
  completedCount: number;
  voidedCount: number;
  unitsSold: number;
  cashTotal: number;
  cardTotal: number;
  transferTotal: number;
  totalRevenue: number;
  estimatedProfit: number;
}

export interface ProductFormInput {
  name: string;
  sku: string;
  category: ProductCategory;
  price: number;
  costPrice: number;
  color: string;
  image: string;
  sizes: SizeStock[];
}

export interface ProductValidationErrors {
  name?: string;
  sku?: string;
  price?: string;
  costPrice?: string;
  sizes?: string;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatCurrency(amount: number, currency = 'DH'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('fr-MA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
  return `${formatted} ${currency}`;
}

export function formatTicketNumber(seq: number, year = new Date().getFullYear()): string {
  return `TK-${year}-${String(seq).padStart(4, '0')}`;
}

export function getTotalProductStock(product: Pick<Product, 'sizes'>): number {
  return product.sizes.reduce((sum, s) => sum + Math.max(0, s.quantity), 0);
}

export function getStockStatus(
  totalStock: number,
  lowStockThreshold: number,
): 'ok' | 'low' | 'out' {
  if (totalStock <= 0) return 'out';
  if (totalStock <= lowStockThreshold) return 'low';
  return 'ok';
}

export function calculateCartTotals(
  items: CartItem[],
  discountType: DiscountType,
  discountValue: number,
): CartTotals {
  const subtotal = roundMoney(
    items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
  );
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const safeDiscountInput = Number.isFinite(discountValue) ? Math.max(0, discountValue) : 0;

  let rawDiscount = 0;
  if (discountType === 'percent') {
    const clampedPct = Math.min(100, safeDiscountInput);
    rawDiscount = subtotal * (clampedPct / 100);
  } else {
    rawDiscount = Math.min(subtotal, safeDiscountInput);
  }

  const discountAmount = roundMoney(rawDiscount);
  const total = roundMoney(Math.max(0, subtotal - discountAmount));

  return {
    subtotal,
    discountAmount,
    total,
    itemCount,
  };
}

export function calculateChange(total: number, amountReceived: number): ChangeResult {
  const safeTotal = roundMoney(Math.max(0, total));
  const safeReceived = Number.isFinite(amountReceived) ? roundMoney(Math.max(0, amountReceived)) : 0;
  const diff = roundMoney(safeReceived - safeTotal);

  if (diff >= 0) {
    return {
      changeDue: diff,
      isSufficient: true,
      shortfall: 0,
    };
  }

  return {
    changeDue: 0,
    isSufficient: false,
    shortfall: roundMoney(Math.abs(diff)),
  };
}

export function applySaleToProducts(
  products: Product[],
  soldItems: Pick<SaleItem, 'productId' | 'size' | 'quantity'>[],
): Product[] {
  const now = new Date().toISOString();
  return products.map((product) => {
    const matching = soldItems.filter((item) => item.productId === product.id);
    if (matching.length === 0) return product;

    const updatedSizes = product.sizes.map((sizeEntry) => {
      const deducted = matching
        .filter((m) => m.size === sizeEntry.size)
        .reduce((sum, m) => sum + m.quantity, 0);
      if (deducted === 0) return sizeEntry;
      return {
        ...sizeEntry,
        quantity: Math.max(0, sizeEntry.quantity - deducted),
      };
    });

    return {
      ...product,
      sizes: updatedSizes,
      updatedAt: now,
    };
  });
}

export function restoreSaleToProducts(
  products: Product[],
  voidedItems: Pick<SaleItem, 'productId' | 'size' | 'quantity'>[],
): Product[] {
  const now = new Date().toISOString();
  return products.map((product) => {
    const matching = voidedItems.filter((item) => item.productId === product.id);
    if (matching.length === 0) return product;

    const updatedSizes = product.sizes.map((sizeEntry) => {
      const restored = matching
        .filter((m) => m.size === sizeEntry.size)
        .reduce((sum, m) => sum + m.quantity, 0);
      if (restored === 0) return sizeEntry;
      return {
        ...sizeEntry,
        quantity: sizeEntry.quantity + restored,
      };
    });

    return {
      ...product,
      sizes: updatedSizes,
      updatedAt: now,
    };
  });
}

export function getLocalDateKey(input: string | Date | number): string {
  const d = input instanceof Date ? input : new Date(input);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function filterSales(
  sales: Sale[],
  query: string,
  period: PeriodFilter,
  paymentMethod: PaymentMethod | 'all',
  nowMs = Date.now(),
  selectedDate?: string,
): Sale[] {
  const normalizedQuery = query.trim().toLowerCase();
  const nowDate = new Date(nowMs);
  const todayKey = getLocalDateKey(nowDate);
  const yesterdayDate = new Date(nowDate);
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterdayKey = getLocalDateKey(yesterdayDate);

  return sales.filter((sale) => {
    if (paymentMethod !== 'all' && sale.paymentMethod !== paymentMethod) {
      return false;
    }

    const saleMs = new Date(sale.createdAt).getTime();
    const saleDayKey = getLocalDateKey(sale.createdAt);

    if (period === 'today' && saleDayKey !== todayKey) {
      return false;
    }
    if (period === 'yesterday' && saleDayKey !== yesterdayKey) {
      return false;
    }
    if (period === 'date' && selectedDate && saleDayKey !== selectedDate) {
      return false;
    }
    if (period === '7days' && nowMs - saleMs > 7 * 86400 * 1000) {
      return false;
    }
    if (period === '30days' && nowMs - saleMs > 30 * 86400 * 1000) {
      return false;
    }

    if (normalizedQuery) {
      const matchesTicket = sale.ticketNumber.toLowerCase().includes(normalizedQuery);
      const matchesCustomer = sale.customerName.toLowerCase().includes(normalizedQuery);
      const matchesProduct = sale.items.some(
        (item) =>
          item.name.toLowerCase().includes(normalizedQuery) ||
          item.sku.toLowerCase().includes(normalizedQuery),
      );
      if (!matchesTicket && !matchesCustomer && !matchesProduct) {
        return false;
      }
    }

    return true;
  });
}

export function computeDailySummaries(
  sales: Sale[],
  products: Product[] = [],
): DailySalesSummary[] {
  const costMap = new Map<string, number>();
  for (const p of products) {
    costMap.set(p.id, p.costPrice);
  }

  const byDay = new Map<string, DailySalesSummary>();

  for (const sale of sales) {
    const dateKey = getLocalDateKey(sale.createdAt);
    let entry = byDay.get(dateKey);
    if (!entry) {
      entry = {
        dateKey,
        completedCount: 0,
        voidedCount: 0,
        unitsSold: 0,
        cashTotal: 0,
        cardTotal: 0,
        transferTotal: 0,
        totalRevenue: 0,
        estimatedProfit: 0,
      };
      byDay.set(dateKey, entry);
    }

    if (sale.status === 'annulee') {
      entry.voidedCount += 1;
      continue;
    }

    entry.completedCount += 1;
    entry.totalRevenue = roundMoney(entry.totalRevenue + sale.total);
    if (sale.paymentMethod === 'especes') {
      entry.cashTotal = roundMoney(entry.cashTotal + sale.total);
    } else if (sale.paymentMethod === 'carte') {
      entry.cardTotal = roundMoney(entry.cardTotal + sale.total);
    } else {
      entry.transferTotal = roundMoney(entry.transferTotal + sale.total);
    }

    let saleCost = 0;
    for (const item of sale.items) {
      entry.unitsSold += item.quantity;
      saleCost += (costMap.get(item.productId) ?? 0) * item.quantity;
    }
    entry.estimatedProfit = roundMoney(entry.estimatedProfit + (sale.total - saleCost));
  }

  return Array.from(byDay.values()).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
}

export function computeSalesAnalytics(sales: Sale[], products: Product[] = []): SalesAnalytics {
  const costMap = new Map<string, number>();
  for (const p of products) {
    costMap.set(p.id, p.costPrice);
  }

  const byPaymentMethod: Record<PaymentMethod, { count: number; total: number }> = {
    especes: { count: 0, total: 0 },
    carte: { count: 0, total: 0 },
    virement: { count: 0, total: 0 },
  };

  const productPerf = new Map<
    string,
    { productId: string; name: string; sku: string; unitsSold: number; revenue: number }
  >();

  let totalRevenue = 0;
  let completedCount = 0;
  let voidedCount = 0;
  let totalUnitsSold = 0;
  let totalCost = 0;

  for (const sale of sales) {
    if (sale.status === 'annulee') {
      voidedCount += 1;
      continue;
    }

    completedCount += 1;
    totalRevenue = roundMoney(totalRevenue + sale.total);
    byPaymentMethod[sale.paymentMethod].count += 1;
    byPaymentMethod[sale.paymentMethod].total = roundMoney(
      byPaymentMethod[sale.paymentMethod].total + sale.total,
    );

    for (const item of sale.items) {
      totalUnitsSold += item.quantity;
      const unitCost = costMap.get(item.productId) ?? 0;
      totalCost += unitCost * item.quantity;

      const existing = productPerf.get(item.productId);
      if (existing) {
        existing.unitsSold += item.quantity;
        existing.revenue = roundMoney(existing.revenue + item.lineTotal);
      } else {
        productPerf.set(item.productId, {
          productId: item.productId,
          name: item.name,
          sku: item.sku,
          unitsSold: item.quantity,
          revenue: item.lineTotal,
        });
      }
    }
  }

  const averageBasket = completedCount > 0 ? roundMoney(totalRevenue / completedCount) : 0;
  const estimatedProfit = roundMoney(totalRevenue - totalCost);
  const topProducts = Array.from(productPerf.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  return {
    totalRevenue,
    completedCount,
    voidedCount,
    averageBasket,
    totalUnitsSold,
    estimatedProfit,
    byPaymentMethod,
    topProducts,
  };
}

export function validateProductForm(
  input: ProductFormInput,
  existingProducts: Product[] = [],
  editingProductId?: string,
): ProductValidationErrors {
  const errors: ProductValidationErrors = {};

  if (!input.name.trim()) {
    errors.name = 'Le nom du produit est obligatoire.';
  }

  const trimmedSku = input.sku.trim();
  if (!trimmedSku) {
    errors.sku = 'La référence (SKU) est obligatoire.';
  } else {
    const duplicate = existingProducts.some(
      (p) =>
        p.id !== editingProductId && p.sku.trim().toLowerCase() === trimmedSku.toLowerCase(),
    );
    if (duplicate) {
      errors.sku = 'Cette référence SKU existe déjà.';
    }
  }

  if (!Number.isFinite(input.price) || input.price <= 0) {
    errors.price = 'Le prix de vente doit être supérieur à 0.';
  }

  if (!Number.isFinite(input.costPrice) || input.costPrice < 0) {
    errors.costPrice = 'Le prix d’achat ne peut pas être négatif.';
  }

  if (input.sizes.length === 0) {
    errors.sizes = 'Ajoutez au moins une taille pour cet article.';
  } else if (input.sizes.some((s) => !s.size.trim() || !Number.isFinite(s.quantity) || s.quantity < 0)) {
    errors.sizes = 'Chaque taille doit avoir un libellé valide et un stock ≥ 0.';
  }

  return errors;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes(';')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateSalesCsv(sales: Sale[]): string {
  const headers = [
    'Ticket',
    'Date',
    'Client',
    'Caissier',
    'Articles',
    'Sous-total',
    'Remise',
    'Total',
    'Paiement',
    'Statut',
  ];

  const rows = sales.map((sale) => {
    const itemsDesc = sale.items
      .map((i) => `${i.name} (${i.size}) x${i.quantity}`)
      .join(' | ');
    return [
      sale.ticketNumber,
      new Date(sale.createdAt).toLocaleString('fr-FR'),
      sale.customerName,
      sale.cashierName,
      itemsDesc,
      sale.subtotal.toFixed(2),
      sale.discountAmount.toFixed(2),
      sale.total.toFixed(2),
      sale.paymentMethod,
      sale.status,
    ]
      .map(escapeCsvCell)
      .join(';');
  });

  return [headers.join(';'), ...rows].join('\n');
}

export function parseBackupJson(rawJson: string): { data?: PosDatabase; error?: string } {
  try {
    const parsed = JSON.parse(rawJson) as Partial<PosDatabase>;
    if (!parsed || typeof parsed !== 'object') {
      return { error: 'Le fichier JSON est invalide.' };
    }
    if (!Array.isArray(parsed.products) || !Array.isArray(parsed.sales)) {
      return { error: 'Structure de sauvegarde invalide (produits ou ventes manquants).' };
    }
    if (!parsed.settings || typeof parsed.settings.storeName !== 'string') {
      return { error: 'Paramètres de boutique manquants dans la sauvegarde.' };
    }

    return {
      data: {
        version: typeof parsed.version === 'number' ? parsed.version : 1,
        lastSavedAt: new Date().toISOString(),
        nextTicketSeq:
          typeof parsed.nextTicketSeq === 'number' && parsed.nextTicketSeq > 0
            ? parsed.nextTicketSeq
            : parsed.sales.length + 1,
        products: parsed.products,
        sales: parsed.sales,
        settings: parsed.settings,
      },
    };
  } catch {
    return { error: 'Impossible de lire le fichier JSON. Vérifiez le format.' };
  }
}

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  especes: 'Espèces',
  carte: 'Carte bancaire',
  virement: 'Virement / Chèque',
};

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Chaussures',
  'Vestes',
  'Sweats',
  'Ensembles',
  'Chemises',
  'Pantalons',
  'Accessoires',
];
