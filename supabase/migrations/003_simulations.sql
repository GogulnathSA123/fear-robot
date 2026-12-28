-- FEAR ROBOT Mission Control Hub
-- Migration 003: Simulation Results, Plots/CSVs/Videos, Run Comparisons, and Google Drive Links
-- Run this in Supabase SQL Editor after 002_realtime_chat.sql.

-- 1. Simulations table
create table if not exists public.simulations (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  discipline text not null default 'robotics' check (
    discipline in ('chemical', 'mechanical', 'aerospace', 'robotics', 'ai', 'control_systems')
  ),
  solver text not null default '',
  status text not null default 'completed' check (
    status in ('running', 'completed', 'failed', 'archived')
  ),
  git_commit text not null default '',
  parameters jsonb not null default '{}'::jsonb,
  metrics jsonb not null default '{}'::jsonb,
  files jsonb not null default '[]'::jsonb,
  drive_links jsonb not null default '[]'::jsonb,
  tags text[] not null default '{}',
  author_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.simulations enable row level security;
alter table public.simulations force row level security;

create index if not exists simulations_discipline_idx on public.simulations (discipline);
create index if not exists simulations_status_idx on public.simulations (status);
create index if not exists simulations_created_idx on public.simulations (created_at desc);

drop trigger if exists simulations_set_updated_at on public.simulations;
create trigger simulations_set_updated_at
  before update on public.simulations
  for each row execute function public.set_updated_at();

-- 2. Row Level Security Policies (ZERO anon policies)
drop policy if exists "Active members read simulations" on public.simulations;
create policy "Active members read simulations"
  on public.simulations
  for select
  to authenticated
  using (public.is_active_member());

drop policy if exists "Active members create simulations" on public.simulations;
create policy "Active members create simulations"
  on public.simulations
  for insert
  to authenticated
  with check (
    public.is_active_member()
    and author_id = auth.uid()
  );

drop policy if exists "Authors or admins update simulations" on public.simulations;
create policy "Authors or admins update simulations"
  on public.simulations
  for update
  to authenticated
  using (
    public.is_active_member()
    and (author_id = auth.uid() or public.is_admin())
  )
  with check (
    public.is_active_member()
    and (author_id = auth.uid() or public.is_admin())
  );

drop policy if exists "Authors or admins delete simulations" on public.simulations;
create policy "Authors or admins delete simulations"
  on public.simulations
  for delete
  to authenticated
  using (
    public.is_active_member()
    and (author_id = auth.uid() or public.is_admin())
  );

-- 3. Enable Supabase Realtime for live simulation updates
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'simulations'
  ) then
    alter publication supabase_realtime add table public.simulations;
  end if;
end;
$$;

-- 4. Private Storage Bucket for Simulation Plots, CSVs, and Videos (50 MB max per file)
insert into storage.buckets (id, name, public, file_size_limit)
values ('simulation-files', 'simulation-files', false, 52428800)
on conflict (id) do update
set public = false,
    file_size_limit = 52428800;

drop policy if exists "Active members read simulation files" on storage.objects;
create policy "Active members read simulation files"
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'simulation-files' and public.is_active_member());

drop policy if exists "Active members upload simulation files" on storage.objects;
create policy "Active members upload simulation files"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'simulation-files'
    and public.is_active_member()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Active members delete own simulation files" on storage.objects;
create policy "Active members delete own simulation files"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'simulation-files'
    and public.is_active_member()
    and (storage.foldername(name))[1] = auth.uid()::text
  );
