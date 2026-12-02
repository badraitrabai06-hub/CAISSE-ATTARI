import { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, Plus, Trash2, X } from 'lucide-react';
import type { PaymentMethod, Product, SaleItem } from '../types/pos';
import { formatCurrency, getLocalDateKey, roundMoney } from '../utils/posLogic';
import { ProductImage } from './ProductImage';

export interface ManualSalePayload {
  dateIso: string;
  customerName: string;
  items: SaleItem[];
  discountAmount: number;
  paymentMethod: PaymentMethod;
  deductStock: boolean;
  note: string;
}

interface ManualSaleModalProps {
  open: boolean;
  products: Product[];
  defaultDate?: string;
  currency: string;
  onSave: (payload: ManualSalePayload) => void;
  onClose: () => void;
}

export function ManualSaleModal({
  open,
  products,
  defaultDate,
  currency,
  onSave,
  onClose,
}: ManualSaleModalProps) {
  const [saleDate, setSaleDate] = useState(() => defaultDate || getLocalDateKey(new Date()));
  const [saleTime, setSaleTime] = useState(() => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  });
  const [customerName, setCustomerName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('especes');
  const [discountInput, setDiscountInput] = useState('0');
  const [deductStock, setDeductStock] = useState(true);
  const [note, setNote] = useState('');

  // Line item builder
  const [selectedProductId, setSelectedProductId] = useState<string>(products[0]?.id ?? '');
  const [selectedSize, setSelectedSize] = useState<string>(products[0]?.sizes[0]?.size ?? '');
  const [selectedQty, setSelectedQty] = useState<string>('1');
  const [items, setItems] = useState<SaleItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const now = new Date();
    setSaleDate(defaultDate || getLocalDateKey(now));
    setSaleTime(
      `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    );
    setCustomerName('');
    setPaymentMethod('especes');
    setDiscountInput('0');
    setDeductStock(true);
    setNote('');
    setItems([]);
    setError(null);
    if (products.length > 0) {
      setSelectedProductId(products[0].id);
      setSelectedSize(products[0].sizes[0]?.size ?? '');
      setSelectedQty('1');
    }
  }, [open, defaultDate, products]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const currentProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? products[0] ?? null,
    [products, selectedProductId],
  );

  useEffect(() => {
    if (currentProduct && !currentProduct.sizes.some((s) => s.size === selectedSize)) {
      setSelectedSize(currentProduct.sizes[0]?.size ?? '');
    }
  }, [currentProduct, selectedSize]);

  if (!open) return null;

  const subtotal = roundMoney(items.reduce((sum, item) => sum + item.lineTotal, 0));
  const rawDiscount = Math.max(0, Number.parseFloat(discountInput.replace(',', '.')) || 0);
  const discountAmount = roundMoney(Math.min(subtotal, rawDiscount));
  const total = roundMoney(Math.max(0, subtotal - discountAmount));

  const handleAddLineItem = () => {
    if (!currentProduct) return;
    const qty = Math.max(1, Number.parseInt(selectedQty, 10) || 1);
    const size = selectedSize || currentProduct.sizes[0]?.size || 'Unique';
    setError(null);

    setItems((prev) => {
      const idx = prev.findIndex(
        (i) => i.productId === currentProduct.id && i.size === size,
      );
      if (idx >= 0) {
        return prev.map((entry, i) => {
          if (i !== idx) return entry;
          const nextQty = entry.quantity + qty;
          return {
            ...entry,
            quantity: nextQty,
            lineTotal: roundMoney(entry.unitPrice * nextQty),
          };
        });
      }
      return [
        ...prev,
        {
          productId: currentProduct.id,
          sku: currentProduct.sku,
          name: currentProduct.name,
          image: currentProduct.image,
          size,
          unitPrice: currentProduct.price,
          quantity: qty,
          lineTotal: roundMoney(currentProduct.price * qty),
        },
      ];
    });
    setSelectedQty('1');
  };

  const handleRemoveItem = (index: number) => {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!saleDate) {
      setError('Veuillez choisir une date valide.');
      return;
    }
    if (items.length === 0) {
      setError('Ajoutez au moins un article vendu avant d’enregistrer.');
      return;
    }

    const [hh = '12', mm = '00'] = saleTime.split(':');
    const localDate = new Date(`${saleDate}T${hh.padStart(2, '0')}:${mm.padStart(2, '0')}:00`);
    const dateIso = Number.isNaN(localDate.getTime())
      ? new Date().toISOString()
      : localDate.toISOString();

    onSave({
      dateIso,
      customerName: customerName.trim() || 'Client comptoir',
      items,
      discountAmount,
      paymentMethod,
      deductStock,
      note: note.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-sale-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Calendar className="h-5 w-5 text-[#1D4ED8]" />
            <div>
              <h2 id="manual-sale-title" className="text-lg font-bold text-slate-900">
                Enregistrer une vente du jour
              </h2>
              <p className="text-xs text-slate-500">
                Saisissez une vente pour aujourd’hui ou pour une date précédente.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la saisie de vente"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Date, Time & Customer */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="manual-sale-date"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Date de la vente *
              </label>
              <input
                id="manual-sale-date"
                type="date"
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
              />
            </div>

            <div>
              <label
                htmlFor="manual-sale-time"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Heure
              </label>
              <input
                id="manual-sale-time"
                type="time"
                value={saleTime}
                onChange={(e) => setSaleTime(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
              />
            </div>

            <div>
              <label
                htmlFor="manual-sale-customer"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Client
              </label>
              <input
                id="manual-sale-customer"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Client comptoir"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
              />
            </div>
          </div>

          {/* Add Item Selector */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <p className="text-xs font-semibold text-slate-700">Ajouter un vêtement vendu</p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <div className="sm:col-span-6">
                <label htmlFor="manual-item-product" className="sr-only">
                  Produit
                </label>
                <select
                  id="manual-item-product"
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatCurrency(p.price, currency)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="manual-item-size" className="sr-only">
                  Taille
                </label>
                <select
                  id="manual-item-size"
                  value={selectedSize}
                  onChange={(e) => setSelectedSize(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                >
                  {(currentProduct?.sizes ?? []).map((s) => (
                    <option key={s.size} value={s.size}>
                      T.{s.size} ({s.quantity})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="manual-item-qty" className="sr-only">
                  Quantité
                </label>
                <input
                  id="manual-item-qty"
                  type="number"
                  min="1"
                  value={selectedQty}
                  onChange={(e) => setSelectedQty(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={handleAddLineItem}
                  className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Ajouter
                </button>
              </div>
            </div>

            {items.length > 0 && (
              <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                {items.map((item, idx) => (
                  <li
                    key={`${item.productId}-${item.size}-${idx}`}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ProductImage
                        src={item.image}
                        alt={item.name}
                        className="h-9 w-9 shrink-0 rounded border border-slate-200"
                        imgClassName="h-full w-full object-contain p-0.5"
                        compact
                      />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">{item.name}</p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          Taille {item.size} · {item.quantity} ×{' '}
                          {formatCurrency(item.unitPrice, currency)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(item.lineTotal, currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        aria-label={`Retirer ${item.name}`}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Payment & Discount */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="manual-sale-payment"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Mode de paiement
              </label>
              <select
                id="manual-sale-payment"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              >
                <option value="especes">Espèces</option>
                <option value="carte">Carte bancaire</option>
                <option value="virement">Virement / Chèque</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="manual-sale-discount"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Remise ({currency})
              </label>
              <input
                id="manual-sale-discount"
                type="number"
                min="0"
                step="0.01"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="manual-sale-note"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Note (optionnel)
              </label>
              <input
                id="manual-sale-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ex. Vente matinée"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={deductStock}
                onChange={(e) => setDeductStock(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
              />
              Déduire automatiquement les quantités du stock
            </label>
            <div className="text-right tabular-nums">
              <span className="text-xs text-slate-500">Total vente : </span>
              <span className="font-mono text-lg font-bold text-slate-900">
                {formatCurrency(total, currency)}
              </span>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 rounded-b-xl">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Annuler
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
          >
            <Check className="h-4 w-4" />
            Enregistrer la vente
          </button>
        </div>
      </form>
    </div>
  );
}
