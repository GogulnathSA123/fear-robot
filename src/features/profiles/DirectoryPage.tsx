import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, Clock, Copy, Mail, Plus, Search, ShieldCheck, Trash2, UserCheck, Users } from 'lucide-react';
import { TeamTelemetryViz } from '../../components/ui/TeamTelemetryViz';
import {
  DISCIPLINES,
  TEAM_CONFIG,
  getDisciplineMeta,
  type DisciplineId,
} from '../../lib/constants';
import type { Profile, TeamInvite } from '../../lib/database.types';
import { supabase } from '../../lib/supabase';

interface DirectoryPageProps {
  currentUser: Profile;
  members: Profile[];
  onRefreshMembers: () => Promise<void>;
}

export function DirectoryPage({
  currentUser,
  members,
  onRefreshMembers,
}: DirectoryPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedDiscipline, setSelectedDiscipline] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [invites, setInvites] = useState<TeamInvite[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteDiscipline, setInviteDiscipline] = useState<DisciplineId>('robotics');
  const [inviteRole, setInviteRole] = useState<'member' | 'admin'>('member');
  const [inviteNotice, setInviteNotice] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);

  const handleCopyInvite = async (email: string) => {
    const appUrl = window.location.origin + window.location.pathname;
    const text = `You're invited to FEAR Robot! Open ${appUrl} -> click "Activate Invite" -> enter your name, email (${email}), and choose your own password.`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedEmail(email);
      setTimeout(() => setCopiedEmail(null), 2000);
    } catch {
      setInviteNotice(text);
    }
  };

  const highlightedId = searchParams.get('member');

  useEffect(() => {
    if (currentUser.role !== 'admin') return;
    void supabase
      .from('team_invites')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        if (data) setInvites(data as TeamInvite[]);
      });
  }, [currentUser.role]);

  const activeMembers = useMemo(
    () => members.filter((m) => m.status === 'active'),
    [members]
  );

  const pendingMembers = useMemo(
    () => members.filter((m) => m.status === 'pending'),
    [members]
  );

  const filteredMembers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeMembers.filter((m) => {
      if (selectedDiscipline !== 'all' && m.discipline !== selectedDiscipline) {
        return false;
      }
      if (!q) return true;
      const disc = getDisciplineMeta(m.discipline).label.toLowerCase();
      return (
        m.display_name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        disc.includes(q) ||
        m.bio.toLowerCase().includes(q) ||
        m.skills.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [activeMembers, query, selectedDiscipline]);

  const handleAddInvite = async (e: FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    setInviteNotice(null);
    const normalized = inviteEmail.trim().toLowerCase();
    if (!normalized) return;

    const { data, error } = await supabase
      .from('team_invites')
      .upsert({
        email: normalized,
        discipline: inviteDiscipline,
        role: inviteRole,
        invited_by: currentUser.id,
      })
      .select()
      .single();

    if (error) {
      setInviteError(error.message);
      return;
    }
    setInvites((prev) => [
      data as TeamInvite,
      ...prev.filter((i) => i.email !== normalized),
    ]);
    setInviteEmail('');
    setInviteNotice(
      `Authorized ${normalized}! Click "Copy Invite" below and send it to them — they can activate with their own password immediately.`
    );
  };

  const handleRemoveInvite = async (email: string) => {
    const { error } = await supabase.from('team_invites').delete().eq('email', email);
    if (!error) {
      setInvites((prev) => prev.filter((i) => i.email !== email));
    }
  };

  const handleApproveMember = async (memberId: string) => {
    const { error } = await supabase
      .from('profiles')
      .update({ status: 'active' })
      .eq('id', memberId);
    if (!error) {
      await onRefreshMembers();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Telemetry Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="font-mono text-xs uppercase tracking-widest text-cyan-400">
            Personnel Roster
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-100">
            {TEAM_CONFIG.name} Team Directory
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {activeMembers.length} / {TEAM_CONFIG.targetSize} active members across{' '}
            {DISCIPLINES.length} disciplines
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (highlightedId) setSearchParams({});
            }}
            placeholder="Filter by name, skill, discipline..."
            className="w-full rounded-lg border border-slate-700 bg-[#0D131F] py-2 pr-3 pl-9 text-sm text-slate-100 placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Interactive Telemetry Visualization */}
      <TeamTelemetryViz
        activeMembers={activeMembers}
        selectedDiscipline={selectedDiscipline}
        onSelectDiscipline={setSelectedDiscipline}
      />

      {/* Discipline Filter Pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSelectedDiscipline('all')}
          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
            selectedDiscipline === 'all'
              ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
              : 'border-slate-800 bg-[#0D131F] text-slate-400 hover:border-slate-700 hover:text-slate-200'
          }`}
        >
          All ({activeMembers.length})
        </button>
        {DISCIPLINES.map((disc) => {
          const count = activeMembers.filter((m) => m.discipline === disc.id).length;
          const active = selectedDiscipline === disc.id;
          return (
            <button
              key={disc.id}
              type="button"
              onClick={() => setSelectedDiscipline(disc.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? disc.badgeClass
                  : 'border-slate-800 bg-[#0D131F] text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${disc.dotClass}`} />
              <span>{disc.label}</span>
              <span className="font-mono text-[10px] opacity-75">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Member Cards */}
      {filteredMembers.length === 0 ? (
        <div className="mc-panel rounded-xl p-10 text-center">
          <Users className="mx-auto h-8 w-8 text-slate-600" />
          <p className="mt-3 text-sm text-slate-400">No active team members match this filter.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredMembers.map((member) => {
            const disc = getDisciplineMeta(member.discipline);
            const isHighlighted = highlightedId === member.id;
            const initials = member.display_name
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();

            return (
              <article
                key={member.id}
                className={`mc-panel mc-card-hover relative flex flex-col justify-between overflow-hidden rounded-xl p-5 transition ${
                  isHighlighted
                    ? 'border-cyan-400 ring-1 ring-cyan-400/40'
                    : 'hover:border-cyan-500/40'
                }`}
              >
                <div className={`absolute inset-x-0 top-0 h-0.5 opacity-75 ${disc.dotClass}`} />
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 font-mono text-sm font-semibold text-cyan-200">
                        {initials || 'FR'}
                      </div>
                      <div className="min-w-0">
                        <h2 className="truncate font-semibold text-slate-100">
                          {member.display_name}
                        </h2>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] ${disc.badgeClass}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${disc.dotClass}`} />
                            {disc.label}
                          </span>
                          {member.role === 'admin' && (
                            <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                              ADMIN
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {member.bio && (
                    <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-slate-300">
                      {member.bio}
                    </p>
                  )}

                  {member.skills.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {member.skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-md border border-slate-800 bg-[#070B12] px-2 py-0.5 font-mono text-[11px] text-slate-300"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3 text-[11px] text-slate-400">
                  <span className="flex items-center gap-1 truncate">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    <span className="truncate">{member.email}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1 font-mono">
                    <Clock className="h-3 w-3 text-slate-500" />
                    {member.timezone}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Admin Invite Allowlist & Pending Approvals */}
      {currentUser.role === 'admin' && (
        <section className="mc-panel rounded-xl p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-amber-400" />
            <h2 className="font-mono text-sm font-semibold uppercase tracking-wider text-slate-100">
              Admin: Invite Allowlist
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Pre-authorize FEAR Robot teammate emails here so their account activates automatically
            when invited via Supabase Auth or Google sign-in.
          </p>

          <form onSubmit={handleAddInvite} className="mt-4 grid gap-3 sm:grid-cols-12">
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="teammate@example.com"
              className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-cyan-400 focus:outline-none sm:col-span-5"
            />
            <select
              value={inviteDiscipline}
              onChange={(e) => setInviteDiscipline(e.target.value as DisciplineId)}
              className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none sm:col-span-3"
            >
              {DISCIPLINES.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as 'member' | 'admin')}
              className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none sm:col-span-2"
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 sm:col-span-2"
            >
              <Plus className="h-4 w-4" />
              Authorize
            </button>
          </form>

          {inviteError && (
            <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {inviteError}
            </div>
          )}
          {inviteNotice && (
            <div className="mt-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
              {inviteNotice}
            </div>
          )}

          {pendingMembers.length > 0 && (
            <div className="mt-5 border-t border-slate-800 pt-4">
              <h3 className="font-mono text-xs uppercase tracking-wider text-amber-300">
                Pending Accounts ({pendingMembers.length})
              </h3>
              <ul className="mt-2 space-y-2">
                {pendingMembers.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#070B12] px-3 py-2 text-xs"
                  >
                    <span>
                      <strong className="text-slate-100">{p.display_name}</strong>{' '}
                      <span className="text-slate-400">({p.email})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleApproveMember(p.id)}
                      className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-2.5 py-1 font-medium text-emerald-200 hover:bg-emerald-500/30"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      Approve
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {invites.length > 0 && (
            <div className="mt-5 border-t border-slate-800 pt-4">
              <h3 className="font-mono text-xs uppercase tracking-wider text-slate-400">
                Authorized Emails ({invites.length})
              </h3>
              <ul className="mt-2 divide-y divide-slate-800/80 rounded-lg border border-slate-800 bg-[#070B12]">
                {invites.map((inv) => (
                  <li
                    key={inv.email}
                    className="flex items-center justify-between px-3 py-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-slate-200">{inv.email}</span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                        {getDisciplineMeta(inv.discipline).label}
                      </span>
                      <span className="font-mono text-[10px] uppercase text-slate-400">
                        {inv.role}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleCopyInvite(inv.email)}
                        className="inline-flex items-center gap-1 rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/20"
                      >
                        {copiedEmail === inv.email ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-300" />
                            Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy Invite
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRemoveInvite(inv.email)}
                        aria-label={`Remove invite for ${inv.email}`}
                        className="rounded p-1 text-slate-500 hover:bg-rose-500/10 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
