'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import { getDb, type Day, type Task } from '@/lib/idb/db';
import { addDays, todayKey } from '@/lib/time/dayKey';

/** v3.0 — Trailing "habit kept" streak for one habit template.
 *
 *  Walks backward from today through tasks matching `templateId`. Away days
 *  are skipped silently (they neither extend nor break the streak — matching
 *  the convention used by the main R3 streak). The streak count grows for
 *  each consecutive non-away day where the template's task instance was
 *  completed; it breaks on the first non-away day with no completion.
 *
 *  Returns 0 if the habit has never been completed (so the badge can choose
 *  not to render a noisy "0-day streak"). */
export function useHabitStreak(templateId: string | null | undefined): number {
  const tasks = useLiveQuery(
    async () =>
      templateId
        ? await getDb()
            .tasks.where('template_id')
            .equals(templateId)
            .toArray()
        : ([] as Task[]),
    [templateId],
    [] as Task[],
  );
  const days = useLiveQuery(
    () => getDb().days.toArray(),
    [],
    [] as Day[],
  );

  if (!templateId || !tasks || tasks.length === 0) return 0;

  const doneByDay = new Set<string>();
  for (const t of tasks) {
    if (t.day_key && t.state === 'done') doneByDay.add(t.day_key);
  }
  const awayByDay = new Set<string>();
  for (const d of days ?? []) {
    if (d.away) awayByDay.add(d.day_key);
  }

  let streak = 0;
  const today = todayKey();
  // Walk a generous window — far enough to cover long streaks but bounded
  // so we don't iterate forever for a never-completed habit.
  for (let i = 0; i < 730; i++) {
    const key = addDays(today, -i);
    if (awayByDay.has(key)) continue;
    if (doneByDay.has(key)) {
      streak += 1;
      continue;
    }
    // Today is special — an unchecked today shouldn't count as breaking the
    // streak (the user might just not have done it yet). Skip it instead.
    if (i === 0) continue;
    break;
  }
  return streak;
}
