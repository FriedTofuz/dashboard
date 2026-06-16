'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  startTimer,
  pauseTimer,
  uncompleteTask,
} from '@/lib/idb/tasks';
import { useUiStore } from '@/lib/store/useUiStore';
import type { HabitKind, Task } from '@/lib/idb/db';

interface TaskStartMenuProps {
  task: Task;
  /** Diameter of the leading control. Defaults to 22. */
  size?: number;
  /** v3.0 — if the task is a built-in habit (workout/reading/journal), the
   *  menu wires per-kind side-effects: journal opens the JournalDialog
   *  instead of starting the timer, reading opens the QuotePromptDialog
   *  after Finish, etc. */
  habitKind?: HabitKind;
}

type Action = { label: string; run: () => void; tone?: 'sage' | 'terra' };

/** Leading task control (v2.6) — replaces the checkbox. A ▶ triangle that
 *  opens a small state-aware menu: Start / Continue / Pause / Finish / Reopen.
 *  Finishing routes through the existing CompletionPrompt via requestCompletion. */
export function TaskStartMenu({ task, size = 22, habitKind }: TaskStartMenuProps) {
  const requestCompletion = useUiStore((s) => s.requestCompletion);
  const openJournalDialog = useUiStore((s) => s.openJournalDialog);
  const openQuotePrompt = useUiStore((s) => s.openQuotePrompt);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const isRunning = task.state === 'running';
  const isDone = task.state === 'done';
  const isPaused = task.state === 'paused' && task.elapsed_ms > 0;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (wrapRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  useEffect(() => {
    if (!open || !btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    setPos({ top: r.bottom + 4, left: r.left });
  }, [open]);

  function close() { setOpen(false); }

  // v3.0 — per-kind action wiring for built-in habits. Journal skips the
  // timer entirely (the dialog IS the interaction); reading uses the normal
  // timer flow but routes Finish through the quote-capture popup before
  // landing on the CompletionPrompt. Workout falls through to the normal
  // path — its checklist lives inside FocusTimerDialog.
  const journalStart = () => openJournalDialog(task.id);
  const finishWithQuotePrompt = () => {
    openQuotePrompt(task.id);
    requestCompletion(task.id);
  };
  const startAction: Action = habitKind === 'journal'
    ? { label: 'Journal', run: journalStart, tone: 'sage' }
    : { label: 'Start', run: () => void startTimer(task.id) };
  const continueAction: Action = habitKind === 'journal'
    ? { label: 'Journal', run: journalStart, tone: 'sage' }
    : { label: 'Continue', run: () => void startTimer(task.id) };
  const finishAction: Action = habitKind === 'reading'
    ? { label: 'Finish', run: finishWithQuotePrompt, tone: 'sage' }
    : { label: 'Finish', run: () => requestCompletion(task.id), tone: 'sage' };

  const actions: Action[] = isDone
    ? [{ label: 'Reopen', run: () => void uncompleteTask(task.id) }]
    : isRunning
      ? [
          { label: 'Pause', run: () => void pauseTimer(task.id), tone: 'terra' },
          finishAction,
        ]
      : isPaused
        ? [continueAction, finishAction]
        : [startAction, finishAction];

  // Glyph: ✓ on done, ⏸ while running, ▶ otherwise (the right-facing start
  // triangle the spec called for).
  const glyph = isDone ? '✓' : isRunning ? '⏸' : '▶';
  const glyphColor = isDone
    ? 'var(--sage-deep)'
    : isRunning
      ? 'var(--terra-deep)'
      : 'var(--ink-faint)';
  const borderColor = isDone
    ? 'var(--sage-deep)'
    : isRunning
      ? 'var(--terra-deep)'
      : 'var(--ink-soft)';

  return (
    <div ref={wrapRef} style={{ position: 'relative', flexShrink: 0 }}>
      <button
        ref={btnRef}
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => { e.stopPropagation(); setOpen((v) => !v); }}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Task timer actions"
        title={isRunning ? 'Running — click for options' : isDone ? 'Done — click to reopen' : 'Start / finish'}
        className="wobble hover:bg-paper-warm transition-colors"
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          border: `1.5px solid ${borderColor}`,
          background: isRunning ? 'var(--terra-tint)' : isDone ? 'var(--sage-tint)' : 'var(--paper)',
          color: glyphColor,
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: isRunning ? 11 : 10,
          lineHeight: 1,
          padding: 0,
          // The ▶ glyph reads a touch right-heavy; nudge it back to center.
          paddingLeft: glyph === '▶' ? 1 : 0,
        }}
      >
        {glyph}
      </button>

      {open && pos && typeof window !== 'undefined' && createPortal(
        <div
          ref={menuRef}
          role="menu"
          style={{
            position: 'fixed',
            top: pos.top,
            left: pos.left,
            background: 'var(--paper)',
            border: '1.5px solid var(--ink-soft)',
            borderRadius: 6,
            padding: 4,
            minWidth: 132,
            boxShadow: 'var(--shadow)',
            zIndex: 1000,
            fontFamily: 'var(--font-dm-sans), system-ui, sans-serif',
            fontSize: 13,
          }}
        >
          {actions.map((a) => (
            <button
              key={a.label}
              type="button"
              role="menuitem"
              onClick={(e) => { e.stopPropagation(); close(); a.run(); }}
              className="hover:bg-paper-warm transition-colors"
              style={{
                display: 'block',
                width: '100%',
                textAlign: 'left',
                padding: '6px 10px',
                background: 'transparent',
                border: 'none',
                borderRadius: 4,
                color:
                  a.tone === 'sage' ? 'var(--sage-deep)'
                  : a.tone === 'terra' ? 'var(--terra-deep)'
                  : 'var(--ink)',
                cursor: 'pointer',
                font: 'inherit',
              }}
            >
              {a.label}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}
