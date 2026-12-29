import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { DisciplineId } from '../../lib/constants';
import type {
  HelpRequest,
  HelpRequestType,
  HelpRequestUrgency,
  Profile,
} from '../../lib/database.types';
import { supabase } from '../../lib/supabase';

export interface CreateHelpInput {
  title: string;
  details: string;
  help_type: HelpRequestType;
  resource_url: string;
  discipline: DisciplineId;
  urgency: HelpRequestUrgency;
}

interface HelpRequestsContextValue {
  requests: HelpRequest[];
  pendingRequests: HelpRequest[];
  popupRequests: HelpRequest[];
  loading: boolean;
  migrationMissing: boolean;
  error: string | null;
  clearError: () => void;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  dismissPopup: (id: string) => void;
  createHelpRequest: (input: CreateHelpInput) => Promise<boolean>;
  claimHelpRequest: (id: string) => Promise<void>;
  resolveHelpRequest: (id: string, resolutionNote?: string) => Promise<void>;
  deleteHelpRequest: (id: string) => Promise<void>;
}

const HelpRequestsContext = createContext<HelpRequestsContextValue | null>(null);

interface HelpRequestsProviderProps {
  currentUser: Profile;
  initialRequests?: HelpRequest[];
  children: ReactNode;
}

export function HelpRequestsProvider({
  currentUser,
  initialRequests,
  children,
}: HelpRequestsProviderProps) {
  const [requests, setRequests] = useState<HelpRequest[]>(initialRequests ?? []);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(!initialRequests);
  const [migrationMissing, setMigrationMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const loadRequests = useCallback(async () => {
    if (initialRequests) return;
    setLoading(true);
    const { data, error: err } = await supabase
      .from('help_requests')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);

    if (err) {
      if (err.code === '42P01' || err.message.includes('help_requests')) {
        setMigrationMissing(true);
      } else {
        setError(err.message);
      }
      setLoading(false);
      return;
    }

    setRequests((data ?? []) as HelpRequest[]);
    setLoading(false);
  }, [initialRequests]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  // Live Supabase Realtime subscription so new help requests pop up instantly for everyone
  useEffect(() => {
    if (initialRequests || migrationMissing) return;

    const channel = supabase
      .channel('global:help_requests')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'help_requests' },
        (payload) => {
          const incoming = payload.new as HelpRequest;
          setRequests((prev) =>
            prev.some((r) => r.id === incoming.id) ? prev : [incoming, ...prev]
          );
          // Ensure a freshly inserted request pops up immediately
          setDismissedIds((prev) => {
            if (!prev.has(incoming.id)) return prev;
            const next = new Set(prev);
            next.delete(incoming.id);
            return next;
          });
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'help_requests' },
        (payload) => {
          const updated = payload.new as HelpRequest;
          setRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'help_requests' },
        (payload) => {
          const oldId = (payload.old as { id?: string }).id;
          if (oldId) {
            setRequests((prev) => prev.filter((r) => r.id !== oldId));
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [initialRequests, migrationMissing]);

  const dismissPopup = useCallback((id: string) => {
    setDismissedIds((prev) => new Set(prev).add(id));
  }, []);

  const createHelpRequest = useCallback(
    async (input: CreateHelpInput): Promise<boolean> => {
      setError(null);
      if (initialRequests) {
        const created: HelpRequest = {
          id: `help-${Date.now()}`,
          title: input.title.trim(),
          details: input.details.trim(),
          help_type: input.help_type,
          resource_url: input.resource_url.trim(),
          discipline: input.discipline,
          urgency: input.urgency,
          status: 'pending',
          requester_id: currentUser.id,
          helper_id: null,
          resolution_note: '',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        setRequests((prev) => [created, ...prev]);
        return true;
      }

      const { data, error: insErr } = await supabase
        .from('help_requests')
        .insert({
          title: input.title.trim(),
          details: input.details.trim(),
          help_type: input.help_type,
          resource_url: input.resource_url.trim(),
          discipline: input.discipline,
          urgency: input.urgency,
          status: 'pending',
          requester_id: currentUser.id,
        })
        .select('*')
        .single();

      if (insErr) {
        setError(
          insErr.message.includes('help_requests')
            ? 'Run supabase/migrations/008_help_requests.sql in Supabase SQL Editor first.'
            : insErr.message
        );
        return false;
      }

      if (data) {
        const created = data as HelpRequest;
        setRequests((prev) =>
          prev.some((r) => r.id === created.id) ? prev : [created, ...prev]
        );
      }
      return true;
    },
    [currentUser.id, initialRequests]
  );

  const claimHelpRequest = useCallback(
    async (id: string) => {
      setRequests((prev) =>
        prev.map((r) =>
          r.id === id ? { ...r, status: 'claimed', helper_id: currentUser.id } : r
        )
      );
      if (!initialRequests) {
        const { error: updErr } = await supabase
          .from('help_requests')
          .update({ status: 'claimed', helper_id: currentUser.id })
          .eq('id', id);
        if (updErr) setError(updErr.message);
      }
    },
    [currentUser.id, initialRequests]
  );

  const resolveHelpRequest = useCallback(
    async (id: string, resolutionNote = '') => {
      setRequests((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                status: 'resolved',
                helper_id: r.helper_id ?? currentUser.id,
                resolution_note: resolutionNote.trim() || r.resolution_note,
              }
            : r
        )
      );
      if (!initialRequests) {
        const { error: updErr } = await supabase
          .from('help_requests')
          .update({
            status: 'resolved',
            helper_id: currentUser.id,
            resolution_note: resolutionNote.trim(),
          })
          .eq('id', id);
        if (updErr) setError(updErr.message);
      }
    },
    [currentUser.id, initialRequests]
  );

  const deleteHelpRequest = useCallback(
    async (id: string) => {
      setRequests((prev) => prev.filter((r) => r.id !== id));
      if (!initialRequests) {
        const { error: delErr } = await supabase
          .from('help_requests')
          .delete()
          .eq('id', id);
        if (delErr) setError(delErr.message);
      }
    },
    [initialRequests]
  );

  const pendingRequests = useMemo(
    () => requests.filter((r) => r.status === 'pending' || r.status === 'claimed'),
    [requests]
  );

  // Instant pop-ups: show active pending requests that the user hasn't dismissed (max 3 stacked)
  const popupRequests = useMemo(
    () =>
      requests
        .filter((r) => r.status === 'pending' && !dismissedIds.has(r.id))
        .slice(0, 3),
    [requests, dismissedIds]
  );

  const value = useMemo<HelpRequestsContextValue>(
    () => ({
      requests,
      pendingRequests,
      popupRequests,
      loading,
      migrationMissing,
      error,
      clearError: () => setError(null),
      drawerOpen,
      setDrawerOpen,
      dismissPopup,
      createHelpRequest,
      claimHelpRequest,
      resolveHelpRequest,
      deleteHelpRequest,
    }),
    [
      requests,
      pendingRequests,
      popupRequests,
      loading,
      migrationMissing,
      error,
      drawerOpen,
      dismissPopup,
      createHelpRequest,
      claimHelpRequest,
      resolveHelpRequest,
      deleteHelpRequest,
    ]
  );

  return (
    <HelpRequestsContext.Provider value={value}>{children}</HelpRequestsContext.Provider>
  );
}

export function useHelpRequests() {
  return useContext(HelpRequestsContext);
}
