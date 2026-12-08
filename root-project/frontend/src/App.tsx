import { useCallback, useEffect, useState } from 'react';
import { apiRequest, clearToken, errorText, getToken } from './lib/api';
import { auth, type AuthUser } from './lib/auth';
import type { Placement, SectionId } from './lib/types';
import { AppShell } from './layout/AppShell';
import { AuthScreen } from './screens/AuthScreen';
import { AdminSetupScreen } from './screens/AdminSetupScreen';
import { DocumentsScreen } from './screens/DocumentsScreen';
import { PlacementsScreen } from './screens/PlacementsScreen';
import { StudentTodayScreen } from './screens/StudentTodayScreen';
import { BrandMark } from './components/Brand';
import { Button, Spinner } from './components/Button';
import { EmptyState } from './components/Feedback';
import { PageHeader, Panel } from './components/Panel';

function sectionFor(user: AuthUser): SectionId {
  return user.role === 'student' || user.role === 'unassigned' ? 'today' : 'placements';
}

function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(() => getToken() !== null);
  const [section, setSection] = useState<SectionId>('today');

  const [placements, setPlacements] = useState<Placement[] | null>(null);
  const [placementsLoading, setPlacementsLoading] = useState(false);
  const [placementsError, setPlacementsError] = useState<string | null>(null);

  const loadPlacements = useCallback(async (targetUser: AuthUser | null) => {
    if (!targetUser || targetUser.role === 'unassigned') {
      setPlacements(null);
      setPlacementsLoading(false);
      return;
    }

    setPlacementsLoading(true);
    try {
      setPlacements(await apiRequest<Placement[]>('/placements'));
      setPlacementsError(null);
    } catch (failure) {
      setPlacementsError(errorText(failure));
    } finally {
      setPlacementsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!getToken()) {
      return;
    }

    let active = true;

    void auth
      .me()
      .then((currentUser) => {
        if (active) {
          setUser(currentUser);
          setSection(sectionFor(currentUser));
          void loadPlacements(currentUser);
        }
      })
      .catch(() => {
        if (active) clearToken();
      })
      .finally(() => {
        if (active) setIsCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, [loadPlacements]);

  useEffect(() => {
    document.title = user ? `OJT Manager · ${section}` : 'OJT Manager · Records office';
  }, [section, user]);

  function handleAuthenticated(nextUser: AuthUser) {
    setUser(nextUser);
    setSection(sectionFor(nextUser));
    void loadPlacements(nextUser);
  }

  function updatePlacement(updated: Placement) {
    setPlacements((current) => {
      const records = current ?? [];
      return records.some((record) => record.id === updated.id)
        ? records.map((record) => (record.id === updated.id ? updated : record))
        : [...records, updated];
    });
    setPlacementsError(null);
  }

  async function handleLogout() {
    await auth.logout().catch(() => undefined);
    clearToken();
    setUser(null);
    setSection('today');
    setPlacements(null);
    setPlacementsLoading(false);
    setPlacementsError(null);
  }

  if (isCheckingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper px-4">
        <div
          role="status"
          aria-label="Restoring session"
          className="flex flex-col items-center gap-4"
        >
          <BrandMark tone="ink" />
          <p className="font-display text-h2 text-ink">Opening your record</p>
          <Spinner className="text-primary" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const placement = placements?.[0] ?? null;

  let content;
  if (user.role === 'unassigned') {
    content = (
      <div className="flex flex-col gap-5">
        <PageHeader
          title="Account awaiting assignment"
          description={`Signed in as ${user.email}.`}
        />
        <Panel>
          <EmptyState
            icon="shieldCheck"
            title="Your role is not assigned yet"
            description="Ask your OJT administrator to assign you as a student or supervisor. Once assigned, your placement, attendance, and documents will open here."
            action={
              <Button variant="secondary" onClick={() => void handleLogout()}>
                Log out
              </Button>
            }
          />
        </Panel>
      </div>
    );
  } else if (section === 'today' && user.role === 'student') {
    content = (
      <StudentTodayScreen
        user={user}
        placement={placement}
        placementsLoading={placementsLoading}
        placementsError={placementsError}
        onRetryPlacements={() => void loadPlacements(user)}
      />
    );
  } else if (section === 'documents') {
    content = (
      <DocumentsScreen
        user={user}
        canUpload={user.role === 'student' && placement !== null}
        uploadBlockedReason={
          user.role === 'student' && placement === null
            ? 'A placement must be assigned before you can upload a weekly report or milestone PDF. Ask your OJT administrator.'
            : undefined
        }
      />
    );
  } else if (section === 'setup' && user.role === 'admin') {
    content = (
      <AdminSetupScreen
        placements={placements}
        placementsLoading={placementsLoading}
        placementsError={placementsError}
        onRetryPlacements={() => void loadPlacements(user)}
        onPlacementChange={updatePlacement}
      />
    );
  } else {
    content = (
      <PlacementsScreen
        user={user}
        placements={placements}
        loading={placementsLoading}
        error={placementsError}
        onRetry={() => void loadPlacements(user)}
        onPlacementChange={updatePlacement}
        onOpenSetup={user.role === 'admin' ? () => setSection('setup') : undefined}
      />
    );
  }

  return (
    <AppShell
      user={user}
      section={section}
      onNavigate={setSection}
      onLogout={() => void handleLogout()}
    >
      {content}
    </AppShell>
  );
}

export default App;
