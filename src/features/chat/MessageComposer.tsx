import { useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import { Code2, Paperclip, Send, Sigma, X } from 'lucide-react';
import { getDisciplineMeta } from '../../lib/constants';
import type { Profile } from '../../lib/database.types';
import { getMentionHandle } from './MessageContent';

interface MessageComposerProps {
  placeholder: string;
  members: Profile[];
  disabled?: boolean;
  onSend: (body: string, files: File[]) => Promise<void>;
  compact?: boolean;
}

export function MessageComposer({
  placeholder,
  members,
  disabled = false,
  onSend,
  compact = false,
}: MessageComposerProps) {
  const [body, setBody] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [sending, setSending] = useState(false);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStart, setMentionStart] = useState<number>(-1);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const mentionCandidates =
    mentionQuery !== null
      ? members
          .filter((m) => m.status === 'active')
          .filter((m) => {
            const q = mentionQuery.toLowerCase();
            return (
              m.display_name.toLowerCase().includes(q) ||
              getMentionHandle(m).includes(q) ||
              m.discipline.toLowerCase().includes(q)
            );
          })
          .slice(0, 6)
      : [];

  const updateMentionState = (value: string, cursor: number) => {
    const before = value.slice(0, cursor);
    const match = before.match(/(?:^|\s)@([a-zA-Z0-9._-]*)$/);
    if (match) {
      setMentionQuery(match[1]);
      setMentionStart(cursor - match[1].length - 1);
    } else {
      setMentionQuery(null);
      setMentionStart(-1);
    }
  };

  const insertMention = (member: Profile) => {
    if (mentionStart < 0) return;
    const el = textareaRef.current;
    const cursor = el?.selectionStart ?? body.length;
    const handle = `@${getMentionHandle(member)} `;
    const next = body.slice(0, mentionStart) + handle + body.slice(cursor);
    setBody(next);
    setMentionQuery(null);
    setMentionStart(-1);
    setTimeout(() => {
      if (el) {
        const pos = mentionStart + handle.length;
        el.focus();
        el.setSelectionRange(pos, pos);
      }
    }, 0);
  };

  const insertSnippet = (snippet: string) => {
    const next = body ? `${body}\n${snippet}` : snippet;
    setBody(next);
    setTimeout(() => textareaRef.current?.focus(), 0);
  };

  const handleFilesSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    if (selected.length > 0) {
      setFiles((prev) => [...prev, ...selected].slice(0, 5));
    }
    e.target.value = '';
  };

  const submit = async () => {
    const trimmed = body.trim();
    if ((!trimmed && files.length === 0) || sending || disabled) return;
    setSending(true);
    try {
      await onSend(trimmed, files);
      setBody('');
      setFiles([]);
      setMentionQuery(null);
      setMentionStart(-1);
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape' && mentionQuery !== null) {
      setMentionQuery(null);
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submit();
    }
  };

  return (
    <div className="relative">
      {mentionCandidates.length > 0 && (
        <div
          role="listbox"
          aria-label="Mention a teammate"
          className="mc-panel-elevated absolute right-0 bottom-full left-0 z-20 mb-2 max-h-52 overflow-y-auto rounded-xl p-1.5"
        >
          <div className="px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
            Mention teammate
          </div>
          {mentionCandidates.map((m) => {
            const disc = getDisciplineMeta(m.discipline);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => insertMention(m)}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-slate-200 transition hover:bg-cyan-500/15"
              >
                <span className="truncate font-medium">
                  {m.display_name}{' '}
                  <span className="font-mono text-slate-400">@{getMentionHandle(m)}</span>
                </span>
                <span
                  className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] ${disc.badgeClass}`}
                >
                  {disc.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {files.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {files.map((f, idx) => (
            <span
              key={`${f.name}-${idx}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-xs text-cyan-200"
            >
              <Paperclip className="h-3 w-3 shrink-0" />
              <span className="max-w-[160px] truncate">{f.name}</span>
              <button
                type="button"
                onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                aria-label={`Remove ${f.name}`}
                className="rounded p-0.5 hover:bg-cyan-500/20"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="rounded-xl border border-slate-700/80 bg-[#070B12] focus-within:border-cyan-500/60">
        <textarea
          ref={textareaRef}
          rows={compact ? 2 : 3}
          value={body}
          disabled={disabled || sending}
          onChange={(e) => {
            setBody(e.target.value);
            updateMentionState(e.target.value, e.target.selectionStart ?? e.target.value.length);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full resize-none bg-transparent px-3.5 pt-2.5 pb-1 text-sm text-slate-100 placeholder-slate-500 focus:outline-none"
        />

        <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 px-2.5 py-1.5">
          <div className="flex items-center gap-1">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={handleFilesSelected}
              className="hidden"
              aria-label="Attach files"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled || sending}
              title="Attach file (up to 15 MB)"
              className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-cyan-300"
            >
              <Paperclip className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => insertSnippet('```python\n# code here\n```')}
              disabled={disabled || sending}
              title="Insert code block"
              className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-cyan-300"
            >
              <Code2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => insertSnippet('$$\\tau = I\\alpha$$')}
              disabled={disabled || sending}
              title="Insert LaTeX equation"
              className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-cyan-300"
            >
              <Sigma className="h-4 w-4" />
            </button>
            {!compact && (
              <span className="ml-1 hidden font-mono text-[10px] text-slate-500 sm:inline">
                Enter to send · Shift+Enter newline · @mention · $LaTeX$
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => void submit()}
            disabled={disabled || sending || (!body.trim() && files.length === 0)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" />
            {sending ? 'Sending...' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  );
}
