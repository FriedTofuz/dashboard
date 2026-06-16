'use client';

import { getDb, type Day } from './db';
import { enqueue } from './queue';

/** Build the Supabase upsert payload for a Day row. Centralized so every
 *  caller serializes the same set of columns — including the optional ones
 *  (logged_at, away, mood) which would otherwise drift between helpers. */
function dayToRemote(d: Day): Record<string, unknown> {
  return {
    user_id:         d.user_id,
    day_key:         d.day_key,
    notes:           d.notes,
    flower_state:    d.flower_state,
    deficit_seconds: d.deficit_seconds,
    logged_at:       d.logged_at != null ? new Date(d.logged_at).toISOString() : null,
    away:            d.away ?? false,
    mood:            d.mood ?? null,
  };
}

export async function setDayNotes(userId: string, dayKey: string, notes: string): Promise<void> {
  const db = getDb();
  const existing = await db.days.get([userId, dayKey]);
  const next: Day = {
    user_id: userId,
    day_key: dayKey,
    notes,
    flower_state: existing?.flower_state ?? 'healthy',
    deficit_seconds: existing?.deficit_seconds ?? 0,
    logged_at: existing?.logged_at ?? null,
    away: existing?.away ?? false,
    mood: existing?.mood ?? null,
  };
  await db.days.put(next);
  enqueue('upsert', 'days', `${userId}_${dayKey}`, dayToRemote(next));
}

export async function setDayFlowerState(
  userId: string,
  dayKey: string,
  state: Day['flower_state'],
  deficitSeconds: number,
): Promise<void> {
  const db = getDb();
  const existing = await db.days.get([userId, dayKey]);
  const next: Day = {
    user_id: userId,
    day_key: dayKey,
    notes: existing?.notes ?? '',
    flower_state: state,
    deficit_seconds: deficitSeconds,
    logged_at: existing?.logged_at ?? null,
    away: existing?.away ?? false,
    mood: existing?.mood ?? null,
  };
  await db.days.put(next);
  enqueue('upsert', 'days', `${userId}_${dayKey}`, dayToRemote(next));
}

/** Toggle the "logged" flag for a day. Only logged days count toward
 *  cumulative stats / streak; unlogged days render blank.
 *
 *  v3.0: if the user is *logging* a day that has zero R3 + zero non-habit
 *  tasks, also mark it as away in the same write. This implements the
 *  spec's "empty days → rest day" rule but only at the explicit Log Day
 *  moment, not retroactively, so a freshly created day doesn't get
 *  branded as away before the user can add their first task. */
export async function toggleDayLogged(userId: string, dayKey: string): Promise<boolean> {
  const db = getDb();
  const existing = await db.days.get([userId, dayKey]);
  const wasLogged = existing?.logged_at != null;

  let awayNext = existing?.away ?? false;
  if (!wasLogged) {
    // Going from unlogged → logged: check emptiness.
    const realTasksForDay = await db.tasks
      .where('day_key')
      .equals(dayKey)
      .filter(
        (t) =>
          t.user_id === userId &&
          !t.archived &&
          // R3 tasks or one-off normal tasks count. Habit instances (those
          // with a template_id and no R3 slot) do not — empty means "the
          // user planned nothing of their own".
          (t.r3_slot != null || t.template_id == null),
      )
      .count();
    if (realTasksForDay === 0) awayNext = true;
  }

  const next: Day = {
    user_id: userId,
    day_key: dayKey,
    notes: existing?.notes ?? '',
    flower_state: existing?.flower_state ?? 'healthy',
    deficit_seconds: existing?.deficit_seconds ?? 0,
    logged_at: wasLogged ? null : Date.now(),
    away: awayNext,
    mood: existing?.mood ?? null,
  };
  await db.days.put(next);
  enqueue('upsert', 'days', `${userId}_${dayKey}`, dayToRemote(next));
  return !wasLogged;
}

/** Set the "rest day" flag for a day. When marking a day as away, it's
 *  also implicitly logged so the streak strip can render it without the
 *  user having to also click Log Day. Unmarking does NOT unlog — the user
 *  may have logged the day explicitly. */
export async function setDayAway(
  userId: string,
  dayKey: string,
  away: boolean,
): Promise<void> {
  const db = getDb();
  const existing = await db.days.get([userId, dayKey]);
  const next: Day = {
    user_id: userId,
    day_key: dayKey,
    notes: existing?.notes ?? '',
    flower_state: existing?.flower_state ?? 'healthy',
    deficit_seconds: existing?.deficit_seconds ?? 0,
    logged_at:
      away && existing?.logged_at == null
        ? Date.now()
        : existing?.logged_at ?? null,
    away,
    mood: existing?.mood ?? null,
  };
  await db.days.put(next);
  enqueue('upsert', 'days', `${userId}_${dayKey}`, dayToRemote(next));
}

/** v3.0 — set today's 1–10 mood, from the journal habit popup. */
export async function setDayMood(
  userId: string,
  dayKey: string,
  mood: number | null,
): Promise<void> {
  const db = getDb();
  const existing = await db.days.get([userId, dayKey]);
  const next: Day = {
    user_id: userId,
    day_key: dayKey,
    notes: existing?.notes ?? '',
    flower_state: existing?.flower_state ?? 'healthy',
    deficit_seconds: existing?.deficit_seconds ?? 0,
    logged_at: existing?.logged_at ?? null,
    away: existing?.away ?? false,
    mood,
  };
  await db.days.put(next);
  enqueue('upsert', 'days', `${userId}_${dayKey}`, dayToRemote(next));
}
