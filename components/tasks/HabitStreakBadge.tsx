'use client';

import { useHabitStreak } from '@/lib/hooks/useHabitStreak';

interface Props {
  templateId: string;
}

/** Tiny inline streak chip rendered on each habit card. Hidden when the
 *  streak is zero so we don't show "🔥 0" on a habit the user has never
 *  done — that'd be the worst kind of motivational message. */
export function HabitStreakBadge({ templateId }: Props) {
  const streak = useHabitStreak(templateId);
  if (streak <= 0) return null;
  return (
    <span
      className="ui num"
      style={{
        fontSize: 11,
        color: 'var(--ochre-deep)',
        letterSpacing: '0.04em',
        fontVariantNumeric: 'tabular-nums',
      }}
      title={`${streak}-day streak`}
    >
      🔥 {streak}
    </span>
  );
}
