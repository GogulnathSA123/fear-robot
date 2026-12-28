import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CsvPlotViewer, parseCsvNumeric } from '../features/simulations/CsvPlotViewer';
import { formatFearRobotDriveFilename } from '../features/simulations/drivePicker';
import { SimulationsPage } from '../features/simulations/SimulationsPage';
import type { Profile, SimulationRun } from '../lib/database.types';

const members: Profile[] = [
  {
    id: 'u-1',
    email: 'ada@fearrobot.org',
    display_name: 'Ada Chen',
    avatar_path: null,
    discipline: 'robotics',
    skills: ['MuJoCo'],
    bio: '',
    timezone: 'UTC',
    role: 'admin',
    status: 'active',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

const sampleRuns: SimulationRun[] = [
  {
    id: 'sim-1',
    title: 'Quadruped MPC Baseline',
    description: 'Baseline trot gait with dt=0.002.',
    discipline: 'robotics',
    solver: 'MuJoCo',
    status: 'completed',
    git_commit: 'a1b2c3d4',
    parameters: { dt: 0.002, kp: 40 },
    metrics: { success_rate: 0.85, energy_j: 120 },
    files: [],
    drive_links: [
      {
        id: 'd-1',
        name: 'Full Mujoco Rollouts (2.1 GB)',
        url: 'https://drive.google.com/file/d/abc123/view',
      },
    ],
    tags: ['mujoco', 'mpc'],
    author_id: 'u-1',
    created_at: '2026-12-28T15:00:00Z',
    updated_at: '2026-12-28T15:00:00Z',
  },
  {
    id: 'sim-2',
    title: 'Quadruped MPC Tuned Kp=60',
    description: 'Higher stiffness for terrain recovery.',
    discipline: 'control_systems',
    solver: 'MuJoCo',
    status: 'completed',
    git_commit: 'e5f6a7b8',
    parameters: { dt: 0.002, kp: 60 },
    metrics: { success_rate: 0.94, energy_j: 112 },
    files: [],
    drive_links: [],
    tags: ['mpc', 'tuned'],
    author_id: 'u-1',
    created_at: '2026-12-28T16:00:00Z',
    updated_at: '2026-12-28T16:00:00Z',
  },
];

describe('Phase 3 — Simulation Results & Google Drive', () => {
  it('parses numeric CSV telemetry and renders an interactive SVG chart', () => {
    const csv = 'time,torque,temp\n0.0,1.5,30\n0.1,2.5,31\n0.2,3.5,32';
    const parsed = parseCsvNumeric(csv);
    expect(parsed.headers).toEqual(['time', 'torque', 'temp']);
    expect(parsed.rows).toHaveLength(3);

    render(<CsvPlotViewer title="actuator_log.csv" csvText={csv} />);
    expect(screen.getByRole('img', { name: /line chart of torque vs time/i })).toBeInTheDocument();
    expect(screen.getByText('n = 3')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Y axis column'), { target: { value: 'temp' } });
    expect(screen.getByRole('img', { name: /line chart of temp vs time/i })).toBeInTheDocument();
  });

  it('filters runs, displays Google Drive links, and compares selected runs side-by-side', () => {
    render(
      <SimulationsPage currentUser={members[0]} members={members} initialRuns={sampleRuns} />
    );

    // Shows Google Drive link on selected baseline run
    expect(screen.getByText('Full Mujoco Rollouts (2.1 GB)')).toBeInTheDocument();

    // Select both runs for side-by-side comparison
    fireEvent.click(screen.getByLabelText('Select Quadruped MPC Baseline for comparison'));
    fireEvent.click(screen.getByLabelText('Select Quadruped MPC Tuned Kp=60 for comparison'));

    const compareBtn = screen.getByRole('button', { name: /compare \(2\)/i });
    fireEvent.click(compareBtn);

    expect(screen.getByRole('dialog', { name: /compare simulation runs/i })).toBeInTheDocument();
    expect(screen.getByText('DIFF')).toBeInTheDocument();
    expect(screen.getByText('+0.09')).toBeInTheDocument();
    expect(screen.getByText('-8')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Close comparison'));

    // Filter by discipline
    fireEvent.change(screen.getByLabelText('Filter by discipline'), {
      target: { value: 'control_systems' },
    });
    expect(screen.getByText('Quadruped MPC Tuned Kp=60')).toBeInTheDocument();
  });

  it('prefixes uploaded simulation videos with FEAR Robot name for Google Drive', () => {
    expect(formatFearRobotDriveFilename('Quadruped Gait #14', 'rollout.mp4')).toBe(
      'FEAR Robot - Quadruped Gait #14 - rollout.mp4'
    );
    expect(formatFearRobotDriveFilename('Test', 'FEAR Robot - existing.mp4')).toBe(
      'FEAR Robot - existing.mp4'
    );
  });
});
