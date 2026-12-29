import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  BookOpen,
  Bug,
  FileText,
  FlaskConical,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Menu,
  MessageSquare,
  Rocket,
  Search,
  User,
  Users,
  X,
} from 'lucide-react';
import { HelpRequestsProvider } from '../../features/help/HelpRequestsContext';
import {
  PendingHelpHeaderButton,
  PendingHelpPopup,
} from '../../features/help/PendingHelpPopup';
import { DISCIPLINES, TEAM_CONFIG, getDisciplineMeta } from '../../lib/constants';
import type { Profile } from '../../lib/database.types';
import { CommandPalette } from '../command/CommandPalette';
import { FearRobotLogo } from '../ui/FearRobotLogo';
import { MissionControlBackground } from './MissionControlBackground';

interface MissionControlShellProps {
  profile: Profile;
  members: Profile[];
  onSignOut: () => Promise<void>;
  children: ReactNode;
}

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, ready: true },
  { to: '/roadmap', label: 'Roadmap', icon: Rocket, ready: true },
  { to: '/team', label: 'Team Roster', icon: Users, ready: true },
  { to: '/profile', label: 'My Profile', icon: User, ready: true },
  { to: '/chat', label: 'Comms', icon: MessageSquare, ready: true },
  { to: '/simulations', label: 'Simulations', icon: FlaskConical, ready: true },
  { to: '/vault', label: 'Obsidian Vault', icon: FileText, ready: true },
  { to: '/debug', label: 'Debug Board', icon: Bug, ready: true },
  { to: '/research', label: 'Research', icon: BookOpen, ready: true },
  { to: '/ideas', label: 'Ideas Hub', icon: Lightbulb, ready: true },
];

const DISCIPLINE_BG: Record<string, string> = {
  chemical: 'bg-chemical.jpg',
  mechanical: 'bg-mechanical.jpg',
  aerospace: 'bg-aerospace.jpg',
  robotics: 'bg-robotics.jpg',
  ai: 'bg-ai.jpg',
  control_systems: 'bg-control-systems.jpg',
};

export function MissionControlShell({
  profile,
  members,
  onSignOut,
  children,
}: MissionControlShellProps) {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  const disciplineMatch = location.pathname.match(/^\/disciplines\/([^/]+)/);
  const bgImageName =
    (disciplineMatch && DISCIPLINE_BG[disciplineMatch[1]]) || 'bg-mission-control.jpg';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const discipline = getDisciplineMeta(profile.discipline);

  const navContent = (
    <nav className="flex flex-1 flex-col gap-1 px-3 py-4" aria-label="Main navigation">
      <div className="mb-2 px-2 font-mono text-[10px] uppercase tracking-widest text-slate-500">
        Modules
      </div>
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={() => setMobileMenuOpen(false)}
          className={({ isActive }) =>
            `flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
              isActive
                ? 'bg-cyan-500/15 text-cyan-200 ring-1 ring-cyan-500/35'
                : 'text-slate-300 hover:bg-slate-800/70 hover:text-slate-100'
            }`
          }
        >
          <span className="flex items-center gap-2.5">
            <Icon className="h-4 w-4 shrink-0" />
            <span>{label}</span>
          </span>
        </NavLink>
      ))}

      <div className="mt-4 mb-1.5 px-2 font-mono text-[10px] uppercase tracking-widest text-slate-500">
        Discipline Labs
      </div>
      {DISCIPLINES.map((d) => (
        <NavLink
          key={d.id}
          to={`/disciplines/${d.id}`}
          onClick={() => setMobileMenuOpen(false)}
          className={({ isActive }) =>
            `flex items-center justify-between rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              isActive
                ? 'bg-cyan-500/15 text-cyan-200 ring-1 ring-cyan-500/35'
                : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
            }`
          }
        >
          <span className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${d.dotClass}`} />
            <span>{d.label}</span>
          </span>
          <span className="font-mono text-[9px] text-slate-500">{d.shortLabel}</span>
        </NavLink>
      ))}
    </nav>
  );

  return (
    <HelpRequestsProvider currentUser={profile}>
      <div className="mc-grid-bg flex min-h-screen flex-col md:flex-row">
      <MissionControlBackground imageName={bgImageName} />
      {/* Desktop Sidebar */}
      <aside className="relative z-10 hidden w-64 shrink-0 flex-col border-r border-slate-800/80 bg-[#080E1B]/80 backdrop-blur-xl md:flex">
        <div className="flex items-center gap-3 border-b border-slate-800/80 px-4 py-4">
          <div className="mc-glow-cyan flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/40 bg-cyan-500/10">
            <FearRobotLogo className="h-7 w-7" />
          </div>
          <div className="min-w-0">
            <div className="truncate font-mono text-sm font-semibold tracking-wider text-slate-100">
              {TEAM_CONFIG.name}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span>{TEAM_CONFIG.subtitle}</span>
            </div>
          </div>
        </div>

        {navContent}

        <div className="border-t border-slate-800/80 p-3">
          <div className="mb-2 rounded-lg border border-slate-800 bg-[#0D131F] p-2.5">
            <div className="truncate text-sm font-medium text-slate-100">{profile.display_name}</div>
            <div className="mt-1 flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] ${discipline.badgeClass}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${discipline.dotClass}`} />
                {discipline.shortLabel}
              </span>
              {profile.role === 'admin' && (
                <span className="rounded border border-amber-500/30 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                  ADMIN
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-800 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-black/70 backdrop-blur-sm md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="flex w-72 flex-col border-r border-slate-800 bg-[#0A0F1A]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-4">
              <span className="font-mono text-sm font-semibold tracking-wider text-cyan-300">
                {TEAM_CONFIG.name}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded p-1 text-slate-400 hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {navContent}
            <div className="border-t border-slate-800 p-3">
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-800 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-rose-500/10 hover:text-rose-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Column */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-800/80 bg-[#070B12]/90 px-4 py-3 backdrop-blur-md">
          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="font-mono text-xs font-semibold tracking-wider text-cyan-300">
              {TEAM_CONFIG.name}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="flex w-full max-w-md items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0D131F] px-3 py-1.5 text-sm text-slate-400 transition hover:border-cyan-500/40 hover:text-slate-200"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="h-4 w-4 text-cyan-400" />
              <span className="truncate">Search modules or teammates...</span>
            </span>
            <kbd className="hidden rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 sm:inline">
              Ctrl+K
            </kbd>
          </button>

          <div className="flex items-center gap-2 font-mono text-[11px] text-slate-400 sm:gap-3">
            <PendingHelpHeaderButton />
            <span className="hidden items-center gap-1.5 rounded-full border border-cyan-500/25 bg-cyan-500/10 px-2.5 py-0.5 text-cyan-300 sm:inline-flex">
              CREW {members.filter((m) => m.status === 'active').length}/{TEAM_CONFIG.targetSize}
            </span>
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-emerald-300 sm:inline-flex">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              RLS LIVE
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1680px] flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        members={members}
      />
      <PendingHelpPopup currentUser={profile} members={members} />
      </div>
    </HelpRequestsProvider>
  );
}
