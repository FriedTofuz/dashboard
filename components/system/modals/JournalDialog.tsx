'use client';

import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { getDb } from '@/lib/idb/db';
import { useUiStore } from '@/lib/store/useUiStore';
import { setDayMood } from '@/lib/idb/days';
import { completeTask } from '@/lib/idb/tasks';
import { toastSuccess } from '@/lib/store/useToastStore';

/** v3.0 — Journal habit popup. The journal habit doesn't run a timer; the
 *  user clicks ▶, sees this dialog, hits Penzu in a new tab to actually
 *  write, picks a 1–10 mood, and saves. Save marks the habit task done
 *  and writes the mood to the Day record. */
export function JournalDialog() {
  const taskId = useUiStore((s) => s.journalTaskId);
  const close = useUiStore((s) => s.closeJournalDialog);

  const task = useLiveQuery(
    async () => (taskId ? await getDb().tasks.get(taskId) : undefined),
    [taskId],
  );
  const day = useLiveQuery(
    async () =>
      task?.day_key
        ? await getDb().days.where('day_key').equals(task.day_key).first()
        : undefined,
    [task?.day_key],
  );

  const [mood, setMood] = useState<number>(7);

  useEffect(() => {
    if (day?.mood != null) setMood(day.mood);
    else setMood(7);
  }, [day?.mood, taskId]);

  if (!taskId || !task) return null;

  async function save() {
    if (!task || !task.day_key) return;
    await setDayMood(task.user_id, task.day_key, mood);
    if (task.state !== 'done') {
      await completeTask(task.id, `Mood ${mood}/10`);
    }
    toastSuccess(`journaled · mood ${mood}/10`);
    close();
  }

  return (
    <div
      className="fixed inset-0 flex items-center justify-center"
      style={{ background: 'rgba(28, 24, 20, 0.55)', zIndex: 79 }}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="journal-dialog-title"
    >
      <div
        className="paper wobble col"
        style={{
          position: 'relative',
          border: '1.5px solid var(--ink-soft)',
          borderRadius: 10,
          width: 'min(440px, 94vw)',
          background: 'var(--paper)',
          boxShadow: 'var(--shadow)',
          padding: '24px 26px',
          gap: 16,
        }}
      >
        <button
          type="button"
          onClick={close}
          aria-label="Close"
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
          <span className="tiny" style={{ letterSpacing: '0.14em' }}>journal · {task.day_key}</span>
          <h3
            id="journal-dialog-title"
            className="hand"
            style={{ fontSize: 24, fontWeight: 600, margin: 0, lineHeight: 1.15, color: 'var(--ink)' }}
          >
            today&apos;s entry
          </h3>
        </div>

        <a
          href="https://penzu.com/journals"
          target="_blank"
          rel="noopener noreferrer"
          className="ui-b wobble hover:bg-paper-warm transition-colors"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            border: '1.5px solid var(--sage-deep)',
            background: 'var(--sage-tint)',
            color: 'var(--sage-deep)',
            padding: '10px 14px',
            borderRadius: 6,
            fontSize: 14,
            textDecoration: 'none',
          }}
        >
          ✎ open Penzu in new tab
        </a>

        <div className="col" style={{ gap: 6 }}>
          <label htmlFor="journal-mood" className="tiny" style={{ letterSpacing: '0.1em' }}>
            how was today?
          </label>
          <input
            id="journal-mood"
            type="range"
            min={1}
            max={10}
            step={1}
            value={mood}
            onChange={(e) => setMood(Number(e.target.value))}
            style={{ width: '100%', accentColor: 'var(--sage-deep)' }}
          />
          <div className="row items-center justify-between">
            <span className="tiny muted">1</span>
            <span
              className="hand num"
              style={{ fontSize: 18, fontWeight: 600, color: 'var(--ink)', fontVariantNumeric: 'tabular-nums' }}
            >
              today: {mood}/10
            </span>
            <span className="tiny muted">10</span>
          </div>
        </div>

        <div className="row" style={{ gap: 10, marginTop: 2 }}>
          <button
            type="button"
            onClick={close}
            className="ui-b wobble hover:bg-paper-warm transition-colors"
            style={{
              flex: 1, border: '1.5px solid var(--ink-soft)', background: 'var(--paper)',
              color: 'var(--ink)', padding: '10px 14px', borderRadius: 6, fontSize: 14, cursor: 'pointer',
            }}
          >
            cancel
          </button>
          <button
            type="button"
            onClick={() => void save()}
            className="ui-b wobble transition-colors"
            style={{
              flex: 1, border: '1.5px solid var(--sage-deep)', background: 'var(--sage)',
              color: 'var(--paper)', padding: '10px 14px', borderRadius: 6, fontSize: 14, cursor: 'pointer',
            }}
          >
            save · mark done
          </button>
        </div>
      </div>
    </div>
  );
}
