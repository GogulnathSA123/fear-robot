import { useState, type ReactNode } from 'react';
import hljs from 'highlight.js';
import katex from 'katex';
import { Check, Copy } from 'lucide-react';
import type { Profile } from '../../lib/database.types';

interface MessageContentProps {
  body: string;
  members?: Profile[];
}

type BlockSegment =
  | { type: 'code'; lang: string; code: string }
  | { type: 'math-block'; tex: string }
  | { type: 'text'; content: string };

function splitBlocks(input: string): BlockSegment[] {
  const segments: BlockSegment[] = [];
  // Match fenced code blocks ```lang\n...\n``` or display math $$...$$
  const blockRegex = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```|\$\$([\s\S]*?)\$\$/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = blockRegex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', content: input.slice(lastIndex, match.index) });
    }
    if (match[2] !== undefined) {
      segments.push({ type: 'code', lang: (match[1] || '').trim(), code: match[2].replace(/\n$/, '') });
    } else if (match[3] !== undefined) {
      segments.push({ type: 'math-block', tex: match[3].trim() });
    }
    lastIndex = blockRegex.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({ type: 'text', content: input.slice(lastIndex) });
  }
  return segments;
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);

  let highlighted = '';
  try {
    if (lang && hljs.getLanguage(lang)) {
      highlighted = hljs.highlight(code, { language: lang }).value;
    } else {
      highlighted = hljs.highlightAuto(code).value;
    }
  } catch {
    highlighted = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API unavailable in test or non-HTTPS contexts
    }
  };

  return (
    <div className="my-2 overflow-hidden rounded-lg border border-slate-700/80 bg-[#080d16]">
      <div className="flex items-center justify-between border-b border-slate-800 bg-[#0d1422] px-3 py-1.5 text-[11px] text-slate-400">
        <span className="font-mono uppercase tracking-wider text-cyan-300/90">
          {lang || 'code'}
        </span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 text-xs leading-relaxed">
        <code
          className="hljs !bg-transparent !p-0 font-mono"
          dangerouslySetInnerHTML={{ __html: highlighted }}
        />
      </pre>
    </div>
  );
}

function MathBlock({ tex }: { tex: string }) {
  const html = katex.renderToString(tex, {
    displayMode: true,
    throwOnError: false,
    strict: false,
  });
  return (
    <div
      className="my-2 overflow-x-auto rounded-lg border border-slate-800 bg-[#090f1b] px-4 py-3 text-slate-100"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function renderInline(text: string, memberTokens: Set<string>): ReactNode[] {
  const nodes: ReactNode[] = [];
  // Matches: inline code `...`, inline LaTeX $...$, bold **...**, URLs https://..., or @mentions
  const inlineRegex =
    /(`[^`\n]+`)|(\$(?!\s)[^$\n]+?(?<!\s)\$)|(\*\*[^*\n]+\*\*)|(https?:\/\/[^\s<>]+)|(@[a-zA-Z0-9._-]+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = inlineRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    if (match[1]) {
      nodes.push(
        <code
          key={key++}
          className="rounded border border-slate-700/70 bg-slate-900/90 px-1.5 py-0.5 font-mono text-[12px] text-cyan-200"
        >
          {match[1].slice(1, -1)}
        </code>
      );
    } else if (match[2]) {
      const tex = match[2].slice(1, -1);
      const html = katex.renderToString(tex, {
        displayMode: false,
        throwOnError: false,
        strict: false,
      });
      nodes.push(
        <span
          key={key++}
          className="mx-0.5 inline-block align-middle text-slate-100"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    } else if (match[3]) {
      nodes.push(
        <strong key={key++} className="font-semibold text-slate-50">
          {match[3].slice(2, -2)}
        </strong>
      );
    } else if (match[4]) {
      const url = match[4];
      nodes.push(
        <a
          key={key++}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-cyan-400 underline decoration-cyan-500/40 underline-offset-2 hover:text-cyan-300"
        >
          {url}
        </a>
      );
    } else if (match[5]) {
      const token = match[5].slice(1).toLowerCase();
      const isKnown = memberTokens.has(token) || token === 'all' || token === 'team';
      nodes.push(
        <span
          key={key++}
          className={`rounded px-1 py-0.5 font-medium ${
            isKnown
              ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-500/35'
              : 'bg-slate-800/80 text-slate-300'
          }`}
        >
          {match[5]}
        </span>
      );
    }

    lastIndex = inlineRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export function getMentionHandle(member: Profile): string {
  const fromName = member.display_name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '');
  return fromName || member.email.split('@')[0].toLowerCase();
}

export function extractMentionedIds(body: string, members: Profile[]): string[] {
  const matches = body.match(/@[a-zA-Z0-9._-]+/g);
  if (!matches) return [];
  const tokens = new Set(matches.map((m) => m.slice(1).toLowerCase()));
  return members
    .filter((m) => {
      const handle = getMentionHandle(m);
      const emailPrefix = m.email.split('@')[0].toLowerCase();
      const firstName = m.display_name.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
      return tokens.has(handle) || tokens.has(emailPrefix) || tokens.has(firstName);
    })
    .map((m) => m.id);
}

export function MessageContent({ body, members = [] }: MessageContentProps) {
  const blocks = splitBlocks(body);
  const memberTokens = new Set<string>();
  for (const m of members) {
    memberTokens.add(getMentionHandle(m));
    memberTokens.add(m.email.split('@')[0].toLowerCase());
    const first = m.display_name.trim().split(/\s+/)[0]?.toLowerCase();
    if (first) memberTokens.add(first);
  }

  return (
    <div className="space-y-1 text-sm leading-relaxed text-slate-200">
      {blocks.map((seg, idx) => {
        if (seg.type === 'code') {
          return <CodeBlock key={idx} lang={seg.lang} code={seg.code} />;
        }
        if (seg.type === 'math-block') {
          return <MathBlock key={idx} tex={seg.tex} />;
        }
        const lines = seg.content.split('\n');
        return (
          <div key={idx} className="whitespace-pre-wrap break-words">
            {lines.map((line, lIdx) => (
              <span key={lIdx}>
                {renderInline(line, memberTokens)}
                {lIdx < lines.length - 1 ? '\n' : null}
              </span>
            ))}
          </div>
        );
      })}
    </div>
  );
}
