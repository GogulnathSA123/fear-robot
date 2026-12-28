import { LogOut, ShieldX } from 'lucide-react';
import { TEAM_CONFIG } from '../../lib/constants';
import type { Profile } from '../../lib/database.types';

interface AccessBlockedViewProps {
  email: string;
  status: Profile['status'] | 'missing';
  onSignOut: () => Promise<void>;
}

export function AccessBlockedView({ email, status, onSignOut }: AccessBlockedViewProps) {
  return (
    <div className="mc-grid-bg flex min-h-screen items-center justify-center px-4">
      <div className="mc-panel-elevated w-full max-w-md rounded-2xl p-6 text-center sm:p-8">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-400">
          <ShieldX className="h-6 w-6" />
        </div>
        <h1 className="font-mono text-lg font-semibold text-slate-100">Access Restricted</h1>
        <p className="mt-2 text-sm text-slate-300">
          Signed in as <span className="font-mono text-cyan-300">{email}</span>, but this account is{' '}
          <span className="font-mono text-amber-300">{status}</span>.
        </p>
        <p className="mt-3 text-xs leading-relaxed text-slate-400">
          {TEAM_CONFIG.name} is invite-only and enforced by PostgreSQL Row Level Security. Ask a
          team admin to add your email to the invite list or activate your profile.
        </p>
        <button
          type="button"
          onClick={() => void onSignOut()}
          className="mt-6 inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 hover:border-rose-500/40 hover:bg-rose-500/10"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );
}
