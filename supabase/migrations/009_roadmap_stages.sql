-- FEAR ROBOT Mission Control Hub
-- Migration 009: Product & Manufacturing Roadmap (Connect-the-Dots Stage Graph)
-- Run this in Supabase SQL Editor after 008_help_requests.sql.

create table if not exists public.roadmap_stages (
  id uuid primary key default gen_random_uuid(),
  stage_order integer not null,
  phase text not null default 'Discovery & Design',
  title text not null,
  short_label text not null,
  description text not null default '',
  status text not null default 'upcoming' check (status in ('upcoming', 'in_progress', 'completed')),
  disciplines text[] not null default '{}',
  deliverables jsonb not null default '[]'::jsonb,
  notes text not null default '',
  target_date date,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.roadmap_stages enable row level security;
alter table public.roadmap_stages force row level security;

create index if not exists roadmap_stages_order_idx on public.roadmap_stages (stage_order asc);

drop trigger if exists roadmap_stages_set_updated_at on public.roadmap_stages;
create trigger roadmap_stages_set_updated_at
  before update on public.roadmap_stages
  for each row execute function public.set_updated_at();

-- Row Level Security Policies (ZERO policies for anon)
drop policy if exists "Active members read roadmap_stages" on public.roadmap_stages;
create policy "Active members read roadmap_stages"
  on public.roadmap_stages for select to authenticated using (public.is_active_member());

drop policy if exists "Active members create roadmap_stages" on public.roadmap_stages;
create policy "Active members create roadmap_stages"
  on public.roadmap_stages for insert to authenticated
  with check (public.is_active_member());

drop policy if exists "Active members update roadmap_stages" on public.roadmap_stages;
create policy "Active members update roadmap_stages"
  on public.roadmap_stages for update to authenticated
  using (public.is_active_member()) with check (public.is_active_member());

drop policy if exists "Admins delete roadmap_stages" on public.roadmap_stages;
create policy "Admins delete roadmap_stages"
  on public.roadmap_stages for delete to authenticated
  using (public.is_admin());

-- Seed default end-to-end roadmap (from Ideation to Manufacturing & Deployment) if table is empty
insert into public.roadmap_stages (stage_order, phase, title, short_label, description, status, disciplines, deliverables)
select * from (
  values
    (1, 'Discovery & Design', 'Project Thinking & Problem Framing', 'Ideation', 'Define mission goals, user pain points, operating environment, and core robot requirements.', 'completed', array['robotics','ai','mechanical','aerospace','chemical','control_systems'], '[{"id":"d1","title":"Problem statement & mission scope locked","done":true},{"id":"d2","title":"Key performance & safety requirements defined","done":true}]'::jsonb),
    (2, 'Discovery & Design', 'Research & Feasibility Study', 'Research', 'Literature survey, prior art benchmarks, physics/material trade-offs, and risk matrix.', 'in_progress', array['ai','robotics','chemical','aerospace'], '[{"id":"d3","title":"Core papers & benchmarks compiled","done":true},{"id":"d4","title":"Feasibility & power/mass budget approved","done":false}]'::jsonb),
    (3, 'Discovery & Design', 'System Architecture & CAD Design', 'CAD & Arch', 'Subsystem block diagrams, mechanical CAD assemblies, PCB schematics, and software interfaces.', 'upcoming', array['mechanical','robotics','control_systems'], '[{"id":"d5","title":"Full 3D CAD assembly & kinematics frozen","done":false},{"id":"d6","title":"Electrical harness & ROS 2 interface spec","done":false}]'::jsonb),
    (4, 'Discovery & Design', 'Simulation & Multiphysics Analysis', 'Simulation', 'FEA structural stress, CFD aerodynamics, thermal/battery kinetics, and control/RL sim-to-real.', 'upcoming', array['aerospace','mechanical','chemical','ai','control_systems'], '[{"id":"d7","title":"FEA & thermal safety factors verified (>2.0)","done":false},{"id":"d8","title":"Control loops & AI policies validated in sim","done":false}]'::jsonb),
    (5, 'Build & Validate', 'BOM Sourcing & Rapid Prototyping', 'Prototype', 'Finalize prototype BOM, order actuators/sensors/materials, 3D print & CNC first alpha parts.', 'upcoming', array['mechanical','robotics','chemical'], '[{"id":"d9","title":"Alpha BOM ordered & received","done":false},{"id":"d10","title":"First alpha mechanical & PCB prototype built","done":false}]'::jsonb),
    (6, 'Build & Validate', 'Subsystem Integration & Bring-Up', 'Integration', 'Combine mechanics, electronics, firmware, perception, and control loops into a working unit.', 'upcoming', array['robotics','control_systems','ai','mechanical'], '[{"id":"d11","title":"Hardware-in-the-loop bring-up passing","done":false},{"id":"d12","title":"End-to-end autonomy & telemetry live","done":false}]'::jsonb),
    (7, 'Build & Validate', 'Verification, Stress & Field Testing', 'Field Test', 'Endurance runs, fault injection, thermal/environmental testing, and iteration on edge cases.', 'upcoming', array['robotics','control_systems','aerospace','chemical'], '[{"id":"d13","title":"72-hour reliability & safety test passed","done":false},{"id":"d14","title":"Design freeze after field bug fixes","done":false}]'::jsonb),
    (8, 'Manufacture & Launch', 'DFM, Tooling & Supplier Lock', 'DFM & Tooling', 'Design for Manufacturing & Assembly (DFMA), tolerance stack-up, molds/jigs, and supplier quotes.', 'upcoming', array['mechanical','chemical','robotics'], '[{"id":"d15","title":"DFM/DFA review & tolerance drawings signed","done":false},{"id":"d16","title":"Production tooling & vendor contracts ready","done":false}]'::jsonb),
    (9, 'Manufacture & Launch', 'Pilot Manufacturing & QA Assembly', 'Manufacturing', 'Pilot batch fabrication, assembly SOPs, incoming QC, calibration rigs, and burn-in testing.', 'upcoming', array['mechanical','robotics','control_systems'], '[{"id":"d17","title":"Pilot production batch assembled","done":false},{"id":"d18","title":"Automated QA calibration & pass/fail sign-off","done":false}]'::jsonb),
    (10, 'Manufacture & Launch', 'Certification, Packaging & Deployment', 'Launch', 'Compliance/safety sign-off, user documentation, packaging, and final product rollout.', 'upcoming', array['robotics','ai','mechanical','aerospace','chemical','control_systems'], '[{"id":"d19","title":"Safety & compliance documentation complete","done":false},{"id":"d20","title":"Product packaged, shipped & deployed","done":false}]'::jsonb)
) as seed(stage_order, phase, title, short_label, description, status, disciplines, deliverables)
where not exists (select 1 from public.roadmap_stages);
