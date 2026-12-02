import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { CartItem, Product } from '../types/pos';
import { formatCurrency } from '../utils/posLogic';
import { ProductImage } from './ProductImage';

interface SizePickerModalProps {
  product: Product | null;
  cartItems: CartItem[];
  currency: string;
  onSelectSize: (product: Product, size: string) => void;
  onClose: () => void;
}

export function SizePickerModal({
  product,
  cartItems,
  currency,
  onSelectSize,
  onClose,
}: SizePickerModalProps) {
  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="size-picker-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <ProductImage
              src={product.image}
              alt={product.name}
              className="h-14 w-14 shrink-0 rounded-lg border border-slate-200"
              imgClassName="h-full w-full object-contain p-1"
              compact
            />
            <div className="min-w-0">
              <p className="text-xs text-slate-500">
                {product.category} · {product.sku}
              </p>
              <h2
                id="size-picker-title"
                className="truncate text-base font-semibold text-slate-900"
              >
                {product.name}
              </h2>
              <p className="font-mono text-sm font-semibold text-[#1D4ED8] tabular-nums">
                {formatCurrency(product.price, currency)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la sélection de taille"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5">
          <p className="mb-3 text-sm font-medium text-slate-700">
            Choisir la taille à ajouter au ticket
          </p>
          <div className="grid grid-cols-3 gap-2.5">
            {product.sizes.map((sizeEntry) => {
              const inCart =
                cartItems.find(
                  (c) => c.productId === product.id && c.size === sizeEntry.size,
                )?.quantity ?? 0;
              const remaining = Math.max(0, sizeEntry.quantity - inCart);
              const disabled = remaining <= 0;

              return (
                <button
                  key={sizeEntry.size}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelectSize(product, sizeEntry.size)}
                  aria-label={`Taille ${sizeEntry.size}, ${remaining} disponible${remaining > 1 ? 's' : ''}`}
                  className={`flex flex-col items-center justify-center rounded-lg border px-3 py-3 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                    disabled
                      ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400'
                      : 'border-slate-200 bg-white text-slate-900 hover:border-[#1D4ED8] hover:bg-[#1D4ED8]/5 active:bg-[#1D4ED8]/10'
                  }`}
                >
                  <span className="font-display text-base font-bold">{sizeEntry.size}</span>
                  <span
                    className={`mt-0.5 text-xs tabular-nums ${
                      disabled
                        ? 'text-red-600'
                        : remaining <= 2
                          ? 'text-amber-700'
                          : 'text-slate-500'
                    }`}
                  >
                    {disabled ? 'Épuisé' : `${remaining} en stock`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end border-t border-slate-200 bg-slate-50 px-5 py-3 rounded-b-xl">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Annuler
          </button>
        </div>
      </div>
    </div>
  );
}
