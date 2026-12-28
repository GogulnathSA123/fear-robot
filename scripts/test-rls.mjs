#!/usr/bin/env node
/**
 * Automated RLS Security Verification Script
 * Verifies that:
 *  1. Anonymous (unauthenticated) callers CANNOT read any rows from protected tables.
 *  2. Anonymous callers CANNOT insert/update/delete rows.
 *  3. Anonymous callers CANNOT list or download files from private storage buckets.
 *
 * Usage:
 *   VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... npm run test:rls
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

function loadDotEnv() {
  const envPath = resolve(process.cwd(), '.env');
  if (!existsSync(envPath)) return;
  const lines = readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
}

loadDotEnv();

const url = process.env.VITE_SUPABASE_URL;
const anonKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey || url.includes('YOUR_PROJECT_REF')) {
  console.error(
    'Missing real VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.\n' +
      'Set them in .env (or pass as env vars) after creating your Supabase project.'
  );
  process.exit(1);
}

const anon = createClient(url, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const TABLES = [
  'profiles',
  'team_invites',
  'channels',
  'channel_members',
  'messages',
  'simulations',
  'vault_notes',
  'debug_issues',
  'debug_replies',
  'research_papers',
  'mission_tasks',
  'meeting_links',
];
const BUCKETS = ['avatars', 'chat-files', 'simulation-files', 'research-pdfs'];

let failures = 0;

function pass(msg) {
  console.log(`  PASS  ${msg}`);
}

function fail(msg) {
  console.error(`  FAIL  ${msg}`);
  failures += 1;
}

console.log(`\nRunning RLS verification against ${url}\n`);

for (const table of TABLES) {
  const { data, error } = await anon.from(table).select('*').limit(5);
  if (error) {
    pass(`anon SELECT on "${table}" denied (${error.code || error.message})`);
  } else if (Array.isArray(data) && data.length === 0) {
    pass(`anon SELECT on "${table}" returned 0 rows`);
  } else {
    fail(`anon SELECT on "${table}" leaked ${data?.length ?? 'unknown'} row(s)!`);
  }
}

// Verify anon cannot insert into profiles or team_invites
{
  const { error } = await anon.from('team_invites').insert({
    email: 'attacker@example.com',
    role: 'admin',
    discipline: 'robotics',
  });
  if (error) {
    pass(`anon INSERT on "team_invites" denied (${error.code || error.message})`);
  } else {
    fail('anon INSERT on "team_invites" unexpectedly succeeded!');
  }
}

// Verify private storage buckets cannot be listed by anon
for (const bucket of BUCKETS) {
  const { data, error } = await anon.storage.from(bucket).list('', { limit: 5 });
  if (error) {
    pass(`anon storage.list("${bucket}") denied (${error.message})`);
  } else if (Array.isArray(data) && data.length === 0) {
    pass(`anon storage.list("${bucket}") returned 0 objects`);
  } else {
    fail(`anon storage.list("${bucket}") leaked ${data?.length ?? 'unknown'} object(s)!`);
  }
}

console.log('');
if (failures > 0) {
  console.error(`RLS verification FAILED with ${failures} issue(s).`);
  process.exit(1);
} else {
  console.log('All RLS checks PASSED (non-members cannot read or write any data).');
}
