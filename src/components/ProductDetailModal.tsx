import { useEffect, useState } from 'react';
import { X, Plus, Minus, ArrowRight, Check, Coffee } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import type { MenuItem, NutritionProfile } from '../data/cafeData';
import type { CartItem } from '../types/order';
import { ItemMedia } from './ItemMedia';
import { NutritionRadarChart } from './NutritionRadarChart';
import { CoffeeSteamCanvas } from './CoffeeSteamCanvas';
import { BaristaTipCard } from './BaristaTipCard';
import { formatCurrency } from '../utils/currency';

interface ProductDetailModalProps {
  item: MenuItem | null;
  pairingItem?: MenuItem;
  isCompared: boolean;
  onClose: () => void;
  onAddToCart: (cartItem: CartItem) => void;
  onToggleCompare: (itemId: string) => void;
  onSelectItem: (item: MenuItem) => void;
}

export function ProductDetailModal({
  item,
  pairingItem,
  isCompared,
  onClose,
  onAddToCart,
  onToggleCompare,
  onSelectItem,
}: ProductDetailModalProps) {
  const [sizeId, setSizeId] = useState<string>('');
  const [milkId, setMilkId] = useState<string>('');
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [justAdded, setJustAdded] = useState(false);
  const [showBaristaTip, setShowBaristaTip] = useState(true);

  useEffect(() => {
    if (!item) return;
    setSizeId(item.sizeOptions[0]?.id ?? '');
    setMilkId(item.milkOptions?.[0]?.id ?? '');
    setAddonIds([]);
    setQuantity(1);
    setSpecialInstructions('');
    setJustAdded(false);
    setShowBaristaTip(true);
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const selectedSize = item.sizeOptions.find((s) => s.id === sizeId) ?? item.sizeOptions[0];
  const selectedMilk = item.milkOptions?.find((m) => m.id === milkId) ?? item.milkOptions?.[0];
  const selectedAddons = item.addonOptions.filter((a) => addonIds.includes(a.id));

  const unitPrice = Number(
    (
      item.price +
      (selectedSize?.priceDelta ?? 0) +
      (selectedMilk?.priceDelta ?? 0) +
      selectedAddons.reduce((sum, a) => sum + a.priceDelta, 0)
    ).toFixed(2)
  );

  const sizeMultiplier = item.sizeOptions.findIndex((s) => s.id === selectedSize.id) > 0 ? 1.35 : 1;
  const defaultMilkId = item.milkOptions?.[0]?.id;
  const milkCarbDelta =
    selectedMilk && selectedMilk.id !== defaultMilkId
      ? selectedMilk.id === 'oat'
        ? 4
        : selectedMilk.id === 'almond'
          ? -4
          : -2
      : 0;
  const milkProteinDelta =
    selectedMilk && selectedMilk.id !== defaultMilkId
      ? selectedMilk.id === 'whole'
        ? 2
        : selectedMilk.id === 'almond'
          ? -2.5
          : -1.5
      : 0;
  const milkFatDelta =
    selectedMilk && selectedMilk.id !== defaultMilkId
      ? selectedMilk.id === 'whole'
        ? 1.5
        : selectedMilk.id === 'almond'
          ? -2
          : -0.5
      : 0;

  const adjustedNutrition: NutritionProfile = {
    carbsG: Number(Math.max(0, item.nutrition.carbsG * sizeMultiplier + milkCarbDelta).toFixed(1)),
    proteinG: Number(Math.max(0, item.nutrition.proteinG * sizeMultiplier + milkProteinDelta).toFixed(1)),
    fatG: Number(Math.max(0, item.nutrition.fatG * sizeMultiplier + milkFatDelta).toFixed(1)),
    fiberG: Number(Math.max(0, item.nutrition.fiberG * sizeMultiplier).toFixed(1)),
    sugarG: Number(Math.max(0, item.nutrition.sugarG * sizeMultiplier + (milkCarbDelta < 0 ? -2 : 0)).toFixed(1)),
  };

  const adjustedCalories = Math.max(
    0,
    Math.round(
      item.calories * sizeMultiplier +
        (selectedMilk?.id === 'almond' && defaultMilkId !== 'almond' ? -30 : 0)
    )
  );

  const toggleAddon = (id: string) => {
    setAddonIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleAdd = () => {
    const sortedAddons = [...addonIds].sort();
    const cartKey = [
      item.id,
      selectedSize.id,
      selectedMilk?.id ?? 'none',
      sortedAddons.join(','),
      specialInstructions.trim(),
    ].join('|');

    onAddToCart({
      cartKey,
      itemId: item.id,
      name: item.name,
      category: item.category,
      imageUrl: item.imageUrl,
      sizeId: selectedSize.id,
      sizeLabel: selectedSize.label,
      milkId: selectedMilk?.id,
      milkLabel: selectedMilk?.label,
      addonIds: sortedAddons,
      addonLabels: selectedAddons.map((a) => a.label),
      unitPrice,
      quantity,
      specialInstructions: specialInstructions.trim() || undefined,
    });

    setJustAdded(true);
    setTimeout(() => {
      setJustAdded(false);
    }, 1400);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      onClick={onClose}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-xl border border-zinc-900/10 bg-[var(--cafe-canvas)] shadow-2xl cafe-theme-transition"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close item details"
          className="sticky top-4 float-right z-10 mr-4 mt-4 inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-900/10 bg-white text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-[#B80C0C]"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Column: Visual, Origin & Ingredient Explorer */}
          <div className="border-b border-zinc-900/10 p-6 lg:col-span-7 lg:border-b-0 lg:border-r lg:p-8">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-[#EDE8E4]">
              <ItemMedia
                imageUrl={item.imageUrl}
                illustrationType={item.illustrationType}
                alt={item.name}
                title={item.name}
              />
              <CoffeeSteamCanvas
                key={item.id}
                intensity={
                  item.id === 'rosemary-espresso-tonic' || item.id === 'yuzu-ceremonial-matcha'
                    ? 'subtle'
                    : 'warm'
                }
              />
            </div>

            <div className="mt-6">
              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-600">
                <span>{item.origin}</span>
                <span aria-hidden="true">·</span>
                <span>{item.bestMoment}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{item.prepMinutes} min prep</span>
              </div>

              <p className="mt-3 text-base leading-relaxed text-zinc-700">{item.description}</p>

              <div className="mt-5 border-t border-zinc-900/10 pt-5">
                <h4 className="text-sm font-semibold text-zinc-900">Tasting & Dietary Profile</h4>
                <p className="mt-1.5 text-sm text-zinc-600">
                  {item.tastingNotes.join(' · ')}
                  {item.dietaryTags.length > 0 && ` — ${item.dietaryTags.join(', ')}`}
                </p>
              </div>

              {/* Ingredient Breakdown */}
              <div className="mt-6 border-t border-zinc-900/10 pt-5">
                <h4 className="text-sm font-semibold text-zinc-900">Ingredient & Sourcing Breakdown</h4>
                <div className="mt-3 divide-y divide-zinc-900/10 border-y border-zinc-900/10">
                  {item.ingredients.map((ing) => (
                    <div key={ing.name} className="py-3">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-sm font-medium text-zinc-900">{ing.name}</span>
                        <span className="text-xs text-zinc-500">{ing.source}</span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-zinc-600">{ing.note}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-xs text-zinc-500">
                  Allergens: {item.allergens.join(', ')}
                </p>
              </div>

              {/* Nutritional Breakdown D3 Radar Chart */}
              <NutritionRadarChart
                nutrition={adjustedNutrition}
                calories={adjustedCalories}
                servingLabel={[selectedSize.label, selectedMilk?.label].filter(Boolean).join(' · ')}
              />

              {/* Suggested Pairing */}
              {pairingItem && (
                <div className="mt-6 flex items-center justify-between gap-4 rounded-lg bg-[#F4F1EF] p-4">
                  <div>
                    <p className="text-xs text-zinc-500">Barista Suggested Pairing</p>
                    <p className="text-sm font-semibold text-zinc-900">{pairingItem.name}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectItem(pairingItem)}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#B80C0C] hover:underline whitespace-nowrap shrink-0"
                  >
                    <span>Explore</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Contiguous Customization & Purchase Module */}
          <div className="flex flex-col justify-between bg-white p-6 lg:col-span-5 lg:p-8">
            <div>
              <div className="flex items-center justify-between gap-3 pr-12">
                <p className="text-xs font-medium text-zinc-500">{item.category}</p>
                {item.baristaTip && (
                  <button
                    type="button"
                    onClick={() => setShowBaristaTip((prev) => !prev)}
                    aria-expanded={showBaristaTip}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B80C0C] hover:underline whitespace-nowrap"
                  >
                    <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{showBaristaTip ? 'Hide Barista Tip' : 'Barista Tip'}</span>
                  </button>
                )}
              </div>
              <h2
                id="product-modal-title"
                className="font-display mt-1 text-2xl font-semibold tracking-tight text-zinc-900"
              >
                {item.name}
              </h2>

              <div className="mt-3 flex items-baseline justify-between border-b border-zinc-900/10 pb-4">
                <span className="font-mono-tabular text-2xl font-medium text-zinc-900">
                  {formatCurrency(unitPrice * quantity)}
                </span>
                <div className="flex items-center gap-2 text-xs text-zinc-600 tabular-nums">
                  <span>{item.caffeineMg} mg caffeine</span>
                  <span aria-hidden="true">·</span>
                  <span>{adjustedCalories} kcal</span>
                </div>
              </div>

              <AnimatePresence initial={false}>
                {item.baristaTip && showBaristaTip && (
                  <div className="mt-4">
                    <BaristaTipCard
                      itemName={item.name}
                      tip={item.baristaTip}
                      onDismiss={() => setShowBaristaTip(false)}
                    />
                  </div>
                )}
              </AnimatePresence>

              {/* Size Selector */}
              <div className="mt-5">
                <span className="block text-xs font-semibold text-zinc-900">Size / Serving</span>
                <div className="mt-2 grid grid-cols-1 gap-2">
                  {item.sizeOptions.map((opt) => {
                    const active = opt.id === selectedSize.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSizeId(opt.id)}
                        className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors ${
                          active
                            ? 'border-[#B80C0C] bg-[#B80C0C]/5 font-medium text-zinc-900'
                            : 'border-zinc-900/10 text-zinc-700 hover:border-zinc-900/25'
                        }`}
                      >
                        <span>{opt.label}</span>
                        <span className="font-mono-tabular text-xs text-zinc-600">
                          {opt.priceDelta > 0 ? `+${formatCurrency(opt.priceDelta)}` : 'Included'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Milk Selector */}
              {item.milkOptions && item.milkOptions.length > 0 && (
                <div className="mt-5">
                  <span className="block text-xs font-semibold text-zinc-900">Milk Selection</span>
                  <div className="mt-2 grid grid-cols-1 gap-2">
                    {item.milkOptions.map((opt) => {
                      const active = opt.id === selectedMilk?.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setMilkId(opt.id)}
                          className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors ${
                            active
                              ? 'border-[#B80C0C] bg-[#B80C0C]/5 font-medium text-zinc-900'
                              : 'border-zinc-900/10 text-zinc-700 hover:border-zinc-900/25'
                          }`}
                        >
                          <span>{opt.label}</span>
                          <span className="font-mono-tabular text-xs text-zinc-600">
                            {opt.priceDelta > 0 ? `+${formatCurrency(opt.priceDelta)}` : 'Included'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Add-ons */}
              {item.addonOptions.length > 0 && (
                <div className="mt-5">
                  <span className="block text-xs font-semibold text-zinc-900">Craft Additions</span>
                  <div className="mt-2 space-y-2">
                    {item.addonOptions.map((addon) => {
                      const checked = addonIds.includes(addon.id);
                      return (
                        <label
                          key={addon.id}
                          className="flex cursor-pointer items-center justify-between rounded-lg border border-zinc-900/10 px-3.5 py-2.5 text-sm hover:border-zinc-900/25"
                        >
                          <span className="flex items-center gap-2.5 text-zinc-800">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleAddon(addon.id)}
                              className="h-4 w-4 rounded border-zinc-300 accent-[#B80C0C]"
                            />
                            <span>{addon.label}</span>
                          </span>
                          <span className="font-mono-tabular text-xs text-zinc-600">
                            {addon.priceDelta > 0 ? `+${formatCurrency(addon.priceDelta)}` : 'Complimentary'}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Barista Note */}
              <div className="mt-5">
                <label htmlFor="special-note" className="block text-xs font-semibold text-zinc-900">
                  Barista Note (Optional)
                </label>
                <input
                  id="special-note"
                  type="text"
                  maxLength={120}
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  placeholder="Light ice, extra hot, or allergy note"
                  className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-[#FAF9F7] px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#B80C0C] focus:outline-none"
                />
              </div>
            </div>

            {/* Purchase Actions */}
            <div className="mt-6 border-t border-zinc-900/10 pt-5">
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center rounded-lg border border-zinc-900/15 bg-[#FAF9F7]">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="inline-flex h-11 w-10 items-center justify-center text-zinc-700 hover:text-zinc-950"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="font-mono-tabular w-8 text-center text-sm font-medium text-zinc-900">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                    className="inline-flex h-11 w-10 items-center justify-center text-zinc-700 hover:text-zinc-950"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleAdd}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-[#B80C0C] px-5 text-sm font-medium text-white transition-colors hover:bg-[#940909] whitespace-nowrap"
                >
                  {justAdded ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Added to Order</span>
                    </>
                  ) : (
                    <span>Add to Order — {formatCurrency(unitPrice * quantity)}</span>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => onToggleCompare(item.id)}
                className="mt-3 w-full rounded-lg border border-zinc-900/15 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950"
              >
                {isCompared ? 'Remove from Comparison' : 'Add to Side-by-Side Compare'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
