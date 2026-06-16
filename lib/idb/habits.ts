'use client';

import { getDb, type HabitTemplate, type Task } from './db';
import { enqueue } from './queue';
import { isHabitScheduledFor } from '@/lib/time/dayKey';

function newId() { return crypto.randomUUID(); }
function now() { return Date.now(); }

/** v3.0 — Default seed for a built-in habit kind. Returns the shape used
 *  by `createHabit` (no id/user_id/created_at). Workout uses `daily`
 *  recurrence; the per-exercise days-of-week filter is what actually
 *  schedules the body of the workout. */
export function builtinHabitSeed(
  kind: Extract<HabitTemplate['kind'], 'workout' | 'reading' | 'journal'>,
): Omit<HabitTemplate, 'id' | 'user_id' | 'created_at'> {
  if (kind === 'workout') {
    return {
      title: 'Workout',
      est_minutes: 60,
      recurrence: 'daily',
      recurrence_days: null,
      weight: 1,
      active: true,
      sort_order: 0,
      kind: 'workout',
      workout_data: null,
    };
  }
  if (kind === 'reading') {
    return {
      title: 'Reading',
      est_minutes: 20,
      recurrence: 'daily',
      recurrence_days: null,
      weight: 1,
      active: true,
      sort_order: 0,
      kind: 'reading',
      workout_data: null,
    };
  }
  return {
    title: 'Journal',
    est_minutes: 10,
    recurrence: 'daily',
    recurrence_days: null,
    weight: 1,
    active: true,
    sort_order: 0,
    kind: 'journal',
    workout_data: null,
  };
}

export async function createHabit(
  data: Omit<HabitTemplate, 'id' | 'user_id' | 'created_at'>,
  userId: string,
): Promise<string> {
  const id = newId();
  const ts = now();
  const habit: HabitTemplate = { ...data, id, user_id: userId, created_at: ts };
  await getDb().habit_templates.add(habit);
  enqueue('upsert', 'habit_templates', id, habitToRemote(habit));
  return id;
}

export async function updateHabit(id: string, changes: Partial<HabitTemplate>): Promise<void> {
  const db = getDb();
  await db.habit_templates.update(id, changes);
  const updated = await db.habit_templates.get(id);
  if (updated) enqueue('upsert', 'habit_templates', id, habitToRemote(updated));

  // Sweep all NON-DONE instances of this habit so they regenerate fresh on
  // the next ensureHabitInstances pass with the updated template values
  // (title, est, recurrence, etc.). Done instances stay (they're history).
  if (!updated) return;
  const stale = await db.tasks
    .where('template_id')
    .equals(id)
    .filter((t) => t.state !== 'done')
    .toArray();
  for (const inst of stale) {
    await db.tasks.delete(inst.id);
    enqueue('delete', 'tasks', inst.id, null);
  }
}

export async function deleteHabit(id: string): Promise<void> {
  const db = getDb();
  // Cascade: kill any non-done instances pointing at this template (today,
  // future, abandoned past). Done instances are PRESERVED so they keep
  // appearing in the habit section (their habit_title snapshot identifies
  // them even after template_id is detached below).
  const orphanInstances = await db.tasks
    .where('template_id')
    .equals(id)
    .filter((t) => t.state !== 'done')
    .toArray();
  for (const inst of orphanInstances) {
    await db.tasks.delete(inst.id);
    enqueue('delete', 'tasks', inst.id, null);
  }
  // Detach template_id on done instances FIRST so the server-side FK
  // (on delete cascade) can't sweep them when we delete the template.
  // habit_title remains so they still render in the habit section.
  const doneInstances = await db.tasks
    .where('template_id')
    .equals(id)
    .filter((t) => t.state === 'done')
    .toArray();
  for (const inst of doneInstances) {
    const ts = Date.now();
    // Backfill habit_title from the task title if the row predates the
    // habit_title column — otherwise it would land in the regular task
    // list after detachment.
    const title = inst.habit_title ?? inst.title;
    await db.tasks.update(inst.id, {
      template_id: null,
      habit_title: title,
      updated_at: ts,
    });
    const updated = await db.tasks.get(inst.id);
    if (updated) enqueue('upsert', 'tasks', inst.id, taskToRemote(updated));
  }
  await db.habit_templates.delete(id);
  enqueue('delete', 'habit_templates', id, null);
}

/** Materialize habit instances for `dayKey` — idempotent, and dedupes any
 *  duplicate instances that may have crept in via concurrent device writes.
 *
 *  v3.0: skip materialization entirely if the day is marked away. Historical
 *  habit instances on already-away days are left alone (they're history). */
export async function ensureHabitInstances(dayKey: string, userId: string): Promise<void> {
  const db = getDb();

  const day = await db.days.get([userId, dayKey]);
  if (day?.away) return;

  const templates = await db.habit_templates
    .where('user_id')
    .equals(userId)
    .filter((h) => h.active && isHabitScheduledFor(h.recurrence, h.recurrence_days, dayKey))
    .toArray();

  // First pass: dedupe any pre-existing duplicates for this day. If two
  // devices both ran ensureHabitInstances before sync, we can end up with
  // multiple tasks sharing [user_id+template_id+day_key]. Keep the most
  // "progressed" one (done > running/paused > open) and drop the rest.
  const existingForDay = await db.tasks
    .where('day_key')
    .equals(dayKey)
    .filter((t) => t.user_id === userId && t.template_id != null)
    .toArray();

  const buckets = new Map<string, Task[]>();
  for (const inst of existingForDay) {
    const key = inst.template_id ?? '';
    let arr = buckets.get(key);
    if (!arr) { arr = []; buckets.set(key, arr); }
    arr.push(inst);
  }
  const statePriority: Record<string, number> = {
    done: 3, running: 2, paused: 2, open: 1,
  };
  const buckedValues = Array.from(buckets.values());
  for (const arr of buckedValues) {
    if (arr.length <= 1) continue;
    arr.sort((a: Task, b: Task) => {
      const pa = statePriority[a.state] ?? 0;
      const pb = statePriority[b.state] ?? 0;
      if (pa !== pb) return pb - pa;
      return a.created_at - b.created_at; // older wins on tie
    });
    for (const dup of arr.slice(1)) {
      await db.tasks.delete(dup.id);
      enqueue('delete', 'tasks', dup.id, null);
    }
  }

  for (const tmpl of templates) {
    const existing = await db.tasks
      .where('[user_id+template_id+day_key]')
      .equals([userId, tmpl.id, dayKey])
      .first();
    if (existing) continue;

    const ts = now();

    // For workout templates, build a description from today's exercises so it
    // shows up in the task row's secondary line; structured rendering happens
    // via the workout panel.
    //
    // v3.0: prefer the new exercises table (lib/idb/exercises.ts). The
    // per-template workout_data structure is a legacy fallback kept readable
    // until users migrate their plans. We avoid a static import of
    // exercises.ts here because it doesn't exist on legacy paths; the
    // query is small enough to do inline.
    let description: string | undefined;
    if (tmpl.kind === 'workout') {
      const dow = new Date(`${dayKey}T00:00:00`).getDay();
      const todays = await db.exercises
        .where('user_id')
        .equals(userId)
        .filter((e) => !e.archived && e.days_of_week.includes(dow))
        .toArray();
      todays.sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === 'warmup' ? -1 : 1;
        return a.sort_order - b.sort_order;
      });
      if (todays.length > 0) {
        const lines: string[] = [];
        for (const ex of todays) {
          const w = ex.weight_default ? ` @ ${ex.weight_default}` : '';
          lines.push(`${ex.sets_default}×${ex.reps_default} ${ex.name}${w}`);
        }
        description = lines.join('\n');
      } else if (tmpl.workout_data) {
        const plan = tmpl.workout_data[dow];
        if (plan && plan.exercises.length > 0) {
          const lines: string[] = [];
          if (plan.title) lines.push(plan.title);
          for (const ex of plan.exercises) {
            const w = ex.weight ? ` @ ${ex.weight}` : '';
            lines.push(`${ex.sets}×${ex.reps} ${ex.name}${w}`);
          }
          description = lines.join('\n');
        }
      }
    }

    const task: Task = {
      id: newId(),
      user_id: userId,
      day_key: dayKey,
      template_id: tmpl.id,
      title: tmpl.title,
      description,
      est_minutes: tmpl.est_minutes,
      state: 'open',
      started_at: null,
      elapsed_ms: 0,
      actual_ms: null,
      completed_at: null,
      completion_note: undefined,
      r3_slot: null,
      sort_order: tmpl.sort_order,
      skipped: false,
      archived: false,
      workout_progress: tmpl.kind === 'workout' ? {} : null,
      // Snapshot title so the row keeps showing in the habit box if the
      // parent template is later deleted (template_id will be detached).
      habit_title: tmpl.title,
      created_at: ts,
      updated_at: ts,
    };
    await db.tasks.add(task);
    enqueue('upsert', 'tasks', task.id, taskToRemote(task));
  }
}

function habitToRemote(h: HabitTemplate): Record<string, unknown> {
  return {
    id:               h.id,
    user_id:          h.user_id,
    title:            h.title,
    est_minutes:      h.est_minutes,
    recurrence:       h.recurrence,
    recurrence_days:  h.recurrence_days,
    weight:           h.weight,
    active:           h.active,
    sort_order:       h.sort_order,
    kind:             h.kind ?? 'habit',
    workout_data:     h.workout_data ?? null,
    created_at:       new Date(h.created_at).toISOString(),
  };
}

function taskToRemote(t: Task): Record<string, unknown> {
  return {
    id:               t.id,
    user_id:          t.user_id,
    day_key:          t.day_key,
    template_id:      t.template_id,
    title:            t.title,
    description:      t.description ?? null,
    est_minutes:      t.est_minutes,
    state:            t.state,
    started_at:       t.started_at ? new Date(t.started_at).toISOString() : null,
    elapsed_ms:       t.elapsed_ms,
    actual_ms:        t.actual_ms,
    completed_at:     t.completed_at ? new Date(t.completed_at).toISOString() : null,
    completion_note:  t.completion_note ?? null,
    r3_slot:          t.r3_slot,
    sort_order:       t.sort_order,
    skipped:          t.skipped,
    archived:         t.archived,
    workout_progress: t.workout_progress ?? null,
    subtasks:         t.subtasks ?? null,
    start_time:       t.start_time ?? null,
    end_time:         t.end_time ?? null,
    habit_title:      t.habit_title ?? null,
    created_at:       new Date(t.created_at).toISOString(),
    updated_at:       new Date(t.updated_at).toISOString(),
  };
}
