import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  CheckSquare,
  Circle,
  ClipboardList,
  Compass,
  Edit3,
  ExternalLink,
  FileText,
  FlaskConical,
  Lightbulb,
  ListChecks,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  Search,
  Send,
  Sparkles,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { DISCIPLINES, getDisciplineMeta, type DisciplineId } from '../../lib/constants';
import type {
  BomItemStatus,
  Idea,
  IdeaBomItem,
  IdeaCategory,
  IdeaComment,
  IdeaStatus,
  IdeaStep,
  IdeaVote,
  Profile,
} from '../../lib/database.types';
import { supabase } from '../../lib/supabase';
import { slugifyNoteTitle } from '../vault/obsidianUtils';
import { IdeaSketchPad } from './IdeaSketchPad';

interface IdeasHubPageProps {
  currentUser: Profile;
  members: Profile[];
  fixedDiscipline?: DisciplineId;
  compactHeader?: boolean;
  initialIdeas?: Idea[];
  initialComments?: IdeaComment[];
  initialVotes?: IdeaVote[];
}

type StudioTab = 'frame' | 'sketch' | 'bom' | 'steps';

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

interface IdeaTemplate {
  id: string;
  label: string;
  category: IdeaCategory;
  problem: string;
  summary: string;
  hypothesis: string;
  metrics: string;
  steps: string[];
}

const STARTER_TEMPLATES: IdeaTemplate[] = [
  {
    id: 'research',
    label: 'Research Experiment',
    category: 'research_idea',
    problem: 'Current baseline struggles with...',
    summary: 'Test a new method/architecture by...',
    hypothesis: 'If we apply X, then metric Y will improve by Z% under condition W.',
    metrics: 'Target accuracy / latency / efficiency vs baseline',
    steps: [
      'Literature review & baseline benchmark',
      'Implement minimal prototype in simulation',
      'Run ablation study & log metrics',
      'Validate on hardware / real dataset',
    ],
  },
  {
    id: 'hardware',
    label: 'Hardware / Mechanism',
    category: 'idea',
    problem: 'Existing assembly has weight / reliability / cost limitation...',
    summary: 'Redesign subsystem using...',
    hypothesis: '',
    metrics: 'Mass < X g, safety factor > 2.0, assembly time < 10 min',
    steps: [
      'Sketch kinematics & packaging envelope',
      'CAD model + FEA / tolerance check',
      'Order BOM components & fabricate parts',
      'Bench test & integrate onto robot',
    ],
  },
  {
    id: 'control',
    label: 'Control / Software',
    category: 'research_idea',
    problem: 'Control loop or perception node experiences drift / lag...',
    summary: 'Introduce estimator / controller / pipeline upgrade...',
    hypothesis: 'Running at 200 Hz with state feedback reduces tracking error by >30%.',
    metrics: 'Loop time < 5 ms, RMSE < 0.02 rad, zero overshoot',
    steps: [
      'Formulate math model & tune in simulation',
      'Implement ROS 2 / firmware node',
      'Hardware-in-the-loop (HIL) validation',
      'Field test & telemetry review',
    ],
  },
];

function getStatusMeta(status: IdeaStatus) {
  return IDEA_STATUSES.find((s) => s.id === status) ?? IDEA_STATUSES[0];
}

function normalizeIdea(raw: Partial<Idea> & { id: string; title: string; author_id: string }): Idea {
  return {
    id: raw.id,
    title: raw.title,
    summary: raw.summary ?? '',
    problem_statement: raw.problem_statement ?? '',
    hypothesis: raw.hypothesis ?? '',
    success_metrics: raw.success_metrics ?? '',
    sketch_data: raw.sketch_data ?? '',
    bom: Array.isArray(raw.bom) ? raw.bom : [],
    steps: Array.isArray(raw.steps) ? raw.steps : [],
    category: raw.category ?? 'research_idea',
    discipline: raw.discipline ?? 'robotics',
    status: raw.status ?? 'brainstorm',
    reference_urls: Array.isArray(raw.reference_urls) ? raw.reference_urls : [],
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    author_id: raw.author_id,
    created_at: raw.created_at ?? new Date().toISOString(),
    updated_at: raw.updated_at ?? new Date().toISOString(),
  };
}

function computeBomTotal(bom: IdeaBomItem[]): number {
  return bom.reduce((sum, item) => sum + (Number(item.qty) || 0) * (Number(item.unit_cost) || 0), 0);
}

export function IdeasHubPage({
  currentUser,
  members,
  fixedDiscipline,
  compactHeader = false,
  initialIdeas,
  initialComments,
  initialVotes,
}: IdeasHubPageProps) {
  const [ideas, setIdeas] = useState<Idea[]>(() =>
    (initialIdeas ?? []).map((i) => normalizeIdea(i))
  );
  const [comments, setComments] = useState<IdeaComment[]>(initialComments ?? []);
  const [votes, setVotes] = useState<IdeaVote[]>(initialVotes ?? []);
  const [loading, setLoading] = useState(!initialIdeas);
  const [migrationMissing, setMigrationMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Filters & sorting
  const [categoryFilter, setCategoryFilter] = useState<'all' | IdeaCategory>('all');
  const [disciplineFilter, setDisciplineFilter] = useState<string>(fixedDiscipline ?? 'all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'votes'>('newest');

  // Keep disciplineFilter synced when switching between Discipline Lab tabs
  useEffect(() => {
    if (fixedDiscipline) {
      setDisciplineFilter(fixedDiscipline);
    }
  }, [fixedDiscipline]);

  // Blueprint Studio state (create OR edit an existing idea)
  const [studioOpen, setStudioOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [studioTab, setStudioTab] = useState<StudioTab>('frame');
  const [saving, setSaving] = useState(false);

  // Draft fields inside Studio
  const [draftTitle, setDraftTitle] = useState('');
  const [draftCategory, setDraftCategory] = useState<IdeaCategory>('research_idea');
  const [draftDiscipline, setDraftDiscipline] = useState<DisciplineId>(
    fixedDiscipline ?? currentUser.discipline
  );
  const [draftProblem, setDraftProblem] = useState('');
  const [draftSummary, setDraftSummary] = useState('');
  const [draftHypothesis, setDraftHypothesis] = useState('');
  const [draftMetrics, setDraftMetrics] = useState('');
  const [draftSketch, setDraftSketch] = useState('');
  const [draftBom, setDraftBom] = useState<IdeaBomItem[]>([]);
  const [draftSteps, setDraftSteps] = useState<IdeaStep[]>([]);
  const [draftRefs, setDraftRefs] = useState('');
  const [draftTags, setDraftTags] = useState('');

  // Quick-add inputs inside BOM & Steps tabs
  const [newStepTitle, setNewStepTitle] = useState('');
  const [newStepOwner, setNewStepOwner] = useState<string>('');

  // Expanded blueprint detail & discussion
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  const memberMap = useMemo(() => {
    const map = new Map<string, Profile>();
    for (const m of members) map.set(m.id, m);
    map.set(currentUser.id, currentUser);
    return map;
  }, [members, currentUser]);

  const activeMembers = useMemo(
    () => members.filter((m) => m.status === 'active'),
    [members]
  );

  const loadData = useCallback(async () => {
    if (initialIdeas) return;
    setLoading(true);
    let ideasQuery = supabase.from('ideas').select('*').order('created_at', { ascending: false });
    if (fixedDiscipline) {
      ideasQuery = ideasQuery.eq('discipline', fixedDiscipline);
    }

    const [ideasRes, commentsRes, votesRes] = await Promise.all([
      ideasQuery,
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

    setIdeas(((ideasRes.data ?? []) as Idea[]).map((i) => normalizeIdea(i)));
    if (!commentsRes.error) setComments((commentsRes.data ?? []) as IdeaComment[]);
    if (!votesRes.error) setVotes((votesRes.data ?? []) as IdeaVote[]);
    setLoading(false);
  }, [initialIdeas, fixedDiscipline]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const showTempNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const resetStudio = (template?: IdeaTemplate) => {
    setEditingId(null);
    setStudioTab('frame');
    setDraftTitle('');
    setDraftCategory(template?.category ?? 'research_idea');
    setDraftDiscipline(fixedDiscipline ?? currentUser.discipline);
    setDraftProblem(template?.problem ?? '');
    setDraftSummary(template?.summary ?? '');
    setDraftHypothesis(template?.hypothesis ?? '');
    setDraftMetrics(template?.metrics ?? '');
    setDraftSketch('');
    setDraftBom([]);
    setDraftSteps(
      (template?.steps ?? []).map((title, idx) => ({
        id: `step-${Date.now()}-${idx}`,
        title,
        done: false,
        owner_id: null,
      }))
    );
    setDraftRefs('');
    setDraftTags('');
    setNewStepTitle('');
    setNewStepOwner('');
  };

  const openNewStudio = (template?: IdeaTemplate) => {
    resetStudio(template);
    setStudioOpen(true);
  };

  const openEditStudio = (idea: Idea, tab: StudioTab = 'frame') => {
    setEditingId(idea.id);
    setStudioTab(tab);
    setDraftTitle(idea.title);
    setDraftCategory(idea.category);
    setDraftDiscipline(idea.discipline);
    setDraftProblem(idea.problem_statement);
    setDraftSummary(idea.summary);
    setDraftHypothesis(idea.hypothesis);
    setDraftMetrics(idea.success_metrics);
    setDraftSketch(idea.sketch_data);
    setDraftBom(idea.bom);
    setDraftSteps(idea.steps);
    setDraftRefs(idea.reference_urls.join(', '));
    setDraftTags(idea.tags.join(', '));
    setStudioOpen(true);
  };

  const handleAddBomRow = () => {
    setDraftBom((prev) => [
      ...prev,
      {
        id: `bom-${Date.now()}-${prev.length}`,
        name: '',
        spec: '',
        qty: 1,
        unit_cost: 0,
        url: '',
        status: 'need',
      },
    ]);
  };

  const handleUpdateBomRow = (
    id: string,
    patch: Partial<IdeaBomItem>
  ) => {
    setDraftBom((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const handleRemoveBomRow = (id: string) => {
    setDraftBom((prev) => prev.filter((row) => row.id !== id));
  };

  const handleAddStep = () => {
    const clean = newStepTitle.trim();
    if (!clean) return;
    setDraftSteps((prev) => [
      ...prev,
      {
        id: `step-${Date.now()}-${prev.length}`,
        title: clean,
        done: false,
        owner_id: newStepOwner || null,
      },
    ]);
    setNewStepTitle('');
    setNewStepOwner('');
  };

  const handleToggleDraftStep = (id: string) => {
    setDraftSteps((prev) => prev.map((s) => (s.id === id ? { ...s, done: !s.done } : s)));
  };

  const handleRemoveDraftStep = (id: string) => {
    setDraftSteps((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSaveStudio = async (e: FormEvent) => {
    e.preventDefault();
    if (!draftTitle.trim()) {
      setStudioTab('frame');
      setError('Give your idea a title in Step 1 (Frame) before saving.');
      return;
    }

    setSaving(true);
    setError(null);

    const referenceUrls = draftRefs
      .split(/[\n,]+/)
      .map((u) => u.trim())
      .filter(Boolean);
    const tags = draftTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const cleanBom = draftBom.filter((b) => b.name.trim().length > 0);
    const cleanSteps = draftSteps.filter((s) => s.title.trim().length > 0);

    const payload = {
      title: draftTitle.trim(),
      summary: draftSummary.trim(),
      problem_statement: draftProblem.trim(),
      hypothesis: draftHypothesis.trim(),
      success_metrics: draftMetrics.trim(),
      sketch_data: draftSketch,
      bom: cleanBom,
      steps: cleanSteps,
      category: draftCategory,
      discipline: fixedDiscipline ?? draftDiscipline,
      reference_urls: referenceUrls,
      tags,
    };

    if (initialIdeas) {
      if (editingId) {
        setIdeas((prev) =>
          prev.map((i) =>
            i.id === editingId
              ? { ...i, ...payload, updated_at: new Date().toISOString() }
              : i
          )
        );
        showTempNotice(`Updated blueprint "${payload.title}".`);
      } else {
        const created: Idea = {
          id: `idea-${Date.now()}`,
          ...payload,
          status: 'brainstorm',
          author_id: currentUser.id,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        setIdeas((prev) => [created, ...prev]);
        setExpandedId(created.id);
        showTempNotice(`Published blueprint "${created.title}".`);
      }
      setSaving(false);
      setStudioOpen(false);
      return;
    }

    if (editingId) {
      const { data, error: updErr } = await supabase
        .from('ideas')
        .update(payload)
        .eq('id', editingId)
        .select('*')
        .single();

      setSaving(false);
      if (updErr) {
        setError(
          updErr.message.includes('column')
            ? `${updErr.message} — Run supabase/migrations/007_ideas_blueprint_fields.sql in Supabase SQL Editor.`
            : updErr.message
        );
        return;
      }
      if (data) {
        const normalized = normalizeIdea(data as Idea);
        setIdeas((prev) => prev.map((i) => (i.id === editingId ? normalized : i)));
        setStudioOpen(false);
        showTempNotice(`Updated blueprint "${normalized.title}".`);
      }
      return;
    }

    const { data, error: insErr } = await supabase
      .from('ideas')
      .insert({
        ...payload,
        status: 'brainstorm',
        author_id: currentUser.id,
      })
      .select('*')
      .single();

    setSaving(false);
    if (insErr) {
      setError(
        insErr.message.includes('column')
          ? `${insErr.message} — Run supabase/migrations/007_ideas_blueprint_fields.sql in Supabase SQL Editor.`
          : insErr.message
      );
      return;
    }
    if (data) {
      const normalized = normalizeIdea(data as Idea);
      setIdeas((prev) => [normalized, ...prev]);
      setExpandedId(normalized.id);
      setStudioOpen(false);
      showTempNotice(`Published blueprint "${normalized.title}".`);
    }
  };

  const handleToggleCardStep = async (idea: Idea, stepId: string) => {
    const nextSteps = idea.steps.map((s) =>
      s.id === stepId ? { ...s, done: !s.done } : s
    );
    setIdeas((prev) =>
      prev.map((i) => (i.id === idea.id ? { ...i, steps: nextSteps } : i))
    );
    if (!initialIdeas) {
      const { error: updErr } = await supabase
        .from('ideas')
        .update({ steps: nextSteps })
        .eq('id', idea.id);
      if (updErr) setError(updErr.message);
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
    const bomLines =
      idea.bom.length > 0
        ? [
            '',
            '## Bill of Materials (BOM)',
            '',
            '| Part | Spec | Qty | Unit ($) | Status |',
            '| --- | --- | ---: | ---: | --- |',
            ...idea.bom.map(
              (b) => `| ${b.name} | ${b.spec || '-'} | ${b.qty} | ${b.unit_cost.toFixed(2)} | ${b.status} |`
            ),
            '',
            `**Estimated Total:** $${computeBomTotal(idea.bom).toFixed(2)}`,
          ]
        : [];
    const stepLines =
      idea.steps.length > 0
        ? [
            '',
            '## Build / Research Steps',
            '',
            ...idea.steps.map((s) => `- [${s.done ? 'x' : ' '}] ${s.title}`),
          ]
        : [];

    const content = [
      `# ${idea.title}`,
      '',
      `- **Type:** ${idea.category === 'research_idea' ? 'Research Idea' : 'Team Idea'}`,
      `- **Discipline:** ${getDisciplineMeta(idea.discipline).label}`,
      `- **Status:** ${getStatusMeta(idea.status).label}`,
      ...(idea.problem_statement ? ['', '## Problem / Opportunity', '', idea.problem_statement] : []),
      '',
      '## Proposed Concept',
      '',
      idea.summary || '_No summary provided._',
      ...(idea.hypothesis ? ['', '## Research Hypothesis', '', idea.hypothesis] : []),
      ...(idea.success_metrics ? ['', '## Success Metrics', '', idea.success_metrics] : []),
      ...bomLines,
      ...stepLines,
      ...(idea.reference_urls.length > 0
        ? ['', '## References', '', ...idea.reference_urls.map((u) => `- ${u}`)]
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
    showTempNotice(`Exported full blueprint "${idea.title}" to Obsidian Vault.`);
  };

  const handleCreateTask = async (idea: Idea) => {
    const { error: insErr } = await supabase.from('mission_tasks').insert({
      title: `Build/Explore: ${idea.title}`,
      description: [idea.problem_statement, idea.summary, idea.hypothesis]
        .filter(Boolean)
        .join('\n\n'),
      discipline: idea.discipline,
      status: 'todo',
      priority: 'medium',
      milestone: idea.category === 'research_idea' ? 'Research' : 'Prototype',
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

  const scopedIdeas = useMemo(
    () => (fixedDiscipline ? ideas.filter((i) => i.discipline === fixedDiscipline) : ideas),
    [ideas, fixedDiscipline]
  );

  const filteredIdeas = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = scopedIdeas.filter((idea) => {
      if (categoryFilter !== 'all' && idea.category !== categoryFilter) return false;
      if (!fixedDiscipline && disciplineFilter !== 'all' && idea.discipline !== disciplineFilter) {
        return false;
      }
      if (statusFilter !== 'all' && idea.status !== statusFilter) return false;
      if (!q) return true;
      return (
        idea.title.toLowerCase().includes(q) ||
        idea.summary.toLowerCase().includes(q) ||
        idea.problem_statement.toLowerCase().includes(q) ||
        idea.hypothesis.toLowerCase().includes(q) ||
        idea.tags.some((t) => t.toLowerCase().includes(q)) ||
        idea.bom.some((b) => b.name.toLowerCase().includes(q))
      );
    });

    if (sortBy === 'votes') {
      return [...list].sort(
        (a, b) => (voteCountMap.get(b.id) ?? 0) - (voteCountMap.get(a.id) ?? 0)
      );
    }
    return list;
  }, [
    scopedIdeas,
    categoryFilter,
    fixedDiscipline,
    disciplineFilter,
    statusFilter,
    query,
    sortBy,
    voteCountMap,
  ]);

  const draftBomTotal = useMemo(() => computeBomTotal(draftBom), [draftBom]);
  const draftDoneSteps = useMemo(
    () => draftSteps.filter((s) => s.done).length,
    [draftSteps]
  );

  if (migrationMissing) {
    return (
      <div className="mc-panel mx-auto max-w-2xl rounded-2xl p-6 sm:p-8">
        <div className="mb-3 inline-flex rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 font-mono text-[11px] text-amber-300">
          MIGRATIONS 006 &amp; 007 REQUIRED
        </div>
        <h1 className="text-xl font-semibold text-slate-100">
          Run Ideas Hub SQL Migrations in Supabase
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Run <code className="text-cyan-300">supabase/migrations/006_ideas_hub.sql</code> and{' '}
          <code className="text-cyan-300">supabase/migrations/007_ideas_blueprint_fields.sql</code>{' '}
          in Supabase SQL Editor to enable the Idea Blueprint Studio.
        </p>
      </div>
    );
  }

  const fixedMeta = fixedDiscipline ? getDisciplineMeta(fixedDiscipline) : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            className={`flex items-center gap-2.5 font-semibold text-slate-100 ${
              compactHeader ? 'text-lg' : 'text-xl'
            }`}
          >
            <Lightbulb className="h-5 w-5 text-amber-400" />
            {fixedMeta ? `${fixedMeta.label} Idea & Research Studio` : 'Idea & Research Studio'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Frame the problem, sketch your concept on the blueprint canvas, plan the BOM, and break
            down build/research steps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => (studioOpen ? setStudioOpen(false) : openNewStudio())}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300"
          >
            <Plus className="h-4 w-4" />
            {studioOpen ? 'Close Studio' : 'New Idea Blueprint'}
          </button>
        </div>
      </div>

      {/* Starter Templates Quick-Launch Strip */}
      {!studioOpen && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800/80 bg-[#0A101C]/80 px-3.5 py-2.5">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            Start from template:
          </span>
          {STARTER_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => openNewStudio(tpl)}
              className="rounded-lg border border-slate-700/80 bg-[#070B12] px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-amber-400/50 hover:text-amber-200"
            >
              + {tpl.label}
            </button>
          ))}
        </div>
      )}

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

      {/* Discipline Switcher Strip (Global Ideas Hub only) */}
      {!fixedDiscipline && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setDisciplineFilter('all')}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              disciplineFilter === 'all'
                ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
                : 'border-slate-800 bg-[#0D131F] text-slate-400 hover:border-slate-700 hover:text-slate-200'
            }`}
          >
            All Disciplines ({ideas.length})
          </button>
          {DISCIPLINES.map((d) => {
            const count = ideas.filter((i) => i.discipline === d.id).length;
            const active = disciplineFilter === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setDisciplineFilter(d.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? d.badgeClass
                    : 'border-slate-800 bg-[#0D131F] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${d.dotClass}`} />
                <span>{d.label}</span>
                <span className="font-mono text-[10px] opacity-75">({count})</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Guided 4-Step Blueprint Studio (Create / Edit) */}
      {studioOpen && (
        <form
          onSubmit={handleSaveStudio}
          className="mc-panel-elevated space-y-4 rounded-2xl border border-amber-500/30 p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-widest text-amber-300">
                {editingId ? 'Edit Idea Blueprint' : 'New Idea Blueprint'}
              </div>
              <h3 className="text-sm font-semibold text-slate-100">
                {draftTitle.trim() || 'Untitled Engineering / Research Concept'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setStudioOpen(false)}
              aria-label="Close studio"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 4-Step Studio Tabs */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="tablist">
            {(
              [
                {
                  id: 'frame',
                  num: '1',
                  label: 'Frame Idea',
                  sub: 'Problem & concept',
                  icon: Compass,
                },
                {
                  id: 'sketch',
                  num: '2',
                  label: 'Sketch Pad',
                  sub: draftSketch ? 'Sketch ready' : 'Draw or upload',
                  icon: Pencil,
                },
                {
                  id: 'bom',
                  num: '3',
                  label: 'BOM',
                  sub: `${draftBom.length} parts · $${draftBomTotal.toFixed(0)}`,
                  icon: Package,
                },
                {
                  id: 'steps',
                  num: '4',
                  label: 'Steps',
                  sub: `${draftDoneSteps}/${draftSteps.length} done`,
                  icon: ListChecks,
                },
              ] as const
            ).map(({ id, num, label, sub, icon: Icon }) => {
              const active = studioTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStudioTab(id)}
                  className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                    active
                      ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-100'
                      : 'border-slate-800 bg-[#070B12]/80 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                      active ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {num}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-xs font-semibold">
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{label}</span>
                    </div>
                    <div className="truncate text-[10px] opacity-75">{sub}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* TAB 1: FRAME */}
          {studioTab === 'frame' && (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-12">
                <div className="sm:col-span-6">
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                    Idea Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    placeholder="e.g. Tendon-driven compliant gripper with tactile tips"
                    className="w-full rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                    Category
                  </label>
                  <select
                    aria-label="Idea type"
                    value={draftCategory}
                    onChange={(e) => setDraftCategory(e.target.value as IdeaCategory)}
                    className="w-full rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
                  >
                    <option value="research_idea">Research Idea</option>
                    <option value="idea">Team / Hardware Idea</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                    Discipline
                  </label>
                  <select
                    aria-label="Idea discipline"
                    value={fixedDiscipline ?? draftDiscipline}
                    disabled={Boolean(fixedDiscipline)}
                    onChange={(e) => setDraftDiscipline(e.target.value as DisciplineId)}
                    className="w-full rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100 disabled:opacity-70"
                  >
                    {DISCIPLINES.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-amber-300">
                    Problem / Opportunity (Why build or research this?)
                  </label>
                  <textarea
                    rows={3}
                    value={draftProblem}
                    onChange={(e) => setDraftProblem(e.target.value)}
                    placeholder="What bottleneck, failure mode, or open question does this solve?"
                    className="w-full rounded-lg border border-slate-700 bg-[#070B12] p-2.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-cyan-300">
                    Proposed Concept / Architecture *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={draftSummary}
                    onChange={(e) => setDraftSummary(e.target.value)}
                    placeholder="How does the idea work? Key mechanism, algorithm, or approach..."
                    className="w-full rounded-lg border border-slate-700 bg-[#070B12] p-2.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-sky-300">
                    Research Hypothesis / Key Question
                  </label>
                  <textarea
                    rows={2}
                    value={draftHypothesis}
                    onChange={(e) => setDraftHypothesis(e.target.value)}
                    placeholder="If we test X, we expect Y improvement over baseline..."
                    className="w-full rounded-lg border border-slate-700 bg-[#070B12] p-2.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-emerald-300">
                    Success Metrics (How do we prove it works?)
                  </label>
                  <textarea
                    rows={2}
                    value={draftMetrics}
                    onChange={(e) => setDraftMetrics(e.target.value)}
                    placeholder="e.g. Payload > 2 kg, latency < 8 ms, cost < $120..."
                    className="w-full rounded-lg border border-slate-700 bg-[#070B12] p-2.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={draftRefs}
                  onChange={(e) => setDraftRefs(e.target.value)}
                  placeholder="Reference links (arXiv, GitHub, datasheets — comma-separated)"
                  className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
                />
                <input
                  type="text"
                  value={draftTags}
                  onChange={(e) => setDraftTags(e.target.value)}
                  placeholder="Tags (comma-separated, e.g. gripper, mpc, v1)"
                  className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
                />
              </div>
            </div>
          )}

          {/* TAB 2: SKETCH PAD */}
          {studioTab === 'sketch' && (
            <IdeaSketchPad value={draftSketch} onChange={setDraftSketch} />
          )}

          {/* TAB 3: BOM */}
          {studioTab === 'bom' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-slate-100">
                    Bill of Materials (Parts, Sensors, Materials, Compute)
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Track required components, specs, vendor links, and estimated cost.
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-300">
                    Est. Total: ${draftBomTotal.toFixed(2)}
                  </span>
                  <button
                    type="button"
                    onClick={handleAddBomRow}
                    className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Part
                  </button>
                </div>
              </div>

              {draftBom.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-700 bg-[#070B12]/60 p-6 text-center text-xs text-slate-400">
                  No BOM items yet. Click <strong>+ Add Part</strong> to list motors, sensors,
                  reagents, airframes, or compute hardware.
                </div>
              ) : (
                <div className="space-y-2">
                  {draftBom.map((row) => (
                    <div
                      key={row.id}
                      className="grid items-center gap-2 rounded-xl border border-slate-800 bg-[#070B12] p-2.5 sm:grid-cols-12"
                    >
                      <input
                        type="text"
                        value={row.name}
                        onChange={(e) => handleUpdateBomRow(row.id, { name: e.target.value })}
                        placeholder="Part name *"
                        aria-label="BOM part name"
                        className="rounded-md border border-slate-700 bg-[#0D131F] px-2.5 py-1.5 text-xs text-slate-100 sm:col-span-3"
                      />
                      <input
                        type="text"
                        value={row.spec}
                        onChange={(e) => handleUpdateBomRow(row.id, { spec: e.target.value })}
                        placeholder="Spec / rating / vendor"
                        aria-label="BOM part spec"
                        className="rounded-md border border-slate-700 bg-[#0D131F] px-2.5 py-1.5 text-xs text-slate-100 sm:col-span-3"
                      />
                      <input
                        type="number"
                        min={1}
                        value={row.qty}
                        onChange={(e) =>
                          handleUpdateBomRow(row.id, { qty: Math.max(1, Number(e.target.value) || 1) })
                        }
                        aria-label="BOM quantity"
                        className="rounded-md border border-slate-700 bg-[#0D131F] px-2 py-1.5 text-xs text-slate-100 sm:col-span-1"
                      />
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={row.unit_cost}
                        onChange={(e) =>
                          handleUpdateBomRow(row.id, {
                            unit_cost: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        placeholder="$ unit"
                        aria-label="BOM unit cost"
                        className="rounded-md border border-slate-700 bg-[#0D131F] px-2 py-1.5 text-xs text-slate-100 sm:col-span-2"
                      />
                      <select
                        value={row.status}
                        onChange={(e) =>
                          handleUpdateBomRow(row.id, {
                            status: e.target.value as BomItemStatus,
                          })
                        }
                        aria-label="BOM status"
                        className="rounded-md border border-slate-700 bg-[#0D131F] px-2 py-1.5 text-xs text-slate-200 sm:col-span-2"
                      >
                        <option value="need">Need</option>
                        <option value="ordered">Ordered</option>
                        <option value="have">Have</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => handleRemoveBomRow(row.id)}
                        aria-label="Remove BOM part"
                        className="flex justify-center rounded p-1.5 text-slate-500 hover:text-rose-300 sm:col-span-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: STEPS */}
          {studioTab === 'steps' && (
            <div className="space-y-3">
              <div>
                <div className="text-xs font-semibold text-slate-100">
                  Execution &amp; Validation Steps
                </div>
                <div className="text-[11px] text-slate-400">
                  Break the idea into concrete milestones and optionally assign an owner to each
                  step.
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={newStepTitle}
                  onChange={(e) => setNewStepTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddStep();
                    }
                  }}
                  placeholder="Add next step (e.g. Simulate thermal load in OpenFOAM)..."
                  className="min-w-[220px] flex-1 rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
                />
                <select
                  aria-label="Step owner"
                  value={newStepOwner}
                  onChange={(e) => setNewStepOwner(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-200"
                >
                  <option value="">Unassigned</option>
                  {activeMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.display_name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddStep}
                  className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Step
                </button>
              </div>

              {draftSteps.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-700 bg-[#070B12]/60 p-6 text-center text-xs text-slate-400">
                  No steps added yet. Outline what happens first, second, and how you will test it.
                </div>
              ) : (
                <ol className="space-y-2">
                  {draftSteps.map((step, idx) => {
                    const owner = step.owner_id ? memberMap.get(step.owner_id) : null;
                    return (
                      <li
                        key={step.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#070B12] px-3 py-2 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleDraftStep(step.id)}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          {step.done ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                          ) : (
                            <Circle className="h-4 w-4 shrink-0 text-slate-600" />
                          )}
                          <span className="font-mono text-[10px] text-slate-500">
                            {idx + 1}.
                          </span>
                          <span
                            className={`truncate ${
                              step.done ? 'text-slate-500 line-through' : 'text-slate-100'
                            }`}
                          >
                            {step.title}
                          </span>
                        </button>
                        <div className="flex shrink-0 items-center gap-2">
                          {owner && (
                            <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] text-cyan-300">
                              {owner.display_name}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveDraftStep(step.id)}
                            aria-label={`Remove step ${step.title}`}
                            className="rounded p-1 text-slate-500 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          )}

          {/* Studio Footer Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
            <div className="flex items-center gap-2">
              {studioTab !== 'frame' && (
                <button
                  type="button"
                  onClick={() => {
                    const order: StudioTab[] = ['frame', 'sketch', 'bom', 'steps'];
                    setStudioTab(order[Math.max(0, order.indexOf(studioTab) - 1)]);
                  }}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                >
                  ← Back
                </button>
              )}
              {studioTab !== 'steps' && (
                <button
                  type="button"
                  onClick={() => {
                    const order: StudioTab[] = ['frame', 'sketch', 'bom', 'steps'];
                    setStudioTab(order[Math.min(order.length - 1, order.indexOf(studioTab) + 1)]);
                  }}
                  className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20"
                >
                  Next Step →
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStudioOpen(false)}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-amber-400 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
              >
                {saving
                  ? 'Saving...'
                  : editingId
                    ? 'Save Blueprint Changes'
                    : 'Publish Idea Blueprint'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Search & Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0D131F] p-1">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'research_idea', label: 'Research' },
              { id: 'idea', label: 'Team / HW' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                categoryFilter === tab.id
                  ? 'bg-cyan-500/20 text-cyan-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ideas, hypotheses, BOM parts, or tags..."
            className="w-full rounded-lg border border-slate-800 bg-[#0D131F] py-2 pr-3 pl-8 text-xs text-slate-200"
          />
        </div>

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
          <option value="newest">Newest</option>
          <option value="votes">Top Voted</option>
        </select>
      </div>

      {/* Idea Blueprint Cards */}
      {loading ? (
        <div className="mc-panel rounded-2xl py-10 text-center font-mono text-xs text-slate-500">
          LOADING IDEA BLUEPRINTS...
        </div>
      ) : filteredIdeas.length === 0 ? (
        <div className="mc-panel rounded-2xl p-8 text-center">
          <Lightbulb className="mx-auto h-8 w-8 text-amber-400/50" />
          <p className="mt-2 text-xs text-slate-400">
            No {fixedMeta ? `${fixedMeta.label} ` : ''}idea blueprints yet. Click{' '}
            <strong>New Idea Blueprint</strong> or pick a starter template above to sketch, frame,
            and plan your first idea.
          </p>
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
            const isExpanded = expandedId === idea.id;
            const bomTotal = computeBomTotal(idea.bom);
            const doneSteps = idea.steps.filter((s) => s.done).length;
            const stepPct =
              idea.steps.length > 0 ? Math.round((doneSteps / idea.steps.length) * 100) : 0;

            return (
              <article
                key={idea.id}
                className="mc-panel mc-card-hover flex flex-col justify-between overflow-hidden rounded-2xl"
              >
                {/* Sketch Banner Thumbnail if present */}
                {idea.sketch_data && (
                  <div className="relative border-b border-slate-800 bg-[#070B12]">
                    <img
                      src={idea.sketch_data}
                      alt={`Sketch for ${idea.title}`}
                      className="max-h-48 w-full object-contain"
                    />
                    <span className="absolute top-2 left-2 rounded border border-cyan-500/40 bg-[#070B12]/85 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
                      BLUEPRINT SKETCH
                    </span>
                  </div>
                )}

                <div className="flex flex-1 flex-col justify-between p-4">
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
                          {idea.category === 'research_idea' ? 'RESEARCH' : 'TEAM IDEA'}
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

                    <h3 className="mt-2.5 text-sm font-semibold text-slate-100">{idea.title}</h3>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      Proposed by {author?.display_name ?? 'Team Member'}
                    </div>

                    {idea.problem_statement && (
                      <div className="mt-2.5 rounded-lg border border-amber-500/20 bg-amber-500/5 px-2.5 py-2">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-amber-300">
                          Problem
                        </div>
                        <p className="mt-0.5 text-xs text-slate-200">{idea.problem_statement}</p>
                      </div>
                    )}

                    {idea.summary && (
                      <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-300">
                        {idea.summary}
                      </p>
                    )}

                    {idea.hypothesis && (
                      <div className="mt-2 rounded-lg border border-sky-500/20 bg-sky-500/5 px-2.5 py-2">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-sky-300">
                          Hypothesis
                        </div>
                        <p className="mt-0.5 text-xs text-slate-200">{idea.hypothesis}</p>
                      </div>
                    )}

                    {idea.success_metrics && (
                      <div className="mt-2 text-[11px] text-emerald-300/90">
                        <strong className="font-mono uppercase">Target:</strong>{' '}
                        {idea.success_metrics}
                      </div>
                    )}

                    {/* Blueprint Summary Strip: BOM + Steps Progress */}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditStudio(idea, 'bom')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#070B12] px-2.5 py-1 text-[11px] text-slate-300 hover:border-cyan-500/40"
                      >
                        <Package className="h-3 w-3 text-emerald-400" />
                        <span>
                          BOM: {idea.bom.length} parts
                          {bomTotal > 0 ? ` · $${bomTotal.toFixed(0)}` : ''}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : idea.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#070B12] px-2.5 py-1 text-[11px] text-slate-300 hover:border-cyan-500/40"
                      >
                        <ClipboardList className="h-3 w-3 text-cyan-400" />
                        <span>
                          Steps: {doneSteps}/{idea.steps.length}
                        </span>
                      </button>

                      {idea.steps.length > 0 && (
                        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full bg-emerald-400 transition-all"
                            style={{ width: `${stepPct}%` }}
                          />
                        </div>
                      )}
                    </div>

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

                  {/* Expanded Blueprint Detail (BOM Table + Interactive Steps + References + Comments) */}
                  {isExpanded && (
                    <div className="mt-4 space-y-3 border-t border-slate-800 pt-3">
                      {idea.bom.length > 0 && (
                        <div>
                          <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                            Bill of Materials (${bomTotal.toFixed(2)})
                          </div>
                          <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#070B12]">
                            <table className="w-full text-left text-[11px]">
                              <thead className="border-b border-slate-800 text-slate-400">
                                <tr>
                                  <th className="px-2.5 py-1.5">Part</th>
                                  <th className="px-2.5 py-1.5">Spec</th>
                                  <th className="px-2.5 py-1.5 text-right">Qty</th>
                                  <th className="px-2.5 py-1.5 text-right">Cost</th>
                                  <th className="px-2.5 py-1.5">Status</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-800/70 text-slate-200">
                                {idea.bom.map((b) => (
                                  <tr key={b.id}>
                                    <td className="px-2.5 py-1.5 font-medium">{b.name}</td>
                                    <td className="px-2.5 py-1.5 text-slate-400">{b.spec || '—'}</td>
                                    <td className="px-2.5 py-1.5 text-right font-mono">{b.qty}</td>
                                    <td className="px-2.5 py-1.5 text-right font-mono">
                                      ${(b.qty * b.unit_cost).toFixed(2)}
                                    </td>
                                    <td className="px-2.5 py-1.5 font-mono text-[10px] uppercase text-cyan-300">
                                      {b.status}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {idea.steps.length > 0 && (
                        <div>
                          <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-cyan-300">
                            Build / Research Steps ({doneSteps}/{idea.steps.length})
                          </div>
                          <ul className="space-y-1.5">
                            {idea.steps.map((s) => {
                              const owner = s.owner_id ? memberMap.get(s.owner_id) : null;
                              return (
                                <li key={s.id}>
                                  <button
                                    type="button"
                                    onClick={() => void handleToggleCardStep(idea, s.id)}
                                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#070B12] px-2.5 py-1.5 text-left text-xs hover:border-cyan-500/40"
                                  >
                                    <span className="flex items-center gap-2">
                                      {s.done ? (
                                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                                      ) : (
                                        <Circle className="h-3.5 w-3.5 text-slate-600" />
                                      )}
                                      <span
                                        className={
                                          s.done ? 'text-slate-500 line-through' : 'text-slate-200'
                                        }
                                      >
                                        {s.title}
                                      </span>
                                    </span>
                                    {owner && (
                                      <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] text-cyan-300">
                                        {owner.display_name}
                                      </span>
                                    )}
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}

                      {idea.reference_urls.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {idea.reference_urls.map((url, idx) => (
                            <a
                              key={`${idea.id}-ref-${idx}`}
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#070B12] px-2 py-0.5 text-[11px] text-sky-300 hover:border-sky-500/40"
                            >
                              Reference {idx + 1}
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          ))}
                        </div>
                      )}

                      {/* Discussion Comments */}
                      <div className="space-y-2 border-t border-slate-800/80 pt-2.5">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                          Discussion ({ideaComments.length})
                        </div>
                        {ideaComments.map((c) => {
                          const cAuthor = memberMap.get(c.author_id);
                          return (
                            <div
                              key={c.id}
                              className="rounded-lg border border-slate-800 bg-[#070B12] px-3 py-2 text-xs"
                            >
                              <div className="font-medium text-cyan-300">
                                {cAuthor?.display_name ?? 'Member'}
                              </div>
                              <p className="mt-0.5 whitespace-pre-wrap text-slate-300">{c.body}</p>
                            </div>
                          );
                        })}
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
                            placeholder="Add feedback, trade-offs, or questions..."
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
                    </div>
                  )}

                  {/* Footer Actions */}
                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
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
                        onClick={() => setExpandedId(isExpanded ? null : idea.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#070B12] px-2.5 py-1 text-[11px] text-slate-200 hover:border-cyan-500/40 hover:text-cyan-200"
                      >
                        <MessageSquare className="h-3 w-3" />
                        <span>{isExpanded ? 'Hide Blueprint' : `Open (${ideaComments.length})`}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditStudio(idea, 'frame')}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#070B12] px-2 py-1 text-[11px] text-slate-300 hover:border-amber-400/40 hover:text-amber-200"
                      >
                        <Edit3 className="h-3 w-3" />
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleSendToVault(idea)}
                        className="inline-flex items-center gap-1 rounded-md border border-violet-500/30 bg-violet-500/10 px-2 py-1 text-[11px] text-violet-200 hover:bg-violet-500/20"
                      >
                        <FileText className="h-3 w-3" />
                        Vault
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleCreateTask(idea)}
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-200 hover:bg-emerald-500/20"
                      >
                        <CheckSquare className="h-3 w-3" />
                        Task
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
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
