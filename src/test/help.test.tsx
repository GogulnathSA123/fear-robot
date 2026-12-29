import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { DisciplineHelpPanel } from '../features/help/DisciplineHelpPanel';
import { HelpRequestsProvider } from '../features/help/HelpRequestsContext';
import {
  PendingHelpHeaderButton,
  PendingHelpPopup,
} from '../features/help/PendingHelpPopup';
import type { Profile } from '../lib/database.types';

const user: Profile = {
  id: 'u-1',
  email: 'ada@fearrobot.org',
  display_name: 'Ada Chen',
  avatar_path: null,
  discipline: 'aerospace',
  skills: ['CFD'],
  bio: '',
  timezone: 'UTC',
  role: 'member',
  status: 'active',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

describe('Instant Discipline Help Requests & Global Pending Help Pop-Up', () => {
  it('pops up Pending Team Member Help immediately when a member asks for a paper download', async () => {
    render(
      <MemoryRouter>
        <HelpRequestsProvider currentUser={user} initialRequests={[]}>
          <PendingHelpHeaderButton />
          <DisciplineHelpPanel discipline="aerospace" currentUser={user} members={[user]} />
          <PendingHelpPopup currentUser={user} members={[user]} />
        </HelpRequestsProvider>
      </MemoryRouter>
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    // Open Ask Team Help form inside Aerospace discipline
    fireEvent.click(screen.getByRole('button', { name: /Ask Team Help/i }));
    fireEvent.change(screen.getByPlaceholderText(/Need IEEE PDF/i), {
      target: { value: 'Need AIAA PDF for supersonic intake boundary layer paper' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Broadcast Help Alert to All/i }));

    // Global pop-up alert appears immediately
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
    expect(
      within(screen.getByRole('alert')).getByText(/Pending Team Member Help/i)
    ).toBeInTheDocument();
    expect(screen.getByText('HELP (1)')).toBeInTheDocument();

    // Claiming the request via the pop-up updates its status and removes the pending toast
    const claimButtons = screen.getAllByRole('button', { name: /I'll Help/i });
    fireEvent.click(claimButtons[claimButtons.length - 1]);

    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });
});
