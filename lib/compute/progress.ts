export interface SubtaskForProgress {
  done: boolean;
}

export interface TaskForProgress {
  state: 'open' | 'running' | 'paused' | 'done';
  r3_slot: 1 | 2 | 3 | null;
  est_minutes: number;
  template_id: string | null;
  weight?: number | null;
  skipped?: boolean;
  /** Optional subtask checklist — when present, scales the task's weight and
   *  contributes partial done-credit per completed item. */
  subtasks?: SubtaskForProgress[] | null;
}

export interface ProgressResult {
  value: number;  // 0–100 whole number
  cap: number;    // max reachable today (50, 75, or 100)
  r3Pts: number;
  habitPts: number;
  otherPts: number;
}

/** Multiplier on a task's category weight based on subtask count. A task with
 *  N subtasks counts max(1, N) times more than one without. */
function subtaskWeight(t: TaskForProgress): number {
  const n = t.subtasks?.length ?? 0;
  return n > 0 ? n : 1;
}

/** Fraction of this task that's "done" — 1 if `state === 'done'`, otherwise
 *  the share of subtasks marked done. Tasks without subtasks return 0 until
 *  completed. */
function doneFraction(t: TaskForProgress): number {
  if (t.state === 'done') return 1;
  const subs = t.subtasks ?? [];
  if (subs.length === 0) return 0;
  const done = subs.filter((s) => s.done).length;
  return done / subs.length;
}

/** Effective time weight of a task: its estimate scaled by subtask count.
 *  Floored at 1 so a 0-minute task still carries a little weight. */
function timeWeight(t: TaskForProgress): number {
  return Math.max(1, t.est_minutes) * subtaskWeight(t);
}

export function progressForDay(tasks: TaskForProgress[]): ProgressResult {
  // v2.6: every bucket is now weighted by *estimated time* rather than a flat
  // count, so a 90-minute task moves the bar more than a 10-minute one.

  // (1) Rule of 3 — 50% slice. Each R3 task contributes in proportion to its
  // estimate: done-est ÷ total-est over the R3 tasks present. R3 stays
  // all-or-nothing per task (subtasks don't earn partial R3 credit). With
  // fewer than 3 R3 tasks the bucket can still reach the full 50% once the
  // present R3 tasks are done — the "you really want three" nudge now lives
  // only in the streak logic, not the bar.
  const r3Tasks = tasks.filter((t) => t.r3_slot != null);
  const r3TotalW = r3Tasks.reduce((s, t) => s + Math.max(1, t.est_minutes), 0);
  const r3DoneW = r3Tasks
    .filter((t) => t.state === 'done')
    .reduce((s, t) => s + Math.max(1, t.est_minutes), 0);
  const r3Pts = r3TotalW === 0 ? 0 : (r3DoneW / r3TotalW) * 50;

  // (2) Habits — 25% slice, weighted by est_minutes × subtask scale (was the
  // template weight). Subtasks still earn partial done-credit.
  const habits = tasks.filter(
    (t) => t.template_id != null && !t.skipped && t.r3_slot == null,
  );
  const habitTotalW = habits.reduce((s, t) => s + timeWeight(t), 0);
  const habitDoneW = habits.reduce(
    (s, t) => s + timeWeight(t) * doneFraction(t),
    0,
  );
  const habitPts = habitTotalW === 0 ? 0 : (habitDoneW / habitTotalW) * 25;

  // (3) Other one-off tasks — 25% slice, weighted by est_minutes × subtask scale.
  const others = tasks.filter(
    (t) => t.template_id == null && t.r3_slot == null && !t.skipped,
  );
  const othTotalW = others.reduce((s, t) => s + timeWeight(t), 0);
  const othDoneW = others.reduce(
    (s, t) => s + timeWeight(t) * doneFraction(t),
    0,
  );
  const otherPts = othTotalW === 0 ? 0 : (othDoneW / othTotalW) * 25;

  // Renormalize against only the buckets that exist today — an empty bucket
  // (no R3 / no habits / no others) shouldn't make 100% unreachable.
  const totalAvailable =
    (r3Tasks.length > 0 ? 50 : 0) +
    (habits.length > 0 ? 25 : 0) +
    (others.length > 0 ? 25 : 0);
  const rawPoints = r3Pts + habitPts + otherPts;
  const value = totalAvailable === 0
    ? 0
    : Math.round((rawPoints / totalAvailable) * 100);

  return {
    value,
    // `cap` is preserved for downstream callers — after renormalization it's
    // always 100 (max reachable is the full bar), since dropping empty
    // categories from the denominator removes their unreachable slice.
    cap: 100,
    r3Pts,
    habitPts,
    otherPts,
  };
}
