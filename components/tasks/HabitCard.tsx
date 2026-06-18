'use client';

import { useUiStore } from '@/lib/store/useUiStore';
import { useTimerStore } from '@/lib/store/useTimerStore';
import { elapsedLabel } from '@/lib/time/dayKey';
import { cn } from '@/lib/utils';
import { TaskStartMenu } from '@/components/tasks/TaskStartMenu';
import { HabitStreakBadge } from '@/components/tasks/HabitStreakBadge';
import type { HabitTemplate, Task } from '@/lib/idb/db';

interface Props {
  task: Task;
  template?: HabitTemplate;
}

/** v3.0 — Compact card-style habit tile for the 3-up habit grid. Card body
 *  is a click-target that opens the editor (consistent with R3 slots) on
 *  double-click; the ▶ control on the left handles start/finish via the
 *  shared TaskStartMenu. The popup (FocusTimerDialog / per-kind dialogs)
 *  carries the heavier UI — checklist, mood slider, etc. */
export function HabitCard({ task, template }: Props) {
  const activeTaskId = useTimerStore((s) => s.activeTaskId);
  const tickMs = useTimerStore((s) => s.tickMs);
  const openEditor = useUiStore((s) => s.openEditor);
  const setFocusTimerOpen = useUiStore((s) => s.setFocusTimerOpen);

  const isDone = task.state === 'done';
  const isRunning = task.state === 'running';
  const isActive = activeTaskId === task.id;

  const liveElapsed = isActive
    ? tickMs
    : task.started_at
      ? task.elapsed_ms + (Date.now() - task.started_at)
      : task.elapsed_ms;

  return (
    <div
      className="r3-card rounded-card relative wobble col"
      onDoubleClick={() => openEditor(task.id)}
      style={{
        minHeight: 88,
        padding: '12px 14px 10px',
        background: isDone ? 'var(--sage-tint)' : 'var(--ochre-tint)',
        border: isDone
          ? '1.5px solid var(--sage-deep)'
          : isRunning
            ? '1.6px solid var(--terra-deep)'
            : '1.5px solid var(--ochre-deep)',
        borderRadius: 6,
        gap: 8,
      }}
    >
      <div className="row items-start" style={{ gap: 10 }}>
        <TaskStartMenu task={task} habitKind={template?.kind} />
        <div className="col" style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <span
            className={cn('hand', isDone && 'strike')}
            style={{
              fontSize: 17,
              fontWeight: 600,
              lineHeight: 1.15,
              color: isDone ? 'var(--ink-faint)' : 'var(--ink)',
              overflowWrap: 'anywhere',
              wordBreak: 'break-word',
            }}
          >
            {task.title}
            <span className="num muted" style={{ marginLeft: 6, fontSize: 11 }}>
              ({task.est_minutes}m)
            </span>
          </span>
          {template && (
            <HabitStreakBadge templateId={template.id} />
          )}
        </div>
      </div>

      {isRunning && (
        <button
          type="button"
          onClick={() => setFocusTimerOpen(true)}
          className="ui num hover:bg-paper-warm transition-colors"
          aria-label="Open focus view"
          title="Open focus view"
          style={{
            alignSelf: 'flex-end',
            border: '1px solid var(--terra-deep)',
            background: 'var(--terra-tint)',
            color: 'var(--terra-deep)',
            padding: '2px 8px',
            borderRadius: 999,
            fontSize: 11,
            cursor: 'pointer',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          ▸ {elapsedLabel(liveElapsed)}
        </button>
      )}
    </div>
  );
}
