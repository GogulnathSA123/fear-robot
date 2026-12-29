import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { DebugBoardPage } from '../features/debug/DebugBoardPage';
import { ResearchLibraryPage } from '../features/research/ResearchLibraryPage';
import type {
  DebugIssue,
  DebugReply,
  MeetingLink,
  MissionTask,
  Profile,
  ResearchPaper,
} from '../lib/database.types';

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

describe('Phases 4, 5 & 6 — Debug Board, Research Library, and Mission Dashboard', () => {
  it('marks an accepted fix in DebugBoardPage and updates issue to solved', () => {
    const issues: DebugIssue[] = [
      {
        id: 'bug-1',
        title: 'CAN bus timeout on joint 3',
        error_log: 'OSError: [Errno 105] No buffer space available',
        environment: 'Ubuntu 24.04 / ROS 2 Jazzy',
        steps_tried: 'Checked termination resistor',
        discipline: 'robotics',
        severity: 'high',
        status: 'open',
        assignee_id: 'u-1',
        github_issue_url: '',
        tags: ['can-bus'],
        author_id: 'u-1',
        created_at: '2026-12-28T16:00:00Z',
        updated_at: '2026-12-28T16:00:00Z',
      },
    ];
    const replies: DebugReply[] = [
      {
        id: 'rep-1',
        issue_id: 'bug-1',
        author_id: 'u-1',
        body: 'Increase txqueuelen: `sudo ip link set can0 txqueuelen 1000`',
        is_accepted_fix: false,
        created_at: '2026-12-28T16:05:00Z',
      },
    ];

    render(
      <DebugBoardPage
        currentUser={user}
        members={[user]}
        initialIssues={issues}
        initialReplies={replies}
      />
    );

    expect(screen.getByText(/No buffer space available/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /mark accepted fix/i }));
    expect(screen.getByText('ACCEPTED FIX')).toBeInTheDocument();
  });

  it('filters saved papers in ResearchLibraryPage', () => {
    const papers: ResearchPaper[] = [
      {
        id: 'p-1',
        title: 'Whole-Body MPC for Dynamic Quadruped Locomotion',
        authors: ['A. Chen', 'O. Patel'],
        abstract: 'Nonlinear model predictive control on uneven terrain.',
        url: 'https://arxiv.org/abs/2601.00001',
        pdf_url: 'https://arxiv.org/pdf/2601.00001',
        source: 'arxiv',
        external_id: '2601.00001',
        published_year: 2026,
        discipline: 'control_systems',
        tags: ['mpc'],
        notes: '',
        saved_by: 'u-1',
        created_at: '2026-12-28T16:00:00Z',
      },
    ];

    render(
      <MemoryRouter>
        <ResearchLibraryPage currentUser={user} initialPapers={papers} />
      </MemoryRouter>
    );
    expect(
      screen.getByText('Whole-Body MPC for Dynamic Quadruped Locomotion')
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filter saved papers by discipline'), {
      target: { value: 'chemical' },
    });
    expect(screen.getByText(/no saved papers yet/i)).toBeInTheDocument();
  });

  it('renders Kanban tasks and meeting links in DashboardPage and moves task status', () => {
    const tasks: MissionTask[] = [
      {
        id: 't-1',
        title: 'Calibrate IMU extrinsics',
        description: '',
        discipline: 'robotics',
        status: 'todo',
        priority: 'high',
        assignee_id: 'u-1',
        due_date: null,
        milestone: 'V1 Prototype',
        author_id: 'u-1',
        created_at: '2026-12-28T16:00:00Z',
        updated_at: '2026-12-28T16:00:00Z',
      },
    ];
    const meetings: MeetingLink[] = [
      {
        id: 'meet-1',
        title: 'Weekly All-Hands',
        url: 'https://meet.google.com/abc-defg-hij',
        schedule: 'Wed 18:00 UTC',
        discipline: null,
        created_by: 'u-1',
        created_at: '2026-12-28T16:00:00Z',
      },
    ];

    render(
      <MemoryRouter>
        <DashboardPage
          currentUser={user}
          members={[user]}
          initialTasks={tasks}
          initialMeetings={meetings}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Weekly All-Hands')).toBeInTheDocument();
    const statusSelect = screen.getByLabelText('Status for Calibrate IMU extrinsics');
    fireEvent.change(statusSelect, { target: { value: 'done' } });
    expect((statusSelect as HTMLSelectElement).value).toBe('done');
  });
});
