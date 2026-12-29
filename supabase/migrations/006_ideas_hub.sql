-- FEAR ROBOT Mission Control Hub
-- Migration 006: Ideas & Research Ideas Hub (Ideas, Comments, Upvotes)
-- Run this in Supabase SQL Editor after 005_debug_research_dashboard.sql.

-- 1. Shared Ideas & Research Ideas
create table if not exists public.ideas (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  summary text not null default '',
  hypothesis text not null default '',
  category text not null default 'research_idea' check (category in ('idea', 'research_idea')),
  discipline text not null default 'robotics' check (
    discipline in ('chemical', 'mechanical', 'aerospace', 'robotics', 'ai', 'control_systems')
  ),
  status text not null default 'brainstorm' check (
    status in ('brainstorm', 'exploring', 'prototype', 'approved', 'archived')
  ),
  reference_urls text[] not null default '{}',
  tags text[] not null default '{}',
  author_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ideas enable row level security;
alter table public.ideas force row level security;

create index if not exists ideas_category_idx on public.ideas (category);
create index if not exists ideas_discipline_idx on public.ideas (discipline);
create index if not exists ideas_status_idx on public.ideas (status);

drop trigger if exists ideas_set_updated_at on public.ideas;
create trigger ideas_set_updated_at
  before update on public.ideas
  for each row execute function public.set_updated_at();

-- 2. Idea Discussion Comments
create table if not exists public.idea_comments (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

alter table public.idea_comments enable row level security;
alter table public.idea_comments force row level security;

create index if not exists idea_comments_idea_idx on public.idea_comments (idea_id, created_at asc);

-- 3. Idea Upvotes (one vote per member per idea)
create table if not exists public.idea_votes (
  idea_id uuid not null references public.ideas(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (idea_id, user_id)
);

alter table public.idea_votes enable row level security;
alter table public.idea_votes force row level security;

-- 4. Row Level Security Policies (ZERO policies for anon)
drop policy if exists "Active members read ideas" on public.ideas;
create policy "Active members read ideas"
  on public.ideas for select to authenticated using (public.is_active_member());

drop policy if exists "Active members create ideas" on public.ideas;
create policy "Active members create ideas"
  on public.ideas for insert to authenticated
  with check (public.is_active_member() and author_id = auth.uid());

drop policy if exists "Active members update ideas" on public.ideas;
create policy "Active members update ideas"
  on public.ideas for update to authenticated
  using (public.is_active_member()) with check (public.is_active_member());

drop policy if exists "Authors or admins delete ideas" on public.ideas;
create policy "Authors or admins delete ideas"
  on public.ideas for delete to authenticated
  using (public.is_active_member() and (author_id = auth.uid() or public.is_admin()));

drop policy if exists "Active members read idea_comments" on public.idea_comments;
create policy "Active members read idea_comments"
  on public.idea_comments for select to authenticated using (public.is_active_member());

drop policy if exists "Active members create idea_comments" on public.idea_comments;
create policy "Active members create idea_comments"
  on public.idea_comments for insert to authenticated
  with check (public.is_active_member() and author_id = auth.uid());

drop policy if exists "Authors or admins delete idea_comments" on public.idea_comments;
create policy "Authors or admins delete idea_comments"
  on public.idea_comments for delete to authenticated
  using (public.is_active_member() and (author_id = auth.uid() or public.is_admin()));

drop policy if exists "Active members read idea_votes" on public.idea_votes;
create policy "Active members read idea_votes"
  on public.idea_votes for select to authenticated using (public.is_active_member());

drop policy if exists "Active members cast own idea_votes" on public.idea_votes;
create policy "Active members cast own idea_votes"
  on public.idea_votes for insert to authenticated
  with check (public.is_active_member() and user_id = auth.uid());

drop policy if exists "Active members remove own idea_votes" on public.idea_votes;
create policy "Active members remove own idea_votes"
  on public.idea_votes for delete to authenticated
  using (public.is_active_member() and user_id = auth.uid());
