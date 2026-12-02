import { useMemo, useState } from 'react';
import {
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type {
  CartItem,
  DiscountType,
  Product,
  ProductCategory,
} from '../types/pos';
import {
  calculateCartTotals,
  formatCurrency,
  formatTicketNumber,
  getStockStatus,
  getTotalProductStock,
  PRODUCT_CATEGORIES,
} from '../utils/posLogic';
import { ProductImage } from './ProductImage';

interface PosRegisterViewProps {
  products: Product[];
  cart: CartItem[];
  customerName: string;
  discountType: DiscountType;
  discountValue: number;
  nextTicketSeq: number;
  currency: string;
  lowStockThreshold: number;
  onCustomerNameChange: (name: string) => void;
  onDiscountTypeChange: (type: DiscountType) => void;
  onDiscountValueChange: (val: number) => void;
  onPickProduct: (product: Product) => void;
  onUpdateCartQty: (productId: string, size: string, delta: number) => void;
  onRemoveCartItem: (productId: string, size: string) => void;
  onClearCart: () => void;
  onOpenCheckout: () => void;
  onQuickAddProductModal: () => void;
}

export function PosRegisterView({
  products,
  cart,
  customerName,
  discountType,
  discountValue,
  nextTicketSeq,
  currency,
  lowStockThreshold,
  onCustomerNameChange,
  onDiscountTypeChange,
  onDiscountValueChange,
  onPickProduct,
  onUpdateCartQty,
  onRemoveCartItem,
  onClearCart,
  onOpenCheckout,
  onQuickAddProductModal,
}: PosRegisterViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'Tous'>('Tous');

  const availableCategories = useMemo(() => {
    const present = new Set(products.map((p) => p.category));
    return PRODUCT_CATEGORIES.filter((cat) => present.has(cat));
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      if (selectedCategory !== 'Tous' && product.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        product.name.toLowerCase().includes(q) ||
        product.sku.toLowerCase().includes(q) ||
        product.color.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, selectedCategory]);

  const totals = useMemo(
    () => calculateCartTotals(cart, discountType, discountValue),
    [cart, discountType, discountValue],
  );

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchQuery.trim()) {
      const exactSku = products.find(
        (p) => p.sku.toLowerCase() === searchQuery.trim().toLowerCase(),
      );
      if (exactSku) {
        onPickProduct(exactSku);
        setSearchQuery('');
      } else if (filteredProducts.length === 1) {
        onPickProduct(filteredProducts[0]);
      }
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row">
      {/* Left Catalog Pane */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* Search & Category Filter Toolbar */}
        <div className="border-b border-slate-200 bg-white px-5 py-3.5">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="relative min-w-[240px] flex-1 xl:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                aria-label="Rechercher un article par nom ou référence SKU"
                placeholder="Rechercher article ou SKU..."
                className="w-full rounded-lg border border-slate-300 bg-slate-50/70 py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Effacer la recherche"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setSelectedCategory('Tous')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === 'Tous'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tous ({products.length})
              </button>
              {availableCategories.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    selectedCategory === category
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Product Grid */}
        <div className="flex-1 overflow-y-auto p-5">
          {filteredProducts.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <ShoppingBag className="mb-3 h-8 w-8 text-slate-300" />
              <p className="text-sm font-semibold text-slate-900">Aucun article trouvé</p>
              <p className="mt-1 text-xs text-slate-500">
                Modifiez votre recherche ou ajoutez un nouveau vêtement au catalogue.
              </p>
              <div className="mt-4 flex items-center gap-2">
                {searchQuery || selectedCategory !== 'Tous' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('Tous');
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Réinitialiser les filtres
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={onQuickAddProductModal}
                  className="rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                >
                  Ajouter un produit
                </button>
              </div>
            </div>
          ) : (
            <div
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
              data-testid="pos-product-grid"
            >
              {filteredProducts.map((product) => {
                const totalStock = getTotalProductStock(product);
                const status = getStockStatus(totalStock, lowStockThreshold);
                const availableSizesCount = product.sizes.filter((s) => s.quantity > 0).length;

                return (
                  <button
                    key={product.id}
                    type="button"
                    disabled={status === 'out'}
                    onClick={() => onPickProduct(product)}
                    aria-label={`Ajouter ${product.name}, ${formatCurrency(product.price, currency)}`}
                    className={`group flex flex-col overflow-hidden rounded-xl border bg-white text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                      status === 'out'
                        ? 'cursor-not-allowed border-slate-200 opacity-60'
                        : 'border-slate-200 hover:-translate-y-0.5 hover:border-[#1D4ED8]/50 hover:shadow-md'
                    }`}
                  >
                    <ProductImage
                      src={product.image}
                      alt={product.name}
                      className="aspect-[4/3] w-full border-b border-slate-100"
                      imgClassName="h-full w-full object-contain p-3 transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-500">
                          <span>{product.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{product.sku}</span>
                        </div>
                        <h3 className="mt-1 line-clamp-2 min-h-[2.45rem] font-display text-[15px] font-semibold leading-snug text-slate-900">
                          {product.name}
                        </h3>
                      </div>

                      <div className="mt-3 flex items-baseline justify-between gap-2 border-t border-slate-100 pt-2.5">
                        <span className="font-mono text-[15px] font-bold text-slate-900 tabular-nums">
                          {formatCurrency(product.price, currency)}
                        </span>
                        <span
                          className={`text-xs font-medium tabular-nums ${
                            status === 'out'
                              ? 'text-red-600'
                              : status === 'low'
                                ? 'text-amber-700'
                                : 'text-slate-500'
                          }`}
                        >
                          {status === 'out'
                            ? 'Rupture'
                            : status === 'low'
                              ? `Stock faible · ${totalStock}`
                              : `${totalStock} pcs · ${availableSizesCount} T.`}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right Active Ticket Panel */}
      <aside
        aria-label="Ticket en cours"
        className="flex w-full shrink-0 flex-col border-t border-slate-200 bg-white lg:w-[400px] lg:border-l lg:border-t-0"
      >
        {/* Ticket Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">Ticket en cours</h2>
            <p className="font-mono text-xs text-slate-500 tabular-nums">
              {formatTicketNumber(nextTicketSeq)} · {totals.itemCount} article
              {totals.itemCount > 1 ? 's' : ''}
            </p>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={onClearCart}
              aria-label="Vider le ticket en cours"
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors"
            >
              Vider
            </button>
          )}
        </div>

        {/* Customer Name Row */}
        <div className="border-b border-slate-200 px-5 py-2.5">
          <label htmlFor="pos-customer-name" className="sr-only">
            Nom du client
          </label>
          <div className="relative flex items-center">
            <User className="pointer-events-none absolute left-2.5 h-4 w-4 text-slate-400" />
            <input
              id="pos-customer-name"
              type="text"
              value={customerName}
              onChange={(e) => onCustomerNameChange(e.target.value)}
              placeholder="Client comptoir"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Cart Line Items */}
        <div className="flex-1 overflow-y-auto px-5 py-3" data-testid="pos-cart-list">
          {cart.length === 0 ? (
            <div className="flex h-full min-h-[180px] flex-col items-center justify-center text-center">
              <ShoppingBag className="mb-2.5 h-8 w-8 text-slate-300" strokeWidth={1.6} />
              <p className="text-sm font-medium text-slate-700">Panier vide</p>
              <p className="mt-1 max-w-[240px] text-xs text-slate-500">
                Cliquez sur un vêtement à gauche ou scannez une référence pour démarrer une vente.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {cart.map((item) => {
                const lineTotal = item.unitPrice * item.quantity;
                const canIncrease = item.quantity < item.maxStock;
                return (
                  <li
                    key={`${item.productId}-${item.size}`}
                    className="flex items-center gap-3 py-3 first:pt-1"
                  >
                    <ProductImage
                      src={item.image}
                      alt={item.name}
                      className="h-12 w-12 shrink-0 rounded-lg border border-slate-200"
                      imgClassName="h-full w-full object-contain p-1"
                      compact
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">{item.name}</p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        Taille {item.size} · {formatCurrency(item.unitPrice, currency)}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50">
                          <button
                            type="button"
                            onClick={() => onUpdateCartQty(item.productId, item.size, -1)}
                            aria-label={`Diminuer quantité de ${item.name} taille ${item.size}`}
                            className="p-1 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 rounded-l-md"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-[28px] text-center font-mono text-xs font-semibold text-slate-900 tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={!canIncrease}
                            onClick={() => onUpdateCartQty(item.productId, item.size, 1)}
                            aria-label={`Augmenter quantité de ${item.name} taille ${item.size}`}
                            className="p-1 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 rounded-r-md"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                            {formatCurrency(lineTotal, currency)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onRemoveCartItem(item.productId, item.size)}
                            aria-label={`Retirer ${item.name} taille ${item.size} du ticket`}
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Discount & Totals Footer */}
        <div className="border-t border-slate-200 bg-slate-50/80 px-5 py-4 space-y-3.5">
          {/* Discount controls */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600">Remise</span>
            <div className="flex items-center gap-1.5">
              <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    onDiscountTypeChange('percent');
                    onDiscountValueChange(0);
                  }}
                  aria-label="Remise en pourcentage"
                  className={`rounded px-2 py-0.5 text-xs font-semibold transition-colors ${
                    discountType === 'percent'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  %
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDiscountTypeChange('fixed');
                    onDiscountValueChange(0);
                  }}
                  aria-label="Remise en montant fixe"
                  className={`rounded px-2 py-0.5 text-xs font-semibold transition-colors ${
                    discountType === 'fixed'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {currency}
                </button>
              </div>
              {discountType === 'percent' && (
                <div className="flex items-center gap-1">
                  {[0, 5, 10].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => onDiscountValueChange(pct)}
                      className={`rounded-md border px-2 py-1 font-mono text-xs font-medium transition-colors ${
                        discountValue === pct
                          ? 'border-[#1D4ED8] bg-[#1D4ED8]/10 text-[#1D4ED8]'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              )}
              <input
                type="number"
                min="0"
                max={discountType === 'percent' ? 100 : undefined}
                step="1"
                value={discountValue === 0 ? '' : discountValue}
                onChange={(e) => {
                  const val = e.target.value === '' ? 0 : Number.parseFloat(e.target.value);
                  onDiscountValueChange(Number.isNaN(val) ? 0 : Math.max(0, val));
                }}
                aria-label="Valeur de la remise"
                placeholder="0"
                className="w-16 rounded-md border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs text-slate-900 tabular-nums focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          {/* Totals */}
          <div className="space-y-1.5 border-t border-slate-200 pt-3 text-sm tabular-nums">
            <div className="flex justify-between text-slate-600">
              <span>Sous-total</span>
              <span className="font-mono">{formatCurrency(totals.subtotal, currency)}</span>
            </div>
            {totals.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>
                  Remise {discountType === 'percent' ? `(${discountValue}%)` : ''}
                </span>
                <span className="font-mono">
                  -{formatCurrency(totals.discountAmount, currency)}
                </span>
              </div>
            )}
            <div className="flex items-baseline justify-between pt-1.5 text-slate-900">
              <span className="font-display text-base font-bold">Total à payer</span>
              <span
                className="font-mono text-xl font-bold text-slate-900"
                data-testid="pos-cart-total"
              >
                {formatCurrency(totals.total, currency)}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={cart.length === 0}
            onClick={onOpenCheckout}
            className="w-full rounded-lg bg-[#1D4ED8] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:bg-slate-300 transition-colors"
          >
            Encaisser · {formatCurrency(totals.total, currency)}
          </button>
        </div>
      </aside>
    </div>
  );
}
