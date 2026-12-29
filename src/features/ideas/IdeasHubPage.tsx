import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckSquare,
  ExternalLink,
  FileText,
  FlaskConical,
  Lightbulb,
  MessageSquare,
  Plus,
  Search,
  Send,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { DISCIPLINES, getDisciplineMeta, type DisciplineId } from '../../lib/constants';
import type {
  Idea,
  IdeaCategory,
  IdeaComment,
  IdeaStatus,
  IdeaVote,
  Profile,
} from '../../lib/database.types';
import { supabase } from '../../lib/supabase';
import { slugifyNoteTitle } from '../vault/obsidianUtils';

interface IdeasHubPageProps {
  currentUser: Profile;
  members: Profile[];
  initialIdeas?: Idea[];
  initialComments?: IdeaComment[];
  initialVotes?: IdeaVote[];
}

const IDEA_STATUSES: Array<{
  id: IdeaStatus;
  label: string;
  badgeClass: string;
}> = [
  {
    id: 'brainstorm',
    label: 'Brainstorm',
    badgeClass: 'border-amber-500/35 bg-amber-500/10 text-amber-200',
  },
  {
    id: 'exploring',
    label: 'Exploring',
    badgeClass: 'border-sky-500/35 bg-sky-500/10 text-sky-200',
  },
  {
    id: 'prototype',
    label: 'Prototype',
    badgeClass: 'border-violet-500/35 bg-violet-500/10 text-violet-200',
  },
  {
    id: 'approved',
    label: 'Approved',
    badgeClass: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200',
  },
  {
    id: 'archived',
    label: 'Archived',
    badgeClass: 'border-slate-700 bg-slate-800/70 text-slate-400',
  },
];

function getStatusMeta(status: IdeaStatus) {
  return IDEA_STATUSES.find((s) => s.id === status) ?? IDEA_STATUSES[0];
}

export function IdeasHubPage({
  currentUser,
  members,
  initialIdeas,
  initialComments,
  initialVotes,
}: IdeasHubPageProps) {
  const [ideas, setIdeas] = useState<Idea[]>(initialIdeas ?? []);
  const [comments, setComments] = useState<IdeaComment[]>(initialComments ?? []);
  const [votes, setVotes] = useState<IdeaVote[]>(initialVotes ?? []);
  const [loading, setLoading] = useState(!initialIdeas);
  const [migrationMissing, setMigrationMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Filters & sorting
  const [categoryFilter, setCategoryFilter] = useState<'all' | IdeaCategory>('all');
  const [disciplineFilter, setDisciplineFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'votes'>('newest');

  // New idea form
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<IdeaCategory>('research_idea');
  const [discipline, setDiscipline] = useState<DisciplineId>(currentUser.discipline);
  const [summary, setSummary] = useState('');
  const [hypothesis, setHypothesis] = useState('');
  const [referenceInput, setReferenceInput] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Expanded discussion threads & draft comments
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  const memberMap = useMemo(() => {
    const map = new Map<string, Profile>();
    for (const m of members) map.set(m.id, m);
    map.set(currentUser.id, currentUser);
    return map;
  }, [members, currentUser]);

  const loadData = useCallback(async () => {
    if (initialIdeas) return;
    setLoading(true);
    const [ideasRes, commentsRes, votesRes] = await Promise.all([
      supabase.from('ideas').select('*').order('created_at', { ascending: false }),
      supabase.from('idea_comments').select('*').order('created_at', { ascending: true }),
      supabase.from('idea_votes').select('*'),
    ]);

    if (ideasRes.error) {
      if (ideasRes.error.code === '42P01' || ideasRes.error.message.includes('ideas')) {
        setMigrationMissing(true);
      } else {
        setError(ideasRes.error.message);
      }
      setLoading(false);
      return;
    }

    setIdeas((ideasRes.data ?? []) as Idea[]);
    if (!commentsRes.error) setComments((commentsRes.data ?? []) as IdeaComment[]);
    if (!votesRes.error) setVotes((votesRes.data ?? []) as IdeaVote[]);
    setLoading(false);
  }, [initialIdeas]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const showTempNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const handleCreateIdea = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setError(null);

    const referenceUrls = referenceInput
      .split(/[\n,]+/)
      .map((u) => u.trim())
      .filter(Boolean);
    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    if (initialIdeas) {
      const created: Idea = {
        id: `idea-${Date.now()}`,
        title: title.trim(),
        summary: summary.trim(),
        hypothesis: hypothesis.trim(),
        category,
        discipline,
        status: 'brainstorm',
        reference_urls: referenceUrls,
        tags,
        author_id: currentUser.id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      setIdeas((prev) => [created, ...prev]);
      setTitle('');
      setSummary('');
      setHypothesis('');
      setReferenceInput('');
      setTagsInput('');
      setShowForm(false);
      setSubmitting(false);
      showTempNotice(`Shared "${created.title}" with the team.`);
      return;
    }

    const { data, error: insErr } = await supabase
      .from('ideas')
      .insert({
        title: title.trim(),
        summary: summary.trim(),
        hypothesis: hypothesis.trim(),
        category,
        discipline,
        status: 'brainstorm',
        reference_urls: referenceUrls,
        tags,
        author_id: currentUser.id,
      })
      .select('*')
      .single();

    setSubmitting(false);
    if (insErr) {
      setError(insErr.message);
      return;
    }
    if (data) {
      setIdeas((prev) => [data as Idea, ...prev]);
      setTitle('');
      setSummary('');
      setHypothesis('');
      setReferenceInput('');
      setTagsInput('');
      setShowForm(false);
      showTempNotice(`Shared "${(data as Idea).title}" with the team.`);
    }
  };

  const handleToggleVote = async (ideaId: string) => {
    const alreadyVoted = votes.some(
      (v) => v.idea_id === ideaId && v.user_id === currentUser.id
    );

    if (alreadyVoted) {
      setVotes((prev) =>
        prev.filter((v) => !(v.idea_id === ideaId && v.user_id === currentUser.id))
      );
      if (!initialIdeas) {
        const { error: delErr } = await supabase
          .from('idea_votes')
          .delete()
          .eq('idea_id', ideaId)
          .eq('user_id', currentUser.id);
        if (delErr) setError(delErr.message);
      }
    } else {
      const optimistic: IdeaVote = {
        idea_id: ideaId,
        user_id: currentUser.id,
        created_at: new Date().toISOString(),
      };
      setVotes((prev) => [...prev, optimistic]);
      if (!initialIdeas) {
        const { error: insErr } = await supabase.from('idea_votes').insert({
          idea_id: ideaId,
          user_id: currentUser.id,
        });
        if (insErr) setError(insErr.message);
      }
    }
  };

  const handleStatusChange = async (ideaId: string, nextStatus: IdeaStatus) => {
    setIdeas((prev) =>
      prev.map((i) => (i.id === ideaId ? { ...i, status: nextStatus } : i))
    );
    if (!initialIdeas) {
      const { error: updErr } = await supabase
        .from('ideas')
        .update({ status: nextStatus })
        .eq('id', ideaId);
      if (updErr) setError(updErr.message);
    }
  };

  const handleAddComment = async (e: FormEvent, ideaId: string) => {
    e.preventDefault();
    const body = (commentDrafts[ideaId] ?? '').trim();
    if (!body) return;

    if (initialIdeas) {
      const created: IdeaComment = {
        id: `ic-${Date.now()}`,
        idea_id: ideaId,
        author_id: currentUser.id,
        body,
        created_at: new Date().toISOString(),
      };
      setComments((prev) => [...prev, created]);
      setCommentDrafts((prev) => ({ ...prev, [ideaId]: '' }));
      return;
    }

    const { data, error: insErr } = await supabase
      .from('idea_comments')
      .insert({
        idea_id: ideaId,
        author_id: currentUser.id,
        body,
      })
      .select('*')
      .single();

    if (insErr) {
      setError(insErr.message);
      return;
    }
    if (data) {
      setComments((prev) => [...prev, data as IdeaComment]);
      setCommentDrafts((prev) => ({ ...prev, [ideaId]: '' }));
    }
  };

  const handleDeleteIdea = async (idea: Idea) => {
    setIdeas((prev) => prev.filter((i) => i.id !== idea.id));
    if (!initialIdeas) {
      const { error: delErr } = await supabase.from('ideas').delete().eq('id', idea.id);
      if (delErr) setError(delErr.message);
    }
  };

  const handleSendToVault = async (idea: Idea) => {
    const slug = `${slugifyNoteTitle(idea.title).slice(0, 48)}-${idea.id.slice(0, 6)}`;
    const content = [
      `# ${idea.title}`,
      '',
      `- **Type:** ${idea.category === 'research_idea' ? 'Research Idea' : 'Team Idea'}`,
      `- **Discipline:** ${getDisciplineMeta(idea.discipline).label}`,
      `- **Status:** ${getStatusMeta(idea.status).label}`,
      '',
      '## Idea Summary',
      '',
      idea.summary || '_No summary provided._',
      ...(idea.hypothesis
        ? ['', '## Research Question / Hypothesis', '', idea.hypothesis]
        : []),
      ...(idea.reference_urls.length > 0
        ? [
            '',
            '## References',
            '',
            ...idea.reference_urls.map((u) => `- ${u}`),
          ]
        : []),
    ].join('\n');

    const { error: insErr } = await supabase.from('vault_notes').insert({
      slug,
      title: `Idea — ${idea.title}`,
      folder: 'Ideas',
      content,
      tags: Array.from(new Set([idea.category, idea.discipline, ...idea.tags])),
      discipline: idea.discipline,
      author_id: currentUser.id,
      updated_by: currentUser.id,
    });
    if (insErr) {
      setError(insErr.message);
      return;
    }
    showTempNotice(`Sent "${idea.title}" to Obsidian Team Vault (Ideas folder).`);
  };

  const handleCreateTask = async (idea: Idea) => {
    const { error: insErr } = await supabase.from('mission_tasks').insert({
      title: `Explore: ${idea.title}`,
      description: [idea.summary, idea.hypothesis].filter(Boolean).join('\n\n'),
      discipline: idea.discipline,
      status: 'todo',
      priority: 'medium',
      milestone: idea.category === 'research_idea' ? 'Research' : 'Innovation',
      author_id: currentUser.id,
    });
    if (insErr) {
      setError(insErr.message);
      return;
    }
    showTempNotice(`Created Mission Dashboard task for "${idea.title}".`);
  };

  const voteCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const v of votes) {
      map.set(v.idea_id, (map.get(v.idea_id) ?? 0) + 1);
    }
    return map;
  }, [votes]);

  const commentMap = useMemo(() => {
    const map = new Map<string, IdeaComment[]>();
    for (const c of comments) {
      const list = map.get(c.idea_id) ?? [];
      list.push(c);
      map.set(c.idea_id, list);
    }
    return map;
  }, [comments]);

  const filteredIdeas = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = ideas.filter((idea) => {
      if (categoryFilter !== 'all' && idea.category !== categoryFilter) return false;
      if (disciplineFilter !== 'all' && idea.discipline !== disciplineFilter) return false;
      if (statusFilter !== 'all' && idea.status !== statusFilter) return false;
      if (!q) return true;
      return (
        idea.title.toLowerCase().includes(q) ||
        idea.summary.toLowerCase().includes(q) ||
        idea.hypothesis.toLowerCase().includes(q) ||
        idea.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    if (sortBy === 'votes') {
      return [...list].sort(
        (a, b) => (voteCountMap.get(b.id) ?? 0) - (voteCountMap.get(a.id) ?? 0)
      );
    }
    return list;
  }, [ideas, categoryFilter, disciplineFilter, statusFilter, query, sortBy, voteCountMap]);

  const researchIdeaCount = useMemo(
    () => ideas.filter((i) => i.category === 'research_idea').length,
    [ideas]
  );
  const teamIdeaCount = useMemo(
    () => ideas.filter((i) => i.category === 'idea').length,
    [ideas]
  );

  if (migrationMissing) {
    return (
      <div className="mc-panel mx-auto max-w-2xl rounded-2xl p-6 sm:p-8">
        <div className="mb-3 inline-flex rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 font-mono text-[11px] text-amber-300">
          MIGRATION 006 REQUIRED
        </div>
        <h1 className="text-xl font-semibold text-slate-100">
          Run 006_ideas_hub.sql in Supabase
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Paste <code className="text-cyan-300">supabase/migrations/006_ideas_hub.sql</code> into
          Supabase SQL Editor and click <strong>Run</strong> to enable the Ideas &amp; Research
          Ideas hub.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2.5 text-xl font-semibold text-slate-100">
            <Lightbulb className="h-5 w-5 text-amber-400" />
            Ideas &amp; Research Ideas
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Pitch engineering concepts, propose research hypotheses, discuss with teammates, and
            promote winning ideas into tasks or Obsidian notes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300"
        >
          <Plus className="h-4 w-4" />
          Share Idea
        </button>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs text-rose-200">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} aria-label="Dismiss error">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {/* Quick Category Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCategoryFilter('all')}
          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
            categoryFilter === 'all'
              ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
              : 'border-slate-800 bg-[#0D131F] text-slate-400 hover:border-slate-700 hover:text-slate-200'
          }`}
        >
          All ({ideas.length})
        </button>
        <button
          type="button"
          onClick={() => setCategoryFilter('research_idea')}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
            categoryFilter === 'research_idea'
              ? 'border-sky-500/50 bg-sky-500/15 text-sky-200'
              : 'border-slate-800 bg-[#0D131F] text-slate-400 hover:border-slate-700 hover:text-slate-200'
          }`}
        >
          <FlaskConical className="h-3.5 w-3.5" />
          Research Ideas ({researchIdeaCount})
        </button>
        <button
          type="button"
          onClick={() => setCategoryFilter('idea')}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
            categoryFilter === 'idea'
              ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
              : 'border-slate-800 bg-[#0D131F] text-slate-400 hover:border-slate-700 hover:text-slate-200'
          }`}
        >
          <Lightbulb className="h-3.5 w-3.5" />
          Team Ideas ({teamIdeaCount})
        </button>
      </div>

      {/* New Idea / Research Idea Form */}
      {showForm && (
        <form onSubmit={handleCreateIdea} className="mc-panel-elevated space-y-3 rounded-2xl p-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-300">
              Pitch a New Idea or Research Direction
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-slate-400 hover:text-slate-200"
              aria-label="Close idea form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Idea title (e.g. Bio-inspired compliant gripper for uneven payloads) *"
              className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100 sm:col-span-2"
            />
            <select
              aria-label="Idea type"
              value={category}
              onChange={(e) => setCategory(e.target.value as IdeaCategory)}
              className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
            >
              <option value="research_idea">Research Idea</option>
              <option value="idea">Team Idea</option>
            </select>
            <select
              aria-label="Idea discipline"
              value={discipline}
              onChange={(e) => setDiscipline(e.target.value as DisciplineId)}
              className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
            >
              {DISCIPLINES.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          <textarea
            rows={3}
            required
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe the idea, problem it solves, or proposed approach..."
            className="w-full rounded-lg border border-slate-700 bg-[#070B12] p-2.5 text-xs text-slate-100"
          />

          {category === 'research_idea' && (
            <textarea
              rows={2}
              value={hypothesis}
              onChange={(e) => setHypothesis(e.target.value)}
              placeholder="Research question, hypothesis, or experiment plan (optional)..."
              className="w-full rounded-lg border border-slate-700 bg-[#070B12] p-2.5 text-xs text-slate-100"
            />
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={referenceInput}
              onChange={(e) => setReferenceInput(e.target.value)}
              placeholder="Reference links (arXiv, GitHub, docs — comma-separated)"
              className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
            />
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="Tags (comma-separated, e.g. mpc, perception, prototype)"
              className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-amber-400 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
            >
              {submitting ? 'Sharing...' : 'Post Idea'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter Bar */}
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ideas, hypotheses, or tags..."
            className="w-full rounded-lg border border-slate-800 bg-[#0D131F] py-2 pr-3 pl-8 text-xs text-slate-200"
          />
        </div>
        <select
          aria-label="Filter ideas by discipline"
          value={disciplineFilter}
          onChange={(e) => setDisciplineFilter(e.target.value)}
          className="rounded-lg border border-slate-800 bg-[#0D131F] px-3 py-2 text-xs text-slate-200"
        >
          <option value="all">All Disciplines</option>
          {DISCIPLINES.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter ideas by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-800 bg-[#0D131F] px-3 py-2 text-xs text-slate-200"
        >
          <option value="all">All Statuses</option>
          {IDEA_STATUSES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Sort ideas"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'newest' | 'votes')}
          className="rounded-lg border border-slate-800 bg-[#0D131F] px-3 py-2 text-xs text-slate-200"
        >
          <option value="newest">Newest First</option>
          <option value="votes">Most Upvoted</option>
        </select>
      </div>

      {/* Ideas Feed */}
      {loading ? (
        <div className="mc-panel rounded-2xl py-10 text-center font-mono text-xs text-slate-500">
          LOADING IDEAS HUB...
        </div>
      ) : filteredIdeas.length === 0 ? (
        <div className="mc-panel rounded-2xl p-8 text-center text-xs text-slate-400">
          No ideas match this filter yet. Click <strong>Share Idea</strong> to pitch the first one!
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filteredIdeas.map((idea) => {
            const disc = getDisciplineMeta(idea.discipline);
            const statusMeta = getStatusMeta(idea.status);
            const author = memberMap.get(idea.author_id);
            const voteCount = voteCountMap.get(idea.id) ?? 0;
            const hasVoted = votes.some(
              (v) => v.idea_id === idea.id && v.user_id === currentUser.id
            );
            const ideaComments = commentMap.get(idea.id) ?? [];
            const commentsOpen = openCommentsId === idea.id;

            return (
              <article
                key={idea.id}
                className="mc-panel mc-card-hover flex flex-col justify-between rounded-2xl p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                          idea.category === 'research_idea'
                            ? 'border-sky-500/35 bg-sky-500/10 text-sky-200'
                            : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                        }`}
                      >
                        {idea.category === 'research_idea' ? (
                          <FlaskConical className="h-2.5 w-2.5" />
                        ) : (
                          <Lightbulb className="h-2.5 w-2.5" />
                        )}
                        {idea.category === 'research_idea' ? 'RESEARCH IDEA' : 'TEAM IDEA'}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${disc.badgeClass}`}
                      >
                        {disc.shortLabel}
                      </span>
                    </div>

                    <select
                      aria-label={`Status for ${idea.title}`}
                      value={idea.status}
                      onChange={(e) =>
                        void handleStatusChange(idea.id, e.target.value as IdeaStatus)
                      }
                      className={`rounded border px-2 py-0.5 font-mono text-[10px] focus:outline-none ${statusMeta.badgeClass}`}
                    >
                      {IDEA_STATUSES.map((s) => (
                        <option key={s.id} value={s.id} className="bg-[#0D131F] text-slate-200">
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <h2 className="mt-2.5 text-sm font-semibold text-slate-100">{idea.title}</h2>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    Proposed by {author?.display_name ?? 'Team Member'}
                  </div>

                  {idea.summary && (
                    <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-300">
                      {idea.summary}
                    </p>
                  )}

                  {idea.hypothesis && (
                    <div className="mt-2.5 rounded-lg border border-sky-500/20 bg-sky-500/5 p-2.5">
                      <div className="font-mono text-[10px] uppercase tracking-wider text-sky-300">
                        Research Hypothesis / Question
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-xs text-slate-200">
                        {idea.hypothesis}
                      </p>
                    </div>
                  )}

                  {idea.reference_urls.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {idea.reference_urls.map((url, idx) => (
                        <a
                          key={`${idea.id}-ref-${idx}`}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#070B12] px-2 py-0.5 text-[11px] text-sky-300 hover:border-sky-500/40"
                        >
                          Ref {idx + 1}
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      ))}
                    </div>
                  )}

                  {idea.tags.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {idea.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md border border-slate-800 bg-[#070B12] px-2 py-0.5 font-mono text-[10px] text-slate-400"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Actions Footer */}
                <div className="mt-3.5 border-t border-slate-800/80 pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleToggleVote(idea.id)}
                        aria-label={`Upvote ${idea.title}`}
                        className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                          hasVoted
                            ? 'border-amber-500/40 bg-amber-500/20 text-amber-200'
                            : 'border-slate-700 bg-[#070B12] text-slate-300 hover:border-amber-500/35 hover:text-amber-200'
                        }`}
                      >
                        <ThumbsUp className="h-3 w-3" />
                        <span>{voteCount}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setOpenCommentsId((cur) => (cur === idea.id ? null : idea.id))
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#070B12] px-2.5 py-1 text-[11px] text-slate-300 hover:border-cyan-500/35 hover:text-cyan-200"
                      >
                        <MessageSquare className="h-3 w-3" />
                        <span>{ideaComments.length}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleSendToVault(idea)}
                        className="inline-flex items-center gap-1 rounded-md border border-violet-500/30 bg-violet-500/10 px-2 py-1 text-[11px] text-violet-200 hover:bg-violet-500/20"
                      >
                        <FileText className="h-3 w-3" />
                        To Vault
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleCreateTask(idea)}
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-200 hover:bg-emerald-500/20"
                      >
                        <CheckSquare className="h-3 w-3" />
                        To Task
                      </button>
                    </div>

                    {(idea.author_id === currentUser.id || currentUser.role === 'admin') && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteIdea(idea)}
                        aria-label={`Delete idea ${idea.title}`}
                        className="rounded p-1 text-slate-500 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Discussion Comments */}
                  {commentsOpen && (
                    <div className="mt-3 space-y-2 border-t border-slate-800/80 pt-3">
                      {ideaComments.length === 0 ? (
                        <p className="text-[11px] text-slate-500">
                          No comments yet. Add feedback, questions, or next steps below.
                        </p>
                      ) : (
                        <ul className="space-y-2">
                          {ideaComments.map((c) => {
                            const cAuthor = memberMap.get(c.author_id);
                            return (
                              <li
                                key={c.id}
                                className="rounded-lg border border-slate-800 bg-[#070B12] px-3 py-2 text-xs"
                              >
                                <div className="font-medium text-cyan-300">
                                  {cAuthor?.display_name ?? 'Member'}
                                </div>
                                <p className="mt-0.5 whitespace-pre-wrap text-slate-300">
                                  {c.body}
                                </p>
                              </li>
                            );
                          })}
                        </ul>
                      )}

                      <form
                        onSubmit={(e) => void handleAddComment(e, idea.id)}
                        className="flex gap-2"
                      >
                        <input
                          type="text"
                          value={commentDrafts[idea.id] ?? ''}
                          onChange={(e) =>
                            setCommentDrafts((prev) => ({
                              ...prev,
                              [idea.id]: e.target.value,
                            }))
                          }
                          placeholder="Add a comment or build on this idea..."
                          className="flex-1 rounded-lg border border-slate-700 bg-[#070B12] px-2.5 py-1.5 text-xs text-slate-100"
                        />
                        <button
                          type="submit"
                          aria-label={`Send comment on ${idea.title}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                        >
                          <Send className="h-3 w-3" />
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
