import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BookOpen,
  BookmarkPlus,
  ExternalLink,
  FileText,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { DISCIPLINES, getDisciplineMeta, type DisciplineId } from '../../lib/constants';
import type { Profile, ResearchPaper } from '../../lib/database.types';
import { supabase } from '../../lib/supabase';
import { slugifyNoteTitle } from '../vault/obsidianUtils';

interface ResearchLibraryPageProps {
  currentUser: Profile;
  initialPapers?: ResearchPaper[];
}

interface SearchHit {
  external_id: string;
  title: string;
  authors: string[];
  abstract: string;
  url: string;
  pdf_url: string;
  published_year: number | null;
  source: 'arxiv' | 'semantic_scholar';
}

export function ResearchLibraryPage({
  currentUser,
  initialPapers,
}: ResearchLibraryPageProps) {
  const [papers, setPapers] = useState<ResearchPaper[]>(initialPapers ?? []);
  const [loading, setLoading] = useState(!initialPapers);
  const [migrationMissing, setMigrationMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Saved library filters
  const [libraryQuery, setLibraryQuery] = useState('');
  const [disciplineFilter, setDisciplineFilter] = useState<string>('all');

  // Live arXiv search
  const [arxivQuery, setArxivQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchHits, setSearchHits] = useState<SearchHit[]>([]);
  const [saveDiscipline, setSaveDiscipline] = useState<DisciplineId>(currentUser.discipline);

  // Manual paper form
  const [showManual, setShowManual] = useState(false);
  const [mTitle, setMTitle] = useState('');
  const [mAuthors, setMAuthors] = useState('');
  const [mUrl, setMUrl] = useState('');
  const [mYear, setMYear] = useState('2026');
  const [mAbstract, setMAbstract] = useState('');
  const [mTags, setMTags] = useState('');

  const loadPapers = useCallback(async () => {
    if (initialPapers) return;
    setLoading(true);
    const { data, error: err } = await supabase
      .from('research_papers')
      .select('*')
      .order('created_at', { ascending: false });
    if (err) {
      if (err.code === '42P01' || err.message.includes('research_papers')) {
        setMigrationMissing(true);
      } else {
        setError(err.message);
      }
      setLoading(false);
      return;
    }
    setPapers((data ?? []) as ResearchPaper[]);
    setLoading(false);
  }, [initialPapers]);

  useEffect(() => {
    void loadPapers();
  }, [loadPapers]);

  const handleArxivSearch = async (e: FormEvent) => {
    e.preventDefault();
    const q = arxivQuery.trim();
    if (!q) return;
    setSearching(true);
    setError(null);
    try {
      const resp = await fetch(
        `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(q)}&start=0&max_results=6`
      );
      if (!resp.ok) throw new Error(`arXiv returned HTTP ${resp.status}`);
      const xmlText = await resp.text();
      const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
      const entries = Array.from(doc.querySelectorAll('entry'));
      const hits: SearchHit[] = entries.map((entry) => {
        const idUrl = entry.querySelector('id')?.textContent?.trim() ?? '';
        const title = (entry.querySelector('title')?.textContent ?? '').replace(/\s+/g, ' ').trim();
        const summary = (entry.querySelector('summary')?.textContent ?? '')
          .replace(/\s+/g, ' ')
          .trim();
        const published = entry.querySelector('published')?.textContent?.slice(0, 4);
        const authors = Array.from(entry.querySelectorAll('author > name'))
          .map((n) => n.textContent?.trim() ?? '')
          .filter(Boolean);
        const pdfLink =
          Array.from(entry.querySelectorAll('link'))
            .find((l) => l.getAttribute('title') === 'pdf')
            ?.getAttribute('href') ?? idUrl.replace('/abs/', '/pdf/');

        return {
          external_id: idUrl.split('/').pop() ?? idUrl,
          title,
          authors,
          abstract: summary,
          url: idUrl,
          pdf_url: pdfLink,
          published_year: published ? Number(published) : null,
          source: 'arxiv',
        };
      });
      setSearchHits(hits);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? `arXiv search failed (${err.message}). You can still add papers manually below.`
          : 'arXiv search failed.'
      );
    } finally {
      setSearching(false);
    }
  };

  const handleSaveHit = async (hit: SearchHit) => {
    setError(null);
    const { data, error: insErr } = await supabase
      .from('research_papers')
      .insert({
        title: hit.title,
        authors: hit.authors,
        abstract: hit.abstract,
        url: hit.url,
        pdf_url: hit.pdf_url,
        source: hit.source,
        external_id: hit.external_id,
        published_year: hit.published_year,
        discipline: saveDiscipline,
        tags: [hit.source],
        saved_by: currentUser.id,
      })
      .select('*')
      .single();
    if (insErr) {
      setError(insErr.message);
      return;
    }
    if (data) {
      setPapers((prev) => [data as ResearchPaper, ...prev]);
      setNotice(`Saved "${hit.title}" to Research Library.`);
      setTimeout(() => setNotice(null), 3000);
    }
  };

  const handleManualSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!mTitle.trim()) return;
    const { data, error: insErr } = await supabase
      .from('research_papers')
      .insert({
        title: mTitle.trim(),
        authors: mAuthors
          .split(',')
          .map((a) => a.trim())
          .filter(Boolean),
        abstract: mAbstract.trim(),
        url: mUrl.trim(),
        pdf_url: mUrl.trim(),
        source: 'manual',
        published_year: Number(mYear) || null,
        discipline: saveDiscipline,
        tags: mTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        saved_by: currentUser.id,
      })
      .select('*')
      .single();
    if (insErr) {
      setError(insErr.message);
      return;
    }
    if (data) {
      setPapers((prev) => [data as ResearchPaper, ...prev]);
      setMTitle('');
      setMAuthors('');
      setMUrl('');
      setMAbstract('');
      setMTags('');
      setShowManual(false);
    }
  };

  const handleSendToVault = async (paper: ResearchPaper) => {
    const slug = `${slugifyNoteTitle(paper.title).slice(0, 48)}-${paper.id.slice(0, 6)}`;
    const content = [
      `# ${paper.title}`,
      '',
      `- **Authors:** ${paper.authors.join(', ') || 'Unknown'}`,
      `- **Year:** ${paper.published_year ?? 'N/A'}`,
      paper.url ? `- **Link:** [Read Paper](${paper.url})` : '',
      '',
      '## Abstract',
      '',
      paper.abstract || '_No abstract saved._',
      '',
      '## Team Notes',
      '',
      paper.notes || '- Add key takeaways for FEAR Robot here.',
    ]
      .filter((l) => l !== '')
      .join('\n');

    const { error: insErr } = await supabase.from('vault_notes').insert({
      slug,
      title: `Paper — ${paper.title}`,
      folder: 'Research',
      content,
      tags: Array.from(new Set(['paper', paper.discipline, ...paper.tags])),
      discipline: paper.discipline,
      author_id: currentUser.id,
      updated_by: currentUser.id,
    });
    if (insErr) {
      setError(insErr.message);
      return;
    }
    setNotice(`Sent "${paper.title}" to Obsidian Team Vault (Research folder).`);
    setTimeout(() => setNotice(null), 3500);
  };

  const handleDelete = async (paper: ResearchPaper) => {
    const { error: delErr } = await supabase.from('research_papers').delete().eq('id', paper.id);
    if (!delErr) {
      setPapers((prev) => prev.filter((p) => p.id !== paper.id));
    }
  };

  const filteredPapers = useMemo(() => {
    const q = libraryQuery.trim().toLowerCase();
    return papers.filter((p) => {
      if (disciplineFilter !== 'all' && p.discipline !== disciplineFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.abstract.toLowerCase().includes(q) ||
        p.authors.some((a) => a.toLowerCase().includes(q)) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [papers, libraryQuery, disciplineFilter]);

  if (migrationMissing) {
    return (
      <div className="mc-panel mx-auto max-w-2xl rounded-2xl p-6 sm:p-8">
        <div className="mb-3 inline-flex rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 font-mono text-[11px] text-amber-300">
          MIGRATION 005 REQUIRED
        </div>
        <h1 className="text-xl font-semibold text-slate-100">
          Run 005_debug_research_dashboard.sql in Supabase
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Paste <code className="text-cyan-300">supabase/migrations/005_debug_research_dashboard.sql</code>{' '}
          into Supabase SQL Editor and click <strong>Run</strong>.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2.5 text-xl font-semibold text-slate-100">
            <BookOpen className="h-5 w-5 text-sky-400" />
            Research Library
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Search arXiv live, save papers by discipline, and export literature notes straight to
            Obsidian Vault.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowManual((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D131F] px-3 py-2 text-xs font-medium text-slate-200 hover:border-sky-400/50"
        >
          <Plus className="h-4 w-4" />
          Add Paper Manually
        </button>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs text-rose-200">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {/* Live arXiv Search Bar */}
      <form onSubmit={handleArxivSearch} className="mc-panel-elevated space-y-3 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-sky-400" />
            <input
              type="text"
              value={arxivQuery}
              onChange={(e) => setArxivQuery(e.target.value)}
              placeholder="Search arXiv papers (e.g. quadruped MPC, Vision-Language-Action, OpenFOAM)..."
              className="w-full rounded-lg border border-slate-700 bg-[#070B12] py-2 pr-3 pl-9 text-xs text-slate-100"
            />
          </div>
          <select
            aria-label="Target discipline for saved papers"
            value={saveDiscipline}
            onChange={(e) => setSaveDiscipline(e.target.value as DisciplineId)}
            className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-200"
          >
            {DISCIPLINES.map((d) => (
              <option key={d.id} value={d.id}>
                Save to: {d.label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={searching}
            className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
          >
            {searching ? 'Searching arXiv...' : 'Search arXiv'}
          </button>
        </div>

        {searchHits.length > 0 && (
          <div className="space-y-2 border-t border-slate-800 pt-3">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-sky-300">
              <span>arXiv Results ({searchHits.length})</span>
              <button
                type="button"
                onClick={() => setSearchHits([])}
                className="text-slate-400 hover:text-slate-200"
              >
                Clear
              </button>
            </div>
            <div className="grid gap-2 md:grid-cols-2">
              {searchHits.map((hit) => (
                <div
                  key={hit.external_id}
                  className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#070B12]/90 p-3"
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-100">{hit.title}</div>
                    <div className="mt-1 text-[11px] text-slate-400">
                      {hit.authors.slice(0, 3).join(', ')}
                      {hit.published_year ? ` · ${hit.published_year}` : ''}
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <a
                      href={hit.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300"
                    >
                      arXiv <ExternalLink className="h-3 w-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleSaveHit(hit)}
                      className="inline-flex items-center gap-1 rounded-md bg-sky-500/20 px-2.5 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/30"
                    >
                      <BookmarkPlus className="h-3.5 w-3.5" />
                      Save
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </form>

      {/* Manual Add Form */}
      {showManual && (
        <form onSubmit={handleManualSave} className="mc-panel space-y-3 rounded-2xl p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              value={mTitle}
              onChange={(e) => setMTitle(e.target.value)}
              placeholder="Paper title *"
              className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100 sm:col-span-2"
            />
            <input
              type="text"
              value={mAuthors}
              onChange={(e) => setMAuthors(e.target.value)}
              placeholder="Authors (comma-separated)"
              className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
            />
            <input
              type="url"
              value={mUrl}
              onChange={(e) => setMUrl(e.target.value)}
              placeholder="Paper or PDF URL"
              className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
            />
            <input
              type="text"
              value={mYear}
              onChange={(e) => setMYear(e.target.value)}
              placeholder="Year (e.g. 2026)"
              className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
            />
            <input
              type="text"
              value={mTags}
              onChange={(e) => setMTags(e.target.value)}
              placeholder="Tags (comma-separated)"
              className="rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-xs text-slate-100"
            />
          </div>
          <textarea
            rows={2}
            value={mAbstract}
            onChange={(e) => setMAbstract(e.target.value)}
            placeholder="Abstract or summary..."
            className="w-full rounded-lg border border-slate-700 bg-[#070B12] p-2.5 text-xs text-slate-100"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowManual(false)}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-slate-950"
            >
              Save to Library
            </button>
          </div>
        </form>
      )}

      {/* Saved Library Filter */}
      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          value={libraryQuery}
          onChange={(e) => setLibraryQuery(e.target.value)}
          placeholder="Filter saved library by title, author, or tag..."
          className="min-w-[220px] flex-1 rounded-lg border border-slate-800 bg-[#0D131F] px-3 py-2 text-xs text-slate-200"
        />
        <select
          aria-label="Filter saved papers by discipline"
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
      </div>

      {/* Saved Papers Grid */}
      {loading ? (
        <div className="mc-panel rounded-2xl py-10 text-center font-mono text-xs text-slate-500">
          LOADING RESEARCH LIBRARY...
        </div>
      ) : filteredPapers.length === 0 ? (
        <div className="mc-panel rounded-2xl p-8 text-center text-xs text-slate-400">
          No saved papers yet. Search arXiv above or add one manually.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredPapers.map((p) => {
            const disc = getDisciplineMeta(p.discipline);
            return (
              <article
                key={p.id}
                className="mc-panel mc-card-hover flex flex-col justify-between rounded-2xl p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-sm font-semibold text-slate-100">{p.title}</h2>
                    <span className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] ${disc.badgeClass}`}>
                      {disc.shortLabel}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    {p.authors.slice(0, 4).join(', ') || 'Unknown authors'}
                    {p.published_year ? ` · ${p.published_year}` : ''}
                  </div>
                  {p.abstract && (
                    <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-300">
                      {p.abstract}
                    </p>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
                  <div className="flex items-center gap-2">
                    {p.url && (
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300"
                      >
                        Paper <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleSendToVault(p)}
                      className="inline-flex items-center gap-1 rounded border border-violet-500/35 bg-violet-500/10 px-2 py-0.5 text-[11px] text-violet-200 hover:bg-violet-500/20"
                    >
                      <FileText className="h-3 w-3" />
                      To Vault
                    </button>
                  </div>
                  {(p.saved_by === currentUser.id || currentUser.role === 'admin') && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(p)}
                      aria-label="Delete saved paper"
                      className="rounded p-1 text-slate-500 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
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
