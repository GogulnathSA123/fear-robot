import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bug,
  BookOpen,
  Cpu,
  FileText,
  FlaskConical,
  LayoutDashboard,
  Lightbulb,
  MessageSquare,
  Rocket,
  Search,
  User,
  Users,
  X,
} from 'lucide-react';
import type { Profile } from '../../lib/database.types';
import { DISCIPLINES, getDisciplineMeta } from '../../lib/constants';

export interface CommandItem {
  id: string;
  label: string;
  description: string;
  category: 'Navigation' | 'Team Members';
  to: string;
  keywords: string;
  badge?: string;
  icon: 'dashboard' | 'roadmap' | 'team' | 'profile' | 'chat' | 'sim' | 'vault' | 'debug' | 'research' | 'ideas' | 'member';
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  members?: Profile[];
}

const STATIC_COMMANDS: CommandItem[] = [
  {
    id: 'nav-team',
    label: 'Team Directory',
    description: 'Browse all FEAR Robot members, disciplines, and skills',
    category: 'Navigation',
    to: '/team',
    keywords: 'members profiles roster disciplines skills',
    icon: 'team',
  },
  {
    id: 'nav-profile',
    label: 'My Profile',
    description: 'Edit your discipline, skills, bio, and avatar',
    category: 'Navigation',
    to: '/profile',
    keywords: 'account settings bio avatar edit',
    icon: 'profile',
  },
  {
    id: 'nav-chat',
    label: 'Team Chat',
    description: 'Channels per discipline & project, DMs, threads, code & LaTeX',
    category: 'Navigation',
    to: '/chat',
    keywords: 'messages channels dm threads latex comms',
    icon: 'chat',
  },
  {
    id: 'nav-sims',
    label: 'Simulation Results',
    description: 'Plots, interactive CSV charts, videos, run comparisons & Drive files',
    category: 'Navigation',
    to: '/simulations',
    keywords: 'cfd fea mujoco openfoam runs compare drive',
    icon: 'sim',
  },
  {
    id: 'nav-vault',
    label: 'Obsidian Team Vault',
    description: 'Shared Markdown notes, [[wikilinks]], backlinks & Open in Obsidian',
    category: 'Navigation',
    to: '/vault',
    keywords: 'obsidian markdown notes vault wiki knowledge docs',
    icon: 'vault',
  },
  {
    id: 'nav-debug',
    label: 'Debug Board',
    description: 'Error logs, environments, solved fixes & GitHub Issues',
    category: 'Navigation',
    to: '/debug',
    keywords: 'bugs errors logs fixes issues',
    icon: 'debug',
  },
  {
    id: 'nav-research',
    label: 'Research Library',
    description: 'Search arXiv live, save papers & export to Obsidian Vault',
    category: 'Navigation',
    to: '/research',
    keywords: 'papers arxiv semantic scholar literature',
    icon: 'research',
  },
  {
    id: 'nav-ideas',
    label: 'Ideas & Research Ideas',
    description: 'Share team ideas, research hypotheses, upvote & discuss',
    category: 'Navigation',
    to: '/ideas',
    keywords: 'ideas brainstorm research proposals hypotheses innovation',
    icon: 'ideas',
  },
  {
    id: 'nav-dashboard',
    label: 'Mission Dashboard',
    description: 'Kanban tasks, milestones, KPIs & quick-launch meeting links',
    category: 'Navigation',
    to: '/dashboard',
    keywords: 'tasks milestones meetings overview',
    icon: 'dashboard',
  },
  {
    id: 'nav-roadmap',
    label: 'Product & Manufacturing Roadmap',
    description: 'Connect-the-dots visual roadmap from Ideation to Manufacturing & Launch',
    category: 'Navigation',
    to: '/roadmap',
    keywords: 'roadmap manufacturing stages dfm prototype launch timeline dots',
    icon: 'roadmap',
  },
];

function CommandIcon({ icon }: { icon: CommandItem['icon'] }) {
  const cls = 'h-4 w-4 shrink-0 text-cyan-400';
  switch (icon) {
    case 'dashboard':
      return <LayoutDashboard className={cls} />;
    case 'roadmap':
      return <Rocket className={cls} />;
    case 'team':
      return <Users className={cls} />;
    case 'profile':
      return <User className={cls} />;
    case 'chat':
      return <MessageSquare className={cls} />;
    case 'sim':
      return <FlaskConical className={cls} />;
    case 'vault':
      return <FileText className={cls} />;
    case 'debug':
      return <Bug className={cls} />;
    case 'research':
      return <BookOpen className={cls} />;
    case 'ideas':
      return <Lightbulb className={cls} />;
    case 'member':
      return <Cpu className={cls} />;
  }
}

export function CommandPalette({ open, onClose, members = [] }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const items = useMemo<CommandItem[]>(() => {
    const memberCommands: CommandItem[] = members
      .filter((m) => m.status === 'active')
      .map((m) => {
        const disc = getDisciplineMeta(m.discipline);
        return {
          id: `member-${m.id}`,
          label: m.display_name,
          description: `${disc.label} · ${m.skills.slice(0, 4).join(', ') || 'No skills listed'}`,
          category: 'Team Members',
          to: `/team?member=${m.id}`,
          keywords: `${m.display_name} ${m.email} ${disc.label} ${m.skills.join(' ')}`,
          badge: disc.shortLabel,
          icon: 'member',
        };
      });

    const labCommands: CommandItem[] = DISCIPLINES.map((d) => ({
      id: `lab-${d.id}`,
      label: `${d.label} Lab`,
      description: `Dedicated ${d.label} visualizer, crew, simulations & Obsidian notes`,
      category: 'Navigation',
      to: `/disciplines/${d.id}`,
      keywords: `${d.label} ${d.shortLabel} lab workbench discipline`,
      badge: d.shortLabel,
      icon: 'sim',
    }));

    const all = [...STATIC_COMMANDS, ...labCommands, ...memberCommands];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
    );
  }, [members, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!open) return null;

  const selectItem = (item: CommandItem) => {
    navigate(item.to);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[12vh] backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      onClick={onClose}
    >
      <div
        className="mc-panel-elevated w-full max-w-xl overflow-hidden rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-800 px-4 py-3">
          <Search className="h-4 w-4 text-cyan-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex((i) => Math.min(i + 1, Math.max(items.length - 1, 0)));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex((i) => Math.max(i - 1, 0));
              } else if (e.key === 'Enter' && items[selectedIndex]) {
                e.preventDefault();
                selectItem(items[selectedIndex]);
              }
            }}
            placeholder="Jump to module, discipline, or teammate..."
            className="w-full bg-transparent text-sm text-slate-100 placeholder-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-slate-400">
              No matching commands or team members.
            </p>
          ) : (
            <ul role="listbox" className="space-y-1">
              {items.map((item, idx) => {
                const active = idx === selectedIndex;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => selectItem(item)}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition ${
                        active
                          ? 'bg-cyan-500/15 text-slate-100 ring-1 ring-cyan-500/40'
                          : 'text-slate-300 hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <CommandIcon icon={item.icon} />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium">{item.label}</div>
                          <div className="truncate text-xs text-slate-400">{item.description}</div>
                        </div>
                      </div>
                      {item.badge && (
                        <span className="shrink-0 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 bg-[#0A0F1A] px-4 py-2 text-[11px] text-slate-500">
          <span>
            <kbd className="rounded border border-slate-700 px-1 py-0.5 font-mono">↑↓</kbd> navigate ·{' '}
            <kbd className="rounded border border-slate-700 px-1 py-0.5 font-mono">↵</kbd> open
          </span>
          <span>
            <kbd className="rounded border border-slate-700 px-1 py-0.5 font-mono">ESC</kbd> close
          </span>
        </div>
      </div>
    </div>
  );
}
