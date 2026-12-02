import { useEffect, useState } from 'react';
import { Banknote, Building2, Check, CreditCard, X } from 'lucide-react';
import type { PaymentMethod } from '../types/pos';
import { calculateChange, formatCurrency } from '../utils/posLogic';

interface CheckoutModalProps {
  open: boolean;
  total: number;
  itemCount: number;
  customerName: string;
  currency: string;
  onConfirm: (payload: {
    paymentMethod: PaymentMethod;
    amountReceived: number;
    changeDue: number;
    note: string;
  }) => void;
  onClose: () => void;
}

const PAYMENT_OPTIONS: Array<{
  id: PaymentMethod;
  label: string;
  subtitle: string;
  Icon: typeof Banknote;
}> = [
  { id: 'especes', label: 'Espèces', subtitle: 'Paiement comptant', Icon: Banknote },
  { id: 'carte', label: 'Carte bancaire', subtitle: 'TPE / CMI', Icon: CreditCard },
  { id: 'virement', label: 'Virement / Chèque', subtitle: 'Paiement différé', Icon: Building2 },
];

export function CheckoutModal({
  open,
  total,
  itemCount,
  customerName,
  currency,
  onConfirm,
  onClose,
}: CheckoutModalProps) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('especes');
  const [amountInput, setAmountInput] = useState<string>('');
  const [note, setNote] = useState<string>('');

  useEffect(() => {
    if (open) {
      setPaymentMethod('especes');
      setAmountInput(total.toFixed(2));
      setNote('');
    }
  }, [open, total]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const parsedReceived =
    paymentMethod === 'especes' ? Number.parseFloat(amountInput.replace(',', '.')) || 0 : total;
  const change = calculateChange(total, parsedReceived);
  const canConfirm = paymentMethod !== 'especes' || change.isSufficient;

  const quickBills = [
    { label: 'Exact', value: total },
    { label: `100 ${currency}`, value: 100 },
    { label: `200 ${currency}`, value: 200 },
    { label: `500 ${currency}`, value: 500 },
    { label: `1000 ${currency}`, value: 1000 },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canConfirm) return;
    onConfirm({
      paymentMethod,
      amountReceived: paymentMethod === 'especes' ? parsedReceived : total,
      changeDue: paymentMethod === 'especes' ? change.changeDue : 0,
      note: note.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="checkout-modal-title" className="text-lg font-bold text-slate-900">
              Encaissement
            </h2>
            <p className="text-xs text-slate-500">
              {customerName || 'Client comptoir'} · {itemCount} article{itemCount > 1 ? 's' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer l'encaissement"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div className="flex items-baseline justify-between rounded-lg border border-slate-200 bg-slate-50 px-5 py-4">
            <span className="text-sm font-medium text-slate-600">Net à payer</span>
            <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {formatCurrency(total, currency)}
            </span>
          </div>

          <div>
            <span className="mb-2 block text-sm font-medium text-slate-700">
              Mode de règlement
            </span>
            <div className="grid grid-cols-3 gap-2.5">
              {PAYMENT_OPTIONS.map(({ id, label, subtitle, Icon }) => {
                const active = paymentMethod === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPaymentMethod(id)}
                    className={`flex flex-col items-start rounded-lg border p-3 text-left transition-colors ${
                      active
                        ? 'border-[#1D4ED8] bg-[#1D4ED8]/5 text-[#1D4ED8]'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="mb-2 h-4 w-4" />
                    <span className="text-sm font-semibold leading-tight">{label}</span>
                    <span className="mt-0.5 text-[11px] text-slate-500">{subtitle}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {paymentMethod === 'especes' && (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="cash-received-input"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Montant reçu ({currency})
                </label>
                <input
                  id="cash-received-input"
                  type="number"
                  step="0.01"
                  min="0"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-lg font-semibold text-slate-900 tabular-nums focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {quickBills.map((bill) => (
                  <button
                    key={bill.label}
                    type="button"
                    onClick={() => setAmountInput(bill.value.toFixed(2))}
                    className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-100 transition-colors whitespace-nowrap"
                  >
                    {bill.label}
                  </button>
                ))}
              </div>

              <div
                className={`flex items-center justify-between rounded-lg border px-4 py-3 ${
                  change.isSufficient
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-red-200 bg-red-50 text-red-900'
                }`}
              >
                <span className="text-sm font-medium">
                  {change.isSufficient ? 'Monnaie à rendre' : 'Montant insuffisant (manque)'}
                </span>
                <span className="font-mono text-lg font-bold tabular-nums">
                  {formatCurrency(
                    change.isSufficient ? change.changeDue : change.shortfall,
                    currency,
                  )}
                </span>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="sale-note-input" className="mb-1.5 block text-sm font-medium text-slate-700">
              Remarque (optionnel)
            </label>
            <input
              id="sale-note-input"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex. Retouche manche, sac cadeau..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 rounded-b-xl">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={!canConfirm}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Check className="h-4 w-4" />
            Valider la vente
          </button>
        </div>
      </form>
    </div>
  );
}
