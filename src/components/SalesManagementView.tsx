import { useMemo, useState } from 'react';
import { Calendar, Download, Eye, Plus, RotateCcw, Search, X } from 'lucide-react';
import type { PaymentMethod, PeriodFilter, Product, Sale } from '../types/pos';
import {
  computeDailySummaries,
  computeSalesAnalytics,
  filterSales,
  formatCurrency,
  getLocalDateKey,
  PAYMENT_LABELS,
} from '../utils/posLogic';

interface SalesManagementViewProps {
  sales: Sale[];
  products: Product[];
  currency: string;
  onViewReceipt: (sale: Sale) => void;
  onVoidSale: (saleId: string) => void;
  onExportCsv: (filteredSales: Sale[]) => void;
  onOpenManualSale: (defaultDate?: string) => void;
}

const PERIOD_OPTIONS: Array<{ id: Exclude<PeriodFilter, 'date'>; label: string }> = [
  { id: 'today', label: "Aujourd'hui" },
  { id: 'yesterday', label: 'Hier' },
  { id: '7days', label: '7 jours' },
  { id: '30days', label: '30 jours' },
  { id: 'all', label: 'Tout' },
];

function formatDayLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return date.toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function SalesManagementView({
  sales,
  products,
  currency,
  onViewReceipt,
  onVoidSale,
  onExportCsv,
  onOpenManualSale,
}: SalesManagementViewProps) {
  const [viewMode, setViewMode] = useState<'tickets' | 'daily'>('tickets');
  const [query, setQuery] = useState('');
  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateKey(new Date()));
  const [paymentFilter, setPaymentFilter] = useState<PaymentMethod | 'all'>('all');
  const [confirmVoidId, setConfirmVoidId] = useState<string | null>(null);

  const filteredSales = useMemo(
    () => filterSales(sales, query, period, paymentFilter, Date.now(), selectedDate),
    [sales, query, period, paymentFilter, selectedDate],
  );

  const analytics = useMemo(
    () => computeSalesAnalytics(filteredSales, products),
    [filteredSales, products],
  );

  const dailySummaries = useMemo(
    () => computeDailySummaries(sales, products),
    [sales, products],
  );

  const paymentRows: Array<{ method: PaymentMethod; label: string; count: number; total: number }> = [
    {
      method: 'especes',
      label: PAYMENT_LABELS.especes,
      ...analytics.byPaymentMethod.especes,
    },
    {
      method: 'carte',
      label: PAYMENT_LABELS.carte,
      ...analytics.byPaymentMethod.carte,
    },
    {
      method: 'virement',
      label: PAYMENT_LABELS.virement,
      ...analytics.byPaymentMethod.virement,
    },
  ];

  const handleSelectDateInput = (value: string) => {
    setSelectedDate(value);
    if (value) {
      setPeriod('date');
      setViewMode('tickets');
    } else {
      setPeriod('all');
    }
  };

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6">
      {/* KPI Strip */}
      <section aria-label="Indicateurs des ventes">
        <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">
              Chiffre d’affaires {period === 'date' ? `(${formatDayLabel(selectedDate)})` : ''}
            </p>
            <p
              className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums"
              data-testid="sales-kpi-revenue"
            >
              {formatCurrency(analytics.totalRevenue, currency)}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {analytics.completedCount} vente{analytics.completedCount > 1 ? 's' : ''} validée
              {analytics.completedCount > 1 ? 's' : ''}
              {analytics.voidedCount > 0 ? ` · ${analytics.voidedCount} annulée(s)` : ''}
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">Panier moyen</p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {formatCurrency(analytics.averageBasket, currency)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Par ticket encaissé</p>
          </div>

          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">Articles vendus</p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {analytics.totalUnitsSold}
            </p>
            <p className="mt-1 text-xs text-slate-500">Unités sorties du stock</p>
          </div>

          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">Marge brute estimée</p>
            <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
              {formatCurrency(analytics.estimatedProfit, currency)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Ventes moins prix d’achat</p>
          </div>
        </div>
      </section>

      {/* Breakdown Row */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-display text-sm font-bold text-slate-900">
            Répartition par mode de paiement
          </h2>
          <div className="mt-4 space-y-3.5">
            {paymentRows.map((row) => {
              const pct =
                analytics.totalRevenue > 0
                  ? Math.round((row.total / analytics.totalRevenue) * 100)
                  : 0;
              return (
                <div key={row.method} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {row.label} · {row.count} ticket{row.count > 1 ? 's' : ''}
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(row.total, currency)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#1D4ED8] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-display text-sm font-bold text-slate-900">
            Meilleures ventes de la période
          </h2>
          {analytics.topProducts.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">
              Aucune vente validée sur cette période.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {analytics.topProducts.map((item, idx) => (
                <li
                  key={item.productId}
                  className="flex items-center justify-between gap-3 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">
                      {idx + 1}. {item.name}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {item.sku} · {item.unitsSold} vendu{item.unitsSold > 1 ? 's' : ''}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(item.revenue, currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Sales Ledger & Daily Journal Card */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {/* Top Mode Tabs + Manual Daily Entry Button */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode('tickets')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                viewMode === 'tickets'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tickets détaillés ({filteredSales.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                viewMode === 'daily'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Journal par jour ({dailySummaries.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onOpenManualSale(period === 'date' ? selectedDate : getLocalDateKey(new Date()))
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1D4ED8]/30 bg-[#1D4ED8]/5 px-3.5 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-[#1D4ED8]/10 transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Saisir une vente (par date)
            </button>
            <button
              type="button"
              onClick={() => onExportCsv(filteredSales)}
              disabled={filteredSales.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Exporter CSV
            </button>
          </div>
        </div>

        {viewMode === 'daily' ? (
          dailySummaries.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-semibold text-slate-900">Aucune journée enregistrée</p>
              <p className="mt-1 text-xs text-slate-500">
                Encaissez une vente en caisse ou cliquez sur « Saisir une vente (par date) ».
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table
                className="w-full border-collapse text-left text-sm"
                data-testid="daily-summary-table"
              >
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                    <th className="px-5 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Ventes</th>
                    <th className="px-4 py-3 text-right">Articles</th>
                    <th className="px-4 py-3 text-right">Espèces</th>
                    <th className="px-4 py-3 text-right">Carte</th>
                    <th className="px-4 py-3 text-right">Virement</th>
                    <th className="px-4 py-3 text-right">CA du jour</th>
                    <th className="px-4 py-3 text-right">Marge</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dailySummaries.map((day) => (
                    <tr key={day.dateKey} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-3 font-medium text-slate-900 whitespace-nowrap">
                        <span>{formatDayLabel(day.dateKey)}</span>
                        <span className="ml-2 font-mono text-xs text-slate-400">{day.dateKey}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {day.completedCount}
                        {day.voidedCount > 0 ? ` (${day.voidedCount} ann.)` : ''}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {day.unitsSold}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatCurrency(day.cashTotal, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatCurrency(day.cardTotal, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatCurrency(day.transferTotal, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatCurrency(day.totalRevenue, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                        +{formatCurrency(day.estimatedProfit, currency)}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleSelectDateInput(day.dateKey)}
                            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Voir tickets
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenManualSale(day.dateKey)}
                            aria-label={`Ajouter une vente pour le ${day.dateKey}`}
                            className="rounded-md border border-[#1D4ED8]/30 bg-[#1D4ED8]/5 px-2.5 py-1 text-xs font-semibold text-[#1D4ED8] hover:bg-[#1D4ED8]/10"
                          >
                            + Vente
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <>
            {/* Filter Toolbar for Tickets View */}
            <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-50/40 px-5 py-3">
              <div className="relative w-full sm:w-56">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Rechercher une vente par ticket, client ou produit"
                  placeholder="Ticket, client ou article..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-7 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Effacer le filtre"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {PERIOD_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPeriod(opt.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      period === opt.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700">
                <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span className="sr-only">Filtrer par date précise</span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => handleSelectDateInput(e.target.value)}
                  aria-label="Choisir un jour précis"
                  className={`font-mono text-xs focus:outline-none ${
                    period === 'date' ? 'font-semibold text-[#1D4ED8]' : 'text-slate-600'
                  }`}
                />
              </label>

              <select
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value as PaymentMethod | 'all')}
                aria-label="Filtrer par mode de paiement"
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
              >
                <option value="all">Tous paiements</option>
                <option value="especes">Espèces</option>
                <option value="carte">Carte bancaire</option>
                <option value="virement">Virement / Chèque</option>
              </select>
            </div>

            {filteredSales.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-semibold text-slate-900">
                  Aucune vente pour cette sélection
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Changez de date ou enregistrez une vente directement pour ce jour.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onOpenManualSale(period === 'date' ? selectedDate : getLocalDateKey(new Date()))
                  }
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Saisir une vente pour cette date
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm" data-testid="sales-table">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                      <th className="px-5 py-3">N° Ticket</th>
                      <th className="px-4 py-3">Date & Heure</th>
                      <th className="px-4 py-3">Client</th>
                      <th className="px-4 py-3">Articles</th>
                      <th className="px-4 py-3">Paiement</th>
                      <th className="px-4 py-3">Statut</th>
                      <th className="px-4 py-3 text-right">Total</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredSales.map((sale) => {
                      const totalItems = sale.items.reduce((s, i) => s + i.quantity, 0);
                      const formattedDate = new Date(sale.createdAt).toLocaleString('fr-FR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                      const isConfirming = confirmVoidId === sale.id;

                      return (
                        <tr key={sale.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                            {sale.ticketNumber}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {formattedDate}
                          </td>
                          <td className="px-4 py-3 text-sm font-medium text-slate-800 whitespace-nowrap">
                            {sale.customerName}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 max-w-[240px] truncate">
                            {totalItems} art. —{' '}
                            {sale.items.map((i) => `${i.name} (${i.size})`).join(', ')}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                            {PAYMENT_LABELS[sale.paymentMethod]}
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold whitespace-nowrap">
                            {sale.status === 'payee' ? (
                              <span className="text-emerald-700">Payée</span>
                            ) : (
                              <span className="text-red-600">Annulée</span>
                            )}
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-mono text-sm font-semibold tabular-nums whitespace-nowrap ${
                              sale.status === 'annulee'
                                ? 'text-slate-400 line-through'
                                : 'text-slate-900'
                            }`}
                          >
                            {formatCurrency(sale.total, currency)}
                          </td>
                          <td className="px-5 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onViewReceipt(sale)}
                                aria-label={`Voir le ticket ${sale.ticketNumber}`}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Ticket
                              </button>

                              {sale.status === 'payee' &&
                                (isConfirming ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onVoidSale(sale.id);
                                        setConfirmVoidId(null);
                                      }}
                                      className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
                                    >
                                      Confirmer
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmVoidId(null)}
                                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                                    >
                                      Non
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmVoidId(sale.id)}
                                    aria-label={`Annuler la vente ${sale.ticketNumber}`}
                                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    Annuler
                                  </button>
                                ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
