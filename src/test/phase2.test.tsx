import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ChatPage } from '../features/chat/ChatPage';
import { MessageContent, extractMentionedIds } from '../features/chat/MessageContent';
import type { Channel, Message, Profile } from '../lib/database.types';

const members: Profile[] = [
  {
    id: 'u-1',
    email: 'ada@fearrobot.org',
    display_name: 'Ada Chen',
    avatar_path: null,
    discipline: 'robotics',
    skills: ['ROS 2', 'MuJoCo'],
    bio: 'Manipulation lead.',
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
    skills: ['CFD', 'OpenFOAM'],
    bio: 'Aero lead.',
    timezone: 'UTC',
    role: 'member',
    status: 'active',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

const channels: Channel[] = [
  {
    id: 'ch-general',
    slug: 'general',
    name: 'general',
    description: 'All-hands channel',
    kind: 'general',
    discipline: null,
    dm_pair: null,
    created_by: null,
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'ch-aero',
    slug: 'aerospace',
    name: 'aerospace',
    description: 'Aerodynamics and CFD',
    kind: 'discipline',
    discipline: 'aerospace',
    dm_pair: null,
    created_by: null,
    created_at: '2026-01-01T00:00:00Z',
  },
];

const messages: Message[] = [
  {
    id: 'm-1',
    channel_id: 'ch-general',
    author_id: 'u-1',
    parent_id: null,
    body: 'Check torque equation $\\tau = I\\alpha$ @omar.patel',
    attachments: [],
    mentions: ['u-2'],
    edited_at: null,
    created_at: '2026-12-28T16:00:00Z',
  },
  {
    id: 'm-2',
    channel_id: 'ch-general',
    author_id: 'u-2',
    parent_id: 'm-1',
    body: 'Verified in MuJoCo sim!',
    attachments: [],
    mentions: [],
    edited_at: null,
    created_at: '2026-12-28T16:05:00Z',
  },
  {
    id: 'm-3',
    channel_id: 'ch-aero',
    author_id: 'u-2',
    parent_id: null,
    body: 'OpenFOAM mesh converged at 1.2M cells.',
    attachments: [],
    mentions: [],
    edited_at: null,
    created_at: '2026-12-28T16:10:00Z',
  },
];

describe('Phase 2 — Realtime Team Comms', () => {
  it('renders syntax-highlighted code blocks, KaTeX math, and @mentions', () => {
    const body = [
      'Ping @ada.chen on the dynamics:',
      '```python',
      'def torque(i, alpha):',
      '    return i * alpha',
      '```',
      'Inline math: $F = ma$',
      '$$\\tau = I\\alpha$$',
    ].join('\n');

    const { container } = render(<MessageContent body={body} members={members} />);
    expect(screen.getByText('@ada.chen')).toBeInTheDocument();
    expect(screen.getByText('python')).toBeInTheDocument();
    expect(container.querySelectorAll('.katex').length).toBeGreaterThanOrEqual(2);
    expect(extractMentionedIds('Hey @omar.patel and @ada.chen', members)).toEqual(['u-1', 'u-2']);
  });

  it('switches channels, searches messages, and opens thread replies', () => {
    render(
      <ChatPage
        currentUser={members[0]}
        members={members}
        initialChannels={channels}
        initialMessages={messages}
      />
    );

    // Starts on #general and shows reply count badge
    expect(screen.getByText('1 reply')).toBeInTheDocument();
    expect(screen.queryByText('OpenFOAM mesh converged at 1.2M cells.')).not.toBeInTheDocument();

    // Open thread drawer
    fireEvent.click(screen.getByText('1 reply'));
    expect(screen.getByText('Verified in MuJoCo sim!')).toBeInTheDocument();

    // Switch to #aerospace
    fireEvent.click(screen.getByRole('button', { name: /aerospace/i }));
    expect(screen.getByText('OpenFOAM mesh converged at 1.2M cells.')).toBeInTheDocument();

    // Search filters messages
    fireEvent.change(screen.getByPlaceholderText(/search messages/i), {
      target: { value: 'nonexistent' },
    });
    expect(screen.getByText(/no messages match your search/i)).toBeInTheDocument();
  });

  it('shows @mention autocomplete when typing @ in composer', () => {
    render(
      <ChatPage
        currentUser={members[0]}
        members={members}
        initialChannels={channels}
        initialMessages={messages}
      />
    );

    const textarea = screen.getByPlaceholderText(/message #general/i);
    fireEvent.change(textarea, { target: { value: 'Hi @om', selectionStart: 6 } });
    const listbox = screen.getByRole('listbox', { name: /mention a teammate/i });
    expect(listbox).toBeInTheDocument();
    fireEvent.click(within(listbox).getByText('Omar Patel'));
    expect((textarea as HTMLTextAreaElement).value).toBe('Hi @omar.patel ');
  });
});
