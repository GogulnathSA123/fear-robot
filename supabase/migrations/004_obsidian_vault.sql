-- FEAR ROBOT Mission Control Hub
-- Migration 004: Shared Obsidian Vault (Markdown Notes, Wikilinks, Backlinks, Simulation Links)
-- Run this in Supabase SQL Editor after 003_simulations.sql.

-- 1. Shared Team Obsidian Vault Notes
create table if not exists public.vault_notes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  folder text not null default 'General',
  content text not null default '',
  tags text[] not null default '{}',
  discipline text check (
    discipline is null
    or discipline in ('chemical', 'mechanical', 'aerospace', 'robotics', 'ai', 'control_systems')
  ),
  linked_simulation_id uuid references public.simulations(id) on delete set null,
  author_id uuid not null references public.profiles(id) on delete cascade,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.vault_notes enable row level security;
alter table public.vault_notes force row level security;

create index if not exists vault_notes_folder_idx on public.vault_notes (folder);
create index if not exists vault_notes_updated_idx on public.vault_notes (updated_at desc);

drop trigger if exists vault_notes_set_updated_at on public.vault_notes;
create trigger vault_notes_set_updated_at
  before update on public.vault_notes
  for each row execute function public.set_updated_at();

-- 2. Row Level Security Policies (ZERO anon policies)
drop policy if exists "Active members read vault notes" on public.vault_notes;
create policy "Active members read vault notes"
  on public.vault_notes
  for select
  to authenticated
  using (public.is_active_member());

drop policy if exists "Active members create vault notes" on public.vault_notes;
create policy "Active members create vault notes"
  on public.vault_notes
  for insert
  to authenticated
  with check (
    public.is_active_member()
    and author_id = auth.uid()
  );

drop policy if exists "Active members collaboratively edit vault notes" on public.vault_notes;
create policy "Active members collaboratively edit vault notes"
  on public.vault_notes
  for update
  to authenticated
  using (public.is_active_member())
  with check (public.is_active_member());

drop policy if exists "Authors or admins delete vault notes" on public.vault_notes;
create policy "Authors or admins delete vault notes"
  on public.vault_notes
  for delete
  to authenticated
  using (
    public.is_active_member()
    and (author_id = auth.uid() or public.is_admin())
  );

-- 3. Enable Supabase Realtime for live collaborative vault updates
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'vault_notes'
  ) then
    alter publication supabase_realtime add table public.vault_notes;
  end if;
end;
$$;
