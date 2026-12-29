-- FEAR ROBOT Mission Control Hub
-- Migration 008: Instant Team Help Requests (Paper Downloads, Resources, Unblocks)
-- Run this in Supabase SQL Editor after 007_ideas_blueprint_fields.sql.

create table if not exists public.help_requests (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  details text not null default '',
  help_type text not null default 'paper' check (
    help_type in ('paper', 'resource', 'review', 'hardware', 'other')
  ),
  resource_url text not null default '',
  discipline text not null default 'robotics' check (
    discipline in ('chemical', 'mechanical', 'aerospace', 'robotics', 'ai', 'control_systems')
  ),
  urgency text not null default 'normal' check (urgency in ('normal', 'urgent')),
  status text not null default 'pending' check (status in ('pending', 'claimed', 'resolved')),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  helper_id uuid references public.profiles(id) on delete set null,
  resolution_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.help_requests enable row level security;
alter table public.help_requests force row level security;

create index if not exists help_requests_status_idx on public.help_requests (status, created_at desc);
create index if not exists help_requests_discipline_idx on public.help_requests (discipline);

drop trigger if exists help_requests_set_updated_at on public.help_requests;
create trigger help_requests_set_updated_at
  before update on public.help_requests
  for each row execute function public.set_updated_at();

-- Row Level Security Policies (ZERO policies for anon)
drop policy if exists "Active members read help_requests" on public.help_requests;
create policy "Active members read help_requests"
  on public.help_requests for select to authenticated using (public.is_active_member());

drop policy if exists "Active members create help_requests" on public.help_requests;
create policy "Active members create help_requests"
  on public.help_requests for insert to authenticated
  with check (public.is_active_member() and requester_id = auth.uid());

drop policy if exists "Active members update help_requests" on public.help_requests;
create policy "Active members update help_requests"
  on public.help_requests for update to authenticated
  using (public.is_active_member()) with check (public.is_active_member());

drop policy if exists "Requesters or admins delete help_requests" on public.help_requests;
create policy "Requesters or admins delete help_requests"
  on public.help_requests for delete to authenticated
  using (public.is_active_member() and (requester_id = auth.uid() or public.is_admin()));

-- Enable Supabase Realtime so new help requests pop up instantly for all teammates
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'help_requests'
  ) then
    alter publication supabase_realtime add table public.help_requests;
  end if;
end $$;
