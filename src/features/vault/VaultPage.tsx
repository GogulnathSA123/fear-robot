import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  FolderOpen,
  Link2,
  Plus,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { DISCIPLINES, getDisciplineMeta, type DisciplineId } from '../../lib/constants';
import type { Profile, VaultNote } from '../../lib/database.types';
import { supabase } from '../../lib/supabase';
import { VaultMarkdownPreview } from './VaultMarkdownPreview';
import {
  buildObsidianUri,
  downloadMarkdownFile,
  extractWikiLinks,
  noteToObsidianMarkdown,
  parseObsidianMarkdown,
  slugifyNoteTitle,
} from './obsidianUtils';

interface VaultPageProps {
  currentUser: Profile;
  initialNotes?: VaultNote[];
}

const DEFAULT_FOLDERS = ['General', 'Simulations', 'Robotics', 'Aerospace', 'Hardware', 'Meetings'];

export function VaultPage({ currentUser, initialNotes }: VaultPageProps) {
  const [notes, setNotes] = useState<VaultNote[]>(initialNotes ?? []);
  const [selectedId, setSelectedId] = useState<string | null>(initialNotes?.[0]?.id ?? null);
  const [loading, setLoading] = useState(!initialNotes);
  const [migrationMissing, setMigrationMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Filters & view mode
  const [searchQuery, setSearchQuery] = useState('');
  const [folderFilter, setFolderFilter] = useState<string>('All');
  const [viewMode, setViewMode] = useState<'preview' | 'edit' | 'split'>('preview');

  // Editor state
  const [editTitle, setEditTitle] = useState('');
  const [editFolder, setEditFolder] = useState('General');
  const [editDiscipline, setEditDiscipline] = useState<string>('');
  const [editTags, setEditTags] = useState('');
  const [editContent, setEditContent] = useState('');
  const [saving, setSaving] = useState(false);

  // Optional local Obsidian vault name for obsidian:// deep links
  const [localVaultName, setLocalVaultName] = useState<string>(() => {
    try {
      return localStorage.getItem('fear-robot-obsidian-vault') ?? '';
    } catch {
      return '';
    }
  });

  const importInputRef = useRef<HTMLInputElement>(null);

  const loadNotes = useCallback(async () => {
    if (initialNotes) return;
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('vault_notes')
      .select('*')
      .order('updated_at', { ascending: false });

    if (err) {
      if (err.code === '42P01' || err.message.includes('vault_notes')) {
        setMigrationMissing(true);
      } else {
        setError(err.message);
      }
      setLoading(false);
      return;
    }

    const list = (data ?? []) as VaultNote[];
    setNotes(list);
    setSelectedId((prev) => (prev && list.some((n) => n.id === prev) ? prev : (list[0]?.id ?? null)));
    setLoading(false);
  }, [initialNotes]);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedId) ?? null,
    [notes, selectedId]
  );

  useEffect(() => {
    if (!selectedNote) return;
    setEditTitle(selectedNote.title);
    setEditFolder(selectedNote.folder);
    setEditDiscipline(selectedNote.discipline ?? '');
    setEditTags((selectedNote.tags ?? []).join(', '));
    setEditContent(selectedNote.content);
  }, [selectedNote]);

  const folders = useMemo(() => {
    const set = new Set<string>(DEFAULT_FOLDERS);
    for (const n of notes) {
      if (n.folder) set.add(n.folder);
    }
    return ['All', ...Array.from(set).sort()];
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => {
      if (folderFilter !== 'All' && n.folder !== folderFilter) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.folder.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [notes, folderFilter, searchQuery]);

  // Compute Obsidian Backlinks (other notes that [[link]] to selectedNote)
  const backlinks = useMemo(() => {
    if (!selectedNote) return [];
    const targetTitle = selectedNote.title.toLowerCase();
    const targetSlug = selectedNote.slug.toLowerCase();
    return notes.filter((n) => {
      if (n.id === selectedNote.id) return false;
      const links = extractWikiLinks(n.content);
      return links.some(
        (l) => l.toLowerCase() === targetTitle || slugifyNoteTitle(l) === targetSlug
      );
    });
  }, [notes, selectedNote]);

  const handleVaultNameChange = (val: string) => {
    setLocalVaultName(val);
    try {
      localStorage.setItem('fear-robot-obsidian-vault', val);
    } catch {
      // ignore storage errors
    }
  };

  const createNote = async (
    titleInput: string,
    folderInput = 'General',
    contentInput = '',
    tagsInput: string[] = [],
    disciplineInput: DisciplineId | null = null
  ) => {
    setError(null);
    const title = titleInput.trim() || 'Untitled Note';
    const baseSlug = slugifyNoteTitle(title);
    const slug = notes.some((n) => n.slug === baseSlug) ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

    const { data, error: insErr } = await supabase
      .from('vault_notes')
      .insert({
        slug,
        title,
        folder: folderInput.trim() || 'General',
        content: contentInput || `# ${title}\n\nWrite Obsidian Markdown here. Link other notes with [[Note Title]] or equations like $\\tau = I\\alpha$.\n`,
        tags: tagsInput,
        discipline: disciplineInput,
        author_id: currentUser.id,
        updated_by: currentUser.id,
      })
      .select('*')
      .single();

    if (insErr) {
      setError(insErr.message);
      return null;
    }

    if (data) {
      const created = data as VaultNote;
      setNotes((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setViewMode('split');
      return created;
    }
    return null;
  };

  const handleSave = async () => {
    if (!selectedNote) return;
    setSaving(true);
    setError(null);
    setStatusMsg(null);

    const tags = editTags
      .split(',')
      .map((t) => t.trim().replace(/^#/, ''))
      .filter(Boolean);

    const { data, error: upErr } = await supabase
      .from('vault_notes')
      .update({
        title: editTitle.trim() || selectedNote.title,
        folder: editFolder.trim() || 'General',
        discipline: (editDiscipline || null) as DisciplineId | null,
        tags,
        content: editContent,
        updated_by: currentUser.id,
      })
      .eq('id', selectedNote.id)
      .select('*')
      .single();

    setSaving(false);
    if (upErr) {
      setError(upErr.message);
      return;
    }
    if (data) {
      const updated = data as VaultNote;
      setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      setStatusMsg('Saved to shared team vault.');
      setTimeout(() => setStatusMsg(null), 2000);
    }
  };

  const handleDelete = async (note: VaultNote) => {
    setError(null);
    const { error: delErr } = await supabase.from('vault_notes').delete().eq('id', note.id);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    setNotes((prev) => prev.filter((n) => n.id !== note.id));
    if (selectedId === note.id) setSelectedId(null);
  };

  const handleWikiLinkClick = (target: string) => {
    const targetLower = target.toLowerCase();
    const targetSlug = slugifyNoteTitle(target);
    const found = notes.find(
      (n) => n.title.toLowerCase() === targetLower || n.slug.toLowerCase() === targetSlug
    );
    if (found) {
      setSelectedId(found.id);
      return;
    }
    if (!initialNotes) {
      void createNote(target, selectedNote?.folder || 'General');
    }
  };

  const handleImportMarkdown = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    setError(null);
    let imported = 0;
    for (const file of files) {
      const text = await file.text();
      const parsed = parseObsidianMarkdown(file.name, text);
      const created = await createNote(
        parsed.title,
        parsed.folder,
        parsed.content,
        parsed.tags,
        parsed.discipline
      );
      if (created) imported++;
    }
    if (imported > 0) {
      setStatusMsg(`Imported ${imported} Obsidian note${imported === 1 ? '' : 's'}.`);
      setTimeout(() => setStatusMsg(null), 3000);
    }
  };

  const handleDownloadMd = (note: VaultNote) => {
    const md = noteToObsidianMarkdown({
      ...note,
      title: editTitle || note.title,
      folder: editFolder || note.folder,
      content: editContent ?? note.content,
    });
    downloadMarkdownFile(note.slug, md);
  };

  const handleOpenInObsidian = (note: VaultNote) => {
    const md = noteToObsidianMarkdown({
      ...note,
      title: editTitle || note.title,
      folder: editFolder || note.folder,
      content: editContent ?? note.content,
    });
    const path = `${note.folder}/${note.title}`;
    const uri = buildObsidianUri(path, md, localVaultName);
    window.location.href = uri;
  };

  if (migrationMissing) {
    return (
      <div className="mc-panel mx-auto max-w-2xl rounded-2xl p-6 sm:p-8">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 font-mono text-[11px] text-violet-300">
          OBSIDIAN VAULT MIGRATION REQUIRED
        </div>
        <h1 className="text-xl font-semibold text-slate-100">
          Run 004_obsidian_vault.sql in Supabase
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          The shared Obsidian Vault is ready, but the <code className="text-cyan-300">vault_notes</code>{' '}
          table has not been created yet. Paste{' '}
          <code className="text-cyan-300">supabase/migrations/004_obsidian_vault.sql</code> into the
          Supabase SQL Editor and click <strong>Run</strong>, then refresh this page.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2.5 text-xl font-semibold text-slate-100">
            <FileText className="h-5 w-5 text-violet-400" />
            Obsidian Team Vault
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Shared Markdown knowledge base with <code className="text-violet-300">[[wikilinks]]</code>,
            backlinks, LaTeX, `.md` import/export, and 1-click <strong>Open in Obsidian</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={localVaultName}
            onChange={(e) => handleVaultNameChange(e.target.value)}
            placeholder="Local Obsidian vault name (optional)"
            title="Optional: your local Obsidian vault name for obsidian:// links"
            className="w-56 rounded-lg border border-slate-800 bg-[#0D131F] px-2.5 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-violet-400 focus:outline-none"
          />
          <input
            ref={importInputRef}
            type="file"
            accept=".md,text/markdown"
            multiple
            onChange={handleImportMarkdown}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D131F] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-violet-400/50 hover:text-violet-200"
          >
            <Upload className="h-3.5 w-3.5" />
            Import .md
          </button>
          <button
            type="button"
            onClick={() => void createNote('New Engineering Note', folderFilter === 'All' ? 'General' : folderFilter)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-violet-500 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-violet-400"
          >
            <Plus className="h-4 w-4" />
            New Note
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

      {statusMsg && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-200">
          {statusMsg}
        </div>
      )}

      <div className="mc-panel grid min-h-[560px] overflow-hidden rounded-2xl lg:grid-cols-12">
        {/* Left Sidebar: Folders & Note List */}
        <aside className="flex flex-col border-b border-slate-800/80 bg-[#0A0F1A]/80 lg:col-span-4 lg:border-r lg:border-b-0 xl:col-span-3">
          <div className="space-y-2 border-b border-slate-800/80 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search vault notes..."
                className="w-full rounded-lg border border-slate-800 bg-[#070B12] py-1.5 pr-2.5 pl-8 text-xs text-slate-200 placeholder-slate-500 focus:border-violet-400 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {folders.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFolderFilter(f)}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] transition ${
                    folderFilter === f
                      ? 'bg-violet-500/20 font-medium text-violet-200 ring-1 ring-violet-500/40'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                  }`}
                >
                  <FolderOpen className="h-3 w-3" />
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            {loading ? (
              <div className="py-10 text-center font-mono text-xs text-slate-500">
                SYNCING VAULT...
              </div>
            ) : filteredNotes.length === 0 ? (
              <div className="px-3 py-10 text-center text-xs text-slate-500">
                No notes yet. Click <strong>New Note</strong> or <strong>Import .md</strong> from
                Obsidian.
              </div>
            ) : (
              <div className="space-y-1">
                {filteredNotes.map((note) => {
                  const active = note.id === selectedId;
                  const disc = note.discipline ? getDisciplineMeta(note.discipline) : null;
                  return (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => setSelectedId(note.id)}
                      className={`w-full rounded-xl border px-3 py-2.5 text-left transition ${
                        active
                          ? 'border-violet-500/45 bg-violet-500/12 text-slate-100'
                          : 'border-transparent text-slate-300 hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="truncate text-sm font-medium">{note.title}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                        <span className="font-mono text-violet-300/80">{note.folder}</span>
                        {disc && (
                          <span className={`rounded border px-1 py-0.2 font-mono ${disc.badgeClass}`}>
                            {disc.shortLabel}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        {/* Main Editor / Preview */}
        <section className="flex min-w-0 flex-col lg:col-span-8 xl:col-span-9">
          {selectedNote ? (
            <>
              {/* Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0A0F1A]/60 px-4 py-2.5">
                <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#070B12] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setViewMode('preview')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 ${
                      viewMode === 'preview'
                        ? 'bg-violet-500/20 text-violet-200'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('split')}
                    className={`rounded-md px-2.5 py-1 ${
                      viewMode === 'split'
                        ? 'bg-violet-500/20 text-violet-200'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Split
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('edit')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 ${
                      viewMode === 'edit'
                        ? 'bg-violet-500/20 text-violet-200'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleSave()}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {saving ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenInObsidian(selectedNote)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-2.5 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-500/25"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open in Obsidian
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadMd(selectedNote)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 hover:border-cyan-500/40"
                  >
                    <Download className="h-3.5 w-3.5" />
                    .md
                  </button>
                  {(selectedNote.author_id === currentUser.id || currentUser.role === 'admin') && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(selectedNote)}
                      aria-label="Delete note"
                      className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Metadata Row */}
              <div className="grid gap-2 border-b border-slate-800/80 bg-[#080D16] px-4 py-3 sm:grid-cols-4">
                <input
                  type="text"
                  aria-label="Note title"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="rounded-lg border border-slate-800 bg-[#0D131F] px-2.5 py-1.5 text-sm font-semibold text-slate-100 focus:border-violet-400 focus:outline-none sm:col-span-2"
                />
                <input
                  type="text"
                  aria-label="Folder"
                  value={editFolder}
                  onChange={(e) => setEditFolder(e.target.value)}
                  placeholder="Folder"
                  className="rounded-lg border border-slate-800 bg-[#0D131F] px-2.5 py-1.5 text-xs text-slate-200 focus:border-violet-400 focus:outline-none"
                />
                <select
                  aria-label="Discipline"
                  value={editDiscipline}
                  onChange={(e) => setEditDiscipline(e.target.value)}
                  className="rounded-lg border border-slate-800 bg-[#0D131F] px-2.5 py-1.5 text-xs text-slate-200 focus:border-violet-400 focus:outline-none"
                >
                  <option value="">All / Cross-discipline</option>
                  {DISCIPLINES.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  aria-label="Tags"
                  value={editTags}
                  onChange={(e) => setEditTags(e.target.value)}
                  placeholder="Tags (comma-separated, e.g. simulation, mpc)"
                  className="rounded-lg border border-slate-800 bg-[#0D131F] px-2.5 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-violet-400 focus:outline-none sm:col-span-4"
                />
              </div>

              {/* Editor / Preview Body */}
              <div
                className={`grid flex-1 divide-y divide-slate-800/80 md:divide-x md:divide-y-0 ${
                  viewMode === 'split' ? 'md:grid-cols-2' : 'grid-cols-1'
                }`}
              >
                {(viewMode === 'edit' || viewMode === 'split') && (
                  <textarea
                    aria-label="Obsidian Markdown editor"
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    placeholder="# Note heading\n\nUse [[Other Note]] for wikilinks, ```python for code, and $E=mc^2$ for LaTeX..."
                    className="min-h-[340px] w-full resize-none bg-[#070B12] p-4 font-mono text-xs leading-relaxed text-slate-100 placeholder-slate-600 focus:outline-none"
                  />
                )}

                {(viewMode === 'preview' || viewMode === 'split') && (
                  <div className="min-h-[340px] overflow-y-auto p-5">
                    <VaultMarkdownPreview
                      content={editContent}
                      onWikiLinkClick={handleWikiLinkClick}
                    />
                  </div>
                )}
              </div>

              {/* Backlinks Bar */}
              <div className="border-t border-slate-800/80 bg-[#0A0F1A]/80 px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    <Link2 className="h-3.5 w-3.5 text-violet-400" />
                    Backlinks ({backlinks.length}):
                  </span>
                  {backlinks.length === 0 ? (
                    <span className="text-slate-500">
                      Link to this note from another note using{' '}
                      <code className="text-violet-300">[[{selectedNote.title}]]</code>
                    </span>
                  ) : (
                    backlinks.map((bl) => (
                      <button
                        key={bl.id}
                        type="button"
                        onClick={() => setSelectedId(bl.id)}
                        className="rounded-md border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-xs text-violet-200 hover:bg-violet-500/20"
                      >
                        [[{bl.title}]]
                      </button>
                    ))
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
              <FileText className="mb-3 h-9 w-9 text-violet-400/60" />
              <p className="text-sm font-medium text-slate-200">Select or create an Obsidian note</p>
              <p className="mt-1 max-w-sm text-xs text-slate-400">
                Every teammate can read & edit notes in the browser, or click{' '}
                <strong>Open in Obsidian</strong> / <strong>Import .md</strong> to work in their
                local Obsidian app.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
