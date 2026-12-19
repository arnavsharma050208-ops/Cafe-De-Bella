import { useEffect, useMemo, useState } from 'react';
import { X, Receipt, Search, RotateCcw } from 'lucide-react';
import {
  formatPaymentMethod,
  formatServiceModeLabel,
  type SavedOrderReceipt,
} from '../types/order';
import { formatCurrency } from '../utils/currency';

interface OrderReceiptsModalProps {
  isOpen: boolean;
  receipts: SavedOrderReceipt[];
  onClose: () => void;
  onTrackOrder: (receipt: SavedOrderReceipt) => void;
  onReorder: (receipt: SavedOrderReceipt) => void;
}

function formatReceiptDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function OrderReceiptsModal({
  isOpen,
  receipts,
  onClose,
  onTrackOrder,
  onReorder,
}: OrderReceiptsModalProps) {
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const filteredReceipts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return receipts;
    return receipts.filter((r) => {
      const hay = [
        r.orderCode,
        r.pickupTimeOrTable,
        ...r.items.map((i) => i.name),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [receipts, searchQuery]);

  if (!isOpen) return null;

  const totalSpent = receipts.reduce((sum, r) => sum + r.total, 0);
  const totalPointsEarned = receipts.reduce((sum, r) => sum + r.pointsEarned, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipts-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-zinc-900/10 bg-[var(--cafe-canvas)] p-6 shadow-2xl lg:p-8 cafe-theme-transition"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-zinc-900/10 pb-5">
          <div>
            <p className="text-xs font-medium text-zinc-500">Cafe de Bella · Member History</p>
            <h2
              id="receipts-modal-title"
              className="font-display mt-1 text-2xl font-semibold text-zinc-900"
            >
              Previous Order Receipts
            </h2>
            <p className="mt-1 text-sm text-zinc-600">
              Complete itemized record of your orders, dates, and Cafe de Bella Rewards points earned.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order receipts"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-900/10 bg-white text-zinc-700 hover:bg-zinc-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Summary Strip */}
        <div className="mt-5 grid grid-cols-3 gap-4 border-b border-zinc-900/10 pb-5">
          <div>
            <p className="text-xs text-zinc-500">Orders Placed</p>
            <p className="font-mono-tabular mt-0.5 text-lg font-semibold text-zinc-900">
              {receipts.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-zinc-500">Total Spent</p>
            <p className="font-mono-tabular mt-0.5 text-lg font-semibold text-zinc-900">
              {formatCurrency(totalSpent)}
            </p>
          </div>
          <div>
            <p className="text-xs text-zinc-500">Points Earned</p>
            <p className="font-mono-tabular mt-0.5 text-lg font-semibold text-[#B80C0C]">
              +{totalPointsEarned} pts
            </p>
          </div>
        </div>

        {receipts.length === 0 ? (
          <div className="py-14 text-center">
            <Receipt className="mx-auto h-8 w-8 text-zinc-400" aria-hidden="true" />
            <p className="mt-3 text-base font-medium text-zinc-900">No previous receipts yet.</p>
            <p className="mt-1 text-sm text-zinc-600">
              Once you place a pickup or table-service order, your itemized receipt and loyalty points
              will be saved here.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 rounded-lg bg-[#B80C0C] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#940909]"
            >
              Explore Menu
            </button>
          </div>
        ) : (
          <div className="mt-5">
            {receipts.length > 1 && (
              <div className="relative mb-5">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter receipts by code or item name..."
                  aria-label="Filter previous receipts"
                  className="w-full rounded-lg border border-zinc-900/15 bg-white py-2 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#B80C0C] focus:outline-none"
                />
              </div>
            )}

            {filteredReceipts.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-600">
                No receipts match &ldquo;{searchQuery}&rdquo;.
              </p>
            ) : (
              <div className="space-y-4">
                {filteredReceipts.map((receipt) => (
                  <article
                    key={receipt.orderCode}
                    className="rounded-xl border border-zinc-900/10 bg-white p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-900/10 pb-3.5">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-tabular text-base font-semibold text-zinc-900">
                            {receipt.orderCode}
                          </span>
                          <span className="text-zinc-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-xs text-zinc-600">
                            {formatReceiptDate(receipt.createdAt)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-zinc-500">
                          {formatServiceModeLabel(receipt.serviceMode)} ·{' '}
                          {receipt.pickupTimeOrTable} · {formatPaymentMethod(receipt.paymentMethod)}
                        </p>
                        {receipt.serviceMode === 'delivery' && receipt.deliveryAddress && (
                          <p className="mt-0.5 text-xs text-zinc-500">
                            Deliver to: {receipt.deliveryAddress}
                          </p>
                        )}
                      </div>

                      <div className="text-right">
                        <p className="font-mono-tabular text-sm font-semibold text-[#B80C0C]">
                          +{receipt.pointsEarned} pts earned
                        </p>
                        <p className="text-xs text-zinc-500">
                          Status: {receipt.status === 'Ready' ? 'Ready' : receipt.status}
                        </p>
                      </div>
                    </div>

                    {/* Itemized Purchases */}
                    <div className="divide-y divide-zinc-900/10 py-1 text-sm">
                      {receipt.items.map((item, idx) => (
                        <div
                          key={`${receipt.orderCode}-${item.itemId}-${idx}`}
                          className="flex items-start justify-between gap-4 py-2.5"
                        >
                          <div>
                            <p className="font-medium text-zinc-900">
                              {item.quantity} × {item.name}
                            </p>
                            <p className="text-xs text-zinc-500">
                              {[item.sizeLabel, item.milkLabel, ...item.addonLabels]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                            {item.specialInstructions && (
                              <p className="mt-0.5 text-xs italic text-zinc-500">
                                Note: {item.specialInstructions}
                              </p>
                            )}
                          </div>
                          <span className="font-mono-tabular shrink-0 text-zinc-900">
                            {formatCurrency(item.lineTotal)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Totals & Actions */}
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-900/10 pt-3.5">
                      <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-600">
                        <span>
                          Subtotal{' '}
                          <span className="font-mono-tabular text-zinc-900">
                            {formatCurrency(receipt.subtotal)}
                          </span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Tax{' '}
                          <span className="font-mono-tabular text-zinc-900">
                            {formatCurrency(receipt.tax)}
                          </span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-zinc-900">
                          Total{' '}
                          <span className="font-mono-tabular">{formatCurrency(receipt.total)}</span>
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onTrackOrder(receipt)}
                          className="rounded-lg border border-zinc-900/15 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:border-zinc-900/30 hover:text-zinc-950 whitespace-nowrap"
                        >
                          Track Order
                        </button>
                        <button
                          type="button"
                          onClick={() => onReorder(receipt)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#B80C0C] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#940909] whitespace-nowrap"
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Reorder</span>
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
