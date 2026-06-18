-- ============================================================
-- 0011 — v3.0 habits rework
--
-- Adds the exercise library + per-session logs that back the
-- built-in Workout habit, plus a `mood` column on days (1–10,
-- written by the built-in Journal habit popup).
--
-- The Dexie client mirrors these as v9 (lib/idb/db.ts).
-- ============================================================

-- Per-day mood snapshot from the Journal habit. NULL = unset.
alter table days
  add column if not exists mood smallint
    check (mood is null or (mood between 1 and 10));

-- ── Exercise library ───────────────────────────────────────────
-- Each exercise has a per-weekday recurrence list (independent of
-- the habit template's recurrence) so the user can build a weekly
-- split. all_time_sets / all_time_reps are bumped by the client on
-- every logged session.
create table if not exists exercises (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name            text not null default '',
  kind            text not null default 'exercise'
                    check (kind in ('exercise', 'warmup')),
  -- 0–6, JS Sunday-first.
  days_of_week    smallint[] not null default '{}',
  sets_default    integer not null default 3 check (sets_default >= 1),
  reps_default    integer not null default 10 check (reps_default >= 1),
  weight_default  text,
  notes           text,
  all_time_sets   integer not null default 0 check (all_time_sets >= 0),
  all_time_reps   integer not null default 0 check (all_time_reps >= 0),
  sort_order      integer not null default 0,
  archived        boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists exercises_user_idx
  on exercises (user_id, archived, sort_order);

alter table exercises enable row level security;

create policy "own" on exercises for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create trigger trg_exercises_updated
  before update on exercises
  for each row execute procedure touch_updated_at();

-- ── Exercise session logs ───────────────────────────────────────
-- One row per (workout task instance, exercise) when the workout
-- task finishes. Logs are append-only; the all-time counters on
-- `exercises` are the rollup.
create table if not exists exercise_logs (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exercise_id     uuid not null references exercises(id) on delete cascade,
  task_id         uuid not null references tasks(id) on delete cascade,
  day_key         date not null,
  sets            integer not null check (sets >= 0),
  reps            integer not null check (reps >= 0),
  weight          text,
  notes           text,
  created_at      timestamptz not null default now()
);

create index if not exists exercise_logs_user_day_idx
  on exercise_logs (user_id, day_key);

create index if not exists exercise_logs_exercise_idx
  on exercise_logs (user_id, exercise_id);

alter table exercise_logs enable row level security;

create policy "own" on exercise_logs for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ── habit_templates.kind union grows ──────────────────────────
-- The existing column is `text`, so just relax (or extend) the
-- CHECK constraint if one was set. The repo's earlier migrations
-- left `kind` unconstrained at the DB level, so nothing to do —
-- the client union (HabitKind) is the source of truth.
