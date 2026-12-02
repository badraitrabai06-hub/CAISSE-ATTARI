import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Save,
  Upload,
} from 'lucide-react';
import type { PosDatabase, StoreSettings } from '../types/pos';
import { estimateStorageUsageKb } from '../utils/storage';

interface DataSettingsViewProps {
  db: PosDatabase;
  onUpdateSettings: (settings: StoreSettings) => void;
  onExportJsonBackup: () => void;
  onImportJsonBackup: (rawText: string) => { ok: boolean; message: string };
  onExportSalesCsv: () => void;
  onResetDemoData: () => void;
}

export function DataSettingsView({
  db,
  onUpdateSettings,
  onExportJsonBackup,
  onImportJsonBackup,
  onExportSalesCsv,
  onResetDemoData,
}: DataSettingsViewProps) {
  const [storeName, setStoreName] = useState(db.settings.storeName);
  const [address, setAddress] = useState(db.settings.address);
  const [phone, setPhone] = useState(db.settings.phone);
  const [cashierName, setCashierName] = useState(db.settings.cashierName);
  const [currency, setCurrency] = useState(db.settings.currency);
  const [lowStockThreshold, setLowStockThreshold] = useState(String(db.settings.lowStockThreshold));
  const [receiptFooter, setReceiptFooter] = useState(db.settings.receiptFooter);

  const [settingsFeedback, setSettingsFeedback] = useState<string | null>(null);
  const [backupFeedback, setBackupFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setStoreName(db.settings.storeName);
    setAddress(db.settings.address);
    setPhone(db.settings.phone);
    setCashierName(db.settings.cashierName);
    setCurrency(db.settings.currency);
    setLowStockThreshold(String(db.settings.lowStockThreshold));
    setReceiptFooter(db.settings.receiptFooter);
  }, [db.settings]);

  const storageKb = estimateStorageUsageKb();
  const lastSavedFormatted = new Date(db.lastSavedAt).toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const threshold = Math.max(1, Number.parseInt(lowStockThreshold, 10) || 5);
    onUpdateSettings({
      storeName: storeName.trim() || 'Atelier Mode',
      address: address.trim(),
      phone: phone.trim(),
      cashierName: cashierName.trim() || 'Caissier',
      currency: currency.trim() || 'DH',
      receiptFooter: receiptFooter.trim(),
      lowStockThreshold: threshold,
    });
    setSettingsFeedback('Paramètres de la boutique enregistrés.');
    window.setTimeout(() => setSettingsFeedback(null), 3500);
  };

  const handleBackupFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = onImportJsonBackup(String(reader.result ?? ''));
      setBackupFeedback({ ok: result.ok, text: result.message });
    };
    reader.onerror = () => {
      setBackupFeedback({ ok: false, text: 'Impossible de lire le fichier sélectionné.' });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Persistence & Backup Section */}
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <Database className="h-5 w-5 text-[#1D4ED8]" />
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Enregistrement local & Sauvegarde Windows
                </h2>
                <p className="text-xs text-slate-500">
                  Toutes vos ventes, articles et stocks sont enregistrés automatiquement sur cet
                  ordinateur à chaque opération.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 divide-y divide-slate-200 border-b border-slate-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="p-4">
              <p className="text-xs text-slate-500">Dernière sauvegarde</p>
              <p className="mt-1 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                {lastSavedFormatted}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-slate-500">Articles enregistrés</p>
              <p className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums">
                {db.products.length}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-slate-500">Ventes archivées</p>
              <p className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums">
                {db.sales.length}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-slate-500">Espace utilisé</p>
              <p className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums">
                {storageKb} Ko
              </p>
            </div>
          </div>

          <div className="p-6 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  onExportJsonBackup();
                  setBackupFeedback({
                    ok: true,
                    text: 'Fichier de sauvegarde JSON téléchargé sur votre PC.',
                  });
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
              >
                <Download className="h-4 w-4" />
                Exporter la sauvegarde (.json)
              </button>

              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleBackupFileChange}
                className="hidden"
                aria-label="Importer un fichier de sauvegarde JSON"
              />
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Upload className="h-4 w-4" />
                Restaurer une sauvegarde (.json)
              </button>

              <button
                type="button"
                onClick={onExportSalesCsv}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <FileSpreadsheet className="h-4 w-4" />
                Exporter journal ventes (.csv)
              </button>
            </div>

            {backupFeedback && (
              <div
                role="status"
                className={`rounded-lg border px-4 py-2.5 text-sm ${
                  backupFeedback.ok
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-red-200 bg-red-50 text-red-800'
                }`}
              >
                {backupFeedback.text}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <div>
                <p className="text-sm font-medium text-slate-800">
                  Réinitialiser les données de démonstration
                </p>
                <p className="text-xs text-slate-500">
                  Restaure les 6 articles d’origine et l’historique initial. Pensez à exporter une
                  sauvegarde avant.
                </p>
              </div>
              {confirmReset ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetDemoData();
                      setConfirmReset(false);
                      setBackupFeedback({
                        ok: true,
                        text: 'Base de données réinitialisée avec les données de départ.',
                      });
                    }}
                    className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    Confirmer la réinitialisation
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Annuler
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Réinitialiser
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Store & Receipt Settings */}
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="font-display text-base font-bold text-slate-900">
              Paramètres de la boutique & du ticket de caisse
            </h2>
            <p className="text-xs text-slate-500">
              Ces informations apparaissent sur les tickets imprimés et dans l’application.
            </p>
          </div>

          <form onSubmit={handleSaveSettings} className="p-6 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="setting-store-name"
                  className="mb-1 block text-sm font-medium text-slate-700"
                >
                  Nom de la boutique
                </label>
                <input
                  id="setting-store-name"
                  type="text"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="setting-cashier"
                  className="mb-1 block text-sm font-medium text-slate-700"
                >
                  Nom du caissier par défaut
                </label>
                <input
                  id="setting-cashier"
                  type="text"
                  value={cashierName}
                  onChange={(e) => setCashierName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="setting-address"
                  className="mb-1 block text-sm font-medium text-slate-700"
                >
                  Adresse de la boutique
                </label>
                <input
                  id="setting-address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="setting-phone"
                  className="mb-1 block text-sm font-medium text-slate-700"
                >
                  Téléphone
                </label>
                <input
                  id="setting-phone"
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="setting-currency"
                  className="mb-1 block text-sm font-medium text-slate-700"
                >
                  Devise
                </label>
                <select
                  id="setting-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                >
                  <option value="DH">DH (Dirham marocain)</option>
                  <option value="MAD">MAD</option>
                  <option value="€">€ (Euro)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="setting-threshold"
                  className="mb-1 block text-sm font-medium text-slate-700"
                >
                  Seuil d’alerte stock faible (pièces)
                </label>
                <input
                  id="setting-threshold"
                  type="number"
                  min="1"
                  max="100"
                  value={lowStockThreshold}
                  onChange={(e) => setLowStockThreshold(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="setting-footer"
                  className="mb-1 block text-sm font-medium text-slate-700"
                >
                  Message en pied de ticket
                </label>
                <input
                  id="setting-footer"
                  type="text"
                  value={receiptFooter}
                  onChange={(e) => setReceiptFooter(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              {settingsFeedback ? (
                <p role="status" className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  {settingsFeedback}
                </p>
              ) : (
                <span />
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
              >
                <Save className="h-4 w-4" />
                Enregistrer les paramètres
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
