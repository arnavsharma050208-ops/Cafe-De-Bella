import { useId, useState, type FormEvent } from 'react';
import { CheckCircle2, Star, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { submitOrderFeedback } from '../utils/cafeApi';
import type { OrderFeedback, OrderServiceMode } from '../types/order';

interface PostOrderFeedbackProps {
  orderCode: string;
  customerName: string;
  serviceMode: OrderServiceMode;
  existingFeedback?: OrderFeedback | null;
  compact?: boolean;
  onSubmitted?: (feedback: OrderFeedback) => void;
  onDismiss?: () => void;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Needs care',
  2: 'Fair',
  3: 'Good',
  4: 'Great',
  5: 'Exceptional',
};

const FEEDBACK_HIGHLIGHTS = [
  'Drink temperature',
  'Flavor balance',
  'Pickup speed',
  'Pastry freshness',
  'Barista warmth',
] as const;

export function PostOrderFeedback({
  orderCode,
  customerName,
  serviceMode,
  existingFeedback = null,
  compact = false,
  onSubmitted,
  onDismiss,
}: PostOrderFeedbackProps) {
  const shouldReduceMotion = useReducedMotion();
  const suggestionInputId = useId();

  const [rating, setRating] = useState<number>(existingFeedback?.rating ?? 0);
  const [hoveredRating, setHoveredRating] = useState<number>(0);
  const [highlights, setHighlights] = useState<string[]>(existingFeedback?.highlights ?? []);
  const [suggestion, setSuggestion] = useState<string>(existingFeedback?.suggestion ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(!existingFeedback);

  const activeRating = hoveredRating || rating;

  const toggleHighlight = (label: string) => {
    setHighlights((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (rating < 1 || rating > 5) {
      setErrorMsg('Please select a star rating from 1 to 5 before sending.');
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const result = await submitOrderFeedback(orderCode, {
        rating,
        highlights,
        suggestion: suggestion.trim(),
      });
      if (!result.ok) {
        setErrorMsg(result.error);
        return;
      }
      onSubmitted?.(result.feedback);
      setIsEditing(false);
    } catch {
      setErrorMsg('Unable to save feedback right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.section
      aria-label={`Post-order feedback for ${orderCode}`}
      initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      className={`rounded-xl border border-[#B80C0C]/20 bg-[var(--cafe-surface-muted)] cafe-theme-transition ${
        compact ? 'p-4' : 'p-5'
      }`}
    >
      {existingFeedback && !isEditing ? (
        <div>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-[#B80C0C]">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold">
                Feedback Received ·{' '}
                <span className="font-mono-tabular">{existingFeedback.feedbackCode}</span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="text-xs font-medium text-[#B80C0C] hover:underline whitespace-nowrap"
              >
                Edit
              </button>
              {onDismiss && (
                <button
                  type="button"
                  onClick={onDismiss}
                  aria-label="Dismiss order feedback"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-200/60 hover:text-zinc-900"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="mt-2.5 flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={`h-4 w-4 ${
                  star <= existingFeedback.rating
                    ? 'fill-[#B80C0C] text-[#B80C0C]'
                    : 'text-zinc-300'
                }`}
                aria-hidden="true"
              />
            ))}
            <span className="ml-1.5 text-xs font-medium text-zinc-800">
              {existingFeedback.rating}/5 — {RATING_LABELS[existingFeedback.rating]}
            </span>
          </div>

          {existingFeedback.highlights.length > 0 && (
            <p className="mt-2 text-xs text-zinc-600">
              Focus areas: {existingFeedback.highlights.join(' · ')}
            </p>
          )}

          {existingFeedback.suggestion && (
            <p className="mt-2 rounded-lg border border-zinc-900/10 bg-white px-3 py-2 text-xs leading-relaxed text-zinc-700">
              “{existingFeedback.suggestion}”
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#B80C0C]">
                {serviceMode === 'pickup'
                  ? 'Ready for Pickup'
                  : serviceMode === 'delivery'
                    ? 'Out for Delivery'
                    : 'Ready at Table'}{' '}
                · Share Your Experience
              </p>
              <h4 className="mt-0.5 text-sm font-semibold text-zinc-900">
                How was your order, {customerName.split(' ')[0]}?
              </h4>
            </div>
            {onDismiss && (
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Close post-order feedback"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-zinc-200/60 hover:text-zinc-900"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* 5-Star Rating Control */}
          <div className="mt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="radiogroup"
                aria-label="Rate your order from 1 to 5 stars"
                className="inline-flex items-center gap-1"
                onMouseLeave={() => setHoveredRating(0)}
              >
                {[1, 2, 3, 4, 5].map((value) => {
                  const filled = value <= activeRating;
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={rating === value}
                      aria-label={`${value} ${value === 1 ? 'star' : 'stars'} — ${RATING_LABELS[value]}`}
                      onMouseEnter={() => setHoveredRating(value)}
                      onClick={() => {
                        setRating(value);
                        setErrorMsg(null);
                      }}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-transparent transition-transform hover:scale-105 focus-visible:border-[#B80C0C] focus-visible:outline-none"
                    >
                      <Star
                        className={`h-5 w-5 transition-colors ${
                          filled ? 'fill-[#B80C0C] text-[#B80C0C]' : 'text-zinc-300'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <span className="text-xs font-medium text-zinc-700">
                {activeRating > 0 ? RATING_LABELS[activeRating] : 'Select a rating'}
              </span>
            </div>
          </div>

          {/* Focus Highlights */}
          <div className="mt-3.5">
            <span className="block text-xs font-medium text-zinc-700">
              What stood out or could be even better?
            </span>
            <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {FEEDBACK_HIGHLIGHTS.map((label) => {
                const selected = highlights.includes(label);
                return (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleHighlight(label)}
                    className={`rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
                      selected
                        ? 'border-[#B80C0C] bg-[#B80C0C]/8 font-medium text-[#B80C0C]'
                        : 'border-zinc-900/12 bg-white text-zinc-700 hover:border-zinc-900/25'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Improvement Suggestion */}
          <div className="mt-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor={suggestionInputId} className="text-xs font-medium text-zinc-700">
                Suggestions for Cafe de Bella (Optional)
              </label>
              <span className="font-mono-tabular text-[11px] text-zinc-400">
                {suggestion.length}/500
              </span>
            </div>
            <textarea
              id={suggestionInputId}
              rows={compact ? 2 : 3}
              maxLength={500}
              value={suggestion}
              onChange={(e) => setSuggestion(e.target.value)}
              placeholder="Tell us what you loved or how we can refine your next cup or pickup..."
              className="mt-1.5 w-full resize-none rounded-lg border border-zinc-900/15 bg-white px-3 py-2 text-xs leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-[#B80C0C] focus:outline-none"
            />
          </div>

          {errorMsg && (
            <p role="alert" className="mt-2.5 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
              {errorMsg}
            </p>
          )}

          <div className="mt-3.5 flex items-center justify-between gap-3">
            {existingFeedback ? (
              <button
                type="button"
                onClick={() => {
                  setRating(existingFeedback.rating);
                  setHighlights(existingFeedback.highlights);
                  setSuggestion(existingFeedback.suggestion);
                  setIsEditing(false);
                  setErrorMsg(null);
                }}
                className="text-xs font-medium text-zinc-600 hover:text-zinc-900"
              >
                Cancel
              </button>
            ) : onDismiss ? (
              <button
                type="button"
                onClick={onDismiss}
                className="text-xs font-medium text-zinc-500 hover:text-zinc-900"
              >
                Maybe later
              </button>
            ) : (
              <span />
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center rounded-lg bg-[#B80C0C] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#940909] disabled:opacity-60 whitespace-nowrap"
            >
              {submitting ? 'Sending...' : existingFeedback ? 'Update Feedback' : 'Send Feedback'}
            </button>
          </div>
        </form>
      )}
    </motion.section>
  );
}
