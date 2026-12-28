import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { CommandPalette } from '../components/command/CommandPalette';
import { AccessBlockedView } from '../features/auth/AccessBlockedView';
import { LoginPage } from '../features/auth/LoginPage';
import { DirectoryPage } from '../features/profiles/DirectoryPage';
import { DISCIPLINES } from '../lib/constants';
import type { Profile } from '../lib/database.types';

const mockMembers: Profile[] = [
  {
    id: 'u-1',
    email: 'ada@fearrobot.org',
    display_name: 'Ada Chen',
    avatar_path: null,
    discipline: 'robotics',
    skills: ['ROS 2', 'MuJoCo', 'C++'],
    bio: 'Whole-body manipulation and sim-to-real.',
    timezone: 'UTC+1',
    role: 'admin',
    status: 'active',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'u-2',
    email: 'omar@fearrobot.org',
    display_name: 'Omar Patel',
    avatar_path: null,
    discipline: 'aerospace',
    skills: ['OpenFOAM', 'CFD', 'ANSYS'],
    bio: 'Aerodynamics and thermal analysis.',
    timezone: 'UTC',
    role: 'member',
    status: 'active',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'u-3',
    email: 'lena@fearrobot.org',
    display_name: 'Lena Novak',
    avatar_path: null,
    discipline: 'control_systems',
    skills: ['MPC', 'MATLAB', 'Kalman Filter'],
    bio: 'Nonlinear flight and balance controllers.',
    timezone: 'UTC+2',
    role: 'member',
    status: 'active',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

describe('Phase 1 — Invite-Only Auth & FEAR ROBOT Profiles', () => {
  it('renders invite-only LoginPage without public signup', () => {
    render(<LoginPage />);
    expect(screen.getByText('FEAR Robot')).toBeInTheDocument();
    expect(screen.getByText(/Invite-Only Access/i)).toBeInTheDocument();
    expect(screen.getByText(/Public registration is disabled/i)).toBeInTheDocument();
    expect(screen.queryByText(/Sign Up/i)).not.toBeInTheDocument();
  });

  it('blocks non-active accounts in AccessBlockedView', () => {
    const onSignOut = vi.fn().mockResolvedValue(undefined);
    render(<AccessBlockedView email="outsider@example.com" status="pending" onSignOut={onSignOut} />);
    expect(screen.getByText('Access Restricted')).toBeInTheDocument();
    expect(screen.getByText('outsider@example.com')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Sign Out/i }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it('renders all 6 FEAR ROBOT disciplines and filters members by discipline and skill', () => {
    render(
      <MemoryRouter>
        <DirectoryPage
          currentUser={mockMembers[1]}
          members={mockMembers}
          onRefreshMembers={vi.fn().mockResolvedValue(undefined)}
        />
      </MemoryRouter>
    );

    expect(screen.getByText(/3 \/ 11 active members across 6 disciplines/i)).toBeInTheDocument();
    for (const d of DISCIPLINES) {
      expect(screen.getAllByRole('button', { name: new RegExp(d.label, 'i') }).length).toBeGreaterThan(0);
    }

    // Non-admin should NOT see Admin Invite Allowlist
    expect(screen.queryByText(/Admin: Invite Allowlist/i)).not.toBeInTheDocument();

    // Filter by Aerospace
    fireEvent.click(screen.getAllByRole('button', { name: /Aerospace/i })[0]);
    expect(screen.getByText('Omar Patel')).toBeInTheDocument();
    expect(screen.queryByText('Ada Chen')).not.toBeInTheDocument();

    // Reset to All and search by skill "MPC"
    fireEvent.click(screen.getByRole('button', { name: /All \(3\)/i }));
    fireEvent.change(screen.getByPlaceholderText(/Filter by name, skill/i), {
      target: { value: 'MPC' },
    });
    expect(screen.getByText('Lena Novak')).toBeInTheDocument();
    expect(screen.queryByText('Omar Patel')).not.toBeInTheDocument();
  });

  it('shows Admin Invite Allowlist only to admin users', () => {
    render(
      <MemoryRouter>
        <DirectoryPage
          currentUser={mockMembers[0]}
          members={mockMembers}
          onRefreshMembers={vi.fn().mockResolvedValue(undefined)}
        />
      </MemoryRouter>
    );
    expect(screen.getByText(/Admin: Invite Allowlist/i)).toBeInTheDocument();
  });

  it('filters commands and team members in Ctrl+K CommandPalette', () => {
    const onClose = vi.fn();
    render(
      <MemoryRouter>
        <CommandPalette open={true} onClose={onClose} members={mockMembers} />
      </MemoryRouter>
    );
    const input = screen.getByPlaceholderText(/Jump to module, discipline, or teammate/i);
    fireEvent.change(input, { target: { value: 'OpenFOAM' } });
    expect(screen.getByText('Omar Patel')).toBeInTheDocument();

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
