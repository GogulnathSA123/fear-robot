import type { DisciplineId } from '../../lib/constants';
import type { SimulationRun, VaultNote } from '../../lib/database.types';

export function slugifyNoteTitle(title: string): string {
  return (
    title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `note-${Date.now()}`
  );
}

/**
 * Extract [[wikilink]] targets from Obsidian Markdown.
 * Supports [[Note Title]] and [[Note Title|Alias]].
 */
export function extractWikiLinks(content: string): string[] {
  const regex = /\[\[([^[\]|]+)(?:\|[^[\]]+)?\]\]/g;
  const targets = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = regex.exec(content)) !== null) {
    const target = match[1].trim();
    if (target) targets.add(target);
  }
  return Array.from(targets);
}

/**
 * Build standard Obsidian Markdown file text with YAML frontmatter.
 */
export function noteToObsidianMarkdown(note: Pick<VaultNote, 'title' | 'folder' | 'tags' | 'discipline' | 'content' | 'updated_at'>): string {
  const fmLines = [
    '---',
    `title: "${note.title.replace(/"/g, '\\"')}"`,
    `folder: "${note.folder}"`,
  ];
  if (note.discipline) {
    fmLines.push(`discipline: ${note.discipline}`);
  }
  if (note.tags.length > 0) {
    fmLines.push(`tags: [${note.tags.map((t) => `"${t}"`).join(', ')}]`);
  }
  if (note.updated_at) {
    fmLines.push(`updated: ${note.updated_at}`);
  }
  fmLines.push('source: FEAR Robot');
  fmLines.push('---', '');

  return `${fmLines.join('\n')}${note.content}`;
}

/**
 * Parse an imported Obsidian .md file (optional YAML frontmatter + body).
 */
export function parseObsidianMarkdown(
  filename: string,
  rawText: string
): { title: string; folder: string; tags: string[]; discipline: DisciplineId | null; content: string } {
  const fallbackTitle = filename.replace(/\.md$/i, '').replace(/[-_]+/g, ' ').trim() || 'Untitled Note';
  let title = fallbackTitle;
  let folder = 'General';
  let tags: string[] = [];
  let discipline: DisciplineId | null = null;
  let content = rawText;

  const fmMatch = rawText.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (fmMatch) {
    const fmBlock = fmMatch[1];
    content = fmMatch[2];

    for (const line of fmBlock.split(/\r?\n/)) {
      const idx = line.indexOf(':');
      if (idx === -1) continue;
      const key = line.slice(0, idx).trim().toLowerCase();
      const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');

      if (key === 'title' && val) title = val;
      if (key === 'folder' && val) folder = val;
      if (key === 'discipline' && ['chemical', 'mechanical', 'aerospace', 'robotics', 'ai', 'control_systems'].includes(val)) {
        discipline = val as DisciplineId;
      }
      if (key === 'tags' && val) {
        const cleaned = val.replace(/^\[|\]$/g, '');
        tags = cleaned
          .split(',')
          .map((t) => t.trim().replace(/^["'#]+|["']+$/g, ''))
          .filter(Boolean);
      }
    }
  }

  return { title, folder, tags, discipline, content: content.trimStart() };
}

/**
 * Build an `obsidian://new` deep link so any teammate can open/save a note in their local Obsidian app.
 */
export function buildObsidianUri(filePathWithoutExt: string, fullMarkdown: string, vaultName?: string): string {
  const params = new URLSearchParams();
  if (vaultName?.trim()) {
    params.set('vault', vaultName.trim());
  }
  params.set('file', filePathWithoutExt);
  params.set('content', fullMarkdown);
  return `obsidian://new?${params.toString()}`;
}

/**
 * Trigger browser download of a standard .md file ready for any Obsidian vault.
 */
export function downloadMarkdownFile(filename: string, markdown: string): void {
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.md') ? filename : `${filename}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Convert a SimulationRun into a clean Obsidian-formatted Markdown note.
 */
export function simulationToObsidianNote(run: SimulationRun): {
  title: string;
  folder: string;
  tags: string[];
  content: string;
} {
  const paramRows = Object.entries(run.parameters ?? {});
  const metricRows = Object.entries(run.metrics ?? {});
  const lines: string[] = [
    `# ${run.title}`,
    '',
    `- **Discipline:** \`${run.discipline}\``,
    `- **Solver:** ${run.solver || 'N/A'}`,
    `- **Status:** \`${run.status}\``,
    `- **Git Commit:** \`${run.git_commit || 'N/A'}\``,
    '',
  ];

  if (run.description) {
    lines.push('## Notes', '', run.description, '');
  }

  if (paramRows.length > 0) {
    lines.push('## Parameters', '', '| Parameter | Value |', '| --- | --- |');
    for (const [k, v] of paramRows) {
      lines.push(`| \`${k}\` | \`${String(v)}\` |`);
    }
    lines.push('');
  }

  if (metricRows.length > 0) {
    lines.push('## Result Metrics', '', '| Metric | Value |', '| --- | --- |');
    for (const [k, v] of metricRows) {
      lines.push(`| \`${k}\` | **${String(v)}** |`);
    }
    lines.push('');
  }

  if ((run.drive_links?.length ?? 0) > 0) {
    lines.push('## Google Drive Artifacts', '');
    for (const d of run.drive_links) {
      lines.push(`- [${d.name}](${d.url})`);
    }
    lines.push('');
  }

  lines.push('## Related Notes', '', '- [[Simulations Index]]');

  return {
    title: `Sim — ${run.title}`,
    folder: 'Simulations',
    tags: Array.from(new Set(['simulation', run.discipline, ...(run.tags ?? [])])),
    content: lines.join('\n'),
  };
}
