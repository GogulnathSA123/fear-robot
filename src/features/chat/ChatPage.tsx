import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Download,
  Hash,
  Lock,
  MessageSquare,
  MessageSquareText,
  PanelLeft,
  Paperclip,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { getDisciplineMeta } from '../../lib/constants';
import type { Channel, Message, MessageAttachment, Profile } from '../../lib/database.types';
import { supabase } from '../../lib/supabase';
import { MessageComposer } from './MessageComposer';
import { MessageContent, extractMentionedIds } from './MessageContent';

interface ChatPageProps {
  currentUser: Profile;
  members: Profile[];
  initialChannels?: Channel[];
  initialMessages?: Message[];
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

function slugifyChannel(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function ChatPage({
  currentUser,
  members,
  initialChannels,
  initialMessages,
}: ChatPageProps) {
  const [channels, setChannels] = useState<Channel[]>(initialChannels ?? []);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(
    initialChannels?.[0]?.id ?? null
  );
  const [messages, setMessages] = useState<Message[]>(initialMessages ?? []);
  const [loadingChannels, setLoadingChannels] = useState(!initialChannels);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [migrationMissing, setMigrationMissing] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [threadRootId, setThreadRootId] = useState<string | null>(null);
  const [mobileChannelsOpen, setMobileChannelsOpen] = useState(false);

  // Create project channel form
  const [creatingProject, setCreatingProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDesc, setNewProjectDesc] = useState('');
  const [creatingSubmitting, setCreatingSubmitting] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const memberMap = useMemo(() => {
    const map = new Map<string, Profile>();
    map.set(currentUser.id, currentUser);
    for (const m of members) map.set(m.id, m);
    return map;
  }, [currentUser, members]);

  const activeTeammates = useMemo(
    () => members.filter((m) => m.status === 'active' && m.id !== currentUser.id),
    [members, currentUser.id]
  );

  const getDmOtherUser = useCallback(
    (channel: Channel): Profile | undefined => {
      if (channel.kind !== 'dm' || !channel.dm_pair) return undefined;
      const parts = channel.dm_pair.split(':');
      const otherId = parts.find((id) => id !== currentUser.id);
      return otherId ? memberMap.get(otherId) : undefined;
    },
    [currentUser.id, memberMap]
  );

  const loadChannels = useCallback(async () => {
    if (initialChannels) return;
    setLoadingChannels(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('channels')
      .select('*')
      .order('created_at', { ascending: true });

    if (err) {
      if (err.code === '42P01' || err.message.includes('channels')) {
        setMigrationMissing(true);
      } else {
        setError(err.message);
      }
      setLoadingChannels(false);
      return;
    }

    const list = (data ?? []) as Channel[];
    setChannels(list);
    setActiveChannelId((prev) => {
      if (prev && list.some((c) => c.id === prev)) return prev;
      const general = list.find((c) => c.slug === 'general');
      return general?.id ?? list[0]?.id ?? null;
    });
    setLoadingChannels(false);
  }, [initialChannels]);

  useEffect(() => {
    void loadChannels();
  }, [loadChannels]);

  const loadMessages = useCallback(
    async (channelId: string) => {
      if (initialMessages) return;
      setLoadingMessages(true);
      const { data, error: err } = await supabase
        .from('messages')
        .select('*')
        .eq('channel_id', channelId)
        .order('created_at', { ascending: true })
        .limit(300);

      if (err) {
        setError(err.message);
      } else {
        setMessages((data ?? []) as Message[]);
      }
      setLoadingMessages(false);
    },
    [initialMessages]
  );

  useEffect(() => {
    if (!activeChannelId) return;
    setThreadRootId(null);
    void loadMessages(activeChannelId);
  }, [activeChannelId, loadMessages]);

  // Realtime subscription for active channel messages
  useEffect(() => {
    if (!activeChannelId || initialMessages) return;

    const sub = supabase
      .channel(`room:${activeChannelId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `channel_id=eq.${activeChannelId}`,
        },
        (payload) => {
          const incoming = payload.new as Message;
          setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `channel_id=eq.${activeChannelId}`,
        },
        (payload) => {
          const updated = payload.new as Message;
          setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'messages',
          filter: `channel_id=eq.${activeChannelId}`,
        },
        (payload) => {
          const deletedId = (payload.old as { id?: string }).id;
          if (deletedId) {
            setMessages((prev) => prev.filter((m) => m.id !== deletedId));
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(sub);
    };
  }, [activeChannelId, initialMessages]);

  const activeChannel = useMemo(
    () => channels.find((c) => c.id === activeChannelId) ?? null,
    [channels, activeChannelId]
  );

  const generalAndDisciplineChannels = useMemo(
    () => channels.filter((c) => c.kind === 'general' || c.kind === 'discipline'),
    [channels]
  );
  const projectChannels = useMemo(
    () => channels.filter((c) => c.kind === 'project'),
    [channels]
  );
  const dmChannels = useMemo(() => channels.filter((c) => c.kind === 'dm'), [channels]);

  const channelMessages = useMemo(
    () => messages.filter((m) => m.channel_id === activeChannelId),
    [messages, activeChannelId]
  );

  const replyCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of channelMessages) {
      if (m.parent_id) {
        counts.set(m.parent_id, (counts.get(m.parent_id) ?? 0) + 1);
      }
    }
    return counts;
  }, [channelMessages]);

  const rootMessages = useMemo(() => {
    const roots = channelMessages.filter((m) => !m.parent_id);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return roots;
    return roots.filter((m) => {
      const author = memberMap.get(m.author_id);
      const attachmentText = (m.attachments ?? []).map((a) => a.name).join(' ');
      return (
        m.body.toLowerCase().includes(q) ||
        (author?.display_name.toLowerCase().includes(q) ?? false) ||
        attachmentText.toLowerCase().includes(q)
      );
    });
  }, [channelMessages, searchQuery, memberMap]);

  const threadRoot = useMemo(
    () => (threadRootId ? channelMessages.find((m) => m.id === threadRootId) ?? null : null),
    [channelMessages, threadRootId]
  );

  const threadReplies = useMemo(
    () => (threadRootId ? channelMessages.filter((m) => m.parent_id === threadRootId) : []),
    [channelMessages, threadRootId]
  );

  useEffect(() => {
    if (!searchQuery && typeof messagesEndRef.current?.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [rootMessages.length, searchQuery]);

  const uploadAttachments = async (files: File[]): Promise<MessageAttachment[]> => {
    const uploaded: MessageAttachment[] = [];
    for (const file of files) {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `${currentUser.id}/${Date.now()}-${safeName}`;
      const { error: upErr } = await supabase.storage
        .from('chat-files')
        .upload(path, file, { upsert: false });
      if (upErr) throw upErr;
      uploaded.push({
        name: file.name,
        path,
        mime: file.type || 'application/octet-stream',
        size: file.size,
      });
    }
    return uploaded;
  };

  const handleSendMessage = async (body: string, files: File[], parentId: string | null = null) => {
    if (!activeChannelId) return;
    setError(null);
    try {
      const attachments = files.length > 0 ? await uploadAttachments(files) : [];
      const mentions = extractMentionedIds(body, members);

      const { data, error: insErr } = await supabase
        .from('messages')
        .insert({
          channel_id: activeChannelId,
          author_id: currentUser.id,
          parent_id: parentId,
          body,
          attachments,
          mentions,
        })
        .select('*')
        .single();

      if (insErr) throw insErr;
      if (data) {
        const created = data as Message;
        setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to send message');
    }
  };

  const handleDeleteMessage = async (msg: Message) => {
    setError(null);
    const { error: delErr } = await supabase.from('messages').delete().eq('id', msg.id);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    setMessages((prev) => prev.filter((m) => m.id !== msg.id && m.parent_id !== msg.id));
    if (threadRootId === msg.id) setThreadRootId(null);
  };

  const handleDownloadAttachment = async (att: MessageAttachment) => {
    const { data, error: urlErr } = await supabase.storage
      .from('chat-files')
      .createSignedUrl(att.path, 300);
    if (urlErr || !data?.signedUrl) {
      setError(urlErr?.message ?? 'Could not generate download link');
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  };

  const handleCreateProject = async (e: FormEvent) => {
    e.preventDefault();
    const slug = slugifyChannel(newProjectName);
    if (!slug) return;
    setCreatingSubmitting(true);
    setError(null);

    const { data, error: createErr } = await supabase
      .from('channels')
      .insert({
        slug,
        name: slug,
        description: newProjectDesc.trim() || `Project channel #${slug}`,
        kind: 'project',
        created_by: currentUser.id,
      })
      .select('*')
      .single();

    setCreatingSubmitting(false);
    if (createErr) {
      setError(createErr.message);
      return;
    }
    if (data) {
      const ch = data as Channel;
      setChannels((prev) => [...prev, ch]);
      setActiveChannelId(ch.id);
      setNewProjectName('');
      setNewProjectDesc('');
      setCreatingProject(false);
      setMobileChannelsOpen(false);
    }
  };

  const handleOpenDm = async (teammate: Profile) => {
    setError(null);
    const existing = dmChannels.find((c) => {
      const other = getDmOtherUser(c);
      return other?.id === teammate.id;
    });
    if (existing) {
      setActiveChannelId(existing.id);
      setMobileChannelsOpen(false);
      return;
    }

    const { data: channelId, error: rpcErr } = await supabase.rpc('get_or_create_dm', {
      other_user_id: teammate.id,
    });
    if (rpcErr || !channelId) {
      setError(rpcErr?.message ?? 'Could not open direct message');
      return;
    }
    await loadChannels();
    setActiveChannelId(channelId as string);
    setMobileChannelsOpen(false);
  };

  const renderMessageRow = (msg: Message, isThreadView = false) => {
    const author = memberMap.get(msg.author_id);
    const disc = author ? getDisciplineMeta(author.discipline) : null;
    const canDelete = msg.author_id === currentUser.id || currentUser.role === 'admin';
    const replies = replyCounts.get(msg.id) ?? 0;

    return (
      <div
        key={msg.id}
        className="group rounded-xl border border-transparent px-3 py-2.5 transition hover:border-slate-800/90 hover:bg-[#0D131F]/80"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 font-mono text-xs font-semibold text-cyan-200">
            {getInitials(author?.display_name ?? '?')}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-100">
                {author?.display_name ?? 'Team Member'}
              </span>
              {disc && (
                <span
                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] ${disc.badgeClass}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${disc.dotClass}`} />
                  {disc.shortLabel}
                </span>
              )}
              <span className="font-mono text-[11px] text-slate-500">
                {formatTime(msg.created_at)}
              </span>

              <div className="ml-auto flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                {!isThreadView && (
                  <button
                    type="button"
                    onClick={() => setThreadRootId(msg.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900/90 px-2 py-0.5 text-[11px] text-slate-300 transition hover:border-cyan-500/40 hover:text-cyan-200"
                  >
                    <MessageSquareText className="h-3 w-3" />
                    Reply
                  </button>
                )}
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteMessage(msg)}
                    aria-label="Delete message"
                    className="rounded-md border border-slate-800 bg-slate-900/90 p-1 text-slate-400 transition hover:border-rose-500/40 hover:text-rose-300"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            {msg.body && (
              <div className="mt-1">
                <MessageContent body={msg.body} members={members} />
              </div>
            )}

            {Array.isArray(msg.attachments) && msg.attachments.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {msg.attachments.map((att, i) => (
                  <button
                    key={`${att.path}-${i}`}
                    type="button"
                    onClick={() => void handleDownloadAttachment(att)}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-700/80 bg-[#080d16] px-2.5 py-1.5 text-xs text-slate-200 transition hover:border-cyan-500/40 hover:text-cyan-200"
                  >
                    <Paperclip className="h-3.5 w-3.5 text-cyan-400" />
                    <span className="max-w-[200px] truncate">{att.name}</span>
                    <span className="font-mono text-[10px] text-slate-500">
                      {formatBytes(att.size)}
                    </span>
                    <Download className="h-3 w-3 text-slate-400" />
                  </button>
                ))}
              </div>
            )}

            {!isThreadView && replies > 0 && (
              <button
                type="button"
                onClick={() => setThreadRootId(msg.id)}
                className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-cyan-500/25 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/20"
              >
                <MessageSquareText className="h-3.5 w-3.5" />
                {replies} {replies === 1 ? 'reply' : 'replies'}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  if (migrationMissing) {
    return (
      <div className="mc-panel mx-auto max-w-2xl rounded-2xl p-6 sm:p-8">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 font-mono text-[11px] text-amber-300">
          PHASE 2 MIGRATION REQUIRED
        </div>
        <h1 className="text-xl font-semibold text-slate-100">Run 002_realtime_chat.sql in Supabase</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          The chat UI is ready, but the <code className="text-cyan-300">channels</code> and{' '}
          <code className="text-cyan-300">messages</code> tables have not been created in your
          Supabase project yet. Paste{' '}
          <code className="text-cyan-300">supabase/migrations/002_realtime_chat.sql</code> into the
          Supabase SQL Editor and click <strong>Run</strong>, then refresh this page.
        </p>
      </div>
    );
  }

  const channelListContent = (
    <div className="flex h-full flex-col overflow-y-auto p-3">
      <div className="mb-4">
        <div className="mb-1.5 px-2 font-mono text-[10px] uppercase tracking-widest text-slate-500">
          Disciplines & Core
        </div>
        <div className="space-y-0.5">
          {generalAndDisciplineChannels.map((ch) => {
            const disc = ch.discipline ? getDisciplineMeta(ch.discipline) : null;
            const active = ch.id === activeChannelId;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setActiveChannelId(ch.id);
                  setMobileChannelsOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm transition ${
                  active
                    ? 'bg-cyan-500/15 font-medium text-cyan-200 ring-1 ring-cyan-500/35'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-slate-100'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Hash className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  <span className="truncate">{ch.name}</span>
                </span>
                {disc && <span className={`h-2 w-2 shrink-0 rounded-full ${disc.dotClass}`} />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mb-4">
        <div className="mb-1.5 flex items-center justify-between px-2">
          <span className="font-mono text-[10px] uppercase tracking-widest text-slate-500">
            Projects
          </span>
          <button
            type="button"
            onClick={() => setCreatingProject((v) => !v)}
            aria-label="New project channel"
            className="rounded p-0.5 text-slate-400 transition hover:bg-slate-800 hover:text-cyan-300"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        {creatingProject && (
          <form onSubmit={handleCreateProject} className="mb-2 space-y-2 rounded-lg border border-slate-800 bg-[#070B12] p-2.5">
            <input
              type="text"
              required
              value={newProjectName}
              onChange={(e) => setNewProjectName(e.target.value)}
              placeholder="e.g. quadruped-v2"
              className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <input
              type="text"
              value={newProjectDesc}
              onChange={(e) => setNewProjectDesc(e.target.value)}
              placeholder="Short description"
              className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setCreatingProject(false)}
                className="rounded px-2 py-1 text-[11px] text-slate-400 hover:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingSubmitting}
                className="rounded bg-cyan-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-cyan-400"
              >
                Create
              </button>
            </div>
          </form>
        )}

        <div className="space-y-0.5">
          {projectChannels.length === 0 ? (
            <p className="px-2.5 py-1 text-xs text-slate-500">No project channels yet</p>
          ) : (
            projectChannels.map((ch) => {
              const active = ch.id === activeChannelId;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    setActiveChannelId(ch.id);
                    setMobileChannelsOpen(false);
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition ${
                    active
                      ? 'bg-cyan-500/15 font-medium text-cyan-200 ring-1 ring-cyan-500/35'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-slate-100'
                  }`}
                >
                  <Hash className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                  <span className="truncate">{ch.name}</span>
                </button>
              );
            })
          )}
        </div>
      </div>

      <div>
        <div className="mb-1.5 px-2 font-mono text-[10px] uppercase tracking-widest text-slate-500">
          Direct Messages
        </div>
        <div className="space-y-0.5">
          {activeTeammates.length === 0 ? (
            <p className="px-2.5 py-1 text-xs text-slate-500">
              Invite teammates to start DMs
            </p>
          ) : (
            activeTeammates.map((teammate) => {
              const dm = dmChannels.find((c) => getDmOtherUser(c)?.id === teammate.id);
              const active = dm ? dm.id === activeChannelId : false;
              const disc = getDisciplineMeta(teammate.discipline);
              return (
                <button
                  key={teammate.id}
                  type="button"
                  onClick={() => void handleOpenDm(teammate)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition ${
                    active
                      ? 'bg-cyan-500/15 font-medium text-cyan-200 ring-1 ring-cyan-500/35'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-slate-100'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Lock className="h-3 w-3 shrink-0 text-slate-500" />
                    <span className="truncate">{teammate.display_name}</span>
                  </span>
                  <span className={`h-2 w-2 shrink-0 rounded-full ${disc.dotClass}`} />
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );

  const activeTitle = activeChannel
    ? activeChannel.kind === 'dm'
      ? getDmOtherUser(activeChannel)?.display_name ?? 'Direct Message'
      : `#${activeChannel.name}`
    : 'Comms';

  return (
    <div className="mc-panel flex h-[calc(100vh-8.5rem)] min-h-[520px] overflow-hidden rounded-2xl">
      {/* Desktop Channels Sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-slate-800/80 bg-[#0A0F1A]/80 lg:block">
        {channelListContent}
      </aside>

      {/* Mobile Channels Drawer */}
      {mobileChannelsOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-black/70 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileChannelsOpen(false)}
        >
          <div
            className="w-72 border-r border-slate-800 bg-[#0A0F1A]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-cyan-300">
                Channels & DMs
              </span>
              <button
                type="button"
                onClick={() => setMobileChannelsOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {channelListContent}
          </div>
        </div>
      )}

      {/* Main Message Stream */}
      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0A0F1A]/60 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileChannelsOpen(true)}
              aria-label="Open channel list"
              className="rounded-lg border border-slate-800 bg-slate-900 p-1.5 text-slate-300 lg:hidden"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate font-mono text-sm font-semibold text-slate-100">
                  {activeTitle}
                </h1>
                {activeChannel?.kind === 'dm' && (
                  <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                    PRIVATE DM
                  </span>
                )}
              </div>
              {activeChannel?.description && (
                <p className="truncate text-xs text-slate-400">{activeChannel.description}</p>
              )}
            </div>
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search messages..."
              className="w-full rounded-lg border border-slate-800 bg-[#070B12] py-1.5 pr-7 pl-8 text-xs text-slate-200 placeholder-slate-500 focus:border-cyan-500/50 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute top-1.5 right-2 text-slate-500 hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </header>

        {error && (
          <div className="mx-4 mt-3 flex items-center justify-between rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} className="ml-2 hover:text-white">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-3 py-4">
          {loadingChannels || loadingMessages ? (
            <div className="py-12 text-center font-mono text-xs text-slate-500">
              SYNCING CHANNEL TELEMETRY...
            </div>
          ) : rootMessages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">
                <MessageSquare className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-slate-200">
                {searchQuery ? 'No messages match your search' : `Welcome to ${activeTitle}`}
              </p>
              <p className="mt-1 max-w-sm text-xs text-slate-400">
                {searchQuery
                  ? 'Try another keyword, teammate name, or filename.'
                  : 'Post updates, share code blocks, equations ($E = mc^2$), files, or @mention teammates.'}
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {rootMessages.map((msg) => renderMessageRow(msg, false))}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        <div className="border-t border-slate-800/80 bg-[#0A0F1A]/60 p-3">
          <MessageComposer
            placeholder={`Message ${activeTitle}...`}
            members={members}
            disabled={!activeChannelId}
            onSend={(body, files) => handleSendMessage(body, files, null)}
          />
        </div>
      </section>

      {/* Thread Drawer */}
      {threadRoot && (
        <aside className="flex w-full max-w-sm shrink-0 flex-col border-l border-slate-800/80 bg-[#0A0F1A]/90">
          <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-3">
            <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-cyan-300">
              <MessageSquareText className="h-4 w-4" />
              Thread
            </div>
            <button
              type="button"
              onClick={() => setThreadRootId(null)}
              aria-label="Close thread"
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-2 py-3">
            <div className="mb-3 border-b border-slate-800 pb-3">
              {renderMessageRow(threadRoot, true)}
            </div>
            <div className="mb-2 px-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">
              {threadReplies.length} {threadReplies.length === 1 ? 'Reply' : 'Replies'}
            </div>
            <div className="space-y-1">
              {threadReplies.map((reply) => renderMessageRow(reply, true))}
            </div>
          </div>

          <div className="border-t border-slate-800/80 p-3">
            <MessageComposer
              compact
              placeholder="Reply in thread..."
              members={members}
              onSend={(body, files) => handleSendMessage(body, files, threadRoot.id)}
            />
          </div>
        </aside>
      )}
    </div>
  );
}
