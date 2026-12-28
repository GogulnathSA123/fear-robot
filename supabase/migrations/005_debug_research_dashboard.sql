-- FEAR ROBOT Mission Control Hub
-- Migration 005: Phase 4 (Debug Board), Phase 5 (Research Library), Phase 6 (Mission Dashboard)
-- Run this in Supabase SQL Editor after 004_obsidian_vault.sql.

-- ============================================================================
-- PHASE 4: DEBUG BOARD (Issues + Proposed Fixes / Accepted Fix)
-- ============================================================================
create table if not exists public.debug_issues (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  error_log text not null default '',
  environment text not null default '',
  steps_tried text not null default '',
  discipline text not null default 'robotics' check (
    discipline in ('chemical', 'mechanical', 'aerospace', 'robotics', 'ai', 'control_systems')
  ),
  severity text not null default 'medium' check (severity in ('low', 'medium', 'high', 'critical')),
  status text not null default 'open' check (status in ('open', 'investigating', 'solved')),
  assignee_id uuid references public.profiles(id) on delete set null,
  github_issue_url text not null default '',
  tags text[] not null default '{}',
  author_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.debug_issues enable row level security;
alter table public.debug_issues force row level security;

create index if not exists debug_issues_status_idx on public.debug_issues (status);
create index if not exists debug_issues_discipline_idx on public.debug_issues (discipline);

drop trigger if exists debug_issues_set_updated_at on public.debug_issues;
create trigger debug_issues_set_updated_at
  before update on public.debug_issues
  for each row execute function public.set_updated_at();

create table if not exists public.debug_replies (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references public.debug_issues(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  is_accepted_fix boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.debug_replies enable row level security;
alter table public.debug_replies force row level security;

create index if not exists debug_replies_issue_idx on public.debug_replies (issue_id, created_at asc);

drop policy if exists "Active members read debug_issues" on public.debug_issues;
create policy "Active members read debug_issues"
  on public.debug_issues for select to authenticated using (public.is_active_member());

drop policy if exists "Active members create debug_issues" on public.debug_issues;
create policy "Active members create debug_issues"
  on public.debug_issues for insert to authenticated
  with check (public.is_active_member() and author_id = auth.uid());

drop policy if exists "Active members update debug_issues" on public.debug_issues;
create policy "Active members update debug_issues"
  on public.debug_issues for update to authenticated
  using (public.is_active_member()) with check (public.is_active_member());

drop policy if exists "Authors or admins delete debug_issues" on public.debug_issues;
create policy "Authors or admins delete debug_issues"
  on public.debug_issues for delete to authenticated
  using (public.is_active_member() and (author_id = auth.uid() or public.is_admin()));

drop policy if exists "Active members read debug_replies" on public.debug_replies;
create policy "Active members read debug_replies"
  on public.debug_replies for select to authenticated using (public.is_active_member());

drop policy if exists "Active members create debug_replies" on public.debug_replies;
create policy "Active members create debug_replies"
  on public.debug_replies for insert to authenticated
  with check (public.is_active_member() and author_id = auth.uid());

drop policy if exists "Active members update debug_replies" on public.debug_replies;
create policy "Active members update debug_replies"
  on public.debug_replies for update to authenticated
  using (public.is_active_member()) with check (public.is_active_member());

drop policy if exists "Authors or admins delete debug_replies" on public.debug_replies;
create policy "Authors or admins delete debug_replies"
  on public.debug_replies for delete to authenticated
  using (public.is_active_member() and (author_id = auth.uid() or public.is_admin()));

-- ============================================================================
-- PHASE 5: RESEARCH LIBRARY (Saved Papers from arXiv / Semantic Scholar / Manual)
-- ============================================================================
create table if not exists public.research_papers (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  authors text[] not null default '{}',
  abstract text not null default '',
  url text not null default '',
  pdf_url text not null default '',
  source text not null default 'arxiv' check (source in ('arxiv', 'semantic_scholar', 'manual')),
  external_id text not null default '',
  published_year integer,
  discipline text not null default 'robotics' check (
    discipline in ('chemical', 'mechanical', 'aerospace', 'robotics', 'ai', 'control_systems')
  ),
  tags text[] not null default '{}',
  notes text not null default '',
  saved_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.research_papers enable row level security;
alter table public.research_papers force row level security;

create index if not exists research_papers_discipline_idx on public.research_papers (discipline);

drop policy if exists "Active members read research_papers" on public.research_papers;
create policy "Active members read research_papers"
  on public.research_papers for select to authenticated using (public.is_active_member());

drop policy if exists "Active members save research_papers" on public.research_papers;
create policy "Active members save research_papers"
  on public.research_papers for insert to authenticated
  with check (public.is_active_member() and saved_by = auth.uid());

drop policy if exists "Active members update research_papers" on public.research_papers;
create policy "Active members update research_papers"
  on public.research_papers for update to authenticated
  using (public.is_active_member()) with check (public.is_active_member());

drop policy if exists "Savers or admins delete research_papers" on public.research_papers;
create policy "Savers or admins delete research_papers"
  on public.research_papers for delete to authenticated
  using (public.is_active_member() and (saved_by = auth.uid() or public.is_admin()));

-- ============================================================================
-- PHASE 6: MISSION DASHBOARD (Tasks, Milestones, Meeting Rooms)
-- ============================================================================
create table if not exists public.mission_tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  discipline text not null default 'robotics' check (
    discipline in ('chemical', 'mechanical', 'aerospace', 'robotics', 'ai', 'control_systems')
  ),
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'review', 'done')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  assignee_id uuid references public.profiles(id) on delete set null,
  due_date date,
  milestone text not null default '',
  author_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.mission_tasks enable row level security;
alter table public.mission_tasks force row level security;

create index if not exists mission_tasks_status_idx on public.mission_tasks (status);

drop trigger if exists mission_tasks_set_updated_at on public.mission_tasks;
create trigger mission_tasks_set_updated_at
  before update on public.mission_tasks
  for each row execute function public.set_updated_at();

create table if not exists public.meeting_links (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  url text not null,
  schedule text not null default '',
  discipline text check (
    discipline is null
    or discipline in ('chemical', 'mechanical', 'aerospace', 'robotics', 'ai', 'control_systems')
  ),
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.meeting_links enable row level security;
alter table public.meeting_links force row level security;

drop policy if exists "Active members read mission_tasks" on public.mission_tasks;
create policy "Active members read mission_tasks"
  on public.mission_tasks for select to authenticated using (public.is_active_member());

drop policy if exists "Active members create mission_tasks" on public.mission_tasks;
create policy "Active members create mission_tasks"
  on public.mission_tasks for insert to authenticated
  with check (public.is_active_member() and author_id = auth.uid());

drop policy if exists "Active members update mission_tasks" on public.mission_tasks;
create policy "Active members update mission_tasks"
  on public.mission_tasks for update to authenticated
  using (public.is_active_member()) with check (public.is_active_member());

drop policy if exists "Authors or admins delete mission_tasks" on public.mission_tasks;
create policy "Authors or admins delete mission_tasks"
  on public.mission_tasks for delete to authenticated
  using (public.is_active_member() and (author_id = auth.uid() or public.is_admin()));

drop policy if exists "Active members read meeting_links" on public.meeting_links;
create policy "Active members read meeting_links"
  on public.meeting_links for select to authenticated using (public.is_active_member());

drop policy if exists "Active members create meeting_links" on public.meeting_links;
create policy "Active members create meeting_links"
  on public.meeting_links for insert to authenticated
  with check (public.is_active_member() and created_by = auth.uid());

drop policy if exists "Creators or admins delete meeting_links" on public.meeting_links;
create policy "Creators or admins delete meeting_links"
  on public.meeting_links for delete to authenticated
  using (public.is_active_member() and (created_by = auth.uid() or public.is_admin()));

-- Private Storage Bucket for Research PDFs (25 MB max per paper)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('research-pdfs', 'research-pdfs', false, 26214400, array['application/pdf'])
on conflict (id) do update
set public = false,
    file_size_limit = 26214400,
    allowed_mime_types = array['application/pdf'];

drop policy if exists "Active members read research pdfs" on storage.objects;
create policy "Active members read research pdfs"
  on storage.objects for select to authenticated
  using (bucket_id = 'research-pdfs' and public.is_active_member());

drop policy if exists "Active members upload research pdfs" on storage.objects;
create policy "Active members upload research pdfs"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'research-pdfs'
    and public.is_active_member()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Active members delete own research pdfs" on storage.objects;
create policy "Active members delete own research pdfs"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'research-pdfs'
    and public.is_active_member()
    and (storage.foldername(name))[1] = auth.uid()::text
  );
