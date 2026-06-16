'use client';

import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { getDb, type Exercise } from '@/lib/idb/db';
import {
  createExercise,
  updateExercise,
  archiveExercise,
  unarchiveExercise,
} from '@/lib/idb/exercises';
import { confirm as themedConfirm } from '@/lib/store/useConfirmStore';
import { toast } from '@/lib/store/useToastStore';
import { cn } from '@/lib/utils';

interface Props {
  userId: string;
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEK_ORDER: number[] = [1, 2, 3, 4, 5, 6, 0];

/** v3.0 — Exercise library editor. Lives inside the Workout built-in row
 *  on the Habits settings tab. Each exercise has a per-weekday recurrence
 *  (independent of the habit template's own recurrence) so the user can
 *  build a true weekly split (legs Mon, push Wed, etc.) without the
 *  template needing to know about days-of-week.
 *
 *  The all-time sets/reps counters live on the Exercise row itself and are
 *  bumped by logExerciseSession when a workout task finishes. The
 *  ExerciseStatsPanel surfaces them in the Range view. */
export function ExercisesEditor({ userId }: Props) {
  const [showArchived, setShowArchived] = useState(false);
  const exercises = useLiveQuery(
    () =>
      getDb()
        .exercises.where('user_id')
        .equals(userId)
        .toArray(),
    [userId],
    [] as Exercise[],
  );

  const [editing, setEditing] = useState<Exercise | null>(null);
  const [isNew, setIsNew] = useState(false);

  function startNew(kind: 'exercise' | 'warmup') {
    setEditing({
      id: '',
      user_id: userId,
      name: '',
      kind,
      days_of_week: [],
      sets_default: kind === 'warmup' ? 1 : 3,
      reps_default: kind === 'warmup' ? 10 : 8,
      weight_default: null,
      notes: undefined,
      all_time_sets: 0,
      all_time_reps: 0,
      sort_order: (exercises ?? []).length,
      archived: false,
      created_at: Date.now(),
      updated_at: Date.now(),
    });
    setIsNew(true);
  }

  async function save() {
    if (!editing || !editing.name.trim()) return;
    if (isNew) {
      await createExercise(
        {
          name: editing.name.trim(),
          kind: editing.kind,
          days_of_week: editing.days_of_week,
          sets_default: editing.sets_default,
          reps_default: editing.reps_default,
          weight_default: editing.weight_default ?? null,
          notes: editing.notes,
          sort_order: editing.sort_order,
          archived: editing.archived,
        },
        userId,
      );
      toast(`added ${editing.name.trim()}`);
    } else {
      await updateExercise(editing.id, {
        name: editing.name.trim(),
        kind: editing.kind,
        days_of_week: editing.days_of_week,
        sets_default: editing.sets_default,
        reps_default: editing.reps_default,
        weight_default: editing.weight_default ?? null,
        notes: editing.notes,
      });
    }
    setEditing(null);
    setIsNew(false);
  }

  async function archive() {
    if (!editing || isNew) return;
    const ok = await themedConfirm({
      title: `archive "${editing.name}"?`,
      body: 'all-time totals stay attributed. you can unarchive later.',
      confirmLabel: 'archive',
      cancelLabel: 'keep it',
      danger: true,
    });
    if (!ok) return;
    await archiveExercise(editing.id);
    toast(`archived ${editing.name}`);
    setEditing(null);
  }

  function toggleDay(d: number) {
    if (!editing) return;
    const days = editing.days_of_week;
    setEditing({
      ...editing,
      days_of_week: days.includes(d)
        ? days.filter((x) => x !== d)
        : [...days, d].sort((a, b) => a - b),
    });
  }

  const sorted = (exercises ?? [])
    .filter((e) => showArchived || !e.archived)
    .sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'warmup' ? -1 : 1;
      return a.sort_order - b.sort_order;
    });

  if (editing) {
    return (
      <div className="col gap-3" style={{ padding: '12px 0' }}>
        <div className="col gap-1">
          <label className="tiny">name</label>
          <input
            type="text"
            value={editing.name}
            onChange={(e) => setEditing({ ...editing, name: e.target.value })}
            autoFocus
            placeholder={editing.kind === 'warmup' ? 'Dynamic stretches' : 'Squat'}
            className="font-hand text-body bg-transparent border-b py-1 focus:outline-none"
            style={{ borderColor: 'var(--ink-faint)' }}
          />
        </div>

        <div className="row gap-3" style={{ flexWrap: 'wrap' }}>
          <div className="col gap-1">
            <label className="tiny">kind</label>
            <div className="row gap-1.5">
              {(['exercise', 'warmup'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setEditing({ ...editing, kind: k })}
                  className={cn(
                    'font-hand text-body-sm px-3 py-1 rounded-card',
                    editing.kind === k ? 'wash-terra ink-box-terra' : 'ink-box-soft',
                  )}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>

          <div className="col gap-1">
            <label className="tiny">sets</label>
            <input
              type="number"
              min={1}
              value={editing.sets_default}
              onChange={(e) =>
                setEditing({ ...editing, sets_default: Number(e.target.value) || 1 })
              }
              className="ui num"
              style={{ width: 56, border: '1.5px solid var(--ink-soft)', borderRadius: 4, padding: '4px 6px', fontSize: 13, textAlign: 'center' }}
            />
          </div>

          <div className="col gap-1">
            <label className="tiny">reps</label>
            <input
              type="number"
              min={1}
              value={editing.reps_default}
              onChange={(e) =>
                setEditing({ ...editing, reps_default: Number(e.target.value) || 1 })
              }
              className="ui num"
              style={{ width: 56, border: '1.5px solid var(--ink-soft)', borderRadius: 4, padding: '4px 6px', fontSize: 13, textAlign: 'center' }}
            />
          </div>

          <div className="col gap-1 flex-1" style={{ minWidth: 120 }}>
            <label className="tiny">weight</label>
            <input
              type="text"
              value={editing.weight_default ?? ''}
              onChange={(e) => setEditing({ ...editing, weight_default: e.target.value || null })}
              placeholder='e.g. "135 lb" or "bodyweight"'
              className="ui"
              style={{ border: '1.5px solid var(--ink-soft)', borderRadius: 4, padding: '4px 6px', fontSize: 13 }}
            />
          </div>
        </div>

        <div className="col gap-1">
          <label className="tiny">days of week · pick when this exercise shows up</label>
          <div className="row gap-1">
            {WEEK_ORDER.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => toggleDay(d)}
                className={cn(
                  'font-hand text-body-sm px-2 py-1 rounded-card',
                  editing.days_of_week.includes(d) ? 'wash-sage ink-box-sage' : 'ink-box-soft',
                )}
              >
                {DAY_LABELS[d]}
              </button>
            ))}
          </div>
        </div>

        <div className="row gap-2 mt-2">
          <button
            type="button"
            onClick={save}
            className="ink-box font-hand text-body px-4 py-1.5 hover:wash-sage transition-colors"
          >
            save
          </button>
          {!isNew && (
            <button
              type="button"
              onClick={archive}
              className="ink-box-soft font-hand text-body-sm px-3 py-1.5 hover:wash-terra transition-colors text-terra"
            >
              archive
            </button>
          )}
          <button
            type="button"
            onClick={() => { setEditing(null); setIsNew(false); }}
            className="tiny ml-auto"
          >
            cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="col gap-3" style={{ padding: '12px 0' }}>
      {sorted.length === 0 ? (
        <p className="muted caption italic">no exercises yet — add one to get started.</p>
      ) : (
        <div className="col" style={{ gap: 2 }}>
          {sorted.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => { setEditing(ex); setIsNew(false); }}
              className={cn(
                'row items-center justify-between text-left py-2 px-2 rounded-card hover:wash-sage transition-colors',
                ex.archived && 'opacity-50',
              )}
              style={{ background: 'transparent', border: 'none', cursor: 'pointer', width: '100%' }}
            >
              <span className="row items-center" style={{ gap: 10, minWidth: 0 }}>
                {ex.kind === 'warmup' && (
                  <span
                    className="tiny"
                    style={{
                      padding: '2px 6px', borderRadius: 3,
                      background: 'var(--sage-tint)', color: 'var(--sage-deep)',
                      letterSpacing: '0.08em',
                    }}
                  >
                    warmup
                  </span>
                )}
                <span className="font-hand text-body" style={{ overflowWrap: 'anywhere' }}>
                  {ex.name || '(untitled)'}
                </span>
              </span>
              <span className="tiny num" style={{ color: 'var(--ink-faint)', flexShrink: 0 }}>
                {ex.sets_default}×{ex.reps_default}
                {ex.weight_default ? ` · ${ex.weight_default}` : ''}
                {' · '}
                {ex.days_of_week.length === 0
                  ? 'no days'
                  : ex.days_of_week.map((d) => DAY_LABELS[d]).join(' ')}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="row gap-2 items-center" style={{ flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => startNew('exercise')}
          className="ink-box-soft font-hand text-body-sm px-3 py-1.5 transition-colors"
          style={{ borderColor: 'var(--ochre-deep)', color: 'var(--ochre-deep)' }}
        >
          + exercise
        </button>
        <button
          type="button"
          onClick={() => startNew('warmup')}
          className="ink-box-soft font-hand text-body-sm px-3 py-1.5 transition-colors"
          style={{ borderColor: 'var(--sage-deep)', color: 'var(--sage-deep)' }}
        >
          + warmup
        </button>
        <button
          type="button"
          onClick={() => setShowArchived((v) => !v)}
          className="tiny ml-auto"
          style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}
        >
          {showArchived ? 'hide archived' : 'show archived'}
        </button>
      </div>

      {showArchived && sorted.some((e) => e.archived) && (
        <div className="col gap-1">
          {sorted.filter((e) => e.archived).map((ex) => (
            <div
              key={`unarch-${ex.id}`}
              className="row items-center justify-between"
              style={{ gap: 8, padding: '4px 8px' }}
            >
              <span className="tiny">{ex.name}</span>
              <button
                type="button"
                onClick={() => { void unarchiveExercise(ex.id); }}
                className="tiny"
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--sage-deep)' }}
              >
                unarchive
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
