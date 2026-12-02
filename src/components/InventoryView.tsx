import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { Product, ProductCategory } from '../types/pos';
import {
  formatCurrency,
  getStockStatus,
  getTotalProductStock,
  PRODUCT_CATEGORIES,
} from '../utils/posLogic';
import { ProductImage } from './ProductImage';

interface InventoryViewProps {
  products: Product[];
  currency: string;
  lowStockThreshold: number;
  onAddProduct: () => void;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
}

export function InventoryView({
  products,
  currency,
  lowStockThreshold,
  onAddProduct,
  onEditProduct,
  onDeleteProduct,
}: InventoryViewProps) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ProductCategory | 'Tous'>('Tous');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const summary = useMemo(() => {
    let totalPieces = 0;
    let retailValue = 0;
    let lowCount = 0;
    let outCount = 0;

    for (const p of products) {
      const qty = getTotalProductStock(p);
      totalPieces += qty;
      retailValue += qty * p.price;
      const status = getStockStatus(qty, lowStockThreshold);
      if (status === 'low') lowCount += 1;
      if (status === 'out') outCount += 1;
    }

    return { totalPieces, retailValue, lowCount, outCount };
  }, [products, lowStockThreshold]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'Tous' && p.category !== categoryFilter) return false;
      const qty = getTotalProductStock(p);
      const status = getStockStatus(qty, lowStockThreshold);
      if (stockFilter === 'low' && status !== 'low') return false;
      if (stockFilter === 'out' && status !== 'out') return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.color.toLowerCase().includes(q)
      );
    });
  }, [products, query, categoryFilter, stockFilter, lowStockThreshold]);

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6">
      {/* Stock Summary Strip */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Références actives</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {products.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Modèles au catalogue</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Pièces en stock</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {summary.totalPieces}
          </p>
          <p className="mt-1 text-xs text-slate-500">Toutes tailles confondues</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Valeur stock (prix vente)</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(summary.retailValue, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Estimation inventaire</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Alertes réapprovisionnement</p>
          <p
            className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${
              summary.lowCount + summary.outCount > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {summary.lowCount + summary.outCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.lowCount} faible(s) · {summary.outCount} rupture(s)
          </p>
        </div>
      </div>

      {/* Inventory Table Card */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Rechercher dans le stock"
                placeholder="Nom, SKU ou couleur..."
                className="w-full rounded-lg border border-slate-300 bg-slate-50/70 py-1.5 pl-9 pr-7 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Effacer la recherche"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as ProductCategory | 'Tous')}
              aria-label="Filtrer par catégorie"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
            >
              <option value="Tous">Toutes catégories</option>
              {PRODUCT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {[
                { id: 'all' as const, label: 'Tout' },
                { id: 'low' as const, label: 'Stock faible' },
                { id: 'out' as const, label: 'Rupture' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStockFilter(opt.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    stockFilter === opt.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <p className="text-xs font-medium text-slate-500 tabular-nums whitespace-nowrap">
            {filteredProducts.length} article{filteredProducts.length > 1 ? 's' : ''} affiché
            {filteredProducts.length > 1 ? 's' : ''}
          </p>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-900">Aucun produit trouvé</p>
            <p className="mt-1 text-xs text-slate-500">
              Modifiez vos filtres ou ajoutez un nouvel article à votre boutique.
            </p>
            <button
              type="button"
              onClick={onAddProduct}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              Ajouter un produit
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm" data-testid="inventory-table">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="px-5 py-3">Produit</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Catégorie</th>
                  <th className="px-4 py-3">Tailles & Stock</th>
                  <th className="px-4 py-3 text-right">Prix vente</th>
                  <th className="px-4 py-3 text-right">Marge</th>
                  <th className="px-4 py-3 text-right">Total stock</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((product) => {
                  const totalQty = getTotalProductStock(product);
                  const status = getStockStatus(totalQty, lowStockThreshold);
                  const margin = product.price - product.costPrice;
                  const isConfirming = confirmDeleteId === product.id;

                  return (
                    <tr key={product.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <ProductImage
                            src={product.image}
                            alt={product.name}
                            className="h-11 w-11 shrink-0 rounded-lg border border-slate-200"
                            imgClassName="h-full w-full object-contain p-1"
                            compact
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate max-w-[220px]">
                              {product.name}
                            </p>
                            <p className="text-xs text-slate-500">{product.color}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {product.sku}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {product.category}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                        {product.sizes.map((s) => `${s.size}:${s.quantity}`).join(' · ')}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatCurrency(product.price, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-emerald-700 tabular-nums whitespace-nowrap">
                        +{formatCurrency(margin, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap">
                        <span
                          className={
                            status === 'out'
                              ? 'text-red-600'
                              : status === 'low'
                                ? 'text-amber-700'
                                : 'text-slate-900'
                          }
                        >
                          {totalQty} pcs
                          {status === 'out'
                            ? ' · Rupture'
                            : status === 'low'
                              ? ' · Faible'
                              : ''}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onEditProduct(product)}
                            aria-label={`Modifier ${product.name}`}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Modifier
                          </button>

                          {isConfirming ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteProduct(product.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
                              >
                                Supprimer
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                              >
                                Non
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(product.id)}
                              aria-label={`Supprimer ${product.name}`}
                              className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
