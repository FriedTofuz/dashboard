'use client';

import { PaperCard } from '@/components/ui/PaperCard';
import { useTimeStats, formatWorkSeconds, type TimeStatsWindow } from '@/lib/hooks/useTimeStats';
import { todayKey } from '@/lib/time/dayKey';

interface Props {
  userId: string;
  /** Anchor day for the windows. Defaults to today. */
  dayKey?: string;
}

const COLS: Array<{ key: keyof Omit<ReturnType<typeof useTimeStats>, 'workedDaysTotal'>; label: string }> = [
  { key: 'week',  label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year',  label: 'Year' },
  { key: 'all',   label: 'All time' },
];

/** v2.6 — time-based stats. Average working time + away days across
 *  week / month / year / all-time, using the same windowed-average method
 *  as the completion-% averages. Breaking & resting time aren't persisted
 *  yet, so they're flagged as coming rather than shown as fake zeros. */
export function TimeStatsPanel({ userId, dayKey = todayKey() }: Props) {
  const stats = useTimeStats(userId, dayKey);

  return (
    <PaperCard variant="soft" style={{ padding: '18px 24px' }}>
      <div className="col" style={{ gap: 12 }}>
        <p className="section-head muted">Time</p>

        {/* Avg working time row */}
        <Metric
          label="Avg working time"
          render={(w: TimeStatsWindow) => formatWorkSeconds(w.avgWorkSeconds)}
          stats={stats}
          accent="sage"
        />

        {/* Away days row */}
        <Metric
          label="Away days"
          render={(w: TimeStatsWindow) => String(w.awayDays)}
          stats={stats}
          accent="ink"
        />

        <p
          className="ui"
          style={{ fontSize: 11, color: 'var(--ink-faint)', margin: 0, fontStyle: 'italic' }}
        >
          breaking &amp; resting time — tracking coming in a later update.
        </p>
      </div>
    </PaperCard>
  );
}

function Metric({
  label, render, stats, accent,
}: {
  label: string;
  render: (w: TimeStatsWindow) => string;
  stats: ReturnType<typeof useTimeStats>;
  accent: 'ink' | 'sage';
}) {
  const color = accent === 'sage' ? 'var(--sage-deep)' : 'var(--ink)';
  return (
    <div className="col" style={{ gap: 6 }}>
      <span className="tiny" style={{ letterSpacing: '0.14em' }}>{label}</span>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          gap: 16,
          alignItems: 'baseline',
        }}
      >
        {COLS.map((c) => (
          <div key={c.key} className="col" style={{ gap: 2 }}>
            <span className="tiny" style={{ letterSpacing: '0.1em', opacity: 0.7 }}>{c.label}</span>
            <span
              className="ui-b num"
              style={{ fontSize: 20, lineHeight: 1, color, fontVariantNumeric: 'tabular-nums' }}
            >
              {render(stats[c.key])}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
