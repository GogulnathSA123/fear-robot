-- FEAR ROBOT Mission Control Hub
-- Migration 001: Invite-Only Membership, Profiles, and Private Avatars Storage
-- Run this in Supabase SQL Editor (or via `supabase db push`).

-- 1. Team Invite Allowlist (Defense-in-depth for invite-only access)
create table if not exists public.team_invites (
  email text primary key,
  role text not null default 'member' check (role in ('admin', 'member')),
  discipline text not null default 'robotics' check (
    discipline in ('chemical', 'mechanical', 'aerospace', 'robotics', 'ai', 'control_systems')
  ),
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.team_invites enable row level security;
alter table public.team_invites force row level security;

-- 2. Member Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text not null,
  avatar_path text,
  discipline text not null default 'robotics' check (
    discipline in ('chemical', 'mechanical', 'aerospace', 'robotics', 'ai', 'control_systems')
  ),
  skills text[] not null default '{}',
  bio text not null default '',
  timezone text not null default 'UTC',
  role text not null default 'member' check (role in ('admin', 'member')),
  status text not null default 'pending' check (status in ('active', 'pending', 'disabled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.profiles force row level security;

create index if not exists profiles_discipline_idx on public.profiles (discipline);
create index if not exists profiles_status_idx on public.profiles (status);

-- 3. Security Helper Functions
create or replace function public.is_active_member()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and status = 'active'
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and status = 'active'
      and role = 'admin'
  );
$$;

-- 4. Updated-at timestamp trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 5. Prevent non-admins from escalating their own role or status
create or replace function public.guard_profile_privilege_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Allow service_role / postgres migrations (auth.uid() is null) and admins
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role or new.status is distinct from old.status then
      raise exception 'Only admins can modify role or status';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_privileges on public.profiles;
create trigger profiles_guard_privileges
  before update on public.profiles
  for each row execute function public.guard_profile_privilege_fields();

-- 6. Auto-create profile when an invited user signs up / accepts invite
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  invite_rec public.team_invites%rowtype;
  existing_count integer;
  derived_name text;
begin
  select count(*) into existing_count from public.profiles;

  select * into invite_rec
  from public.team_invites
  where lower(email) = lower(new.email);

  derived_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    split_part(new.email, '@', 1)
  );

  if existing_count = 0 then
    -- Bootstrap: first account ever becomes active admin
    insert into public.profiles (id, email, display_name, discipline, role, status)
    values (new.id, lower(new.email), derived_name, 'robotics', 'admin', 'active');
  elsif found then
    -- Invited email: activate immediately with invited role & discipline
    insert into public.profiles (id, email, display_name, discipline, role, status)
    values (new.id, lower(new.email), derived_name, invite_rec.discipline, invite_rec.role, 'active');
  else
    -- Uninvited account (e.g., stray OAuth login): stays pending -> 0 access to team data
    insert into public.profiles (id, email, display_name, discipline, role, status)
    values (new.id, lower(new.email), derived_name, 'robotics', 'member', 'pending');
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 7. Row Level Security Policies (ZERO policies for anon)

-- team_invites: admins only
drop policy if exists "Admins manage invites" on public.team_invites;
create policy "Admins manage invites"
  on public.team_invites
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- profiles: active members can view all active members; users can view own row (to see pending/disabled state)
drop policy if exists "Active members can read team profiles" on public.profiles;
create policy "Active members can read team profiles"
  on public.profiles
  for select
  to authenticated
  using (
    public.is_active_member()
    or id = auth.uid()
  );

-- profiles: active member can update own profile (privilege fields protected by trigger)
drop policy if exists "Active members can update own profile" on public.profiles;
create policy "Active members can update own profile"
  on public.profiles
  for update
  to authenticated
  using (id = auth.uid() and public.is_active_member())
  with check (id = auth.uid() and public.is_active_member());

-- profiles: admins can update any profile (approve pending, disable, change role)
drop policy if exists "Admins can update any profile" on public.profiles;
create policy "Admins can update any profile"
  on public.profiles
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 8. Private Storage Bucket for Avatars
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  false,
  2097152, -- 2 MB max avatar size
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = 2097152,
    allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];

-- Storage RLS policies on storage.objects for avatars bucket
drop policy if exists "Active members can read avatars" on storage.objects;
create policy "Active members can read avatars"
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'avatars' and public.is_active_member());

drop policy if exists "Active members can upload own avatar" on storage.objects;
create policy "Active members can upload own avatar"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and public.is_active_member()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Active members can update own avatar" on storage.objects;
create policy "Active members can update own avatar"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and public.is_active_member()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Active members can delete own avatar" on storage.objects;
create policy "Active members can delete own avatar"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and public.is_active_member()
    and (storage.foldername(name))[1] = auth.uid()::text
  );
