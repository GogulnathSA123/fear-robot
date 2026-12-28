-- FEAR ROBOT Mission Control Hub
-- Migration 002: Realtime Team Comms (Channels, DMs, Threads, Mentions, File Sharing, Full-Text Search)
-- Run this in Supabase SQL Editor after 001_core_profiles.sql.

-- 1. Channels (general, discipline, project, and 1-on-1 DMs)
create table if not exists public.channels (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  kind text not null default 'project' check (kind in ('general', 'discipline', 'project', 'dm')),
  discipline text check (
    discipline is null
    or discipline in ('chemical', 'mechanical', 'aerospace', 'robotics', 'ai', 'control_systems')
  ),
  dm_pair text unique,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.channels enable row level security;
alter table public.channels force row level security;

create index if not exists channels_kind_idx on public.channels (kind);

-- 2. Channel Members (used for DMs and optional membership tracking)
create table if not exists public.channel_members (
  channel_id uuid not null references public.channels(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (channel_id, user_id)
);

alter table public.channel_members enable row level security;
alter table public.channel_members force row level security;

create index if not exists channel_members_user_idx on public.channel_members (user_id);

-- 3. Messages (supports threads via parent_id, attachments JSONB, @mentions, full-text search)
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.channels(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.messages(id) on delete cascade,
  body text not null default '',
  attachments jsonb not null default '[]'::jsonb,
  mentions uuid[] not null default '{}',
  edited_at timestamptz,
  created_at timestamptz not null default now(),
  fts tsvector generated always as (to_tsvector('english', coalesce(body, ''))) stored
);

alter table public.messages enable row level security;
alter table public.messages force row level security;

create index if not exists messages_channel_created_idx on public.messages (channel_id, created_at asc);
create index if not exists messages_parent_idx on public.messages (parent_id) where parent_id is not null;
create index if not exists messages_fts_idx on public.messages using gin (fts);

-- 4. Security Helper: Can current active member access a given channel?
create or replace function public.can_access_channel(target_channel_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.channels c
    where c.id = target_channel_id
      and public.is_active_member()
      and (
        c.kind <> 'dm'
        or exists (
          select 1
          from public.channel_members cm
          where cm.channel_id = c.id
            and cm.user_id = auth.uid()
        )
      )
  );
$$;

-- 5. RPC: Get or create a 1-on-1 DM channel between caller and another active member
create or replace function public.get_or_create_dm(other_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  pair_key text;
  cid uuid;
  other_active boolean;
begin
  if me is null or not public.is_active_member() then
    raise exception 'Only active FEAR ROBOT members can start direct messages';
  end if;

  if other_user_id is null or other_user_id = me then
    raise exception 'Select another team member to start a direct message';
  end if;

  select exists (
    select 1 from public.profiles where id = other_user_id and status = 'active'
  ) into other_active;

  if not other_active then
    raise exception 'Target user is not an active team member';
  end if;

  if me::text < other_user_id::text then
    pair_key := me::text || ':' || other_user_id::text;
  else
    pair_key := other_user_id::text || ':' || me::text;
  end if;

  select id into cid from public.channels where dm_pair = pair_key;

  if cid is null then
    insert into public.channels (slug, name, description, kind, dm_pair, created_by)
    values ('dm-' || replace(pair_key, ':', '-'), 'Direct Message', 'Private 1-on-1 thread', 'dm', pair_key, me)
    on conflict (dm_pair) do update set dm_pair = excluded.dm_pair
    returning id into cid;

    insert into public.channel_members (channel_id, user_id)
    values (cid, me), (cid, other_user_id)
    on conflict do nothing;
  end if;

  return cid;
end;
$$;

-- 6. Row Level Security Policies (ZERO anon policies)

-- channels: active members read non-DM channels and their own DMs
drop policy if exists "Active members read accessible channels" on public.channels;
create policy "Active members read accessible channels"
  on public.channels
  for select
  to authenticated
  using (public.can_access_channel(id));

-- channels: active members can create project channels (DMs created via get_or_create_dm)
drop policy if exists "Active members create project channels" on public.channels;
create policy "Active members create project channels"
  on public.channels
  for insert
  to authenticated
  with check (
    public.is_active_member()
    and kind = 'project'
    and created_by = auth.uid()
  );

-- channels: admins or creator can update/delete project channels
drop policy if exists "Creators or admins manage project channels" on public.channels;
create policy "Creators or admins manage project channels"
  on public.channels
  for delete
  to authenticated
  using (
    public.is_active_member()
    and kind = 'project'
    and (created_by = auth.uid() or public.is_admin())
  );

-- channel_members: active members can read membership of channels they can access
drop policy if exists "Active members read channel_members" on public.channel_members;
create policy "Active members read channel_members"
  on public.channel_members
  for select
  to authenticated
  using (public.can_access_channel(channel_id));

-- messages: active members read messages in accessible channels
drop policy if exists "Active members read messages" on public.messages;
create policy "Active members read messages"
  on public.messages
  for select
  to authenticated
  using (public.can_access_channel(channel_id));

-- messages: active members insert their own messages in accessible channels
drop policy if exists "Active members send messages" on public.messages;
create policy "Active members send messages"
  on public.messages
  for insert
  to authenticated
  with check (
    public.can_access_channel(channel_id)
    and author_id = auth.uid()
  );

-- messages: authors edit their own messages
drop policy if exists "Authors update own messages" on public.messages;
create policy "Authors update own messages"
  on public.messages
  for update
  to authenticated
  using (author_id = auth.uid() and public.can_access_channel(channel_id))
  with check (author_id = auth.uid() and public.can_access_channel(channel_id));

-- messages: authors or admins delete messages
drop policy if exists "Authors or admins delete messages" on public.messages;
create policy "Authors or admins delete messages"
  on public.messages
  for delete
  to authenticated
  using (
    public.can_access_channel(channel_id)
    and (author_id = auth.uid() or public.is_admin())
  );

-- 7. Seed Default FEAR ROBOT Channels
insert into public.channels (slug, name, description, kind, discipline)
values
  ('general', 'general', 'All-hands FEAR ROBOT announcements, milestones, and coordination', 'general', null),
  ('chemical', 'chemical', 'Materials, batteries, propellants, and chemical engineering', 'discipline', 'chemical'),
  ('mechanical', 'mechanical', 'CAD, FEA, actuators, structures, and fabrication', 'discipline', 'mechanical'),
  ('aerospace', 'aerospace', 'Aerodynamics, CFD, propulsion, and thermal analysis', 'discipline', 'aerospace'),
  ('robotics', 'robotics', 'ROS 2, kinematics, perception, manipulation, and hardware integration', 'discipline', 'robotics'),
  ('ai', 'ai', 'VLAs, RL policies, sim-to-real, and foundation models', 'discipline', 'ai'),
  ('control-systems', 'control-systems', 'MPC, Kalman filtering, stability, and embedded control loops', 'discipline', 'control_systems')
on conflict (slug) do nothing;

-- 8. Enable Supabase Realtime for live chat updates
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'channels'
  ) then
    alter publication supabase_realtime add table public.channels;
  end if;
end;
$$;

-- 9. Private Storage Bucket for Chat File Sharing (15 MB max per file)
insert into storage.buckets (id, name, public, file_size_limit)
values ('chat-files', 'chat-files', false, 15728640)
on conflict (id) do update
set public = false,
    file_size_limit = 15728640;

drop policy if exists "Active members read chat files" on storage.objects;
create policy "Active members read chat files"
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'chat-files' and public.is_active_member());

drop policy if exists "Active members upload chat files" on storage.objects;
create policy "Active members upload chat files"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'chat-files'
    and public.is_active_member()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Active members delete own chat files" on storage.objects;
create policy "Active members delete own chat files"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'chat-files'
    and public.is_active_member()
    and (storage.foldername(name))[1] = auth.uid()::text
  );
