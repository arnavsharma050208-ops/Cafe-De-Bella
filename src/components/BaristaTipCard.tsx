import { Coffee, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { BaristaTip } from '../data/cafeData';

interface BaristaTipCardProps {
  itemName: string;
  tip: BaristaTip;
  onDismiss: () => void;
  variant?: 'inline' | 'floating';
}

export function BaristaTipCard({
  itemName,
  tip,
  onDismiss,
  variant = 'inline',
}: BaristaTipCardProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.aside
      role="note"
      aria-label={`Barista tip for ${itemName}`}
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className={`rounded-xl border border-zinc-900/12 bg-[var(--cafe-surface-muted)] p-4 text-left cafe-theme-transition ${
        variant === 'floating' ? 'w-full max-w-sm bg-white shadow-xl' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#B80C0C]">
          <Coffee className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Barista Tip · {tip.headline}</span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss barista tip"
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-zinc-200/60 hover:text-zinc-900"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-zinc-700">{tip.advice}</p>

      <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-zinc-900/10 pt-2 text-[11px] text-zinc-500">
        <span>{tip.ritualNote}</span>
        <span aria-hidden="true">·</span>
        <span>{tip.baristaName}</span>
      </div>
    </motion.aside>
  );
}
