'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import { getDb, type Exercise } from '@/lib/idb/db';
import { PaperCard } from '@/components/ui/PaperCard';

interface Props {
  userId: string;
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** v3.0 — All-time exercise totals + last-done day. Counters live on the
 *  Exercise row and are bumped by `logExerciseSession`, so this panel is a
 *  thin read. Hidden entirely when no exercises exist yet (otherwise it'd
 *  be a permanent empty card on a fresh account). */
export function ExerciseStatsPanel({ userId }: Props) {
  const exercises = useLiveQuery(
    () =>
      getDb()
        .exercises.where('user_id')
        .equals(userId)
        .filter((e) => !e.archived)
        .toArray(),
    [userId],
    [] as Exercise[],
  );

  // Last-done is derived from exercise_logs.
  const logs = useLiveQuery(
    () => getDb().exercise_logs.where('user_id').equals(userId).toArray(),
    [userId],
    [],
  );
  const lastByExercise = new Map<string, string>();
  for (const l of logs ?? []) {
    const prev = lastByExercise.get(l.exercise_id);
    if (!prev || l.day_key > prev) lastByExercise.set(l.exercise_id, l.day_key);
  }

  const sorted = (exercises ?? []).slice().sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'warmup' ? -1 : 1;
    return b.all_time_sets - a.all_time_sets;
  });

  if (sorted.length === 0) return null;

  return (
    <PaperCard variant="soft" style={{ padding: '18px 24px' }}>
      <div className="col" style={{ gap: 10 }}>
        <p className="section-head muted">Exercises · all-time</p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1.6fr) 70px 70px minmax(0, 1fr)',
            gap: 12,
            alignItems: 'baseline',
          }}
        >
          <span className="tiny" style={{ letterSpacing: '0.12em', opacity: 0.7 }}>name</span>
          <span className="tiny num" style={{ letterSpacing: '0.1em', opacity: 0.7, textAlign: 'right' }}>sets</span>
          <span className="tiny num" style={{ letterSpacing: '0.1em', opacity: 0.7, textAlign: 'right' }}>reps</span>
          <span className="tiny" style={{ letterSpacing: '0.12em', opacity: 0.7 }}>schedule · last</span>

          {sorted.map((ex) => {
            const last = lastByExercise.get(ex.id);
            return (
              <ExerciseRow key={ex.id} ex={ex} last={last} />
            );
          })}
        </div>
      </div>
    </PaperCard>
  );
}

function ExerciseRow({ ex, last }: { ex: Exercise; last: string | undefined }) {
  const schedule = ex.days_of_week.length === 0
    ? '—'
    : ex.days_of_week.map((d) => DAY_LABELS[d]).join(' ');
  return (
    <>
      <span className="hand" style={{ fontSize: 15, color: 'var(--ink)', overflowWrap: 'anywhere' }}>
        {ex.kind === 'warmup' && (
          <span
            className="tiny"
            style={{
              padding: '1px 5px', borderRadius: 3,
              background: 'var(--sage-tint)', color: 'var(--sage-deep)',
              letterSpacing: '0.08em', marginRight: 6,
            }}
          >
            warmup
          </span>
        )}
        {ex.name}
      </span>
      <span
        className="ui-b num"
        style={{ fontSize: 17, color: 'var(--sage-deep)', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}
      >
        {ex.all_time_sets}
      </span>
      <span
        className="ui-b num"
        style={{ fontSize: 17, color: 'var(--ink)', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}
      >
        {ex.all_time_reps}
      </span>
      <span className="tiny num" style={{ color: 'var(--ink-faint)' }}>
        {schedule}
        {last ? ` · ${last.slice(5)}` : ' · never'}
      </span>
    </>
  );
}
