import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Image as ImageIcon, Plus, Trash2, Upload, X } from 'lucide-react';
import {
  CAFE_MOMENTS,
  MENU_CATEGORIES,
  type CafeMoment,
  type CustomizationOption,
  type IngredientDetail,
  type MenuCategory,
  type MenuItem,
} from '../data/cafeData';
import { uploadAdminImage } from '../utils/cafeApi';
import { ItemMedia } from './ItemMedia';

interface AdminMenuEditorModalProps {
  item: MenuItem | null;
  isNew: boolean;
  allItems: MenuItem[];
  token: string | null;
  mode: 'server' | 'static';
  onClose: () => void;
  onSave: (item: MenuItem, isNew: boolean) => Promise<{ ok: true } | { ok: false; error: string }>;
}

function createEmptyItem(): MenuItem {
  return {
    id: '',
    name: '',
    category: 'Signature Coffee',
    price: 180,
    tagline: '',
    description: '',
    imageUrl: '',
    caffeineMg: 120,
    calories: 140,
    nutrition: {
      carbsG: 16,
      proteinG: 4,
      fatG: 5,
      fiberG: 1,
      sugarG: 10,
    },
    sweetnessLevel: 3,
    intensityLevel: 3,
    prepMinutes: 4,
    origin: 'Cafe de Bella Kitchen, New Delhi',
    tastingNotes: [],
    bestMoment: 'Morning Ritual',
    dietaryTags: [],
    ingredients: [{ name: '', source: '', note: '' }],
    allergens: [],
    pairingId: 'velvet-cortado',
    sizeOptions: [{ id: 'regular', label: 'Regular', priceDelta: 0 }],
    addonOptions: [],
  };
}

function resizeImageToDataUrl(file: File, maxDim = 960, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(mime, quality));
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Unable to read file'));
    reader.readAsDataURL(file);
  });
}

export function AdminMenuEditorModal({
  item,
  isNew,
  allItems,
  token,
  mode,
  onClose,
  onSave,
}: AdminMenuEditorModalProps) {
  const initial = item ?? createEmptyItem();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(initial.name);
  const [category, setCategory] = useState<MenuCategory>(initial.category);
  const [price, setPrice] = useState(String(initial.price));
  const [tagline, setTagline] = useState(initial.tagline);
  const [description, setDescription] = useState(initial.description);
  const [imageUrl, setImageUrl] = useState(initial.imageUrl ?? '');
  const [origin, setOrigin] = useState(initial.origin);
  const [bestMoment, setBestMoment] = useState<CafeMoment>(initial.bestMoment);
  const [calories, setCalories] = useState(String(initial.calories));
  const [caffeineMg, setCaffeineMg] = useState(String(initial.caffeineMg));
  const [prepMinutes, setPrepMinutes] = useState(String(initial.prepMinutes));
  const [sweetnessLevel, setSweetnessLevel] = useState<number>(initial.sweetnessLevel);
  const [intensityLevel, setIntensityLevel] = useState<number>(initial.intensityLevel);
  const [pairingId, setPairingId] = useState(initial.pairingId || 'velvet-cortado');

  const [tastingNotesText, setTastingNotesText] = useState(initial.tastingNotes.join(', '));
  const [dietaryTagsText, setDietaryTagsText] = useState(initial.dietaryTags.join(', '));
  const [allergensText, setAllergensText] = useState(initial.allergens.join(', '));

  const [ingredients, setIngredients] = useState<IngredientDetail[]>(
    initial.ingredients.length > 0 ? initial.ingredients : [{ name: '', source: '', note: '' }]
  );
  const [sizeOptions, setSizeOptions] = useState<CustomizationOption[]>(
    initial.sizeOptions.length > 0 ? initial.sizeOptions : [{ id: 'regular', label: 'Regular', priceDelta: 0 }]
  );

  const [carbsG, setCarbsG] = useState(String(initial.nutrition.carbsG));
  const [proteinG, setProteinG] = useState(String(initial.nutrition.proteinG));
  const [fatG, setFatG] = useState(String(initial.nutrition.fatG));
  const [fiberG, setFiberG] = useState(String(initial.nutrition.fiberG));
  const [sugarG, setSugarG] = useState(String(initial.nutrition.sugarG));

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrorMsg('Please select a JPG, PNG, or WEBP photo.');
      return;
    }
    setErrorMsg(null);
    setUploading(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      const result = await uploadAdminImage(dataUrl, token, mode);
      if (!result.ok) {
        setErrorMsg(result.error);
        return;
      }
      setImageUrl(result.url);
    } catch {
      setErrorMsg('Could not process that image file. Try a smaller JPG or PNG.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const splitList = (value: string) =>
    value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const priceNum = Number(price);
    if (name.trim().length < 2) {
      setErrorMsg('Please enter an item name (at least 2 characters).');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum < 1) {
      setErrorMsg('Please enter a valid price in ₹.');
      return;
    }

    const cleanedIngredients = ingredients
      .map((ing) => ({
        name: ing.name.trim(),
        source: ing.source.trim() || 'House Kitchen',
        note: ing.note.trim() || 'Prepared fresh to order',
      }))
      .filter((ing) => ing.name.length > 0);

    const cleanedSizes = sizeOptions
      .map((s, idx) => ({
        id: s.id.trim() || `size-${idx + 1}`,
        label: s.label.trim(),
        priceDelta: Number.isFinite(Number(s.priceDelta)) ? Number(s.priceDelta) : 0,
      }))
      .filter((s) => s.label.length > 0);

    const payload: MenuItem = {
      ...(item ?? createEmptyItem()),
      id: item?.id || '',
      name: name.trim(),
      category,
      price: Number(priceNum.toFixed(2)),
      tagline: tagline.trim() || 'Handcrafted daily at Cafe de Bella.',
      description: description.trim() || tagline.trim() || 'Handcrafted daily at Cafe de Bella.',
      imageUrl: imageUrl.trim() || undefined,
      origin: origin.trim() || 'Cafe de Bella Kitchen, New Delhi',
      bestMoment,
      calories: Math.max(0, Math.round(Number(calories) || 0)),
      caffeineMg: Math.max(0, Math.round(Number(caffeineMg) || 0)),
      prepMinutes: Math.max(1, Math.round(Number(prepMinutes) || 4)),
      sweetnessLevel: Math.min(5, Math.max(1, sweetnessLevel)) as 1 | 2 | 3 | 4 | 5,
      intensityLevel: Math.min(5, Math.max(1, intensityLevel)) as 1 | 2 | 3 | 4 | 5,
      pairingId,
      tastingNotes: splitList(tastingNotesText),
      dietaryTags: splitList(dietaryTagsText),
      allergens: splitList(allergensText),
      ingredients:
        cleanedIngredients.length > 0
          ? cleanedIngredients
          : [{ name: name.trim(), source: origin.trim() || 'House Kitchen', note: 'Prepared fresh' }],
      sizeOptions:
        cleanedSizes.length > 0 ? cleanedSizes : [{ id: 'regular', label: 'Regular', priceDelta: 0 }],
      nutrition: {
        carbsG: Math.max(0, Number(carbsG) || 0),
        proteinG: Math.max(0, Number(proteinG) || 0),
        fatG: Math.max(0, Number(fatG) || 0),
        fiberG: Math.max(0, Number(fiberG) || 0),
        sugarG: Math.max(0, Number(sugarG) || 0),
      },
    };

    setSaving(true);
    try {
      const res = await onSave(payload, isNew);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-item-editor-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-zinc-900/10 bg-[var(--cafe-canvas)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-900/10 bg-white px-6 py-4">
          <div>
            <h2 id="admin-item-editor-title" className="font-display text-xl font-semibold text-zinc-900">
              {isNew ? 'Add Menu Item' : `Edit ${initial.name}`}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Changes appear on the Menu, Compare, and Order screens immediately after saving.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close item editor"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Core Identity & Photo */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
            <div className="md:col-span-5">
              <div className="aspect-[4/3] w-full overflow-hidden rounded-xl border border-zinc-900/10 bg-white">
                {imageUrl ? (
                  <ItemMedia
                    imageUrl={imageUrl}
                    alt={name || 'Menu item preview'}
                    title={name || 'Preview'}
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-2 text-zinc-400">
                    <ImageIcon className="h-8 w-8" />
                    <span className="text-xs font-medium">No photo selected</span>
                  </div>
                )}
              </div>

              <div className="mt-3 flex gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-900/15 bg-white px-3 py-2 text-xs font-medium text-zinc-800 hover:border-[#B80C0C] disabled:opacity-60"
                >
                  <Upload className="h-3.5 w-3.5 text-[#B80C0C]" />
                  <span>{uploading ? 'Uploading...' : 'Upload Photo'}</span>
                </button>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="rounded-lg border border-zinc-900/15 bg-white px-3 py-2 text-xs font-medium text-zinc-600 hover:text-red-700"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="mt-2.5">
                <label htmlFor="item-image-url" className="block text-xs font-medium text-zinc-600">
                  Or paste image URL / path
                </label>
                <input
                  id="item-image-url"
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="/src/assets/images/... or https://..."
                  className="mt-1 w-full rounded-lg border border-zinc-900/15 bg-white px-3 py-1.5 text-xs text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-4 md:col-span-7">
              <div>
                <label htmlFor="item-name" className="block text-xs font-semibold text-zinc-900">
                  Item Name
                </label>
                <input
                  id="item-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Hazelnut Rose Latte"
                  className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-white px-3.5 py-2 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="item-category" className="block text-xs font-semibold text-zinc-900">
                    Category
                  </label>
                  <select
                    id="item-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as MenuCategory)}
                    className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                  >
                    {MENU_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="item-price" className="block text-xs font-semibold text-zinc-900">
                    Base Price (₹)
                  </label>
                  <input
                    id="item-price"
                    type="number"
                    required
                    min={1}
                    max={10000}
                    step="1"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="font-mono-tabular mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-white px-3.5 py-2 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="item-tagline" className="block text-xs font-semibold text-zinc-900">
                  Short Tagline
                </label>
                <input
                  id="item-tagline"
                  type="text"
                  maxLength={160}
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="One crisp line shown on the menu card"
                  className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-white px-3.5 py-2 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="item-desc" className="block text-xs font-semibold text-zinc-900">
                  Full Description
                </label>
                <textarea
                  id="item-desc"
                  rows={2}
                  maxLength={800}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe preparation, aroma, and pairing notes..."
                  className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-white px-3.5 py-2 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Details & Tags */}
          <div className="border-t border-zinc-900/10 pt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="sm:col-span-2 lg:col-span-1">
              <label htmlFor="item-origin" className="block text-xs font-semibold text-zinc-900">
                Origin / Source
              </label>
              <input
                id="item-origin"
                type="text"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="item-moment" className="block text-xs font-semibold text-zinc-900">
                Best Cafe Moment
              </label>
              <select
                id="item-moment"
                value={bestMoment}
                onChange={(e) => setBestMoment(e.target.value as CafeMoment)}
                className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
              >
                {CAFE_MOMENTS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="item-pairing" className="block text-xs font-semibold text-zinc-900">
                Recommended Pairing
              </label>
              <select
                id="item-pairing"
                value={pairingId}
                onChange={(e) => setPairingId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
              >
                {allItems.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="item-notes" className="block text-xs font-semibold text-zinc-900">
                Tasting Notes (comma-separated)
              </label>
              <input
                id="item-notes"
                type="text"
                value={tastingNotesText}
                onChange={(e) => setTastingNotesText(e.target.value)}
                placeholder="Roasted Hazelnut, Dark Cacao"
                className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="item-dietary" className="block text-xs font-semibold text-zinc-900">
                Dietary Tags (comma-separated)
              </label>
              <input
                id="item-dietary"
                type="text"
                value={dietaryTagsText}
                onChange={(e) => setDietaryTagsText(e.target.value)}
                placeholder="Vegan, Gluten-Free, Chicken"
                className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="item-allergens" className="block text-xs font-semibold text-zinc-900">
                Allergens (comma-separated)
              </label>
              <input
                id="item-allergens"
                type="text"
                value={allergensText}
                onChange={(e) => setAllergensText(e.target.value)}
                placeholder="Dairy, Tree Nuts, Gluten"
                className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
              />
            </div>
          </div>

          {/* Metrics & Nutrition */}
          <div className="border-t border-zinc-900/10 pt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div>
              <label htmlFor="item-cal" className="block text-xs font-medium text-zinc-600">
                Calories (kcal)
              </label>
              <input
                id="item-cal"
                type="number"
                min={0}
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
                className="font-mono-tabular mt-1 w-full rounded-lg border border-zinc-900/15 bg-white px-3 py-1.5 text-xs text-zinc-900"
              />
            </div>
            <div>
              <label htmlFor="item-caf" className="block text-xs font-medium text-zinc-600">
                Caffeine (mg)
              </label>
              <input
                id="item-caf"
                type="number"
                min={0}
                value={caffeineMg}
                onChange={(e) => setCaffeineMg(e.target.value)}
                className="font-mono-tabular mt-1 w-full rounded-lg border border-zinc-900/15 bg-white px-3 py-1.5 text-xs text-zinc-900"
              />
            </div>
            <div>
              <label htmlFor="item-prep" className="block text-xs font-medium text-zinc-600">
                Prep (min)
              </label>
              <input
                id="item-prep"
                type="number"
                min={1}
                value={prepMinutes}
                onChange={(e) => setPrepMinutes(e.target.value)}
                className="font-mono-tabular mt-1 w-full rounded-lg border border-zinc-900/15 bg-white px-3 py-1.5 text-xs text-zinc-900"
              />
            </div>
            <div>
              <label htmlFor="item-sweet" className="block text-xs font-medium text-zinc-600">
                Sweetness (1–5)
              </label>
              <select
                id="item-sweet"
                value={sweetnessLevel}
                onChange={(e) => setSweetnessLevel(Number(e.target.value))}
                className="font-mono-tabular mt-1 w-full rounded-lg border border-zinc-900/15 bg-white px-3 py-1.5 text-xs text-zinc-900"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>{n} / 5</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="item-intensity" className="block text-xs font-medium text-zinc-600">
                Intensity (1–5)
              </label>
              <select
                id="item-intensity"
                value={intensityLevel}
                onChange={(e) => setIntensityLevel(Number(e.target.value))}
                className="font-mono-tabular mt-1 w-full rounded-lg border border-zinc-900/15 bg-white px-3 py-1.5 text-xs text-zinc-900"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>{n} / 5</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div>
              <label htmlFor="nut-carbs" className="block text-xs font-medium text-zinc-600">Carbs (g)</label>
              <input id="nut-carbs" type="number" step="0.5" min={0} value={carbsG} onChange={(e) => setCarbsG(e.target.value)} className="font-mono-tabular mt-1 w-full rounded-lg border border-zinc-900/15 bg-white px-3 py-1.5 text-xs" />
            </div>
            <div>
              <label htmlFor="nut-protein" className="block text-xs font-medium text-zinc-600">Protein (g)</label>
              <input id="nut-protein" type="number" step="0.5" min={0} value={proteinG} onChange={(e) => setProteinG(e.target.value)} className="font-mono-tabular mt-1 w-full rounded-lg border border-zinc-900/15 bg-white px-3 py-1.5 text-xs" />
            </div>
            <div>
              <label htmlFor="nut-fat" className="block text-xs font-medium text-zinc-600">Fat (g)</label>
              <input id="nut-fat" type="number" step="0.5" min={0} value={fatG} onChange={(e) => setFatG(e.target.value)} className="font-mono-tabular mt-1 w-full rounded-lg border border-zinc-900/15 bg-white px-3 py-1.5 text-xs" />
            </div>
            <div>
              <label htmlFor="nut-fiber" className="block text-xs font-medium text-zinc-600">Fiber (g)</label>
              <input id="nut-fiber" type="number" step="0.5" min={0} value={fiberG} onChange={(e) => setFiberG(e.target.value)} className="font-mono-tabular mt-1 w-full rounded-lg border border-zinc-900/15 bg-white px-3 py-1.5 text-xs" />
            </div>
            <div>
              <label htmlFor="nut-sugar" className="block text-xs font-medium text-zinc-600">Sugar (g)</label>
              <input id="nut-sugar" type="number" step="0.5" min={0} value={sugarG} onChange={(e) => setSugarG(e.target.value)} className="font-mono-tabular mt-1 w-full rounded-lg border border-zinc-900/15 bg-white px-3 py-1.5 text-xs" />
            </div>
          </div>

          {/* Size Options */}
          <div className="border-t border-zinc-900/10 pt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-zinc-900">Size Options</h3>
              <button
                type="button"
                onClick={() =>
                  setSizeOptions((prev) => [
                    ...prev,
                    { id: `size-${prev.length + 1}`, label: '', priceDelta: 0 },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-[#B80C0C] hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Size</span>
              </button>
            </div>
            <div className="mt-2.5 space-y-2">
              {sizeOptions.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={opt.label}
                    onChange={(e) =>
                      setSizeOptions((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, label: e.target.value } : row))
                      )
                    }
                    placeholder="e.g. Large (12 oz)"
                    className="flex-1 rounded-lg border border-zinc-900/15 bg-white px-3 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    value={opt.priceDelta}
                    onChange={(e) =>
                      setSizeOptions((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, priceDelta: Number(e.target.value) || 0 } : row
                        )
                      )
                    }
                    placeholder="+₹"
                    aria-label="Extra price delta"
                    className="font-mono-tabular w-24 rounded-lg border border-zinc-900/15 bg-white px-3 py-1.5 text-xs"
                  />
                  {sizeOptions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setSizeOptions((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove size"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Ingredients List */}
          <div className="border-t border-zinc-900/10 pt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-zinc-900">Ingredients</h3>
              <button
                type="button"
                onClick={() =>
                  setIngredients((prev) => [...prev, { name: '', source: '', note: '' }])
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-[#B80C0C] hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Ingredient</span>
              </button>
            </div>
            <div className="mt-2.5 space-y-2.5">
              {ingredients.map((ing, idx) => (
                <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <input
                    type="text"
                    value={ing.name}
                    onChange={(e) =>
                      setIngredients((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                      )
                    }
                    placeholder="Ingredient name"
                    className="rounded-lg border border-zinc-900/15 bg-white px-3 py-1.5 text-xs sm:col-span-4"
                  />
                  <input
                    type="text"
                    value={ing.source}
                    onChange={(e) =>
                      setIngredients((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, source: e.target.value } : row))
                      )
                    }
                    placeholder="Farm / Source"
                    className="rounded-lg border border-zinc-900/15 bg-white px-3 py-1.5 text-xs sm:col-span-3"
                  />
                  <input
                    type="text"
                    value={ing.note}
                    onChange={(e) =>
                      setIngredients((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, note: e.target.value } : row))
                      )
                    }
                    placeholder="Short note"
                    className="rounded-lg border border-zinc-900/15 bg-white px-3 py-1.5 text-xs sm:col-span-4"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setIngredients((prev) =>
                        prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev
                      )
                    }
                    aria-label="Remove ingredient"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-50 hover:text-red-700 sm:col-span-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {errorMsg && (
            <p role="alert" className="rounded-lg bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
              {errorMsg}
            </p>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-3 border-t border-zinc-900/10 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-900/15 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="rounded-lg bg-[#B80C0C] px-5 py-2 text-sm font-medium text-white hover:bg-[#940909] disabled:opacity-60"
            >
              {saving ? 'Saving...' : isNew ? 'Add to Menu' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
