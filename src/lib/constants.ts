export const TEAM_CONFIG = {
  name: 'FEAR Robot',
  subtitle: 'Mission Control Hub',
  targetSize: 11,
} as const;

export type DisciplineId =
  | 'chemical'
  | 'mechanical'
  | 'aerospace'
  | 'robotics'
  | 'ai'
  | 'control_systems';

export interface DisciplineMeta {
  id: DisciplineId;
  label: string;
  shortLabel: string;
  badgeClass: string;
  dotClass: string;
}

export const DISCIPLINES: DisciplineMeta[] = [
  {
    id: 'chemical',
    label: 'Chemical',
    shortLabel: 'CHEM',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    dotClass: 'bg-emerald-400',
  },
  {
    id: 'mechanical',
    label: 'Mechanical',
    shortLabel: 'MECH',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    dotClass: 'bg-amber-400',
  },
  {
    id: 'aerospace',
    label: 'Aerospace',
    shortLabel: 'AERO',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    dotClass: 'bg-sky-400',
  },
  {
    id: 'robotics',
    label: 'Robotics',
    shortLabel: 'ROBO',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    dotClass: 'bg-cyan-400',
  },
  {
    id: 'ai',
    label: 'AI',
    shortLabel: 'AI',
    badgeClass: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    dotClass: 'bg-violet-400',
  },
  {
    id: 'control_systems',
    label: 'Control Systems',
    shortLabel: 'CTRL',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    dotClass: 'bg-rose-400',
  },
];

export function getDisciplineMeta(id: string): DisciplineMeta {
  return (
    DISCIPLINES.find((d) => d.id === id) ?? {
      id: 'robotics',
      label: id,
      shortLabel: id.slice(0, 4).toUpperCase(),
      badgeClass: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
      dotClass: 'bg-slate-400',
    }
  );
}
