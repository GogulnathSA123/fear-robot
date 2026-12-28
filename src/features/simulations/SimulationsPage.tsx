import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CheckSquare,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Film,
  FlaskConical,
  GitCommit,
  GitCompareArrows,
  HardDrive,
  Image as ImageIcon,
  Plus,
  Search,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  buildObsidianUri,
  downloadMarkdownFile,
  noteToObsidianMarkdown,
  simulationToObsidianNote,
  slugifyNoteTitle,
} from '../vault/obsidianUtils';
import { DISCIPLINES, getDisciplineMeta, type DisciplineId } from '../../lib/constants';
import type {
  DriveLink,
  Profile,
  SimulationFile,
  SimulationFileKind,
  SimulationRun,
  SimulationStatus,
} from '../../lib/database.types';
import { supabase } from '../../lib/supabase';
import { CompareRunsModal } from './CompareRunsModal';
import { CsvPlotViewer } from './CsvPlotViewer';
import {
  FEAR_ROBOT_DRIVE_FOLDER_URL,
  isGoogleDrivePickerConfigured,
  isGoogleDriveUploadConfigured,
  normalizeDriveUrl,
  openGoogleDrivePicker,
  uploadFileToFearRobotDrive,
} from './drivePicker';

interface SimulationsPageProps {
  currentUser: Profile;
  members: Profile[];
  initialRuns?: SimulationRun[];
}

interface KvRow {
  key: string;
  value: string;
}

const STATUS_STYLES: Record<SimulationStatus, string> = {
  running: 'border-cyan-500/35 bg-cyan-500/15 text-cyan-200',
  completed: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-200',
  failed: 'border-rose-500/35 bg-rose-500/15 text-rose-200',
  archived: 'border-slate-700 bg-slate-800/80 text-slate-400',
};

function detectFileKind(file: File): SimulationFileKind {
  const mime = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|svg)$/.test(name)) return 'plot';
  if (mime.includes('csv') || name.endsWith('.csv')) return 'csv';
  if (mime.startsWith('video/') || /\.(mp4|webm|mov)$/.test(name)) return 'video';
  return 'other';
}

function parseKvRows(rows: KvRow[]): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const r of rows) {
    const k = r.key.trim();
    const v = r.value.trim();
    if (!k || !v) continue;
    const num = Number(v);
    out[k] = Number.isFinite(num) ? num : v;
  }
  return out;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function SimulationsPage({
  currentUser,
  members,
  initialRuns,
}: SimulationsPageProps) {
  const [runs, setRuns] = useState<SimulationRun[]>(initialRuns ?? []);
  const [loading, setLoading] = useState(!initialRuns);
  const [migrationMissing, setMigrationMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [vaultNotice, setVaultNotice] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [disciplineFilter, setDisciplineFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Selection & Comparison
  const [selectedRunId, setSelectedRunId] = useState<string | null>(initialRuns?.[0]?.id ?? null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);

  // Signed URLs & CSV content cache for selected run
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [csvTexts, setCsvTexts] = useState<Record<string, string>>({});

  // Create Simulation Form
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [discipline, setDiscipline] = useState<DisciplineId>(currentUser.discipline);
  const [solver, setSolver] = useState('');
  const [status, setStatus] = useState<SimulationStatus>('completed');
  const [gitCommit, setGitCommit] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [paramRows, setParamRows] = useState<KvRow[]>([{ key: 'dt', value: '0.002' }]);
  const [metricRows, setMetricRows] = useState<KvRow[]>([{ key: 'success_rate', value: '0.92' }]);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [uploadVideosToDrive, setUploadVideosToDrive] = useState(isGoogleDriveUploadConfigured);
  const [driveUploading, setDriveUploading] = useState(false);
  const [driveLinks, setDriveLinks] = useState<DriveLink[]>([]);
  const [manualDriveName, setManualDriveName] = useState('');
  const [manualDriveUrl, setManualDriveUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const memberMap = useMemo(() => {
    const map = new Map<string, Profile>();
    map.set(currentUser.id, currentUser);
    for (const m of members) map.set(m.id, m);
    return map;
  }, [currentUser, members]);

  const loadRuns = useCallback(async () => {
    if (initialRuns) return;
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('simulations')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (err) {
      if (err.code === '42P01' || err.message.includes('simulations')) {
        setMigrationMissing(true);
      } else {
        setError(err.message);
      }
      setLoading(false);
      return;
    }

    const list = (data ?? []) as SimulationRun[];
    setRuns(list);
    setSelectedRunId((prev) => (prev && list.some((r) => r.id === prev) ? prev : (list[0]?.id ?? null)));
    setLoading(false);
  }, [initialRuns]);

  useEffect(() => {
    void loadRuns();
  }, [loadRuns]);

  const filteredRuns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return runs.filter((r) => {
      if (disciplineFilter !== 'all' && r.discipline !== disciplineFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.solver.toLowerCase().includes(q) ||
        r.git_commit.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [runs, searchQuery, disciplineFilter, statusFilter]);

  const selectedRun = useMemo(
    () => runs.find((r) => r.id === selectedRunId) ?? null,
    [runs, selectedRunId]
  );

  // Load signed URLs & CSV texts for currently selected run
  useEffect(() => {
    if (!selectedRun || initialRuns) return;
    const files = selectedRun.files ?? [];
    if (files.length === 0) return;

    let cancelled = false;
    const fetchAssets = async () => {
      for (const f of files) {
        if (signedUrls[f.path]) continue;
        const { data } = await supabase.storage
          .from('simulation-files')
          .createSignedUrl(f.path, 600);
        if (!cancelled && data?.signedUrl) {
          setSignedUrls((prev) => ({ ...prev, [f.path]: data.signedUrl }));
          if (f.kind === 'csv') {
            try {
              const resp = await fetch(data.signedUrl);
              const text = await resp.text();
              if (!cancelled) {
                setCsvTexts((prev) => ({ ...prev, [f.path]: text }));
              }
            } catch {
              // Ignore CSV fetch failure
            }
          }
        }
      }
    };
    void fetchAssets();
    return () => {
      cancelled = true;
    };
  }, [selectedRun, initialRuns, signedUrls]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const compareRuns = useMemo(
    () => compareIds.map((id) => runs.find((r) => r.id === id)).filter(Boolean) as SimulationRun[],
    [compareIds, runs]
  );

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const chosen = Array.from(e.target.files ?? []);
    if (chosen.length > 0) {
      setPendingFiles((prev) => [...prev, ...chosen].slice(0, 8));
    }
    e.target.value = '';
  };

  const handleAddManualDriveLink = () => {
    const valid = normalizeDriveUrl(manualDriveUrl);
    if (!valid) {
      setError('Enter a valid https:// Google Drive link.');
      return;
    }
    setDriveLinks((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}`,
        name: manualDriveName.trim() || 'Google Drive File',
        url: valid,
      },
    ]);
    setManualDriveName('');
    setManualDriveUrl('');
    setError(null);
  };

  const handleDrivePicker = async () => {
    setError(null);
    try {
      const picked = await openGoogleDrivePicker();
      if (picked.length > 0) {
        setDriveLinks((prev) => [...prev, ...picked]);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Google Drive Picker failed');
    }
  };

  const handleDriveVideoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    setDriveUploading(true);
    setError(null);
    try {
      const uploaded: DriveLink[] = [];
      for (const f of files) {
        const link = await uploadFileToFearRobotDrive(f, title || 'Simulation');
        uploaded.push(link);
      }
      setDriveLinks((prev) => [...prev, ...uploaded]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Google Drive upload failed');
    } finally {
      setDriveUploading(false);
    }
  };

  const handleCreateRun = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setError(null);

    try {
      const uploadedFiles: SimulationFile[] = [];
      const finalDriveLinks: DriveLink[] = [...driveLinks];

      for (const file of pendingFiles) {
        const kind = detectFileKind(file);
        // Automatically route simulation videos into Gogulnath's FEAR Robot Google Drive when configured
        if (kind === 'video' && uploadVideosToDrive && isGoogleDriveUploadConfigured) {
          const driveLink = await uploadFileToFearRobotDrive(file, title.trim());
          finalDriveLinks.push(driveLink);
          continue;
        }

        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const path = `${currentUser.id}/${Date.now()}-${safeName}`;
        const { error: upErr } = await supabase.storage
          .from('simulation-files')
          .upload(path, file, { upsert: false });
        if (upErr) throw upErr;
        uploadedFiles.push({
          name: file.name,
          path,
          mime: file.type || 'application/octet-stream',
          size: file.size,
          kind,
        });
      }

      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const { data, error: insErr } = await supabase
        .from('simulations')
        .insert({
          title: title.trim(),
          description: description.trim(),
          discipline,
          solver: solver.trim(),
          status,
          git_commit: gitCommit.trim(),
          parameters: parseKvRows(paramRows),
          metrics: parseKvRows(metricRows),
          files: uploadedFiles,
          drive_links: finalDriveLinks,
          tags,
          author_id: currentUser.id,
        })
        .select('*')
        .single();

      if (insErr) throw insErr;

      if (data) {
        const created = data as SimulationRun;
        setRuns((prev) => [created, ...prev]);
        setSelectedRunId(created.id);
      }

      setTitle('');
      setDescription('');
      setSolver('');
      setGitCommit('');
      setTagsInput('');
      setParamRows([{ key: 'dt', value: '0.002' }]);
      setMetricRows([{ key: 'success_rate', value: '0.92' }]);
      setPendingFiles([]);
      setDriveLinks([]);
      setShowCreate(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to log simulation run');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRun = async (run: SimulationRun) => {
    setError(null);
    const { error: delErr } = await supabase.from('simulations').delete().eq('id', run.id);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    setRuns((prev) => prev.filter((r) => r.id !== run.id));
    setCompareIds((prev) => prev.filter((id) => id !== run.id));
    if (selectedRunId === run.id) {
      setSelectedRunId(null);
    }
  };

  const handleSendToVault = async (run: SimulationRun) => {
    setError(null);
    setVaultNotice(null);
    const draft = simulationToObsidianNote(run);
    const slug = `${slugifyNoteTitle(draft.title)}-${run.id.slice(0, 6)}`;
    const { error: insErr } = await supabase.from('vault_notes').insert({
      slug,
      title: draft.title,
      folder: draft.folder,
      content: draft.content,
      tags: draft.tags,
      discipline: run.discipline,
      linked_simulation_id: run.id,
      author_id: currentUser.id,
      updated_by: currentUser.id,
    });
    if (insErr) {
      setError(insErr.message);
      return;
    }
    setVaultNotice(`Saved "${draft.title}" to Obsidian Team Vault (Simulations folder).`);
    setTimeout(() => setVaultNotice(null), 4000);
  };

  const handleOpenRunInObsidian = (run: SimulationRun) => {
    const draft = simulationToObsidianNote(run);
    const md = noteToObsidianMarkdown({
      ...draft,
      discipline: run.discipline,
      updated_at: run.updated_at,
    });
    let vaultName = '';
    try {
      vaultName = localStorage.getItem('fear-robot-obsidian-vault') ?? '';
    } catch {
      // ignore
    }
    window.location.href = buildObsidianUri(`Simulations/${draft.title}`, md, vaultName);
  };

  const handleDownloadRunMd = (run: SimulationRun) => {
    const draft = simulationToObsidianNote(run);
    const md = noteToObsidianMarkdown({
      ...draft,
      discipline: run.discipline,
      updated_at: run.updated_at,
    });
    downloadMarkdownFile(slugifyNoteTitle(draft.title), md);
  };

  if (migrationMissing) {
    return (
      <div className="mc-panel mx-auto max-w-2xl rounded-2xl p-6 sm:p-8">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 font-mono text-[11px] text-amber-300">
          PHASE 3 MIGRATION REQUIRED
        </div>
        <h1 className="text-xl font-semibold text-slate-100">
          Run 003_simulations.sql in Supabase
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          The Simulation Results & Google Drive module is ready, but the{' '}
          <code className="text-cyan-300">simulations</code> table has not been created yet. Paste{' '}
          <code className="text-cyan-300">supabase/migrations/003_simulations.sql</code> into the
          Supabase SQL Editor and click <strong>Run</strong>, then refresh this page.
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
            <FlaskConical className="h-5 w-5 text-cyan-400" />
            Simulation Results & Drive
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Log solver runs, parameters, git commits, plots, interactive CSV charts, videos, and
            private Google Drive datasets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {compareIds.length >= 2 && (
            <button
              type="button"
              onClick={() => setShowCompare(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
            >
              <GitCompareArrows className="h-4 w-4" />
              Compare ({compareIds.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
          >
            <Plus className="h-4 w-4" />
            Log Simulation
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="ml-2 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {vaultNotice && (
        <div className="rounded-xl border border-violet-500/40 bg-violet-500/10 px-4 py-2.5 text-xs text-violet-200">
          {vaultNotice}
        </div>
      )}

      {/* Create Simulation Form */}
      {showCreate && (
        <form
          onSubmit={handleCreateRun}
          className="mc-panel-elevated space-y-4 rounded-2xl p-5"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Log New Simulation Run
            </h2>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded p-1 text-slate-400 hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-slate-400">Run Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Quadruped MPC gait sweep #14"
                className="w-full rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Discipline</label>
              <select
                value={discipline}
                onChange={(e) => setDiscipline(e.target.value as DisciplineId)}
                className="w-full rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
              >
                {DISCIPLINES.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as SimulationStatus)}
                className="w-full rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
              >
                <option value="completed">Completed</option>
                <option value="running">Running</option>
                <option value="failed">Failed</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-400">Solver / Framework</label>
              <input
                type="text"
                value={solver}
                onChange={(e) => setSolver(e.target.value)}
                placeholder="MuJoCo, OpenFOAM, ANSYS..."
                className="w-full rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Git Commit</label>
              <input
                type="text"
                value={gitCommit}
                onChange={(e) => setGitCommit(e.target.value)}
                placeholder="a1b2c3d"
                className="w-full rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 font-mono text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-slate-400">Tags (comma-separated)</label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="sim-to-real, cfd, baseline"
                className="w-full rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">Notes / Observations</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Boundary conditions, convergence notes, hardware targets..."
              className="w-full rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          {/* Parameters & Metrics KV editors */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-[#070B12] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                  Parameters
                </span>
                <button
                  type="button"
                  onClick={() => setParamRows((prev) => [...prev, { key: '', value: '' }])}
                  className="text-xs text-cyan-400 hover:text-cyan-300"
                >
                  + Add
                </button>
              </div>
              <div className="space-y-1.5">
                {paramRows.map((row, idx) => (
                  <div key={idx} className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="key"
                      value={row.key}
                      onChange={(e) =>
                        setParamRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r))
                        )
                      }
                      className="w-1/2 rounded border border-slate-800 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-200"
                    />
                    <input
                      type="text"
                      placeholder="value"
                      value={row.value}
                      onChange={(e) =>
                        setParamRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                        )
                      }
                      className="w-1/2 rounded border border-slate-800 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-200"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#070B12] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-wider text-cyan-400">
                  Result Metrics
                </span>
                <button
                  type="button"
                  onClick={() => setMetricRows((prev) => [...prev, { key: '', value: '' }])}
                  className="text-xs text-cyan-400 hover:text-cyan-300"
                >
                  + Add
                </button>
              </div>
              <div className="space-y-1.5">
                {metricRows.map((row, idx) => (
                  <div key={idx} className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="metric"
                      value={row.key}
                      onChange={(e) =>
                        setMetricRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r))
                        )
                      }
                      className="w-1/2 rounded border border-slate-800 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-200"
                    />
                    <input
                      type="text"
                      placeholder="value"
                      value={row.value}
                      onChange={(e) =>
                        setMetricRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                        )
                      }
                      className="w-1/2 rounded border border-slate-800 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-200"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Uploads & Google Drive */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-[#070B12] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                  Plots, CSVs & Videos (max 50 MB)
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1 rounded bg-slate-800 px-2 py-1 text-xs text-cyan-300 hover:bg-slate-700">
                  <Upload className="h-3 w-3" />
                  Select Files
                  <input
                    type="file"
                    multiple
                    accept=".csv,.png,.jpg,.jpeg,.webp,.mp4,.webm"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>
              {pendingFiles.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Upload PNG plots, CSV telemetry (auto-plotted), or MP4/WebM clips.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {pendingFiles.map((f, idx) => (
                    <span
                      key={`${f.name}-${idx}`}
                      className="inline-flex items-center gap-1 rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-xs text-cyan-200"
                    >
                      {f.name}
                      <button
                        type="button"
                        onClick={() => setPendingFiles((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#070B12] p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-emerald-300">
                  FEAR Robot Google Drive (Videos & Large Files)
                </span>
                <div className="flex items-center gap-1.5">
                  {isGoogleDriveUploadConfigured && (
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded bg-emerald-500/20 px-2 py-1 text-xs font-medium text-emerald-200 hover:bg-emerald-500/30">
                      <Film className="h-3 w-3" />
                      {driveUploading ? 'Uploading...' : 'Upload Video to Drive'}
                      <input
                        type="file"
                        multiple
                        accept="video/*,.mp4,.webm,.mov"
                        onChange={handleDriveVideoUpload}
                        className="hidden"
                      />
                    </label>
                  )}
                  {isGoogleDrivePickerConfigured && (
                    <button
                      type="button"
                      onClick={() => void handleDrivePicker()}
                      className="inline-flex items-center gap-1 rounded bg-cyan-500/15 px-2 py-1 text-xs text-cyan-300 hover:bg-cyan-500/25"
                    >
                      <HardDrive className="h-3 w-3" />
                      Picker
                    </button>
                  )}
                  {FEAR_ROBOT_DRIVE_FOLDER_URL && (
                    <a
                      href={FEAR_ROBOT_DRIVE_FOLDER_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:border-emerald-400/50"
                    >
                      Open Folder
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
              {isGoogleDriveUploadConfigured && (
                <label className="mb-2 flex items-center gap-2 text-[11px] text-slate-400">
                  <input
                    type="checkbox"
                    checked={uploadVideosToDrive}
                    onChange={(e) => setUploadVideosToDrive(e.target.checked)}
                    className="accent-emerald-400"
                  />
                  Auto-upload selected videos to <strong className="text-emerald-300">FEAR Robot</strong> Google Drive
                </label>
              )}
              <div className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="Label (e.g. Full CFD mesh)"
                  value={manualDriveName}
                  onChange={(e) => setManualDriveName(e.target.value)}
                  className="w-2/5 rounded border border-slate-800 bg-slate-950 px-2 py-1 text-xs text-slate-200"
                />
                <input
                  type="url"
                  placeholder="https://drive.google.com/..."
                  value={manualDriveUrl}
                  onChange={(e) => setManualDriveUrl(e.target.value)}
                  className="flex-1 rounded border border-slate-800 bg-slate-950 px-2 py-1 text-xs text-slate-200"
                />
                <button
                  type="button"
                  onClick={handleAddManualDriveLink}
                  className="rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:border-cyan-500/40"
                >
                  Attach
                </button>
              </div>
              {driveLinks.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {driveLinks.map((d) => (
                    <span
                      key={d.id}
                      className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-200"
                    >
                      <HardDrive className="h-3 w-3" />
                      {d.name}
                      <button
                        type="button"
                        onClick={() => setDriveLinks((prev) => prev.filter((x) => x.id !== d.id))}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              {submitting ? 'Uploading & Saving...' : 'Save Simulation Run'}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, solver, git commit, or tag..."
            className="w-full rounded-lg border border-slate-800 bg-[#0D131F] py-2 pr-3 pl-9 text-xs text-slate-200 placeholder-slate-500 focus:border-cyan-500/50 focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter by discipline"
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
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-800 bg-[#0D131F] px-3 py-2 text-xs text-slate-200"
        >
          <option value="all">All Statuses</option>
          <option value="completed">Completed</option>
          <option value="running">Running</option>
          <option value="failed">Failed</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {/* Main Split: Run List + Detail Inspector */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-2.5 lg:col-span-5">
          {loading ? (
            <div className="mc-panel rounded-2xl py-12 text-center font-mono text-xs text-slate-500">
              LOADING SIMULATION TELEMETRY...
            </div>
          ) : filteredRuns.length === 0 ? (
            <div className="mc-panel rounded-2xl p-8 text-center">
              <FlaskConical className="mx-auto mb-2 h-8 w-8 text-slate-600" />
              <p className="text-sm font-medium text-slate-200">No simulation runs found</p>
              <p className="mt-1 text-xs text-slate-400">
                Click <strong>Log Simulation</strong> to record your first run, upload CSVs/plots,
                or attach Google Drive datasets.
              </p>
            </div>
          ) : (
            filteredRuns.map((run) => {
              const disc = getDisciplineMeta(run.discipline);
              const selected = run.id === selectedRunId;
              const checked = compareIds.includes(run.id);
              const author = memberMap.get(run.author_id);

              return (
                <div
                  key={run.id}
                  onClick={() => setSelectedRunId(run.id)}
                  className={`cursor-pointer rounded-xl border p-3.5 transition ${
                    selected
                      ? 'border-cyan-500/50 bg-[#121A2B] ring-1 ring-cyan-500/20'
                      : 'border-slate-800/90 bg-[#0D131F] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-slate-100">
                        {run.title}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${disc.badgeClass}`}
                        >
                          {disc.shortLabel}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase ${STATUS_STYLES[run.status]}`}
                        >
                          {run.status}
                        </span>
                        {run.solver && (
                          <span className="font-mono text-[11px] text-slate-400">
                            {run.solver}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleCompare(run.id);
                      }}
                      aria-label={`Select ${run.title} for comparison`}
                      title="Select to compare side-by-side"
                      className={`rounded p-1 transition ${
                        checked ? 'text-cyan-300' : 'text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="h-4 w-4" />
                      ) : (
                        <Square className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span>{author?.display_name ?? 'Member'}</span>
                    <div className="flex items-center gap-2 font-mono">
                      {run.git_commit && (
                        <span className="inline-flex items-center gap-1 text-cyan-300/90">
                          <GitCommit className="h-3 w-3" />
                          {run.git_commit.slice(0, 7)}
                        </span>
                      )}
                      {(run.files?.length ?? 0) > 0 && <span>{run.files.length} files</span>}
                      {(run.drive_links?.length ?? 0) > 0 && (
                        <span>{run.drive_links.length} Drive</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Selected Run Inspector */}
        <div className="lg:col-span-7">
          {selectedRun ? (
            <div className="mc-panel space-y-5 rounded-2xl p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <h2 className="text-lg font-semibold text-slate-100">{selectedRun.title}</h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                        getDisciplineMeta(selectedRun.discipline).badgeClass
                      }`}
                    >
                      {getDisciplineMeta(selectedRun.discipline).label}
                    </span>
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                        STATUS_STYLES[selectedRun.status]
                      }`}
                    >
                      {selectedRun.status}
                    </span>
                    {selectedRun.solver && (
                      <span className="font-mono text-slate-300">{selectedRun.solver}</span>
                    )}
                    {selectedRun.git_commit && (
                      <span className="inline-flex items-center gap-1 font-mono text-cyan-300">
                        <GitCommit className="h-3.5 w-3.5" />
                        {selectedRun.git_commit}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleSendToVault(selectedRun)}
                    className="inline-flex items-center gap-1 rounded-lg border border-violet-500/35 bg-violet-500/15 px-2.5 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-500/25"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Save to Vault
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenRunInObsidian(selectedRun)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 hover:border-violet-400/50 hover:text-violet-200"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Obsidian
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadRunMd(selectedRun)}
                    title="Download Obsidian .md note"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-800 px-2 py-1.5 text-xs text-slate-300 hover:border-cyan-500/40"
                  >
                    <Download className="h-3.5 w-3.5" />
                    .md
                  </button>
                  {(selectedRun.author_id === currentUser.id || currentUser.role === 'admin') && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteRun(selectedRun)}
                      aria-label="Delete simulation run"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-800 px-2.5 py-1.5 text-xs text-slate-400 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-200"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  )}
                </div>
              </div>

              {selectedRun.description && (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
                  {selectedRun.description}
                </p>
              )}

              {/* Parameters & Metrics */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-[#080D16] p-3.5">
                  <div className="mb-2 font-mono text-[10px] uppercase tracking-widest text-slate-400">
                    Parameters
                  </div>
                  {Object.keys(selectedRun.parameters ?? {}).length === 0 ? (
                    <p className="text-xs text-slate-500">None recorded</p>
                  ) : (
                    <dl className="space-y-1.5 text-xs">
                      {Object.entries(selectedRun.parameters).map(([k, v]) => (
                        <div key={k} className="flex justify-between gap-2 font-mono">
                          <dt className="text-slate-400">{k}</dt>
                          <dd className="text-slate-100">{String(v)}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#080D16] p-3.5">
                  <div className="mb-2 font-mono text-[10px] uppercase tracking-widest text-cyan-400">
                    Result Metrics
                  </div>
                  {Object.keys(selectedRun.metrics ?? {}).length === 0 ? (
                    <p className="text-xs text-slate-500">None recorded</p>
                  ) : (
                    <dl className="space-y-1.5 text-xs">
                      {Object.entries(selectedRun.metrics).map(([k, v]) => (
                        <div key={k} className="flex justify-between gap-2 font-mono">
                          <dt className="text-slate-400">{k}</dt>
                          <dd className="font-semibold text-cyan-200">{String(v)}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              </div>

              {/* Uploaded Files (Plots, CSV Charts, Videos) */}
              {(selectedRun.files?.length ?? 0) > 0 && (
                <div className="space-y-3">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-slate-400">
                    Artifacts ({selectedRun.files.length})
                  </div>
                  {selectedRun.files.map((f) => {
                    const url = signedUrls[f.path];
                    return (
                      <div key={f.path} className="space-y-2">
                        {f.kind === 'plot' && url && (
                          <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#080D16] p-2">
                            <img
                              src={url}
                              alt={f.name}
                              className="max-h-80 w-full rounded-lg object-contain"
                            />
                          </div>
                        )}
                        {f.kind === 'video' && url && (
                          <video
                            controls
                            src={url}
                            className="max-h-80 w-full rounded-xl border border-slate-800 bg-black"
                          />
                        )}
                        {f.kind === 'csv' && csvTexts[f.path] && (
                          <CsvPlotViewer title={f.name} csvText={csvTexts[f.path]} />
                        )}

                        <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#080D16] px-3 py-2 text-xs">
                          <span className="flex items-center gap-2 text-slate-200">
                            {f.kind === 'plot' && <ImageIcon className="h-3.5 w-3.5 text-cyan-400" />}
                            {f.kind === 'csv' && (
                              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-400" />
                            )}
                            {f.kind === 'video' && <Film className="h-3.5 w-3.5 text-violet-400" />}
                            <span>{f.name}</span>
                            <span className="font-mono text-[10px] text-slate-500">
                              {formatBytes(f.size)}
                            </span>
                          </span>
                          {url && (
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Open
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Google Drive Links */}
              {(selectedRun.drive_links?.length ?? 0) > 0 && (
                <div className="space-y-2">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-slate-400">
                    Google Drive Files
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {selectedRun.drive_links.map((d) => (
                      <a
                        key={d.id}
                        href={d.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/20"
                      >
                        <HardDrive className="h-3.5 w-3.5" />
                        <span>{d.name}</span>
                        <ExternalLink className="h-3 w-3 opacity-75" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="mc-panel flex h-full min-h-[260px] items-center justify-center rounded-2xl p-8 text-center text-xs text-slate-500">
              Select a simulation run on the left to inspect parameters, metrics, plots, and Drive
              links.
            </div>
          )}
        </div>
      </div>

      {showCompare && (
        <CompareRunsModal runs={compareRuns} onClose={() => setShowCompare(false)} />
      )}
    </div>
  );
}
