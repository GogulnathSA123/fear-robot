import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { DisciplineLabPage } from '../features/disciplines/DisciplineLabPage';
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

describe('Idea & Research Blueprint Studio', () => {
  it('supports framing, sketch pad, BOM totals, steps checklist, and publishing', () => {
    const initialIdeas: Idea[] = [
      {
        id: 'idea-1',
        title: 'Event-camera optical flow for high-speed obstacle avoidance',
        summary: 'Use neuromorphic event streams to cut perception latency under 5ms.',
        problem_statement: 'RGB-D motion blur degrades tracking above 3 m/s.',
        hypothesis: 'Event cameras outperform RGB-D at >4 m/s in low light.',
        success_metrics: 'Latency < 5 ms, 0 collisions at 5 m/s',
        sketch_data: '',
        bom: [
          {
            id: 'b-1',
            name: 'DAVIS346 Event Camera',
            spec: '346x260',
            qty: 1,
            unit_cost: 450,
            url: '',
            status: 'need',
          },
        ],
        steps: [
          { id: 's-1', title: 'Bench test optical flow node', done: true, owner_id: 'u-1' },
          { id: 's-2', title: 'Mount on quadruped head', done: false, owner_id: 'u-1' },
        ],
        category: 'research_idea',
        discipline: 'ai',
        status: 'exploring',
        reference_urls: ['https://arxiv.org/abs/2601.00001'],
        tags: ['perception'],
        author_id: 'u-1',
        created_at: '2026-12-29T10:00:00Z',
        updated_at: '2026-12-29T10:00:00Z',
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
    expect(screen.getByText(/BOM: 1 parts · \$450/i)).toBeInTheDocument();
    expect(screen.getByText(/Steps: 1\/2/i)).toBeInTheDocument();

    // Open New Idea Blueprint Studio
    fireEvent.click(screen.getByRole('button', { name: /New Idea Blueprint/i }));

    // Step 1: Frame
    fireEvent.change(screen.getByPlaceholderText(/Tendon-driven compliant gripper/i), {
      target: { value: 'Tendon-driven gripper v2' },
    });
    fireEvent.change(screen.getByPlaceholderText(/How does the idea work/i), {
      target: { value: 'Underactuated 3-finger tendon mechanism with Bowden cables.' },
    });

    // Step 2: Sketch Pad tab renders blueprint canvas
    fireEvent.click(screen.getByRole('tab', { name: /Sketch Pad/i }));
    expect(screen.getByLabelText('Idea blueprint sketch canvas')).toBeInTheDocument();

    // Step 3: BOM tab calculates total
    fireEvent.click(screen.getByRole('tab', { name: /BOM/i }));
    fireEvent.click(screen.getByRole('button', { name: /Add Part/i }));
    fireEvent.change(screen.getByLabelText('BOM part name'), {
      target: { value: 'Dynamixel XL430' },
    });
    fireEvent.change(screen.getByLabelText('BOM quantity'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('BOM unit cost'), { target: { value: '50' } });
    expect(screen.getByText(/Est\. Total: \$100\.00/i)).toBeInTheDocument();

    // Step 4: Steps tab adds an execution step
    fireEvent.click(screen.getByRole('tab', { name: /Steps/i }));
    fireEvent.change(screen.getByPlaceholderText(/Add next step/i), {
      target: { value: '3D print TPU fingertips' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Step/i }));
    expect(screen.getByText('3D print TPU fingertips')).toBeInTheDocument();

    // Publish blueprint
    fireEvent.click(screen.getByRole('button', { name: /Publish Idea Blueprint/i }));
    expect(screen.getByText('Tendon-driven gripper v2')).toBeInTheDocument();
    expect(screen.getByText(/BOM: 1 parts · \$100/i)).toBeInTheDocument();
  });

  it('embeds a discipline-scoped Idea & Research Studio inside every Discipline Lab', () => {
    render(
      <MemoryRouter initialEntries={['/disciplines/mechanical']}>
        <Routes>
          <Route
            path="/disciplines/:disciplineId"
            element={
              <DisciplineLabPage
                currentUser={user}
                members={[user]}
                initialSimulations={[]}
                initialNotes={[]}
                initialIdeas={[]}
              />
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Mechanical Lab')).toBeInTheDocument();
    expect(screen.getByText('Mechanical Idea & Research Studio')).toBeInTheDocument();
  });
});
