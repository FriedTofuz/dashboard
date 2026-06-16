'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import { getDb } from '@/lib/idb/db';
import { HabitCard } from './HabitCard';

interface HabitsSectionProps {
  dayKey: string;
}

/** v3.0 — Habits render as a card grid (3 per row on desktop, collapsing on
 *  mobile) rather than a vertical list. The heavy interactions (workout
 *  exercise checklist, journal mood/Penzu, reading quote prompt) all live
 *  inside the FocusTimerDialog + per-kind dialogs the cards open. */
export function HabitsSection({ dayKey }: HabitsSectionProps) {
  const habits = useLiveQuery(
    () =>
      getDb()
        .tasks.where('day_key')
        .equals(dayKey)
        .filter(
          (t) =>
            !t.archived &&
            t.r3_slot == null &&
            // Live habit (template_id present) OR detached completed habit
            // instance preserved via habit_title snapshot.
            (t.template_id != null || t.habit_title != null),
        )
        .sortBy('sort_order'),
    [dayKey],
    [],
  );

  // The Day record — used to suppress the section entirely on away days
  // (matches ensureHabitInstances skipping materialization in habits.ts).
  const day = useLiveQuery(
    () => getDb().days.toArray(),
    [],
    [],
  );
  const awayToday = (day ?? []).find((d) => d.day_key === dayKey)?.away ?? false;

  // Fetch the templates so we can attach the per-habit streak badge.
  const templates = useLiveQuery(
    () => getDb().habit_templates.toArray(),
    [],
    [],
  );
  const templateById = new Map((templates ?? []).map((t) => [t.id, t]));

  if (awayToday) return null;

  return (
    <div className="col habits-section" style={{ gap: 18 }}>
      {!habits || habits.length === 0 ? (
        <div className="empty-state">
          <span className="headline">no habits yet</span>
          <span className="sub">tap settings to add the ones you want to hold</span>
        </div>
      ) : (
        <div
          className="paper wobble"
          style={{
            border: '1.5px solid var(--ochre-deep)',
            borderRadius: 6,
            padding: '14px 16px',
            background: 'var(--ochre-tint)',
            position: 'relative',
          }}
        >
          <div
            className="habits-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: 12,
            }}
          >
            {habits.map((h) => {
              const tmpl = h.template_id ? templateById.get(h.template_id) : undefined;
              return <HabitCard key={h.id} task={h} template={tmpl} />;
            })}
          </div>
        </div>
      )}
    </div>
  );
}
