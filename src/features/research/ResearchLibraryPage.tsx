import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  BookmarkPlus,
  ExternalLink,
  FileText,
  FileUp,
  Lightbulb,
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
  venue: string;
}

interface OpenAlexWork {
  id?: string;
  title?: string;
  publication_year?: number;
  doi?: string;
  primary_location?: {
    landing_page_url?: string;
    pdf_url?: string;
    source?: { display_name?: string };
  };
  open_access?: { oa_url?: string };
  authorships?: Array<{ author?: { display_name?: string } }>;
  abstract_inverted_index?: Record<string, number[]> | null;
}

function reconstructAbstract(inverted: Record<string, number[]> | null | undefined): string {
  if (!inverted) return '';
  const words: string[] = [];
  for (const [word, positions] of Object.entries(inverted)) {
    for (const pos of positions) {
      words[pos] = word;
    }
  }
  return words.filter(Boolean).join(' ').slice(0, 1200);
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

  // Live OpenAlex Search (indexes arXiv, IEEE, ICRA, IROS, Nature, 250M+ works, CORS-friendly)
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchHits, setSearchHits] = useState<SearchHit[]>([]);
  const [saveDiscipline, setSaveDiscipline] = useState<DisciplineId>(currentUser.discipline);

  // Manual / Upload PDF Paper Form
  const [showManual, setShowManual] = useState(false);
  const [mTitle, setMTitle] = useState('');
  const [mAuthors, setMAuthors] = useState('');
  const [mUrl, setMUrl] = useState('');
  const [mYear, setMYear] = useState('2026');
  const [mAbstract, setMAbstract] = useState('');
  const [mTags, setMTags] = useState('');
  const [mPdfFile, setMPdfFile] = useState<File | null>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);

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

  const handleLiveSearch = async (e: FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSearching(true);
    setError(null);
    try {
      const resp = await fetch(
        `https://api.openalex.org/works?search=${encodeURIComponent(q)}&per-page=8&select=id,title,publication_year,doi,primary_location,open_access,authorships,abstract_inverted_index`
      );
      if (!resp.ok) throw new Error(`Search API returned HTTP ${resp.status}`);
      const json = (await resp.json()) as { results?: OpenAlexWork[] };
      const hits: SearchHit[] = (json.results ?? [])
        .filter((w) => w.title)
        .map((w) => {
          const landingUrl =
            w.primary_location?.landing_page_url ||
            w.doi ||
            w.open_access?.oa_url ||
            w.id ||
            '';
          const pdfUrl = w.primary_location?.pdf_url || w.open_access?.oa_url || '';
          const authors = (w.authorships ?? [])
            .map((a) => a.author?.display_name ?? '')
            .filter(Boolean);
          return {
            external_id: (w.id ?? '').split('/').pop() ?? w.title ?? '',
            title: w.title ?? 'Untitled',
            authors,
            abstract: reconstructAbstract(w.abstract_inverted_index),
            url: landingUrl,
            pdf_url: pdfUrl,
            published_year: w.publication_year ?? null,
            venue: w.primary_location?.source?.display_name ?? 'OpenAlex / arXiv',
          };
        });
      setSearchHits(hits);
      if (hits.length === 0) {
        setNotice('No papers matched that query. Try broader engineering keywords.');
        setTimeout(() => setNotice(null), 3000);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? `Online paper search failed (${err.message}). You can still upload a PDF directly below.`
          : 'Online paper search failed.'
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
        source: 'arxiv',
        external_id: hit.external_id,
        published_year: hit.published_year,
        discipline: saveDiscipline,
        tags: [hit.venue.slice(0, 32)],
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

  const handlePdfSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setMPdfFile(file);
    if (file && !mTitle.trim()) {
      setMTitle(file.name.replace(/\.pdf$/i, '').replace(/[-_]+/g, ' '));
    }
    e.target.value = '';
  };

  const uploadPdfOnline = async (file: File): Promise<string> => {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${currentUser.id}/${Date.now()}-${safeName}`;

    // Try dedicated research-pdfs bucket first; fall back to chat-files so uploads work immediately
    const primary = await supabase.storage.from('research-pdfs').upload(path, file, {
      contentType: file.type || 'application/pdf',
      upsert: false,
    });
    if (!primary.error) {
      return `storage://research-pdfs/${path}`;
    }

    const fallback = await supabase.storage.from('chat-files').upload(path, file, {
      contentType: file.type || 'application/pdf',
      upsert: false,
    });
    if (fallback.error) {
      throw new Error(fallback.error.message);
    }
    return `storage://chat-files/${path}`;
  };

  const handleManualSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!mTitle.trim()) return;
    setUploadingPdf(true);
    setError(null);
    try {
      let storedPdfUrl = mUrl.trim();
      if (mPdfFile) {
        storedPdfUrl = await uploadPdfOnline(mPdfFile);
      }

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
          pdf_url: storedPdfUrl,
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

      if (insErr) throw insErr;
      if (data) {
        setPapers((prev) => [data as ResearchPaper, ...prev]);
        setNotice(
          mPdfFile
            ? `Uploaded "${mPdfFile.name}" online — all FEAR Robot teammates can now read it!`
            : `Saved "${mTitle.trim()}" to Research Library.`
        );
        setTimeout(() => setNotice(null), 4000);
        setMTitle('');
        setMAuthors('');
        setMUrl('');
        setMAbstract('');
        setMTags('');
        setMPdfFile(null);
        setShowManual(false);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save paper');
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleOpenPdf = async (paper: ResearchPaper) => {
    const raw = paper.pdf_url || paper.url;
    if (!raw) return;

    if (raw.startsWith('storage://')) {
      const rest = raw.slice('storage://'.length);
      const slashIdx = rest.indexOf('/');
      const bucket = rest.slice(0, slashIdx);
      const path = rest.slice(slashIdx + 1);
      const { data, error: urlErr } = await supabase.storage
        .from(bucket)
        .createSignedUrl(path, 600);
      if (urlErr || !data?.signedUrl) {
        setError(urlErr?.message ?? 'Could not open uploaded PDF');
        return;
      }
      window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    window.open(raw, '_blank', 'noopener,noreferrer');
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
            Search 250M+ papers online (arXiv, IEEE, ICRA, IROS, Nature) or upload PDFs online so
            every FEAR Robot member can read them.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/ideas"
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
          >
            <Lightbulb className="h-4 w-4" />
            Research Ideas Hub
          </Link>
          <button
            type="button"
            onClick={() => setShowManual((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
          >
            <Plus className="h-4 w-4" />
            Upload PDF / Add Paper
          </button>
        </div>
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

      {/* Live Online Paper Search Bar (OpenAlex) */}
      <form onSubmit={handleLiveSearch} className="mc-panel-elevated space-y-3 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-sky-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search papers online (e.g. quadruped MPC, Vision-Language-Action, OpenFOAM CFD)..."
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
            {searching ? 'Searching...' : 'Search Papers'}
          </button>
        </div>

        {searchHits.length > 0 && (
          <div className="space-y-2 border-t border-slate-800 pt-3">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-sky-300">
              <span>Online Results ({searchHits.length})</span>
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
                      {hit.authors.slice(0, 3).join(', ') || 'Unknown authors'}
                      {hit.published_year ? ` · ${hit.published_year}` : ''}
                      {hit.venue ? ` · ${hit.venue}` : ''}
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {hit.url && (
                        <a
                          href={hit.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300"
                        >
                          Open <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {hit.pdf_url && (
                        <a
                          href={hit.pdf_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-emerald-300 hover:text-emerald-200"
                        >
                          PDF <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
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

      {/* Upload PDF / Manual Add Form */}
      {showManual && (
        <form onSubmit={handleManualSave} className="mc-panel-elevated space-y-3 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-sky-300">
              Upload PDF Online or Add Paper Link
            </h2>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25">
              <FileUp className="h-3.5 w-3.5" />
              {mPdfFile ? `Selected: ${mPdfFile.name}` : 'Upload PDF File (Shared Online)'}
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={handlePdfSelect}
                className="hidden"
              />
            </label>
          </div>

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
              placeholder="Online Paper URL (optional if uploading PDF)"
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
            placeholder="Abstract or key notes for the team..."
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
              disabled={uploadingPdf}
              className="rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
            >
              {uploadingPdf ? 'Uploading Online...' : 'Save to Library'}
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
          No saved papers yet. Search online above or click <strong>Upload PDF / Add Paper</strong>.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredPapers.map((p) => {
            const disc = getDisciplineMeta(p.discipline);
            const hasUploadedPdf = p.pdf_url.startsWith('storage://');
            return (
              <article
                key={p.id}
                className="mc-panel mc-card-hover flex flex-col justify-between rounded-2xl p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-sm font-semibold text-slate-100">{p.title}</h2>
                    <span
                      className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] ${disc.badgeClass}`}
                    >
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
                  <div className="flex flex-wrap items-center gap-2">
                    {(p.pdf_url || p.url) && (
                      <button
                        type="button"
                        onClick={() => void handleOpenPdf(p)}
                        className="inline-flex items-center gap-1 rounded border border-sky-500/35 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-medium text-sky-200 hover:bg-sky-500/25"
                      >
                        {hasUploadedPdf ? 'Read PDF Online' : 'Open Paper'}
                        <ExternalLink className="h-3 w-3" />
                      </button>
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
