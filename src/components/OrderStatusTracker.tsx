import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Bell, BellOff, BellRing, Check, Coffee, ShoppingBag } from 'lucide-react';
import type { OrderFeedback, OrderReceipt } from '../types/order';
import type { BrowserNotificationState } from '../hooks/useOrderReadyNotifier';
import { PostOrderFeedback } from './PostOrderFeedback';

interface OrderStatusTrackerProps {
  order: OrderReceipt;
  compact?: boolean;
  existingFeedback?: OrderFeedback | null;
  onFeedbackSubmitted?: (feedback: OrderFeedback) => void;
  showFeedbackPrompt?: boolean;
  notificationPermission?: BrowserNotificationState;
  notificationAlertsEnabled?: boolean;
  onToggleOrderAlerts?: () => void;
}

const PREPARING_AT_SEC = 8;
const READY_AT_SEC = 30;
const EASE_SETTLE: [number, number, number, number] = [0.16, 1, 0.3, 1];

function formatElapsed(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function OrderStatusTracker({
  order,
  compact = false,
  existingFeedback = null,
  onFeedbackSubmitted,
  showFeedbackPrompt = true,
  notificationPermission = 'default',
  notificationAlertsEnabled = false,
  onToggleOrderAlerts,
}: OrderStatusTrackerProps) {
  const shouldReduceMotion = useReducedMotion();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [feedbackDismissed, setFeedbackDismissed] = useState(false);

  useEffect(() => {
    setNowMs(Date.now());
    setFeedbackDismissed(false);
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => window.clearInterval(timer);
  }, [order.orderCode, order.createdAt]);

  const createdMs = new Date(order.createdAt).getTime();
  const elapsedMs = Math.max(0, nowMs - createdMs);
  const elapsedSec = Math.floor(elapsedMs / 1000);

  const stageIndex: 0 | 1 | 2 =
    order.status === 'Ready' || elapsedSec >= READY_AT_SEC
      ? 2
      : order.status === 'Preparing' || elapsedSec >= PREPARING_AT_SEC
        ? 1
        : 0;

  const readyLabel =
    order.serviceMode === 'pickup'
      ? 'Ready for Pickup'
      : order.serviceMode === 'delivery'
        ? 'Out for Delivery'
        : 'Ready at Table';

  const stages = [
    {
      label: 'Confirmed',
      detail: 'Order received at the counter',
      icon: Check,
    },
    {
      label: 'Preparing',
      detail: 'Baristas & kitchen crafting your items',
      icon: Coffee,
    },
    {
      label: readyLabel,
      detail:
        order.serviceMode === 'pickup'
          ? `Waiting at counter (${order.pickupTimeOrTable})`
          : order.serviceMode === 'delivery'
            ? `Heading to ${order.deliveryAddress || 'your address'} (${order.pickupTimeOrTable})`
            : `On its way to ${order.pickupTimeOrTable}`,
      icon: ShoppingBag,
    },
  ];

  const currentStage = stages[stageIndex];
  const isReady = stageIndex === 2;
  const progressRatio = isReady
    ? 1
    : Math.min(0.96, Math.max(0.08, elapsedMs / (READY_AT_SEC * 1000)));

  const secondsUntilNext =
    stageIndex === 0
      ? Math.max(1, PREPARING_AT_SEC - elapsedSec)
      : stageIndex === 1
        ? Math.max(1, READY_AT_SEC - elapsedSec)
        : 0;

  return (
    <div
      className={`rounded-xl border border-zinc-900/10 bg-white ${compact ? 'p-4' : 'p-5'}`}
      aria-live="polite"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-xs text-zinc-500">
            Live Order Progress · <span className="font-mono-tabular">{order.orderCode}</span>
          </p>
          <div className="mt-0.5 min-h-[1.5rem] overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={currentStage.label}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.25, ease: EASE_SETTLE }}
                className={`text-base font-semibold transition-colors duration-500 ${
                  isReady ? 'text-[#B80C0C]' : 'text-zinc-900'
                }`}
              >
                {currentStage.label}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>

        <div className="text-right">
          <p className="font-mono-tabular text-xs font-medium text-zinc-900">
            Elapsed {formatElapsed(elapsedSec)}
          </p>
          <p className="font-mono-tabular text-xs text-zinc-500">
            {isReady
              ? 'Complete'
              : stageIndex === 0
                ? `Prep starts in ${secondsUntilNext}s`
                : `Ready in ~${secondsUntilNext}s`}
          </p>
        </div>
      </div>

      {/* Smooth compositor-only animated progress bar */}
      <div
        className="relative mt-3.5 h-2 w-full overflow-hidden rounded-full bg-[#EDE8E4]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progressRatio * 100)}
        aria-label={`Order status: ${currentStage.label}`}
      >
        <motion.div
          className={`relative h-full w-full origin-left overflow-hidden rounded-full transition-colors duration-700 ${
            isReady ? 'bg-[#B80C0C]' : 'bg-[#7A0707]'
          }`}
          initial={false}
          animate={{ scaleX: progressRatio }}
          transition={
            shouldReduceMotion
              ? { duration: 0 }
              : { duration: 0.75, ease: EASE_SETTLE }
          }
        >
          {!isReady && !shouldReduceMotion && (
            <motion.div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
              animate={{ x: ['-100%', '100%'] }}
              transition={{
                repeat: Infinity,
                duration: 2.2,
                ease: 'linear',
              }}
            />
          )}
        </motion.div>
      </div>

      {/* 3-Stage Stepper */}
      <ol className="mt-4 grid grid-cols-3 gap-2">
        {stages.map((stage, idx) => {
          const Icon = stage.icon;
          const isCompleted = idx < stageIndex;
          const isCurrent = idx === stageIndex;
          return (
            <li key={stage.label} className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5">
                <motion.span
                  initial={false}
                  animate={
                    shouldReduceMotion
                      ? undefined
                      : { scale: isCurrent ? [1, 1.08, 1] : 1 }
                  }
                  transition={{ duration: 0.35, ease: EASE_SETTLE }}
                  className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs transition-colors duration-500 ${
                    isCurrent || isCompleted
                      ? isReady
                        ? 'border-[#B80C0C] bg-[#B80C0C] text-white'
                        : 'border-[#7A0707] bg-[#7A0707] text-white'
                      : 'border-zinc-900/15 bg-[#FAF9F7] text-zinc-400'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </motion.span>
                <span
                  className={`text-xs font-medium truncate transition-colors duration-300 ${
                    isCurrent
                      ? 'font-semibold text-zinc-900'
                      : isCompleted
                        ? 'text-zinc-700'
                        : 'text-zinc-400'
                  }`}
                >
                  {stage.label}
                </span>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-3 overflow-hidden border-t border-zinc-900/10 pt-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={currentStage.detail}
              initial={shouldReduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="text-xs text-zinc-600"
            >
              {currentStage.detail}
            </motion.p>
          </AnimatePresence>

          {!isReady && onToggleOrderAlerts && (
            notificationPermission === 'denied' || notificationPermission === 'unsupported' ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500 whitespace-nowrap">
                <BellOff className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                <span>Tab title alert active</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={onToggleOrderAlerts}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B80C0C] hover:underline whitespace-nowrap"
              >
                {notificationPermission === 'granted' && notificationAlertsEnabled ? (
                  <>
                    <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pickup alert active</span>
                  </>
                ) : (
                  <>
                    <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Notify me when ready</span>
                  </>
                )}
              </button>
            )
          )}

          {isReady && showFeedbackPrompt && feedbackDismissed && (
            <button
              type="button"
              onClick={() => setFeedbackDismissed(false)}
              className="text-xs font-medium text-[#B80C0C] hover:underline whitespace-nowrap"
            >
              {existingFeedback ? 'View feedback' : 'Rate this order'}
            </button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {isReady && showFeedbackPrompt && !feedbackDismissed && (
          <div className="mt-4">
            <PostOrderFeedback
              orderCode={order.orderCode}
              customerName={order.customerName}
              serviceMode={order.serviceMode}
              existingFeedback={existingFeedback}
              compact={compact}
              onSubmitted={onFeedbackSubmitted}
              onDismiss={() => setFeedbackDismissed(true)}
            />
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
