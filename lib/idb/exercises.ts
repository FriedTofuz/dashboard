'use client';

import { getDb, type Exercise, type ExerciseLog } from './db';
import { enqueue } from './queue';

function newId(): string { return crypto.randomUUID(); }
function now(): number { return Date.now(); }

function exerciseToRemote(e: Exercise): Record<string, unknown> {
  return {
    id:             e.id,
    user_id:        e.user_id,
    name:           e.name,
    kind:           e.kind,
    days_of_week:   e.days_of_week,
    sets_default:   e.sets_default,
    reps_default:   e.reps_default,
    weight_default: e.weight_default ?? null,
    notes:          e.notes ?? null,
    all_time_sets:  e.all_time_sets,
    all_time_reps:  e.all_time_reps,
    sort_order:     e.sort_order,
    archived:       e.archived,
    created_at:     new Date(e.created_at).toISOString(),
    updated_at:     new Date(e.updated_at).toISOString(),
  };
}

function exerciseLogToRemote(l: ExerciseLog): Record<string, unknown> {
  return {
    id:           l.id,
    user_id:      l.user_id,
    exercise_id:  l.exercise_id,
    task_id:      l.task_id,
    day_key:      l.day_key,
    sets:         l.sets,
    reps:         l.reps,
    weight:       l.weight ?? null,
    notes:        l.notes ?? null,
    created_at:   new Date(l.created_at).toISOString(),
  };
}

export async function createExercise(
  data: Omit<Exercise, 'id' | 'user_id' | 'all_time_sets' | 'all_time_reps' | 'created_at' | 'updated_at'>,
  userId: string,
): Promise<string> {
  const id = newId();
  const ts = now();
  const ex: Exercise = {
    ...data,
    id,
    user_id: userId,
    all_time_sets: 0,
    all_time_reps: 0,
    created_at: ts,
    updated_at: ts,
  };
  await getDb().exercises.add(ex);
  enqueue('upsert', 'exercises', id, exerciseToRemote(ex));
  return id;
}

export async function updateExercise(id: string, changes: Partial<Exercise>): Promise<void> {
  const db = getDb();
  await db.exercises.update(id, { ...changes, updated_at: now() });
  const updated = await db.exercises.get(id);
  if (updated) enqueue('upsert', 'exercises', id, exerciseToRemote(updated));
}

export async function archiveExercise(id: string): Promise<void> {
  await updateExercise(id, { archived: true });
}

export async function unarchiveExercise(id: string): Promise<void> {
  await updateExercise(id, { archived: false });
}

/** Permanently delete an exercise (and its logs). Use sparingly — archive
 *  is preferred so the all-time totals stay attributed somewhere. */
export async function deleteExercise(id: string): Promise<void> {
  const db = getDb();
  await db.exercises.delete(id);
  enqueue('delete', 'exercises', id, null);
  const logs = await db.exercise_logs.where('exercise_id').equals(id).toArray();
  for (const log of logs) {
    await db.exercise_logs.delete(log.id);
    enqueue('delete', 'exercise_logs', log.id, null);
  }
}

/** Return the exercises scheduled for the given day, in render order
 *  (warmups first, then exercises, each by sort_order). */
export async function getTodaysExercises(
  userId: string,
  dayKey: string,
): Promise<Exercise[]> {
  const dow = new Date(`${dayKey}T00:00:00`).getDay();
  const all = await getDb()
    .exercises
    .where('user_id')
    .equals(userId)
    .filter((e) => !e.archived && e.days_of_week.includes(dow))
    .toArray();
  return all.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'warmup' ? -1 : 1;
    return a.sort_order - b.sort_order;
  });
}

/** Write a session log and bump the parent's all-time counters. */
export async function logExerciseSession(input: {
  userId: string;
  exerciseId: string;
  taskId: string;
  dayKey: string;
  sets: number;
  reps: number;
  weight?: string | null;
  notes?: string;
}): Promise<void> {
  const { userId, exerciseId, taskId, dayKey, sets, reps, weight, notes } = input;
  if (sets <= 0) return;
  const db = getDb();
  const log: ExerciseLog = {
    id: newId(),
    user_id: userId,
    exercise_id: exerciseId,
    task_id: taskId,
    day_key: dayKey,
    sets,
    reps,
    weight: weight ?? null,
    notes,
    created_at: now(),
  };
  await db.exercise_logs.add(log);
  enqueue('upsert', 'exercise_logs', log.id, exerciseLogToRemote(log));

  const ex = await db.exercises.get(exerciseId);
  if (!ex) return;
  const ts = now();
  const nextSets = ex.all_time_sets + sets;
  const nextReps = ex.all_time_reps + sets * reps;
  await db.exercises.update(exerciseId, {
    all_time_sets: nextSets,
    all_time_reps: nextReps,
    updated_at: ts,
  });
  const fresh = await db.exercises.get(exerciseId);
  if (fresh) enqueue('upsert', 'exercises', exerciseId, exerciseToRemote(fresh));
}

/** Most-recent log day for each exercise — used by ExerciseStatsPanel to
 *  render a "last done" column without scanning logs in the component. */
export async function getLastDoneByExercise(
  userId: string,
): Promise<Record<string, string>> {
  const logs = await getDb()
    .exercise_logs
    .where('user_id')
    .equals(userId)
    .toArray();
  const last: Record<string, string> = {};
  for (const l of logs) {
    const prev = last[l.exercise_id];
    if (!prev || l.day_key > prev) last[l.exercise_id] = l.day_key;
  }
  return last;
}
