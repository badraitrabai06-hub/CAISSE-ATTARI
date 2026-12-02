/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Database,
  Download,
  Menu,
  Package,
  Plus,
  ShoppingCart,
  X,
} from 'lucide-react';
import { CheckoutModal } from './components/CheckoutModal';
import { DataSettingsView } from './components/DataSettingsView';
import { InventoryView } from './components/InventoryView';
import { ManualSaleModal, type ManualSalePayload } from './components/ManualSaleModal';
import { PosRegisterView } from './components/PosRegisterView';
import { ProductFormModal } from './components/ProductFormModal';
import { ReceiptModal } from './components/ReceiptModal';
import { SalesManagementView } from './components/SalesManagementView';
import { SizePickerModal } from './components/SizePickerModal';
import { createSeedDatabase } from './data/seedData';
import type {
  ActiveTab,
  CartItem,
  DiscountType,
  PaymentMethod,
  PosDatabase,
  Product,
  ProductCategory,
  Sale,
  SizeStock,
  StoreSettings,
} from './types/pos';
import {
  applySaleToProducts,
  calculateCartTotals,
  formatTicketNumber,
  generateSalesCsv,
  parseBackupJson,
  restoreSaleToProducts,
  roundMoney,
} from './utils/posLogic';
import { downloadTextFile, loadDatabase, saveDatabase } from './utils/storage';

const NAV_ITEMS: Array<{ id: ActiveTab; label: string; Icon: typeof ShoppingCart }> = [
  { id: 'caisse', label: 'Caisse', Icon: ShoppingCart },
  { id: 'ventes', label: 'Gestion des ventes', Icon: BarChart3 },
  { id: 'produits', label: 'Produits & Stock', Icon: Package },
  { id: 'donnees', label: 'Données & Sauvegarde', Icon: Database },
];

export default function App() {
  const [db, setDb] = useState<PosDatabase>(() => loadDatabase());
  const [activeTab, setActiveTab] = useState<ActiveTab>('caisse');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Active POS cart state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [discountType, setDiscountType] = useState<DiscountType>('percent');
  const [discountValue, setDiscountValue] = useState<number>(0);

  // Modals
  const [pickingProduct, setPickingProduct] = useState<Product | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<Sale | null>(null);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [manualSaleOpen, setManualSaleOpen] = useState(false);
  const [manualSaleDefaultDate, setManualSaleDefaultDate] = useState<string | undefined>(undefined);

  // Toast feedback
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);

  const showToast = useCallback((text: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ text, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const commitDb = useCallback(
    (updater: (prev: PosDatabase) => PosDatabase, successMessage?: string) => {
      setDb((prev) => {
        const next = updater(prev);
        const result = saveDatabase(next);
        if (!result.ok && result.error) {
          showToast(result.error, 'error');
        } else if (successMessage) {
          showToast(successMessage, 'ok');
        }
        return { ...next, lastSavedAt: result.savedAt };
      });
    },
    [showToast],
  );

  // Keyboard shortcut F2 on register to open checkout
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2' && activeTab === 'caisse' && cart.length > 0 && !checkoutOpen) {
        e.preventDefault();
        setCheckoutOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, cart.length, checkoutOpen]);

  const handleSelectSizeForCart = (product: Product, size: string) => {
    const sizeEntry = product.sizes.find((s) => s.size === size);
    if (!sizeEntry || sizeEntry.quantity <= 0) return;

    setCart((prev) => {
      const idx = prev.findIndex((item) => item.productId === product.id && item.size === size);
      if (idx >= 0) {
        const current = prev[idx];
        if (current.quantity >= sizeEntry.quantity) return prev;
        return prev.map((item, i) =>
          i === idx
            ? { ...item, quantity: item.quantity + 1, maxStock: sizeEntry.quantity }
            : item,
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          sku: product.sku,
          name: product.name,
          image: product.image,
          size,
          unitPrice: product.price,
          quantity: 1,
          maxStock: sizeEntry.quantity,
        },
      ];
    });
    setPickingProduct(null);
  };

  const handleUpdateCartQty = (productId: string, size: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId || item.size !== size) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          return { ...item, quantity: Math.min(item.maxStock, nextQty) };
        })
        .filter((item): item is CartItem => item !== null),
    );
  };

  const handleRemoveCartItem = (productId: string, size: string) => {
    setCart((prev) => prev.filter((item) => !(item.productId === productId && item.size === size)));
  };

  const handleClearCart = () => {
    setCart([]);
    setCustomerName('');
    setDiscountValue(0);
  };

  const handleCompleteSale = (payload: {
    paymentMethod: PaymentMethod;
    amountReceived: number;
    changeDue: number;
    note: string;
  }) => {
    if (cart.length === 0) return;
    const totals = calculateCartTotals(cart, discountType, discountValue);
    const nowIso = new Date().toISOString();
    const ticketNumber = formatTicketNumber(db.nextTicketSeq);

    const newSale: Sale = {
      id: `sale-${Date.now()}`,
      ticketNumber,
      createdAt: nowIso,
      customerName: customerName.trim() || 'Client comptoir',
      cashierName: db.settings.cashierName,
      items: cart.map((item) => ({
        productId: item.productId,
        sku: item.sku,
        name: item.name,
        image: item.image,
        size: item.size,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        lineTotal: roundMoney(item.unitPrice * item.quantity),
      })),
      subtotal: totals.subtotal,
      discountType,
      discountValue,
      discountAmount: totals.discountAmount,
      total: totals.total,
      paymentMethod: payload.paymentMethod,
      amountReceived: payload.amountReceived,
      changeDue: payload.changeDue,
      status: 'payee',
      note: payload.note || undefined,
    };

    commitDb(
      (prev) => ({
        ...prev,
        nextTicketSeq: prev.nextTicketSeq + 1,
        products: applySaleToProducts(prev.products, newSale.items),
        sales: [newSale, ...prev.sales],
      }),
      `Vente ${ticketNumber} enregistrée.`,
    );

    setCheckoutOpen(false);
    setCart([]);
    setCustomerName('');
    setDiscountValue(0);
    setActiveReceipt(newSale);
  };

  const handleCreateManualSale = (payload: ManualSalePayload) => {
    const subtotal = roundMoney(payload.items.reduce((sum, i) => sum + i.lineTotal, 0));
    const discountAmount = roundMoney(Math.min(subtotal, payload.discountAmount));
    const total = roundMoney(Math.max(0, subtotal - discountAmount));
    const ticketYear = new Date(payload.dateIso).getFullYear();
    const ticketNumber = formatTicketNumber(db.nextTicketSeq, ticketYear);

    const newSale: Sale = {
      id: `sale-${Date.now()}`,
      ticketNumber,
      createdAt: payload.dateIso,
      customerName: payload.customerName,
      cashierName: db.settings.cashierName,
      items: payload.items,
      subtotal,
      discountType: 'fixed',
      discountValue: discountAmount,
      discountAmount,
      total,
      paymentMethod: payload.paymentMethod,
      amountReceived: total,
      changeDue: 0,
      status: 'payee',
      note: payload.note || undefined,
    };

    commitDb(
      (prev) => ({
        ...prev,
        nextTicketSeq: prev.nextTicketSeq + 1,
        products: payload.deductStock
          ? applySaleToProducts(prev.products, newSale.items)
          : prev.products,
        sales: [newSale, ...prev.sales].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        ),
      }),
      `Vente ${ticketNumber} enregistrée.`,
    );

    setManualSaleOpen(false);
    setActiveReceipt(newSale);
  };

  const handleVoidSale = (saleId: string) => {
    const target = db.sales.find((s) => s.id === saleId);
    if (!target || target.status === 'annulee') return;

    commitDb(
      (prev) => ({
        ...prev,
        products: restoreSaleToProducts(prev.products, target.items),
        sales: prev.sales.map((s) => (s.id === saleId ? { ...s, status: 'annulee' } : s)),
      }),
      `Ticket ${target.ticketNumber} annulé — stock réintégré.`,
    );
  };

  const handleSaveProduct = (
    formData: {
      name: string;
      sku: string;
      category: ProductCategory;
      price: number;
      costPrice: number;
      color: string;
      image: string;
      sizes: SizeStock[];
    },
    editingId?: string,
  ) => {
    const nowIso = new Date().toISOString();
    if (editingId) {
      commitDb(
        (prev) => ({
          ...prev,
          products: prev.products.map((p) =>
            p.id === editingId
              ? {
                  ...p,
                  ...formData,
                  updatedAt: nowIso,
                }
              : p,
          ),
        }),
        `Produit "${formData.name}" mis à jour.`,
      );
    } else {
      const created: Product = {
        id: `prod-${Date.now()}`,
        ...formData,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      commitDb(
        (prev) => ({
          ...prev,
          products: [created, ...prev.products],
        }),
        `Produit "${formData.name}" ajouté au catalogue.`,
      );
    }
    setProductModalOpen(false);
    setEditingProduct(null);
  };

  const handleDeleteProduct = (productId: string) => {
    const target = db.products.find((p) => p.id === productId);
    if (!target) return;
    setCart((prev) => prev.filter((item) => item.productId !== productId));
    commitDb(
      (prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== productId),
      }),
      `Produit "${target.name}" supprimé.`,
    );
  };

  const handleUpdateSettings = (settings: StoreSettings) => {
    commitDb((prev) => ({ ...prev, settings }), 'Paramètres enregistrés.');
  };

  const handleExportJsonBackup = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `atelier-caisse-sauvegarde-${dateStamp}.json`,
      JSON.stringify(db, null, 2),
      'application/json;charset=utf-8',
    );
  };

  const handleImportJsonBackup = (rawText: string): { ok: boolean; message: string } => {
    const parsed = parseBackupJson(rawText);
    if (!parsed.data) {
      return { ok: false, message: parsed.error ?? 'Sauvegarde invalide.' };
    }
    const restored = parsed.data;
    const saved = saveDatabase(restored);
    if (!saved.ok) {
      return { ok: false, message: saved.error ?? 'Erreur d’enregistrement.' };
    }
    setDb({ ...restored, lastSavedAt: saved.savedAt });
    setCart([]);
    return {
      ok: true,
      message: `Sauvegarde restaurée : ${restored.products.length} articles et ${restored.sales.length} ventes.`,
    };
  };

  const handleExportSalesCsv = (salesList: Sale[] = db.sales) => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    const csv = '\uFEFF' + generateSalesCsv(salesList);
    downloadTextFile(`ventes-atelier-caisse-${dateStamp}.csv`, csv, 'text/csv;charset=utf-8');
    showToast('Journal des ventes exporté en CSV.');
  };

  const handleResetDemoData = () => {
    const fresh = createSeedDatabase();
    const saved = saveDatabase(fresh);
    setDb({ ...fresh, lastSavedAt: saved.savedAt });
    setCart([]);
    setCustomerName('');
    setDiscountValue(0);
  };

  const cartTotals = calculateCartTotals(cart, discountType, discountValue);

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeTab)!;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#F4F5F7] text-[#0F172A]">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden w-[232px] shrink-0 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex h-14 items-center border-b border-slate-200 px-5">
          <span className="font-display text-base font-extrabold tracking-tight text-slate-900 whitespace-nowrap truncate">
            {db.settings.storeName}
          </span>
        </div>

        <nav aria-label="Navigation principale" className="flex-1 space-y-1 px-3 py-4">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-2.5">
          <div className="text-xs text-slate-500 tabular-nums">
            <p className="font-medium text-slate-700">Données enregistrées</p>
            <p className="mt-0.5">
              {db.products.length} articles · {db.sales.length} ventes
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportJsonBackup}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Sauvegarder (.json)
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu de navigation"
        >
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 flex w-64 flex-col bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-5">
              <span className="font-display text-base font-extrabold text-slate-900 truncate">
                {db.settings.storeName}
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Fermer le menu"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map(({ id, label, Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActiveTab(id);
                      setMobileNavOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] font-semibold'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Workspace Area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Bar (3-zone clean desktop header) */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-5">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Ouvrir le menu"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="font-display text-base font-bold text-slate-900 truncate">
              {activeNavMeta.label}
            </h1>
          </div>

          <p className="hidden text-xs text-slate-500 sm:block whitespace-nowrap">
            Caissier : {db.settings.cashierName} ·{' '}
            {new Date().toLocaleDateString('fr-FR', {
              weekday: 'short',
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}
          </p>

          <div className="shrink-0">
            {activeTab === 'caisse' || activeTab === 'produits' ? (
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setProductModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Nouveau produit
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('caisse')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
              >
                <ShoppingCart className="h-4 w-4" />
                Ouvrir la caisse
              </button>
            )}
          </div>
        </header>

        {/* Active View */}
        <main className="min-h-0 flex-1 overflow-hidden">
          {activeTab === 'caisse' && (
            <PosRegisterView
              products={db.products}
              cart={cart}
              customerName={customerName}
              discountType={discountType}
              discountValue={discountValue}
              nextTicketSeq={db.nextTicketSeq}
              currency={db.settings.currency}
              lowStockThreshold={db.settings.lowStockThreshold}
              onCustomerNameChange={setCustomerName}
              onDiscountTypeChange={setDiscountType}
              onDiscountValueChange={setDiscountValue}
              onPickProduct={setPickingProduct}
              onUpdateCartQty={handleUpdateCartQty}
              onRemoveCartItem={handleRemoveCartItem}
              onClearCart={handleClearCart}
              onOpenCheckout={() => setCheckoutOpen(true)}
              onQuickAddProductModal={() => {
                setEditingProduct(null);
                setProductModalOpen(true);
              }}
            />
          )}

          {activeTab === 'ventes' && (
            <SalesManagementView
              sales={db.sales}
              products={db.products}
              currency={db.settings.currency}
              onViewReceipt={setActiveReceipt}
              onVoidSale={handleVoidSale}
              onExportCsv={handleExportSalesCsv}
              onOpenManualSale={(dateKey) => {
                setManualSaleDefaultDate(dateKey);
                setManualSaleOpen(true);
              }}
            />
          )}

          {activeTab === 'produits' && (
            <InventoryView
              products={db.products}
              currency={db.settings.currency}
              lowStockThreshold={db.settings.lowStockThreshold}
              onAddProduct={() => {
                setEditingProduct(null);
                setProductModalOpen(true);
              }}
              onEditProduct={(product) => {
                setEditingProduct(product);
                setProductModalOpen(true);
              }}
              onDeleteProduct={handleDeleteProduct}
            />
          )}

          {activeTab === 'donnees' && (
            <DataSettingsView
              db={db}
              onUpdateSettings={handleUpdateSettings}
              onExportJsonBackup={handleExportJsonBackup}
              onImportJsonBackup={handleImportJsonBackup}
              onExportSalesCsv={() => handleExportSalesCsv(db.sales)}
              onResetDemoData={handleResetDemoData}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <SizePickerModal
        product={pickingProduct}
        cartItems={cart}
        currency={db.settings.currency}
        onSelectSize={handleSelectSizeForCart}
        onClose={() => setPickingProduct(null)}
      />

      <CheckoutModal
        open={checkoutOpen}
        total={cartTotals.total}
        itemCount={cartTotals.itemCount}
        customerName={customerName}
        currency={db.settings.currency}
        onConfirm={handleCompleteSale}
        onClose={() => setCheckoutOpen(false)}
      />

      <ReceiptModal
        sale={activeReceipt}
        settings={db.settings}
        onClose={() => setActiveReceipt(null)}
      />

      <ProductFormModal
        open={productModalOpen}
        editingProduct={editingProduct}
        existingProducts={db.products}
        currency={db.settings.currency}
        onSave={handleSaveProduct}
        onClose={() => {
          setProductModalOpen(false);
          setEditingProduct(null);
        }}
      />

      <ManualSaleModal
        open={manualSaleOpen}
        products={db.products}
        defaultDate={manualSaleDefaultDate}
        currency={db.settings.currency}
        onSave={handleCreateManualSale}
        onClose={() => setManualSaleOpen(false)}
      />

      {/* Quiet Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 rounded-lg border px-4 py-2.5 text-sm font-medium shadow-lg ${
            toast.tone === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-slate-800 bg-slate-900 text-white'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
