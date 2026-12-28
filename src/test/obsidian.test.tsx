import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { VaultPage } from '../features/vault/VaultPage';
import {
  buildObsidianUri,
  extractWikiLinks,
  noteToObsidianMarkdown,
  parseObsidianMarkdown,
  simulationToObsidianNote,
} from '../features/vault/obsidianUtils';
import type { Profile, SimulationRun, VaultNote } from '../lib/database.types';

const currentUser: Profile = {
  id: 'u-1',
  email: 'ada@fearrobot.org',
  display_name: 'Ada Chen',
  avatar_path: null,
  discipline: 'robotics',
  skills: ['ROS 2'],
  bio: '',
  timezone: 'UTC',
  role: 'admin',
  status: 'active',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const sampleNotes: VaultNote[] = [
  {
    id: 'n-1',
    slug: 'quadruped-architecture',
    title: 'Quadruped Architecture',
    folder: 'Robotics',
    content: '# Quadruped Architecture\n\nSee [[Actuator Specs]] for torque limits and $\\tau = I\\alpha$.',
    tags: ['robotics', 'architecture'],
    discipline: 'robotics',
    linked_simulation_id: null,
    author_id: 'u-1',
    updated_by: 'u-1',
    created_at: '2026-12-28T15:00:00Z',
    updated_at: '2026-12-28T15:00:00Z',
  },
  {
    id: 'n-2',
    slug: 'actuator-specs',
    title: 'Actuator Specs',
    folder: 'Hardware',
    content: '# Actuator Specs\n\nPeak torque: **48 Nm**.',
    tags: ['hardware'],
    discipline: 'mechanical',
    linked_simulation_id: null,
    author_id: 'u-1',
    updated_by: 'u-1',
    created_at: '2026-12-28T15:30:00Z',
    updated_at: '2026-12-28T15:30:00Z',
  },
];

describe('Obsidian Vault Integration', () => {
  it('round-trips YAML frontmatter, extracts wikilinks, and builds obsidian:// URIs', () => {
    const md = noteToObsidianMarkdown(sampleNotes[0]);
    expect(md).toContain('title: "Quadruped Architecture"');
    expect(md).toContain('tags: ["robotics", "architecture"]');

    const parsed = parseObsidianMarkdown('quadruped-architecture.md', md);
    expect(parsed.title).toBe('Quadruped Architecture');
    expect(parsed.folder).toBe('Robotics');
    expect(parsed.tags).toEqual(['robotics', 'architecture']);
    expect(parsed.discipline).toBe('robotics');

    expect(extractWikiLinks('Links to [[Actuator Specs]] and [[MPC|Controller]]')).toEqual([
      'Actuator Specs',
      'MPC',
    ]);

    const uri = buildObsidianUri('Robotics/Quadruped Architecture', md, 'FEAR-ROBOT');
    expect(uri.startsWith('obsidian://new?')).toBe(true);
    expect(uri).toContain('vault=FEAR-ROBOT');
  });

  it('converts a SimulationRun into structured Obsidian Markdown', () => {
    const sim: SimulationRun = {
      id: 'sim-1',
      title: 'CFD Wing Sweep',
      description: 'Steady-state RANS run.',
      discipline: 'aerospace',
      solver: 'OpenFOAM',
      status: 'completed',
      git_commit: 'deadbeef',
      parameters: { aoa_deg: 6 },
      metrics: { cl: 0.84, cd: 0.042 },
      files: [],
      drive_links: [{ id: 'd1', name: 'Mesh Archive', url: 'https://drive.google.com/file/d/1' }],
      tags: ['cfd'],
      author_id: 'u-1',
      created_at: '2026-12-28T16:00:00Z',
      updated_at: '2026-12-28T16:00:00Z',
    };

    const note = simulationToObsidianNote(sim);
    expect(note.folder).toBe('Simulations');
    expect(note.content).toContain('| `aoa_deg` | `6` |');
    expect(note.content).toContain('| `cl` | **0.84** |');
    expect(note.content).toContain('[Mesh Archive](https://drive.google.com/file/d/1)');
  });

  it('navigates [[wikilinks]] and displays automatic Backlinks in VaultPage', () => {
    render(<VaultPage currentUser={currentUser} initialNotes={sampleNotes} />);

    // Click [[Actuator Specs]] wikilink inside preview
    fireEvent.click(screen.getByRole('button', { name: 'Actuator Specs' }));

    // Should now display Actuator Specs content and show Quadruped Architecture as a backlink
    expect(screen.getByText('48 Nm')).toBeInTheDocument();
    expect(screen.getByText('Backlinks (1):')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '[[Quadruped Architecture]]' })).toBeInTheDocument();
  });
});
