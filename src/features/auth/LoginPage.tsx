import { useState, type FormEvent } from 'react';
import { Lock, Mail, ShieldAlert, Sparkles, User, UserCheck } from 'lucide-react';
import { MissionControlBackground } from '../../components/layout/MissionControlBackground';
import { FearRobotLogo } from '../../components/ui/FearRobotLogo';
import { TEAM_CONFIG } from '../../lib/constants';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';

type AuthMode = 'password' | 'activate' | 'magic';

export function LoginPage() {
  const [mode, setMode] = useState<AuthMode>('password');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);

    try {
      if (mode === 'password') {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
      } else if (mode === 'activate') {
        if (password.length < 8) {
          throw new Error('Password must be at least 8 characters.');
        }
        const { data, error: actErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { display_name: displayName.trim() || email.trim().split('@')[0] },
            emailRedirectTo: window.location.origin + window.location.pathname,
          },
        });
        if (actErr) throw actErr;
        if (!data.session) {
          setMessage(
            'Invite activated! Check your inbox to confirm (or sign in once confirmed).'
          );
        }
      } else {
        const { error: otpErr } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: {
            shouldCreateUser: false,
            emailRedirectTo: window.location.origin + window.location.pathname,
          },
        });
        if (otpErr) throw otpErr;
        setMessage('Magic link sent. Check your invited email inbox to sign in.');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin + window.location.pathname,
        },
      });
      if (oauthErr) throw oauthErr;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed');
      setSubmitting(false);
    }
  };

  return (
    <div className="mc-grid-bg flex min-h-screen items-center justify-center px-4 py-10">
      <MissionControlBackground />
      <div className="mc-panel-elevated relative z-10 w-full max-w-md rounded-2xl p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="mc-glow-cyan flex h-12 w-12 items-center justify-center rounded-xl border border-cyan-500/40 bg-cyan-500/10">
            <FearRobotLogo className="h-8 w-8" />
          </div>
          <div>
            <h1 className="font-mono text-lg font-bold tracking-wider text-slate-100">
              {TEAM_CONFIG.name}
            </h1>
            <p className="text-xs text-slate-400">
              {TEAM_CONFIG.subtitle} · Invite-Only Access
            </p>
          </div>
        </div>

        {!isSupabaseConfigured && (
          <div className="mb-5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-200">
            <div className="mb-1 flex items-center gap-2 font-semibold">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              Supabase not configured yet
            </div>
            <p className="leading-relaxed text-amber-100/90">
              Copy <code className="rounded bg-black/30 px-1">.env.example</code> to{' '}
              <code className="rounded bg-black/30 px-1">.env</code> and set{' '}
              <code className="rounded bg-black/30 px-1">VITE_SUPABASE_URL</code> and{' '}
              <code className="rounded bg-black/30 px-1">VITE_SUPABASE_ANON_KEY</code>.
            </p>
          </div>
        )}

        <div className="mb-5 grid grid-cols-3 gap-1 rounded-lg border border-slate-800 bg-[#070B12] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('password');
              setError(null);
              setMessage(null);
            }}
            className={`rounded-md py-1.5 text-xs font-medium transition ${
              mode === 'password'
                ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('activate');
              setError(null);
              setMessage(null);
            }}
            className={`rounded-md py-1.5 text-xs font-medium transition ${
              mode === 'activate'
                ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Activate Invite
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('magic');
              setError(null);
              setMessage(null);
            }}
            className={`rounded-md py-1.5 text-xs font-medium transition ${
              mode === 'magic'
                ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Magic Link
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'activate' && (
            <div>
              <label htmlFor="login-name" className="mb-1.5 block text-xs font-medium text-slate-300">
                Your Name
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
                <input
                  id="login-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Srikaanth"
                  className="w-full rounded-lg border border-slate-700 bg-[#070B12] py-2 pr-3 pl-9 text-sm text-slate-100 placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>
          )}
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-slate-300">
              Invited Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="engineer@fearrobot.org"
                className="w-full rounded-lg border border-slate-700 bg-[#070B12] py-2 pr-3 pl-9 text-sm text-slate-100 placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          {(mode === 'password' || mode === 'activate') && (
            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                {mode === 'activate' ? 'Choose Your Password (min 8 chars)' : 'Password'}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-lg border border-slate-700 bg-[#070B12] py-2 pr-3 pl-9 text-sm text-slate-100 placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
            >
              {error}
            </div>
          )}

          {message && (
            <div
              role="status"
              className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200"
            >
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !isSupabaseConfigured}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {mode === 'magic' && <Sparkles className="h-4 w-4" />}
            {mode === 'activate' && <UserCheck className="h-4 w-4" />}
            {submitting
              ? 'Authenticating...'
              : mode === 'password'
                ? 'Sign In to Mission Control'
                : mode === 'activate'
                  ? 'Activate Invited Account'
                  : 'Send Magic Link'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-slate-500">
          <div className="h-px flex-1 bg-slate-800" />
          <span>or</span>
          <div className="h-px flex-1 bg-slate-800" />
        </div>

        <button
          type="button"
          onClick={() => void handleGoogleSignIn()}
          disabled={submitting || !isSupabaseConfigured}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#070B12] px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-cyan-500/40 hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Continue with Google
        </button>

        <p className="mt-5 text-center text-[11px] leading-relaxed text-slate-500">
          Public registration is disabled. Only invited {TEAM_CONFIG.name} members can access team
          data.
        </p>
      </div>
    </div>
  );
}
