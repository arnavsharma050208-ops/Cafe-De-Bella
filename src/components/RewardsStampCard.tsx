import { motion, useReducedMotion } from 'motion/react';

interface RewardsStampCardProps {
  points: number;
  goalPoints: number;
}

const TOTAL_STAMPS = 10;
const EASE_STAMP: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function RewardsStampCard({ points, goalPoints }: RewardsStampCardProps) {
  const shouldReduceMotion = useReducedMotion();
  const pointsPerStamp = goalPoints / TOTAL_STAMPS;
  const clampedPoints = Math.max(0, Math.min(points, goalPoints));
  const fullStamps = Math.min(TOTAL_STAMPS, Math.floor(clampedPoints / pointsPerStamp));
  const currentSlotRemainder = clampedPoints % pointsPerStamp;

  return (
    <div
      className="mt-3 rounded-xl border border-zinc-900/12 bg-[var(--cafe-surface-muted)] p-3 cafe-theme-transition"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={goalPoints}
      aria-valuenow={clampedPoints}
      aria-label={`Cafe de Bella stamp card: ${fullStamps} of ${TOTAL_STAMPS} stamps earned (${clampedPoints} of ${goalPoints} points)`}
    >
      <div className="mb-2.5 flex items-center justify-between text-[11px] text-zinc-600">
        <span className="font-semibold text-zinc-800">
          {fullStamps} / {TOTAL_STAMPS} Stamps
        </span>
        <span className="font-mono-tabular">
          {pointsPerStamp} pts per stamp
        </span>
      </div>

      <div className="grid grid-cols-5 gap-2">
        {Array.from({ length: TOTAL_STAMPS }, (_, index) => {
          const slotStart = index * pointsPerStamp;
          const slotFillRatio = Math.min(
            1,
            Math.max(0, (clampedPoints - slotStart) / pointsPerStamp)
          );
          const isStamped = slotFillRatio >= 1;
          const isPartial = slotFillRatio > 0 && slotFillRatio < 1;
          const isFinalGiftSlot = index === TOTAL_STAMPS - 1;

          const accentColor = isFinalGiftSlot ? '#7A0707' : '#B80C0C';

          return (
            <div
              key={index}
              title={`Stamp ${index + 1}: ${
                isStamped
                  ? 'Collected'
                  : isPartial
                    ? `${Math.round(currentSlotRemainder)}/${pointsPerStamp} pts`
                    : `${slotStart + pointsPerStamp} pts`
              }`}
              className="flex flex-col items-center justify-center"
            >
              <svg
                viewBox="0 0 44 44"
                className="h-11 w-11 overflow-visible"
                aria-hidden="true"
              >
                {/* Base dashed or soft circle slot */}
                <circle
                  cx="22"
                  cy="22"
                  r="17"
                  fill={isStamped ? accentColor : '#FFFFFF'}
                  stroke="rgba(24, 24, 27, 0.14)"
                  strokeWidth="1.5"
                  strokeDasharray={isStamped || isPartial ? undefined : '3 2.5'}
                />

                {/* Animated radial progress arc for partial or stamped slots */}
                {slotFillRatio > 0 && (
                  <motion.circle
                    cx="22"
                    cy="22"
                    r="17"
                    fill="none"
                    stroke={accentColor}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    transform="rotate(-90 22 22)"
                    initial={shouldReduceMotion ? false : { pathLength: 0 }}
                    animate={{ pathLength: slotFillRatio }}
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : {
                            duration: 0.55,
                            delay: Math.min(index * 0.045, 0.35),
                            ease: EASE_STAMP,
                          }
                    }
                  />
                )}

                {/* Animated inner stamp seal fill */}
                <motion.circle
                  cx="22"
                  cy="22"
                  r="14"
                  fill={accentColor}
                  initial={false}
                  animate={{
                    opacity: isStamped ? 1 : 0,
                    scale: isStamped ? 1 : 0.65,
                  }}
                  style={{ transformOrigin: '22px 22px' }}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : {
                          duration: 0.35,
                          delay: isStamped ? Math.min(index * 0.045, 0.35) + 0.12 : 0,
                          ease: EASE_STAMP,
                        }
                  }
                />

                {isStamped ? (
                  isFinalGiftSlot ? (
                    /* Final 10th Stamp: Handcrafted Cup Seal */
                    <motion.path
                      d="M15.5 19.5h10v4.5a5 5 0 0 1-5 5h0a5 5 0 0 1-5-5v-4.5Zm10 1h2a2 2 0 0 1 0 4h-2m-8-9.5v2m3-2.5v2.5m3-2v2"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={shouldReduceMotion ? false : { pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : { duration: 0.45, delay: 0.4, ease: EASE_STAMP }
                      }
                    />
                  ) : (
                    /* Earned Stamp Check / Bean Stroke */
                    <motion.path
                      d="M15.5 22.5l4.2 4.2 8.8-9.2"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="2.3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={shouldReduceMotion ? false : { pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : {
                              duration: 0.38,
                              delay: Math.min(index * 0.045, 0.35) + 0.18,
                              ease: EASE_STAMP,
                            }
                      }
                    />
                  )
                ) : isFinalGiftSlot ? (
                  <text
                    x="22"
                    y="25"
                    textAnchor="middle"
                    fill={isPartial ? accentColor : '#71717A'}
                    fontSize="8.5"
                    fontWeight="700"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    FREE
                  </text>
                ) : (
                  <text
                    x="22"
                    y="25.5"
                    textAnchor="middle"
                    fill={isPartial ? accentColor : '#71717A'}
                    fontSize="10.5"
                    fontWeight={isPartial ? '700' : '500'}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {index + 1}
                  </text>
                )}
              </svg>
            </div>
          );
        })}
      </div>
    </div>
  );
}
