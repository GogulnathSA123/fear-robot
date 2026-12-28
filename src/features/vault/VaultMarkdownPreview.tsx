import type { ReactNode } from 'react';
import katex from 'katex';
import hljs from 'highlight.js';

interface VaultMarkdownPreviewProps {
  content: string;
  onWikiLinkClick: (target: string) => void;
}

function renderInlineMarkdown(
  text: string,
  onWikiLinkClick: (target: string) => void
): ReactNode[] {
  const nodes: ReactNode[] = [];
  // Matches: [[wikilink|alias]], `code`, $math$, **bold**, [label](url), #tag
  const regex =
    /\[\[([^[\]|]+)(?:\|([^[\]]+))?\]\]|(`[^`\n]+`)|(\$(?!\s)[^$\n]+?(?<!\s)\$)|(\*\*[^*\n]+\*\*)|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(?:^|\s)(#[a-zA-Z0-9_-]+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    if (match[1]) {
      const target = match[1].trim();
      const label = (match[2] || target).trim();
      nodes.push(
        <button
          key={key++}
          type="button"
          onClick={() => onWikiLinkClick(target)}
          className="inline rounded bg-violet-500/15 px-1.5 py-0.5 font-medium text-violet-300 underline decoration-violet-400/50 underline-offset-2 transition hover:bg-violet-500/25 hover:text-violet-200"
        >
          {label}
        </button>
      );
    } else if (match[3]) {
      nodes.push(
        <code
          key={key++}
          className="rounded border border-slate-700/70 bg-slate-900 px-1.5 py-0.5 font-mono text-xs text-cyan-200"
        >
          {match[3].slice(1, -1)}
        </code>
      );
    } else if (match[4]) {
      const html = katex.renderToString(match[4].slice(1, -1), {
        displayMode: false,
        throwOnError: false,
        strict: false,
      });
      nodes.push(
        <span
          key={key++}
          className="mx-0.5 inline-block align-middle"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    } else if (match[5]) {
      nodes.push(
        <strong key={key++} className="font-semibold text-slate-50">
          {match[5].slice(2, -2)}
        </strong>
      );
    } else if (match[6] && match[7]) {
      nodes.push(
        <a
          key={key++}
          href={match[7]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-cyan-400 underline decoration-cyan-500/40 underline-offset-2 hover:text-cyan-300"
        >
          {match[6]}
        </a>
      );
    } else if (match[8]) {
      const leading = match[0].startsWith(' ') ? ' ' : '';
      nodes.push(
        <span key={key++}>
          {leading}
          <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[11px] text-cyan-300">
            {match[8]}
          </span>
        </span>
      );
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

export function VaultMarkdownPreview({
  content,
  onWikiLinkClick,
}: VaultMarkdownPreviewProps) {
  const blocks: ReactNode[] = [];
  const lines = content.split(/\r?\n/);
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trimStart().startsWith('```')) {
      const lang = line.trimStart().slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trimStart().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      const raw = codeLines.join('\n');
      let html = raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      try {
        html =
          lang && hljs.getLanguage(lang)
            ? hljs.highlight(raw, { language: lang }).value
            : hljs.highlightAuto(raw).value;
      } catch {
        // fallback to escaped
      }
      blocks.push(
        <pre
          key={key++}
          className="my-3 overflow-x-auto rounded-lg border border-slate-800 bg-[#070B12] p-3 text-xs"
        >
          <code
            className="hljs !bg-transparent !p-0 font-mono"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        </pre>
      );
      continue;
    }

    // Display math $$...$$
    if (line.trim().startsWith('$$')) {
      const mathLines: string[] = [];
      if (line.trim().endsWith('$$') && line.trim().length > 4) {
        mathLines.push(line.trim().slice(2, -2));
        i++;
      } else {
        i++;
        while (i < lines.length && !lines[i].trim().startsWith('$$')) {
          mathLines.push(lines[i]);
          i++;
        }
        i++;
      }
      const html = katex.renderToString(mathLines.join('\n'), {
        displayMode: true,
        throwOnError: false,
        strict: false,
      });
      blocks.push(
        <div
          key={key++}
          className="my-3 overflow-x-auto rounded-lg border border-slate-800 bg-[#080D16] px-4 py-3"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
      continue;
    }

    // Markdown table
    if (line.trim().startsWith('|') && i + 1 < lines.length && lines[i + 1].includes('---')) {
      const parseRow = (r: string) =>
        r
          .trim()
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((c) => c.trim());
      const headers = parseRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseRow(lines[i]));
        i++;
      }
      blocks.push(
        <div key={key++} className="my-3 overflow-x-auto rounded-lg border border-slate-800">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-slate-900/80 text-slate-300">
              <tr>
                {headers.map((h, idx) => (
                  <th key={idx} className="border-b border-slate-800 px-3 py-2 font-mono">
                    {renderInlineMarkdown(h, onWikiLinkClick)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {rows.map((r, rIdx) => (
                <tr key={rIdx}>
                  {r.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3 py-2 text-slate-200">
                      {renderInlineMarkdown(cell, onWikiLinkClick)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const cls =
        level === 1
          ? 'mt-4 mb-2 text-xl font-bold text-slate-50 border-b border-slate-800 pb-1.5'
          : level === 2
            ? 'mt-4 mb-1.5 text-base font-semibold text-cyan-200'
            : 'mt-3 mb-1 text-sm font-semibold text-slate-200';
      blocks.push(
        <div key={key++} className={cls}>
          {renderInlineMarkdown(text, onWikiLinkClick)}
        </div>
      );
      i++;
      continue;
    }

    // Unordered list item
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={key++} className="my-2 list-disc space-y-1 pl-5 text-sm text-slate-200">
          {items.map((it, idx) => (
            <li key={idx}>{renderInlineMarkdown(it, onWikiLinkClick)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Paragraph
    blocks.push(
      <p key={key++} className="my-2 text-sm leading-relaxed text-slate-200">
        {renderInlineMarkdown(line, onWikiLinkClick)}
      </p>
    );
    i++;
  }

  return <div>{blocks}</div>;
}
