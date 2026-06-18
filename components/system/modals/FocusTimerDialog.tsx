'use client';

import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { getDb, type Exercise, type Subtask, type WorkoutProgress } from '@/lib/idb/db';
import { pauseTimer, updateTask } from '@/lib/idb/tasks';
import { logExerciseSession, getTodaysExercises } from '@/lib/idb/exercises';
import { useTimerStore } from '@/lib/store/useTimerStore';
import { useUiStore } from '@/lib/store/useUiStore';
import { renderRichText } from '@/lib/richText';
import { cn } from '@/lib/utils';

/** v2.6 focus popup — a big, break-timer-style overlay that surfaces the
 *  one running task (timer, estimate, description, checklist) so the user
 *  stays on it instead of task-hopping. Auto-opens when a timer starts;
 *  the × dismisses it without stopping the timer. */
export function FocusTimerDialog() {
  const open = useUiStore((s) => s.focusTimerOpen);
  const setOpen = useUiStore((s) => s.setFocusTimerOpen);
  const requestCompletion = useUiStore((s) => s.requestCompletion);
  const tickMs = useTimerStore((s) => s.tickMs);
  const activeTaskId = useTimerStore((s) => s.activeTaskId);

  const running = useLiveQuery(
    () => getDb().tasks.where('state').equals('running').first(),
    [],
  );

  // v3.0 — resolve the running task's template kind so we can branch the
  // dialog body for workout/reading/journal. Workout shows an exercise
  // checklist; reading routes Finish through the quote prompt. Journal
  // never opens this dialog (TaskStartMenu skips startTimer).
  const template = useLiveQuery(
    async () =>
      running?.template_id
        ? await getDb().habit_templates.get(running.template_id)
        : undefined,
    [running?.template_id],
  );
  const habitKind = template?.kind;
  const isWorkout = habitKind === 'workout';

  // For workout tasks, pull today's exercises so the body can render the
  // structured checklist. Falls through to empty array when not workout.
  const todaysExercises = useLiveQuery(
    async () => {
      if (!isWorkout || !running?.user_id || !running.day_key) return [];
      return getTodaysExercises(running.user_id, running.day_key);
    },
    [isWorkout, running?.user_id, running?.day_key],
    [] as Exercise[],
  );

  // Auto-open when a task starts running / switches; auto-close when nothing
  // is running. The previous-id ref makes "switch tasks" reopen even if the
  // user had dismissed the popup for the prior task.
  const prevIdRef = useRef<string | null>(null);
  useEffect(() => {
    const id = running?.id ?? null;
    const prev = prevIdRef.current;
    if (id && id !== prev) setOpen(true);
    if (!id && prev) setOpen(false);
    prevIdRef.current = id;
  }, [running?.id, setOpen]);

  // Per-second re-render so the timer ticks even when tickMs hasn't pushed.
  const [, force] = useState(0);
  useEffect(() => {
    if (!open || !running) return;
    const t = window.setInterval(() => force((n) => n + 1), 1000);
    return () => window.clearInterval(t);
  }, [open, running]);

  if (!open || !running) return null;

  const liveElapsed =
    activeTaskId === running.id
      ? tickMs
      : running.started_at
        ? running.elapsed_ms + (Date.now() - running.started_at)
        : running.elapsed_ms;

  const estMs = running.est_minutes * 60_000;
  const pct = estMs > 0 ? Math.min(100, (liveElapsed / estMs) * 100) : 0;
  const over = liveElapsed > estMs;

  const m = Math.floor(liveElapsed / 60_000);
  const s = Math.floor((liveElapsed % 60_000) / 1000);

  const subtasks = running.subtasks ?? [];
  const workoutProgress: WorkoutProgress = running.workout_progress ?? {};

  async function toggleSubtask(id: string) {
    if (!running) return;
    const next = subtasks.map((st) => (st.id === id ? { ...st, done: !st.done } : st));
    await updateTask(running.id, { subtasks: next });
  }

  async function setSetsDone(exerciseId: string, value: number, max: number) {
    if (!running) return;
    const clamped = Math.max(0, Math.min(value, max));
    const next: WorkoutProgress = {
      ...workoutProgress,
      [exerciseId]: { setsDone: clamped },
    };
    await updateTask(running.id, { workout_progress: next });
  }

  // v3.0 — on Finish for a workout task, drain workout_progress into
  // exercise_logs (also bumps all-time totals) before routing to the
  // CompletionPrompt. For non-workouts we just route to completion.
  async function handleFinish() {
    if (!running) return;
    if (isWorkout && todaysExercises && todaysExercises.length > 0) {
      for (const ex of todaysExercises) {
        const done = workoutProgress[ex.id]?.setsDone ?? 0;
        if (done <= 0) continue;
        await logExerciseSession({
          userId: running.user_id,
          exerciseId: ex.id,
          taskId: running.id,
          dayKey: running.day_key ?? '',
          sets: done,
          reps: ex.reps_default,
          weight: ex.weight_default ?? null,
        });
      }
    }
    requestCompletion(running.id);
    setOpen(false);
  }

  return (
    <div
      className="fixed inset-0 flex items-center justify-center"
      style={{ background: 'rgba(28, 24, 20, 0.55)', zIndex: 78 }}
      onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="focus-timer-title"
    >
      <div
        className="paper wobble col"
        style={{
          position: 'relative',
          border: '1.5px solid var(--ink-soft)',
          borderRadius: 10,
          width: 'min(560px, 94vw)',
          maxHeight: '88vh',
          overflowY: 'auto',
          background: 'var(--paper)',
          boxShadow: 'var(--shadow)',
          padding: '26px 28px',
          gap: 16,
        }}
      >
        {/* Dismiss — keeps the timer running. */}
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close focus view"
          title="Close (timer keeps running)"
          className="ui hover:bg-paper-warm transition-colors"
          style={{
            position: 'absolute', top: 10, right: 10,
            background: 'transparent', border: 'none',
            color: 'var(--ink-faint)', fontSize: 20, lineHeight: 1,
            padding: '4px 10px', borderRadius: 4, cursor: 'pointer',
          }}
        >
          ×
        </button>

        <div className="col" style={{ gap: 4, paddingRight: 28 }}>
          <span className="tiny" style={{ letterSpacing: '0.14em' }}>Focusing on</span>
          <h3
            id="focus-timer-title"
            className="hand"
            style={{ fontSize: 26, lineHeight: 1.15, fontWeight: 600, margin: 0, color: 'var(--ink)' }}
          >
            {running.title}
          </h3>
        </div>

        {/* Timer + progress */}
        <div className="col items-center" style={{ gap: 10, padding: '4px 0' }}>
          <span
            className="num"
            style={{
              fontFamily: 'var(--font-jetbrains-mono), ui-monospace, monospace',
              fontSize: 64, fontWeight: 600, lineHeight: 1,
              letterSpacing: '0.02em',
              color: over ? 'var(--terra-deep)' : 'var(--ink)',
              fontVariantNumeric: 'tabular-nums',
            }}
            aria-live="polite"
          >
            {m}:{s.toString().padStart(2, '0')}
          </span>
          <div
            aria-hidden
            style={{
              width: '100%', height: 8, borderRadius: 4,
              background: 'var(--paper-warm)', overflow: 'hidden',
              border: '1px solid var(--rule)',
            }}
          >
            <div
              style={{
                height: '100%', width: `${pct}%`,
                background: over ? 'var(--terra)' : 'var(--sage)',
                transition: 'width 1s linear',
              }}
            />
          </div>
          <span className="mono num muted" style={{ fontSize: 12 }}>
            {Math.round(liveElapsed / 60000)}m elapsed · {running.est_minutes}m est
            {over ? ' · over' : ''}
          </span>
        </div>

        {/* v3.0 — workout exercise checklist (replaces description + subtasks
            for workout-kind tasks). Tap the pips to mark sets done. */}
        {isWorkout && todaysExercises && todaysExercises.length > 0 && (
          <div className="col" style={{ gap: 6 }}>
            <span className="tiny" style={{ letterSpacing: '0.14em' }}>
              today&apos;s lift · tap the pips
            </span>
            <div className="col" style={{ gap: 6 }}>
              {todaysExercises.map((ex) => {
                const done = workoutProgress[ex.id]?.setsDone ?? 0;
                return (
                  <div
                    key={ex.id}
                    className="row items-center"
                    style={{
                      gap: 10,
                      padding: '6px 8px',
                      borderRadius: 4,
                      background: 'var(--paper-warm)',
                      border: '1px solid var(--rule)',
                    }}
                  >
                    <div className="col" style={{ flex: 1, minWidth: 0, gap: 0 }}>
                      <span
                        className="hand"
                        style={{ fontSize: 15, color: 'var(--ink)', overflowWrap: 'anywhere' }}
                      >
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
                      <span className="tiny num muted">
                        {ex.sets_default}×{ex.reps_default}
                        {ex.weight_default ? ` @ ${ex.weight_default}` : ''}
                      </span>
                    </div>
                    <div className="row" style={{ gap: 4 }}>
                      {Array.from({ length: ex.sets_default }).map((_, i) => {
                        const filled = i < done;
                        return (
                          <button
                            key={i}
                            type="button"
                            aria-label={`Set ${i + 1}`}
                            onClick={() =>
                              void setSetsDone(
                                ex.id,
                                filled ? i : i + 1,
                                ex.sets_default,
                              )
                            }
                            style={{
                              width: 16, height: 16,
                              borderRadius: '50%',
                              border: '1.5px solid var(--sage-deep)',
                              background: filled ? 'var(--sage-deep)' : 'transparent',
                              padding: 0, cursor: 'pointer',
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Description */}
        {!isWorkout && running.description && (
          <p
            className="hand task-description"
            style={{
              fontSize: 14, lineHeight: 1.4, margin: 0,
              whiteSpace: 'pre-line', overflowWrap: 'anywhere', wordBreak: 'break-word',
            }}
          >
            {renderRichText(running.description)}
          </p>
        )}

        {/* Checklist — hidden for workout since the exercise pips already
            carry the structured progress. */}
        {!isWorkout && subtasks.length > 0 && (
          <div className="col" style={{ gap: 4 }}>
            <span className="tiny" style={{ letterSpacing: '0.14em' }}>
              Checklist · {subtasks.filter((st) => st.done).length}/{subtasks.length}
            </span>
            <div className="col" style={{ gap: 2 }}>
              {subtasks.map((st: Subtask) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => void toggleSubtask(st.id)}
                  className="row items-center hover:bg-paper-warm transition-colors"
                  style={{
                    gap: 10, padding: '4px 6px', borderRadius: 4,
                    background: 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left',
                  }}
                >
                  <span
                    aria-hidden
                    className={cn('subtask-check', st.done && 'is-done')}
                    style={{
                      width: 16, height: 16, border: '1.5px solid',
                      borderColor: st.done ? 'var(--sage-deep)' : 'var(--ink-faint)',
                      borderRadius: 3,
                      background: st.done ? 'var(--sage-deep)' : 'transparent',
                      color: 'var(--paper)', fontSize: 11, lineHeight: 1,
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                    }}
                  >
                    {st.done ? '✓' : ''}
                  </span>
                  <span
                    className={cn('hand', st.done && 'strike')}
                    style={{ fontSize: 15, lineHeight: 1.3, color: st.done ? 'var(--ink-faint)' : 'var(--ink)' }}
                  >
                    {st.title}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="row" style={{ gap: 10, marginTop: 2 }}>
          <button
            type="button"
            onClick={() => { void pauseTimer(running.id); }}
            className="ui-b wobble hover:bg-paper-warm transition-colors"
            style={{
              flex: 1, border: '1.5px solid var(--ink-soft)', background: 'var(--paper)',
              color: 'var(--ink)', padding: '11px 14px', borderRadius: 6, fontSize: 14, cursor: 'pointer',
            }}
          >
            ⏸ Pause · take a break
          </button>
          <button
            type="button"
            onClick={() => { void handleFinish(); }}
            className="ui-b wobble transition-colors"
            style={{
              flex: 1, border: '1.5px solid var(--sage-deep)', background: 'var(--sage)',
              color: 'var(--paper)', padding: '11px 14px', borderRadius: 6, fontSize: 14, cursor: 'pointer',
            }}
          >
            ✓ Finish
          </button>
        </div>
      </div>
    </div>
  );
}
