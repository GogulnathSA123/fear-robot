import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { RoadmapPage } from '../features/roadmap/RoadmapPage';
import type { Profile, RoadmapStage } from '../lib/database.types';

const user: Profile = {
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

const sampleStages: RoadmapStage[] = [
  {
    id: 'st-1',
    stage_order: 1,
    phase: 'Discovery & Design',
    title: 'Project Thinking & Problem Framing',
    short_label: 'Ideation',
    description: 'Define mission goals and core requirements.',
    status: 'completed',
    disciplines: ['robotics', 'ai'],
    deliverables: [{ id: 'd1', title: 'Scope locked', done: true }],
    notes: '',
    target_date: null,
    updated_by: null,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'st-2',
    stage_order: 2,
    phase: 'Discovery & Design',
    title: 'Research & Feasibility Study',
    short_label: 'Research',
    description: 'Literature survey and trade-offs.',
    status: 'in_progress',
    disciplines: ['ai', 'chemical'],
    deliverables: [{ id: 'd2', title: 'Benchmarks compiled', done: false }],
    notes: '',
    target_date: null,
    updated_by: null,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'st-3',
    stage_order: 3,
    phase: 'Manufacture & Launch',
    title: 'Pilot Manufacturing & QA Assembly',
    short_label: 'Manufacturing',
    description: 'Pilot batch fabrication and calibration.',
    status: 'upcoming',
    disciplines: ['mechanical', 'robotics'],
    deliverables: [],
    notes: '',
    target_date: null,
    updated_by: null,
    created_at: '',
    updated_at: '',
  },
];

describe('Product & Manufacturing Connect-the-Dots Roadmap', () => {
  it('renders the interactive SVG roadmap, connects the next dot on completion, and adds deliverables', async () => {
    render(
      <MemoryRouter>
        <RoadmapPage currentUser={user} initialStages={sampleStages} />
      </MemoryRouter>
    );

    expect(
      screen.getByRole('img', { name: /product and manufacturing connect-the-dots roadmap/i })
    ).toBeInTheDocument();
    expect(screen.getByText('1/3')).toBeInTheDocument();

    // Complete stage 2 -> connects dot 2 to dot 3 (Manufacturing) and advances selection
    fireEvent.click(screen.getByRole('button', { name: /Complete & Connect Next/i }));
    expect(await screen.findByText('2/3')).toBeInTheDocument();
    expect(await screen.findByText('Pilot Manufacturing & QA Assembly')).toBeInTheDocument();

    // Add a manufacturing deliverable
    fireEvent.change(screen.getByPlaceholderText(/Add deliverable/i), {
      target: { value: 'Verify CNC aluminum chassis tolerances' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Add$/i }));
    expect(
      await screen.findByText('Verify CNC aluminum chassis tolerances')
    ).toBeInTheDocument();
  });
});
