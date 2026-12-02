export type ProductCategory =
  | 'Chaussures'
  | 'Vestes'
  | 'Sweats'
  | 'Ensembles'
  | 'Chemises'
  | 'Pantalons'
  | 'Accessoires';

export type PaymentMethod = 'especes' | 'carte' | 'virement';

export type SaleStatus = 'payee' | 'annulee';

export type DiscountType = 'percent' | 'fixed';

export type PeriodFilter = 'today' | 'yesterday' | '7days' | '30days' | 'all' | 'date';

export type ActiveTab = 'caisse' | 'ventes' | 'produits' | 'donnees';

export interface SizeStock {
  size: string;
  quantity: number;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  price: number;
  costPrice: number;
  image: string;
  color: string;
  sizes: SizeStock[];
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  image: string;
  size: string;
  unitPrice: number;
  quantity: number;
  maxStock: number;
}

export interface SaleItem {
  productId: string;
  sku: string;
  name: string;
  image: string;
  size: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Sale {
  id: string;
  ticketNumber: string;
  createdAt: string;
  customerName: string;
  cashierName: string;
  items: SaleItem[];
  subtotal: number;
  discountType: DiscountType;
  discountValue: number;
  discountAmount: number;
  total: number;
  paymentMethod: PaymentMethod;
  amountReceived: number;
  changeDue: number;
  status: SaleStatus;
  note?: string;
}

export interface StoreSettings {
  storeName: string;
  address: string;
  phone: string;
  cashierName: string;
  currency: string;
  receiptFooter: string;
  lowStockThreshold: number;
}

export interface PosDatabase {
  version: number;
  lastSavedAt: string;
  nextTicketSeq: number;
  products: Product[];
  sales: Sale[];
  settings: StoreSettings;
}
