import { useEffect } from 'react';
import { Printer, X } from 'lucide-react';
import type { Sale, StoreSettings } from '../types/pos';
import { formatCurrency, PAYMENT_LABELS } from '../utils/posLogic';

interface ReceiptModalProps {
  sale: Sale | null;
  settings: StoreSettings;
  onClose: () => void;
}

export function ReceiptModal({ sale, settings, onClose }: ReceiptModalProps) {
  useEffect(() => {
    if (!sale) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sale, onClose]);

  if (!sale) return null;

  const formattedDate = new Date(sale.createdAt).toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 id="receipt-modal-title" className="text-base font-bold text-slate-900">
              Ticket de caisse · {sale.ticketNumber}
            </h2>
            <p className="text-xs text-slate-500">
              {sale.status === 'annulee'
                ? 'Vente annulée — stock réintégré'
                : 'Vente enregistrée avec succès'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le ticket"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto bg-slate-100/70 p-5">
          <div
            id="printable-receipt"
            className="mx-auto rounded-lg border border-slate-200 bg-white p-5 font-mono text-xs text-slate-800 shadow-sm"
          >
            <div className="border-b border-dashed border-slate-300 pb-3 text-center">
              <p className="font-display text-base font-bold tracking-tight text-slate-900">
                {settings.storeName}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600">{settings.address}</p>
              <p className="text-[11px] text-slate-600">Tél : {settings.phone}</p>
            </div>

            <div className="space-y-1 border-b border-dashed border-slate-300 py-3 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-500">Ticket</span>
                <span className="font-semibold text-slate-900">{sale.ticketNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Date</span>
                <span className="tabular-nums">{formattedDate}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Client</span>
                <span>{sale.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Caissier</span>
                <span>{sale.cashierName}</span>
              </div>
              {sale.status === 'annulee' && (
                <div className="mt-1 rounded bg-red-50 px-2 py-1 text-center font-semibold text-red-700">
                  TICKET ANNULÉ
                </div>
              )}
            </div>

            <div className="border-b border-dashed border-slate-300 py-3">
              <div className="mb-2 flex justify-between text-[11px] font-semibold text-slate-500">
                <span>Article</span>
                <span>Total</span>
              </div>
              <div className="space-y-2">
                {sale.items.map((item, idx) => (
                  <div key={`${item.productId}-${item.size}-${idx}`} className="flex justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900">{item.name}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        T.{item.size} · {item.quantity} × {formatCurrency(item.unitPrice, settings.currency)}
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(item.lineTotal, settings.currency)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 border-b border-dashed border-slate-300 py-3 tabular-nums">
              <div className="flex justify-between text-[11px] text-slate-600">
                <span>Sous-total</span>
                <span>{formatCurrency(sale.subtotal, settings.currency)}</span>
              </div>
              {sale.discountAmount > 0 && (
                <div className="flex justify-between text-[11px] text-emerald-700">
                  <span>
                    Remise{' '}
                    {sale.discountType === 'percent' ? `(${sale.discountValue}%)` : '(fixe)'}
                  </span>
                  <span>-{formatCurrency(sale.discountAmount, settings.currency)}</span>
                </div>
              )}
              <div className="flex justify-between pt-1 text-sm font-bold text-slate-900">
                <span>TOTAL TTC</span>
                <span>{formatCurrency(sale.total, settings.currency)}</span>
              </div>
            </div>

            <div className="space-y-1 py-3 text-[11px] tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-500">Règlement</span>
                <span className="font-semibold text-slate-900">
                  {PAYMENT_LABELS[sale.paymentMethod]}
                </span>
              </div>
              {sale.paymentMethod === 'especes' && (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Reçu</span>
                    <span>{formatCurrency(sale.amountReceived, settings.currency)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Monnaie rendue</span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(sale.changeDue, settings.currency)}
                    </span>
                  </div>
                </>
              )}
              {sale.note && (
                <p className="pt-1 text-[11px] text-slate-500">Note : {sale.note}</p>
              )}
            </div>

            <p className="border-t border-dashed border-slate-300 pt-3 text-center text-[11px] leading-relaxed text-slate-500">
              {settings.receiptFooter}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-white px-5 py-3.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            Imprimer
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#1D4ED8] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
          >
            Nouvelle vente
          </button>
        </div>
      </div>
    </div>
  );
}
