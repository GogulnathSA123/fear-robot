import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { IdeasHubPage } from '../features/ideas/IdeasHubPage';
import type { Idea, IdeaComment, IdeaVote, Profile } from '../lib/database.types';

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

describe('Ideas & Research Ideas Hub', () => {
  it('filters ideas by category, toggles upvotes, and posts a new research idea', () => {
    const initialIdeas: Idea[] = [
      {
        id: 'idea-1',
        title: 'Event-camera optical flow for high-speed obstacle avoidance',
        summary: 'Use neuromorphic event streams to cut perception latency under 5ms.',
        hypothesis: 'Event cameras outperform RGB-D at >4 m/s in low light.',
        category: 'research_idea',
        discipline: 'ai',
        status: 'exploring',
        reference_urls: ['https://arxiv.org/abs/2601.00001'],
        tags: ['perception', 'event-camera'],
        author_id: 'u-1',
        created_at: '2026-12-29T10:00:00Z',
        updated_at: '2026-12-29T10:00:00Z',
      },
      {
        id: 'idea-2',
        title: 'Quick-swap battery bay latch',
        summary: 'Tool-free quarter-turn latch for field testing.',
        hypothesis: '',
        category: 'idea',
        discipline: 'mechanical',
        status: 'brainstorm',
        reference_urls: [],
        tags: ['hardware'],
        author_id: 'u-1',
        created_at: '2026-12-29T09:00:00Z',
        updated_at: '2026-12-29T09:00:00Z',
      },
    ];
    const initialComments: IdeaComment[] = [];
    const initialVotes: IdeaVote[] = [];

    render(
      <IdeasHubPage
        currentUser={user}
        members={[user]}
        initialIdeas={initialIdeas}
        initialComments={initialComments}
        initialVotes={initialVotes}
      />
    );

    expect(
      screen.getByText('Event-camera optical flow for high-speed obstacle avoidance')
    ).toBeInTheDocument();
    expect(screen.getByText('Quick-swap battery bay latch')).toBeInTheDocument();

    // Filter to Research Ideas only
    fireEvent.click(screen.getByRole('button', { name: /Research Ideas \(1\)/i }));
    expect(
      screen.getByText('Event-camera optical flow for high-speed obstacle avoidance')
    ).toBeInTheDocument();
    expect(screen.queryByText('Quick-swap battery bay latch')).not.toBeInTheDocument();

    // Upvote toggle
    const upvoteBtn = screen.getByRole('button', {
      name: /Upvote Event-camera optical flow/i,
    });
    expect(upvoteBtn).toHaveTextContent('0');
    fireEvent.click(upvoteBtn);
    expect(upvoteBtn).toHaveTextContent('1');

    // Create a new Research Idea
    fireEvent.click(screen.getByRole('button', { name: /Share Idea/i }));
    fireEvent.change(screen.getByPlaceholderText(/Idea title/i), {
      target: { value: 'Differentiable physics for sim-to-real calibration' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Describe the idea/i), {
      target: { value: 'Fit actuator friction and inertia parameters directly from logs.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Post Idea/i }));

    expect(
      screen.getByText('Differentiable physics for sim-to-real calibration')
    ).toBeInTheDocument();
  });
});
