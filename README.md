# FEAR Robot — Mission Control Hub

Multidisciplinary team hub for **FEAR Robot** (11 members across Chemical, Mechanical, Aerospace, Robotics, AI, and Control Systems).

## Local Development

```bash
cp .env.example .env
# Fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm install
npm run dev
```

## Testing & Security Checks

```bash
# Unit & component tests
npm test

# Production TypeScript + Vite build
npm run build

# Automated Row Level Security verification (requires .env)
npm run test:rls
```

## Security Model
- Invite-only authentication (public signups disabled in Supabase Auth + `team_invites` allowlist).
- `ENABLE` + `FORCE ROW LEVEL SECURITY` on every table and private storage bucket.
- Zero secret keys in the frontend or repository.
