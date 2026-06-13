'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import { getDb, type Day, type Task } from '@/lib/idb/db';
import { addDays } from '@/lib/time/dayKey';

export interface TimeStatsWindow {
  /** Average working seconds on days that had any tracked work. */
  avgWorkSeconds: number;
  /** Number of away (rest) days in the window. */
  awayDays: number;
}

export interface TimeStats {
  week: TimeStatsWindow;
  month: TimeStatsWindow;
  year: TimeStatsWindow;
  all: TimeStatsWindow;
  /** Distinct days with tracked work — gates the empty state. */
  workedDaysTotal: number;
}

/** Tracked work seconds for one day = Σ over its tasks of the real time on
 *  the clock: actual_ms for finished tasks, else accumulated elapsed_ms. */
function workSecondsForDay(list: Task[]): number {
  let ms = 0;
  for (const t of list) {
    ms += t.actual_ms != null ? t.actual_ms : t.elapsed_ms;
  }
  return Math.round(ms / 1000);
}

/** Average working time + away-day counts over week / month / year / all-time.
 *  Mirrors the windowed-average approach of useLongTermStats, but on time
 *  rather than completion %. Working time comes from task timers; away days
 *  from the day.away flag. (Breaking/resting time are not tracked yet.) */
export function useTimeStats(userId: string, anchorKey: string): TimeStats {
  const tasks = useLiveQuery(
    () =>
      getDb()
        .tasks.where('user_id')
        .equals(userId)
        .filter((t) => !t.archived && t.day_key != null)
        .toArray(),
    [userId],
    [] as Task[],
  );

  const days = useLiveQuery(
    () => getDb().days.where('user_id').equals(userId).toArray(),
    [userId],
    [] as Day[],
  );

  // Accumulate ms per day, then convert to seconds.
  const msByDay = new Map<string, number>();
  for (const t of tasks ?? []) {
    if (!t.day_key) continue;
    const ms = t.actual_ms != null ? t.actual_ms : t.elapsed_ms;
    msByDay.set(t.day_key, (msByDay.get(t.day_key) ?? 0) + ms);
  }
  const workByDay = new Map<string, number>();
  msByDay.forEach((ms, key) => workByDay.set(key, Math.round(ms / 1000)));

  const awaySet = new Set<string>();
  for (const d of days ?? []) if (d.away) awaySet.add(d.day_key);

  function windowStats(windowDays: number | null): TimeStatsWindow {
    let workSum = 0;
    let workedDays = 0;
    let awayDays = 0;

    if (windowDays == null) {
      // All-time: every day we have a record for.
      workByDay.forEach((secs) => {
        if (secs > 0) { workSum += secs; workedDays += 1; }
      });
      awayDays = awaySet.size;
    } else {
      for (let i = 0; i < windowDays; i++) {
        const key = addDays(anchorKey, -i);
        const secs = workByDay.get(key) ?? 0;
        if (secs > 0) { workSum += secs; workedDays += 1; }
        if (awaySet.has(key)) awayDays += 1;
      }
    }

    return {
      avgWorkSeconds: workedDays > 0 ? Math.round(workSum / workedDays) : 0,
      awayDays,
    };
  }

  let workedDaysTotal = 0;
  workByDay.forEach((secs) => { if (secs > 0) workedDaysTotal += 1; });

  return {
    week: windowStats(7),
    month: windowStats(30),
    year: windowStats(365),
    all: windowStats(null),
    workedDaysTotal,
  };
}

/** Compact "Xh Ym" / "Ym" formatter for an average working duration. */
export function formatWorkSeconds(seconds: number): string {
  if (seconds <= 0) return '—';
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  return `${m}m`;
}
