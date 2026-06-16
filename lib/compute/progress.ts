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
  // v3.0 — bucket-cap model. Within each bucket we still time-weight (the
  // v2.6 mechanic), but missing buckets cap the maximum reachable progress
  // rather than renormalizing out. The one asymmetry the spec calls for:
  // when habits are absent, their 25% redistributes into R3, so R3 alone
  // can drive 75 % of the bar. Missing R3 or missing normal both cap.
  //
  // The cap matrix:
  //   R3 ✓ Habits ✓ Normal ✓ → 50 / 25 / 25  · cap 100
  //   R3 ✗ Habits ✓ Normal ✓ →   _ / 25 / 25  · cap 50
  //   R3 ✓ Habits ✗ Normal ✓ → 75 /   _ / 25  · cap 100  (habits' share → R3)
  //   R3 ✓ Habits ✓ Normal ✗ → 50 / 25 /   _  · cap 75
  //   R3 ✗ Habits ✗ Normal ✓ →   _ /   _ / 25  · cap 25
  //   R3 ✗ Habits ✓ Normal ✗ →   _ / 25 /   _  · cap 25
  //   R3 ✓ Habits ✗ Normal ✗ → 75 /   _ /   _  · cap 75  (habits' share → R3)
  //   R3 ✗ Habits ✗ Normal ✗ → 0
  const r3Tasks = tasks.filter((t) => t.r3_slot != null);
  const habits = tasks.filter(
    (t) => t.template_id != null && !t.skipped && t.r3_slot == null,
  );
  const others = tasks.filter(
    (t) => t.template_id == null && t.r3_slot == null && !t.skipped,
  );

  const hasR3 = r3Tasks.length > 0;
  const hasHabits = habits.length > 0;
  const hasOthers = others.length > 0;

  // Per-bucket weight: R3 absorbs the 25 % habit slice when habits are absent.
  const r3Weight = hasR3 ? (hasHabits ? 50 : 75) : 0;
  const habitWeight = hasHabits ? 25 : 0;
  const otherWeight = hasOthers ? 25 : 0;
  const cap = r3Weight + habitWeight + otherWeight;

  // (1) Rule of 3 — R3 stays all-or-nothing per task (subtasks don't earn
  // partial R3 credit), but tasks contribute in proportion to their estimate.
  const r3TotalW = r3Tasks.reduce((s, t) => s + Math.max(1, t.est_minutes), 0);
  const r3DoneW = r3Tasks
    .filter((t) => t.state === 'done')
    .reduce((s, t) => s + Math.max(1, t.est_minutes), 0);
  const r3Pts = r3TotalW === 0 ? 0 : (r3DoneW / r3TotalW) * r3Weight;

  // (2) Habits — time-weighted within the bucket, subtasks earn partial credit.
  const habitTotalW = habits.reduce((s, t) => s + timeWeight(t), 0);
  const habitDoneW = habits.reduce(
    (s, t) => s + timeWeight(t) * doneFraction(t),
    0,
  );
  const habitPts = habitTotalW === 0 ? 0 : (habitDoneW / habitTotalW) * habitWeight;

  // (3) Other one-off tasks — time-weighted within the bucket.
  const othTotalW = others.reduce((s, t) => s + timeWeight(t), 0);
  const othDoneW = others.reduce(
    (s, t) => s + timeWeight(t) * doneFraction(t),
    0,
  );
  const otherPts = othTotalW === 0 ? 0 : (othDoneW / othTotalW) * otherWeight;

  const value = Math.round(r3Pts + habitPts + otherPts);

  return { value, cap, r3Pts, habitPts, otherPts };
}
