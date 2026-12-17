import { ArrowLeft, Check, Plus, Trash2 } from 'lucide-react';
import type { MenuItem } from '../data/cafeData';
import type { AppPage } from '../utils/navigation';
import { formatCurrency } from '../utils/currency';
import { ItemMedia } from '../components/ItemMedia';

interface ComparePageProps {
  allItems: MenuItem[];
  selectedIds: string[];
  recentlyAddedId: string | null;
  onSwapSlot: (index: number, newItemId: string) => void;
  onRemoveItem: (itemId: string) => void;
  onAddSlot: (itemId: string) => void;
  onSetPreset: (ids: string[]) => void;
  onQuickAddToCart: (item: MenuItem) => void;
  onInspectItem: (item: MenuItem) => void;
  onNavigate: (page: AppPage) => void;
}

const COMPARE_PRESETS = [
  {
    label: 'Espresso vs. Matcha vs. Chai',
    ids: ['velvet-cortado', 'yuzu-ceremonial-matcha', 'kashmiri-saffron-chai'],
  },
  {
    label: 'Cold Brew vs. Espresso Tonic',
    ids: ['salted-jaggery-cold-brew', 'rosemary-espresso-tonic'],
  },
  {
    label: 'Savory Brunch Plates',
    ids: ['wild-mushroom-brioche', 'burrata-heirloom-focaccia', 'avocado-dukkah-tartine'],
  },
];

function LevelMeter({ level, label }: { level: number; label: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex items-center gap-1" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <span
            key={n}
            className={`h-2 w-4 rounded-xs ${n <= level ? 'bg-[#B80C0C]' : 'bg-zinc-200'}`}
          />
        ))}
      </div>
      <span className="font-mono-tabular text-xs text-zinc-600">{label}</span>
    </div>
  );
}

export function ComparePage({
  allItems,
  selectedIds,
  recentlyAddedId,
  onSwapSlot,
  onRemoveItem,
  onAddSlot,
  onSetPreset,
  onQuickAddToCart,
  onInspectItem,
  onNavigate,
}: ComparePageProps) {
  const comparedItems = selectedIds
    .map((id) => allItems.find((item) => item.id === id))
    .filter((item): item is MenuItem => Boolean(item));

  const remainingItems = allItems.filter((item) => !selectedIds.includes(item.id));

  return (
    <div className="min-h-[calc(100vh-140px)]">
      {/* Page Header */}
      <section className="border-b border-zinc-900/10 bg-[var(--cafe-canvas)] py-12 lg:py-16 cafe-theme-transition">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-zinc-500">
                Cafe Tasting & Nutrition Workbench · Up to 3 Items Side by Side
              </p>
              <h1 className="font-display mt-2 text-4xl font-semibold tracking-tight text-zinc-900 sm:text-5xl text-balance">
                Compare beverages & plates side by side.
              </h1>
              <p className="mt-3 text-base leading-relaxed text-zinc-600">
                Evaluate caffeine levels, sweetness, calories, origin, and full ingredient notes
                before ordering. Swap any slot below or choose a curated tasting pairing.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href="/menu"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('menu');
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-900/15 bg-white px-4 py-2.5 text-sm font-medium text-zinc-900 transition-colors hover:border-[#B80C0C] whitespace-nowrap"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Browse Full Menu</span>
              </a>
            </div>
          </div>

          {/* Preset Tasting Comparisons */}
          <div className="mt-8 flex flex-wrap items-center gap-2.5 border-t border-zinc-900/10 pt-6">
            <span className="text-xs font-medium text-zinc-500 mr-1">Curated Pairings:</span>
            {COMPARE_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => onSetPreset(preset.ids)}
                className="rounded-lg border border-zinc-900/15 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 transition-colors hover:border-[#B80C0C] hover:text-[#B80C0C] whitespace-nowrap"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Main Comparison Matrix */}
      <section className="bg-white py-12 lg:py-16">
        <div className="mx-auto max-w-6xl px-6">
          {comparedItems.length === 0 ? (
            <div className="rounded-xl border border-zinc-900/10 bg-[var(--cafe-canvas)] p-12 text-center cafe-theme-transition">
              <h2 className="font-display text-2xl font-semibold text-zinc-900">
                No items selected for comparison yet.
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-zinc-600">
                Pick items from the menu or select one of our favorites below to start comparing
                flavor, nutrition, and price side by side.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {allItems.slice(0, 4).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onAddSlot(item.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-900/15 bg-white px-4 py-2.5 text-sm font-medium text-zinc-900 hover:border-[#B80C0C]"
                  >
                    <Plus className="h-4 w-4 text-[#B80C0C]" aria-hidden="true" />
                    <span>{item.name}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-zinc-900/10 align-top">
                    <th className="w-44 py-4 pr-4 text-xs font-semibold text-zinc-500">
                      Comparison Slot
                    </th>
                    {comparedItems.map((item, idx) => (
                      <th key={item.id} className="min-w-[240px] px-4 pb-6">
                        <button
                          type="button"
                          onClick={() => onInspectItem(item)}
                          className="block aspect-[4/3] w-full overflow-hidden rounded-xl border border-zinc-900/10 bg-[#EDE8E4] text-left focus-visible:outline-2 focus-visible:outline-[#B80C0C]"
                        >
                          <ItemMedia
                            imageUrl={item.imageUrl}
                            illustrationType={item.illustrationType}
                            alt={item.name}
                            title={item.name}
                          />
                        </button>
                        <div className="mt-3.5 flex items-center justify-between gap-2">
                          <select
                            aria-label={`Change comparison item ${idx + 1}`}
                            value={item.id}
                            onChange={(e) => onSwapSlot(idx, e.target.value)}
                            className="w-full rounded-lg border border-zinc-900/15 bg-[var(--cafe-canvas)] px-3 py-2 text-sm font-semibold text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                          >
                            {allItems.map((opt) => (
                              <option
                                key={opt.id}
                                value={opt.id}
                                disabled={opt.id !== item.id && selectedIds.includes(opt.id)}
                              >
                                {opt.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.id)}
                            aria-label={`Remove ${item.name} from compare`}
                            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-900/10 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </th>
                    ))}
                    {comparedItems.length < 3 && remainingItems.length > 0 && (
                      <th className="min-w-[210px] px-4 pb-6 align-middle">
                        <div className="flex h-full min-h-[210px] flex-col items-center justify-center rounded-xl border border-dashed border-zinc-900/20 bg-[var(--cafe-canvas)] p-5 text-center">
                          <p className="text-sm font-semibold text-zinc-800">
                            Add {comparedItems.length === 1 ? '2nd' : '3rd'} Item
                          </p>
                          <p className="mt-1 text-xs text-zinc-500">
                            Compare another drink or plate side by side.
                          </p>
                          <select
                            aria-label="Add another item to compare"
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) onAddSlot(e.target.value);
                            }}
                            className="mt-3 w-full rounded-lg border border-zinc-900/15 bg-white px-3 py-2 text-xs font-medium text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                          >
                            <option value="" disabled>
                              Choose offering...
                            </option>
                            {remainingItems.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.name} ({formatCurrency(opt.price)})
                              </option>
                            ))}
                          </select>
                        </div>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-900/10 text-sm">
                  <tr>
                    <td className="py-4 pr-4 font-medium text-zinc-500">Price</td>
                    {comparedItems.map((item) => (
                      <td
                        key={item.id}
                        className="font-mono-tabular px-4 py-4 text-base font-semibold text-zinc-900"
                      >
                        {formatCurrency(item.price)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-4 pr-4 font-medium text-zinc-500">Category & Origin</td>
                    {comparedItems.map((item) => (
                      <td key={item.id} className="px-4 py-4">
                        <p className="font-medium text-zinc-900">{item.category}</p>
                        <p className="mt-0.5 text-xs text-zinc-500">{item.origin}</p>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-4 pr-4 font-medium text-zinc-500">Caffeine</td>
                    {comparedItems.map((item) => (
                      <td key={item.id} className="font-mono-tabular px-4 py-4 text-zinc-900">
                        {item.caffeineMg} mg
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-4 pr-4 font-medium text-zinc-500">Calories & Macros</td>
                    {comparedItems.map((item) => (
                      <td key={item.id} className="px-4 py-4">
                        <p className="font-mono-tabular font-semibold text-zinc-900">
                          {item.calories} kcal
                        </p>
                        <p className="font-mono-tabular mt-1 text-xs text-zinc-500">
                          {item.nutrition.carbsG}g carbs · {item.nutrition.proteinG}g protein ·{' '}
                          {item.nutrition.fatG}g fat · {item.nutrition.sugarG}g sugar
                        </p>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-4 pr-4 font-medium text-zinc-500">Intensity</td>
                    {comparedItems.map((item) => (
                      <td key={item.id} className="px-4 py-4">
                        <LevelMeter level={item.intensityLevel} label={`${item.intensityLevel}/5`} />
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-4 pr-4 font-medium text-zinc-500">Sweetness</td>
                    {comparedItems.map((item) => (
                      <td key={item.id} className="px-4 py-4">
                        <LevelMeter level={item.sweetnessLevel} label={`${item.sweetnessLevel}/5`} />
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-4 pr-4 font-medium text-zinc-500">Tasting Notes</td>
                    {comparedItems.map((item) => (
                      <td key={item.id} className="px-4 py-4 text-zinc-700">
                        {item.tastingNotes.join(' · ')}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-4 pr-4 font-medium text-zinc-500">Key Ingredients</td>
                    {comparedItems.map((item) => (
                      <td key={item.id} className="px-4 py-4 text-xs leading-relaxed text-zinc-600">
                        {item.ingredients.map((i) => i.name).join(', ')}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-4 pr-4 font-medium text-zinc-500">Best Cafe Moment</td>
                    {comparedItems.map((item) => (
                      <td key={item.id} className="px-4 py-4 font-medium text-zinc-800">
                        {item.bestMoment}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-4 pr-4 font-medium text-zinc-500">Dietary & Prep</td>
                    {comparedItems.map((item) => (
                      <td key={item.id} className="px-4 py-4 text-xs text-zinc-600">
                        {item.dietaryTags.join(' · ')} ({item.prepMinutes} min)
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-5 pr-4" />
                    {comparedItems.map((item) => {
                      const justAdded = recentlyAddedId === item.id;
                      return (
                        <td key={item.id} className="px-4 py-5">
                          <div className="flex flex-col gap-2">
                            <button
                              type="button"
                              onClick={() => onQuickAddToCart(item)}
                              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#B80C0C] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#940909]"
                            >
                              {justAdded ? (
                                <>
                                  <Check className="h-4 w-4" />
                                  <span>Added to Bag</span>
                                </>
                              ) : (
                                <span>Add to Order</span>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onInspectItem(item)}
                              className="w-full rounded-lg border border-zinc-900/15 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 hover:border-[#B80C0C]"
                            >
                              Full Nutrition & Customize
                            </button>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
