import { useCallback, useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MissionControlShell } from './components/layout/MissionControlShell';
import { PhasePlaceholderPage } from './components/ui/PhasePlaceholderPage';
import { AccessBlockedView } from './features/auth/AccessBlockedView';
import { LoginPage } from './features/auth/LoginPage';
import { useAuth } from './features/auth/useAuth';
import { ChatPage } from './features/chat/ChatPage';
import { DisciplineLabPage } from './features/disciplines/DisciplineLabPage';
import { DirectoryPage } from './features/profiles/DirectoryPage';
import { ProfilePage } from './features/profiles/ProfilePage';
import { SimulationsPage } from './features/simulations/SimulationsPage';
import { VaultPage } from './features/vault/VaultPage';
import type { Profile } from './lib/database.types';
import { supabase } from './lib/supabase';

export function App() {
  const { loading, session, profile, refreshProfile, signOut } = useAuth();
  const [members, setMembers] = useState<Profile[]>([]);

  const loadMembers = useCallback(async () => {
    if (!profile || profile.status !== 'active') return;
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .order('display_name', { ascending: true });
    if (data) setMembers(data as Profile[]);
  }, [profile]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  if (loading) {
    return (
      <div className="mc-grid-bg flex min-h-screen items-center justify-center">
        <div className="font-mono text-xs tracking-widest text-cyan-300">
          INITIALIZING FEAR ROBOT TELEMETRY...
        </div>
      </div>
    );
  }

  if (!session) {
    return <LoginPage />;
  }

  if (!profile || profile.status !== 'active') {
    return (
      <AccessBlockedView
        email={session.user.email ?? 'unknown'}
        status={profile?.status ?? 'missing'}
        onSignOut={signOut}
      />
    );
  }

  return (
    <HashRouter>
      <MissionControlShell profile={profile} members={members} onSignOut={signOut}>
        <Routes>
          <Route path="/" element={<Navigate to="/team" replace />} />
          <Route
            path="/team"
            element={
              <DirectoryPage
                currentUser={profile}
                members={members}
                onRefreshMembers={loadMembers}
              />
            }
          />
          <Route
            path="/profile"
            element={
              <ProfilePage
                profile={profile}
                onUpdated={async () => {
                  await refreshProfile();
                  await loadMembers();
                }}
              />
            }
          />
          <Route
            path="/chat"
            element={<ChatPage currentUser={profile} members={members} />}
          />
          <Route
            path="/simulations"
            element={<SimulationsPage currentUser={profile} members={members} />}
          />
          <Route path="/vault" element={<VaultPage currentUser={profile} />} />
          <Route
            path="/disciplines/:disciplineId"
            element={<DisciplineLabPage members={members} />}
          />
          <Route
            path="/debug"
            element={
              <PhasePlaceholderPage
                title="Debug Board"
                phase="PHASE 4"
                description="Log errors, code snippets, environments, and steps tried; assign teammates, mark accepted fixes, search past solutions, and link GitHub Issues."
              />
            }
          />
          <Route
            path="/research"
            element={
              <PhasePlaceholderPage
                title="Research Library"
                phase="PHASE 5"
                description="Search arXiv and Semantic Scholar through a Supabase Edge Function, save papers, tag by discipline, and discuss them."
              />
            }
          />
          <Route
            path="/dashboard"
            element={
              <PhasePlaceholderPage
                title="Mission Dashboard"
                phase="PHASE 6"
                description="Tasks, milestones, unified recent activity feed, and quick-launch meeting links."
              />
            }
          />
          <Route path="*" element={<Navigate to="/team" replace />} />
        </Routes>
      </MissionControlShell>
    </HashRouter>
  );
}

export default App;
