-- FEAR ROBOT Mission Control Hub
-- Migration 007: Rich Idea Blueprints (Framing, Sketch Pad, BOM, Build/Research Steps)
-- Run this in Supabase SQL Editor after 006_ideas_hub.sql.

alter table public.ideas
  add column if not exists problem_statement text not null default '',
  add column if not exists success_metrics text not null default '',
  add column if not exists sketch_data text not null default '',
  add column if not exists bom jsonb not null default '[]'::jsonb,
  add column if not exists steps jsonb not null default '[]'::jsonb;
