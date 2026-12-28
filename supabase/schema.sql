-- =============================================================================
-- RawFrame Database Schema, RLS Policies, Triggers & Atomic Credit RPCs
-- Paste this entire script into the Supabase SQL Editor and run it once.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Tables
-- -----------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  plan text not null default 'free'
    check (plan in ('free', 'starter', 'pro', 'annual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.credits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance integer not null default 3 check (balance >= 0),
  last_deducted_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Untitled Thumbnail',
  preset_id text,
  canvas_state jsonb not null default '{}'::jsonb,
  thumbnail_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  preset_id text not null,
  user_prompt text not null,
  final_prompt text not null,
  model text not null,
  plan text not null,
  storage_path text,
  status text not null default 'completed'
    check (status in ('pending', 'completed', 'refunded', 'failed')),
  error_message text,
  created_at timestamptz not null default now()
);

create index if not exists idx_projects_user_updated
  on public.projects (user_id, updated_at desc);

create index if not exists idx_generations_user_created
  on public.generations (user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 2. Row Level Security (RLS)
-- -----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.credits enable row level security;
alter table public.projects enable row level security;
alter table public.generations enable row level security;

-- profiles: users can only SELECT their own profile (no direct plan escalation)
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

-- credits: users can only SELECT their own credit balance; zero direct writes
drop policy if exists "credits_select_own" on public.credits;
create policy "credits_select_own"
  on public.credits
  for select
  to authenticated
  using (auth.uid() = user_id);

revoke insert, update, delete on public.credits from anon, authenticated;
revoke insert, update, delete on public.profiles from anon, authenticated;
revoke insert, update, delete on public.generations from anon, authenticated;

-- projects: users have full CRUD strictly on their own rows
drop policy if exists "projects_select_own" on public.projects;
create policy "projects_select_own"
  on public.projects
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "projects_insert_own" on public.projects;
create policy "projects_insert_own"
  on public.projects
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "projects_update_own" on public.projects;
create policy "projects_update_own"
  on public.projects
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "projects_delete_own" on public.projects;
create policy "projects_delete_own"
  on public.projects
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- generations: users can only SELECT their own history
drop policy if exists "generations_select_own" on public.generations;
create policy "generations_select_own"
  on public.generations
  for select
  to authenticated
  using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 3. New User Signup Trigger (creates 'free' profile + 3 free credits)
-- -----------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, plan)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'),
    'free'
  )
  on conflict (id) do nothing;

  insert into public.credits (user_id, balance)
  values (new.id, 3)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 4. Atomic Credit Deduction RPC (FOR UPDATE lock + cooldown guard)
-- -----------------------------------------------------------------------------

create or replace function public.deduct_credit(
  p_user_id uuid,
  p_cooldown_seconds int default 10
)
returns table (
  ok boolean,
  code text,
  remaining integer,
  retry_after_seconds integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.credits%rowtype;
  v_cooldown int := greatest(0, coalesce(p_cooldown_seconds, 10));
  v_elapsed numeric;
  v_remaining int;
begin
  -- Row-level lock prevents concurrent requests from double-spending credits.
  select *
  into v_row
  from public.credits
  where user_id = p_user_id
  for update;

  if not found then
    return query select false, 'insufficient_credits'::text, 0, 0;
    return;
  end if;

  if v_cooldown > 0 and v_row.last_deducted_at is not null then
    v_elapsed := extract(epoch from (now() - v_row.last_deducted_at));
    if v_elapsed < v_cooldown then
      return query select
        false,
        'rate_limited'::text,
        v_row.balance,
        greatest(1, ceil(v_cooldown - v_elapsed)::int);
      return;
    end if;
  end if;

  if v_row.balance <= 0 then
    return query select false, 'insufficient_credits'::text, 0, 0;
    return;
  end if;

  update public.credits
  set
    balance = balance - 1,
    last_deducted_at = now(),
    updated_at = now()
  where user_id = p_user_id
  returning balance into v_remaining;

  return query select true, 'ok'::text, v_remaining, 0;
end;
$$;

revoke all on function public.deduct_credit(uuid, int) from public, anon, authenticated;
grant execute on function public.deduct_credit(uuid, int) to service_role;

-- -----------------------------------------------------------------------------
-- 5. Atomic Credit Refund RPC (called on generation failure)
-- -----------------------------------------------------------------------------

create or replace function public.refund_credit(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_remaining integer;
begin
  select balance
  into v_remaining
  from public.credits
  where user_id = p_user_id
  for update;

  if not found then
    return 0;
  end if;

  update public.credits
  set
    balance = balance + 1,
    -- Clear cooldown so users can immediately retry after a transient API failure.
    last_deducted_at = null,
    updated_at = now()
  where user_id = p_user_id
  returning balance into v_remaining;

  return v_remaining;
end;
$$;

revoke all on function public.refund_credit(uuid) from public, anon, authenticated;
grant execute on function public.refund_credit(uuid) to service_role;

-- -----------------------------------------------------------------------------
-- 6. Atomic Billing Grant RPC (called by verified billing webhook)
-- -----------------------------------------------------------------------------

create or replace function public.grant_credits(
  p_user_id uuid,
  p_credits int,
  p_plan text
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new_balance integer;
begin
  if p_credits is null or p_credits <= 0 then
    raise exception 'p_credits must be positive';
  end if;

  if p_plan not in ('free', 'starter', 'pro', 'annual') then
    raise exception 'invalid plan: %', p_plan;
  end if;

  update public.profiles
  set
    plan = p_plan,
    updated_at = now()
  where id = p_user_id;

  insert into public.credits (user_id, balance, updated_at)
  values (p_user_id, p_credits, now())
  on conflict (user_id) do update
  set
    balance = public.credits.balance + p_credits,
    updated_at = now()
  returning balance into v_new_balance;

  return v_new_balance;
end;
$$;

revoke all on function public.grant_credits(uuid, int, text) from public, anon, authenticated;
grant execute on function public.grant_credits(uuid, int, text) to service_role;

-- -----------------------------------------------------------------------------
-- 7. Private Storage Bucket: `backgrounds`
-- -----------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('backgrounds', 'backgrounds', false)
on conflict (id) do update set public = false;

drop policy if exists "backgrounds_select_own" on storage.objects;
create policy "backgrounds_select_own"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'backgrounds'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
