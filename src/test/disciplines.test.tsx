import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { DisciplineLabPage } from '../features/disciplines/DisciplineLabPage';
import type { Profile } from '../lib/database.types';

const members: Profile[] = [
  {
    id: 'u-1',
    email: 'omar@fearrobot.org',
    display_name: 'Omar Patel',
    avatar_path: null,
    discipline: 'aerospace',
    skills: ['OpenFOAM', 'CFD'],
    bio: '',
    timezone: 'UTC',
    role: 'member',
    status: 'active',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

describe('Dedicated Discipline Lab Views', () => {
  it('renders the Chemical reaction kinetics visualizer on /disciplines/chemical', () => {
    render(
      <MemoryRouter initialEntries={['/disciplines/chemical']}>
        <Routes>
          <Route
            path="/disciplines/:disciplineId"
            element={
              <DisciplineLabPage members={members} initialSimulations={[]} initialNotes={[]} />
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Chemical Lab')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /chemical reaction kinetics visualizer/i })
    ).toBeInTheDocument();
  });

  it('renders the Aerospace CFD mesh visualizer and aerospace crew on /disciplines/aerospace', () => {
    render(
      <MemoryRouter initialEntries={['/disciplines/aerospace']}>
        <Routes>
          <Route
            path="/disciplines/:disciplineId"
            element={
              <DisciplineLabPage members={members} initialSimulations={[]} initialNotes={[]} />
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Aerospace Lab')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /aerospace cfd airfoil and mesh visualizer/i })
    ).toBeInTheDocument();
    expect(screen.getByText('Omar Patel')).toBeInTheDocument();
  });

  it('renders the Robotics 2-DOF kinematics visualizer on /disciplines/robotics', () => {
    render(
      <MemoryRouter initialEntries={['/disciplines/robotics']}>
        <Routes>
          <Route
            path="/disciplines/:disciplineId"
            element={
              <DisciplineLabPage members={members} initialSimulations={[]} initialNotes={[]} />
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Robotics Lab')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /robotics 2-dof forward kinematics visualizer/i })
    ).toBeInTheDocument();
  });
});
