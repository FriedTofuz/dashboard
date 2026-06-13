'use client';

import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { getDb, type Subtask } from '@/lib/idb/db';
import { pauseTimer, updateTask } from '@/lib/idb/tasks';
import { useTimerStore } from '@/lib/store/useTimerStore';
import { useUiStore } from '@/lib/store/useUiStore';
import { elapsedLabel } from '@/lib/time/dayKey';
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

  async function toggleSubtask(id: string) {
    if (!running) return;
    const next = subtasks.map((st) => (st.id === id ? { ...st, done: !st.done } : st));
    await updateTask(running.id, { subtasks: next });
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

        {/* Description */}
        {running.description && (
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

        {/* Checklist */}
        {subtasks.length > 0 && (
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
            onClick={() => { requestCompletion(running.id); setOpen(false); }}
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
