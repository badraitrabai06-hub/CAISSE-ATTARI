import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, Upload, X } from 'lucide-react';
import type { Product, ProductCategory, SizeStock } from '../types/pos';
import {
  formatCurrency,
  PRODUCT_CATEGORIES,
  validateProductForm,
  type ProductValidationErrors,
} from '../utils/posLogic';
import { compressImageFileToDataUrl } from '../utils/storage';
import { ProductImage } from './ProductImage';

interface ProductFormModalProps {
  open: boolean;
  editingProduct: Product | null;
  existingProducts: Product[];
  currency: string;
  onSave: (
    data: {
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
  ) => void;
  onClose: () => void;
}

const CLOTHING_PRESET: SizeStock[] = [
  { size: 'S', quantity: 3 },
  { size: 'M', quantity: 5 },
  { size: 'L', quantity: 5 },
  { size: 'XL', quantity: 3 },
];

const SHOE_PRESET: SizeStock[] = [
  { size: '39', quantity: 2 },
  { size: '40', quantity: 4 },
  { size: '41', quantity: 4 },
  { size: '42', quantity: 3 },
  { size: '43', quantity: 2 },
];

export function ProductFormModal({
  open,
  editingProduct,
  existingProducts,
  currency,
  onSave,
  onClose,
}: ProductFormModalProps) {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Vestes');
  const [color, setColor] = useState('');
  const [price, setPrice] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [image, setImage] = useState('');
  const [sizes, setSizes] = useState<SizeStock[]>(CLOTHING_PRESET);
  const [errors, setErrors] = useState<ProductValidationErrors>({});
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setUploadError(null);
    if (editingProduct) {
      setName(editingProduct.name);
      setSku(editingProduct.sku);
      setCategory(editingProduct.category);
      setColor(editingProduct.color);
      setPrice(String(editingProduct.price));
      setCostPrice(String(editingProduct.costPrice));
      setImage(editingProduct.image);
      setSizes(editingProduct.sizes.map((s) => ({ ...s })));
    } else {
      setName('');
      setSku(`AR-${String(existingProducts.length + 101)}`);
      setCategory('Vestes');
      setColor('');
      setPrice('');
      setCostPrice('');
      setImage('');
      setSizes(CLOTHING_PRESET.map((s) => ({ ...s })));
    }
  }, [open, editingProduct, existingProducts.length]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const parsedPrice = Number.parseFloat(price.replace(',', '.'));
  const parsedCost = costPrice.trim() === '' ? 0 : Number.parseFloat(costPrice.replace(',', '.'));
  const unitMargin =
    Number.isFinite(parsedPrice) && Number.isFinite(parsedCost) ? parsedPrice - parsedCost : 0;

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setImage(dataUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Erreur lors du chargement de la photo.');
    }
    e.target.value = '';
  };

  const handleSizeChange = (index: number, field: 'size' | 'quantity', value: string) => {
    setSizes((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        if (field === 'size') return { ...item, size: value };
        const qty = value === '' ? 0 : Number.parseInt(value, 10);
        return { ...item, quantity: Number.isNaN(qty) ? 0 : qty };
      }),
    );
  };

  const handleAddSizeRow = () => {
    setSizes((prev) => [...prev, { size: '', quantity: 0 }]);
  };

  const handleRemoveSizeRow = (index: number) => {
    setSizes((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const formInput = {
      name: name.trim(),
      sku: sku.trim().toUpperCase(),
      category,
      price: Number.isFinite(parsedPrice) ? parsedPrice : NaN,
      costPrice: Number.isFinite(parsedCost) ? parsedCost : NaN,
      color: color.trim() || 'Standard',
      image: image.trim(),
      sizes: sizes.map((s) => ({ size: s.size.trim(), quantity: s.quantity })),
    };

    const validation = validateProductForm(formInput, existingProducts, editingProduct?.id);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }

    onSave(formInput, editingProduct?.id);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-form-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="product-form-title" className="text-lg font-bold text-slate-900">
            {editingProduct ? 'Modifier le produit' : 'Ajouter un nouveau produit'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le formulaire produit"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Photo upload row */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <ProductImage
              src={image}
              alt={name || 'Aperçu du produit'}
              className="h-28 w-28 shrink-0 rounded-lg border border-slate-200"
            />
            <div className="flex-1 space-y-2">
              <p className="text-sm font-medium text-slate-800">Photo du vêtement</p>
              <p className="text-xs text-slate-500">
                Importez une image depuis votre ordinateur Windows (JPG, PNG, WebP). Elle est
                compressée et enregistrée localement.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageFileChange}
                  className="hidden"
                  aria-label="Choisir une photo produit"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Importer une photo
                </button>
                {image && (
                  <button
                    type="button"
                    onClick={() => setImage('')}
                    className="rounded-lg px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors"
                  >
                    Retirer la photo
                  </button>
                )}
              </div>
              {uploadError && <p className="text-xs text-red-600">{uploadError}</p>}
            </div>
          </div>

          {/* Product Details */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="prod-name" className="mb-1 block text-sm font-medium text-slate-700">
                Nom du produit *
              </label>
              <input
                id="prod-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                }}
                placeholder="Ex. Jean Slim Brut, Polo Coton Marine..."
                className={`w-full rounded-lg border px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                  errors.name
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                    : 'border-slate-300 focus:border-[#1D4ED8] focus:ring-[#1D4ED8]/20'
                }`}
              />
              {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
            </div>

            <div>
              <label htmlFor="prod-sku" className="mb-1 block text-sm font-medium text-slate-700">
                Référence / Code-barres *
              </label>
              <input
                id="prod-sku"
                type="text"
                value={sku}
                onChange={(e) => {
                  setSku(e.target.value);
                  if (errors.sku) setErrors((prev) => ({ ...prev, sku: undefined }));
                }}
                placeholder="Ex. PT-601"
                className={`w-full rounded-lg border px-3.5 py-2 font-mono text-sm uppercase text-slate-900 focus:outline-none focus:ring-2 ${
                  errors.sku
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                    : 'border-slate-300 focus:border-[#1D4ED8] focus:ring-[#1D4ED8]/20'
                }`}
              />
              {errors.sku && <p className="mt-1 text-xs text-red-600">{errors.sku}</p>}
            </div>

            <div>
              <label
                htmlFor="prod-category"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                Catégorie
              </label>
              <select
                id="prod-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prod-price" className="mb-1 block text-sm font-medium text-slate-700">
                Prix de vente ({currency}) *
              </label>
              <input
                id="prod-price"
                type="number"
                step="0.01"
                min="0"
                value={price}
                onChange={(e) => {
                  setPrice(e.target.value);
                  if (errors.price) setErrors((prev) => ({ ...prev, price: undefined }));
                }}
                placeholder="299.00"
                className={`w-full rounded-lg border px-3.5 py-2 font-mono text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 ${
                  errors.price
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                    : 'border-slate-300 focus:border-[#1D4ED8] focus:ring-[#1D4ED8]/20'
                }`}
              />
              {errors.price && <p className="mt-1 text-xs text-red-600">{errors.price}</p>}
            </div>

            <div>
              <label htmlFor="prod-cost" className="mb-1 block text-sm font-medium text-slate-700">
                Prix d’achat ({currency})
              </label>
              <input
                id="prod-cost"
                type="number"
                step="0.01"
                min="0"
                value={costPrice}
                onChange={(e) => {
                  setCostPrice(e.target.value);
                  if (errors.costPrice) setErrors((prev) => ({ ...prev, costPrice: undefined }));
                }}
                placeholder="150.00"
                className={`w-full rounded-lg border px-3.5 py-2 font-mono text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 ${
                  errors.costPrice
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                    : 'border-slate-300 focus:border-[#1D4ED8] focus:ring-[#1D4ED8]/20'
                }`}
              />
              {errors.costPrice ? (
                <p className="mt-1 text-xs text-red-600">{errors.costPrice}</p>
              ) : (
                Number.isFinite(parsedPrice) &&
                parsedPrice > 0 && (
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    Marge unitaire : {formatCurrency(unitMargin, currency)}
                  </p>
                )
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="prod-color" className="mb-1 block text-sm font-medium text-slate-700">
                Couleur / Finition
              </label>
              <input
                id="prod-color"
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="Ex. Noir Mat, Bleu Indigo..."
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
              />
            </div>
          </div>

          {/* Sizes & Stock */}
          <div className="space-y-3 border-t border-slate-200 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Stock par taille</h3>
                <p className="text-xs text-slate-500">
                  Définissez les quantités disponibles pour chaque taille.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSizes(CLOTHING_PRESET.map((s) => ({ ...s })))}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  Grille S–XL
                </button>
                <button
                  type="button"
                  onClick={() => setSizes(SHOE_PRESET.map((s) => ({ ...s })))}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  Pointures 39–43
                </button>
                <button
                  type="button"
                  onClick={handleAddSizeRow}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Taille
                </button>
              </div>
            </div>

            {errors.sizes && <p className="text-xs text-red-600">{errors.sizes}</p>}

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {sizes.map((entry, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/70 p-2"
                >
                  <input
                    type="text"
                    value={entry.size}
                    onChange={(e) => handleSizeChange(idx, 'size', e.target.value)}
                    aria-label={`Libellé taille ${idx + 1}`}
                    placeholder="Taille"
                    className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                  />
                  <input
                    type="number"
                    min="0"
                    value={entry.quantity}
                    onChange={(e) => handleSizeChange(idx, 'quantity', e.target.value)}
                    aria-label={`Quantité taille ${entry.size || idx + 1}`}
                    className="w-full min-w-0 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 tabular-nums focus:border-[#1D4ED8] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveSizeRow(idx)}
                    aria-label={`Supprimer la taille ${entry.size || idx + 1}`}
                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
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
            className="rounded-lg bg-[#1D4ED8] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
          >
            {editingProduct ? 'Enregistrer les modifications' : 'Enregistrer le produit'}
          </button>
        </div>
      </form>
    </div>
  );
}
