import { useCallback, useEffect, useState } from 'react';
import { apiRequest, clearToken, errorText, getToken } from './lib/api';
import { auth, type AuthUser } from './lib/auth';
import type { Placement, SectionId } from './lib/types';
import { AppShell } from './layout/AppShell';
import { AuthScreen } from './screens/AuthScreen';
import { AdminSetupScreen } from './screens/AdminSetupScreen';
import { DocumentsScreen } from './screens/DocumentsScreen';
import { PlacementsScreen } from './screens/PlacementsScreen';
import { ReviewsScreen } from './screens/ReviewsScreen';
import { AdminExport } from './screens/AdminExport';
import { MilestonesScreen } from './screens/MilestonesScreen';
import { SupervisorTools } from './screens/SupervisorTools';
import { StudentHistoryScreen } from './screens/StudentHistoryScreen';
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
  const [reviewPlacement, setReviewPlacement] = useState<number | null>(null);

  const [placements, setPlacements] = useState<Placement[]>([]);
  const [placementsLoading, setPlacementsLoading] = useState(false);
  const [placementsError, setPlacementsError] = useState('');

  const loadPlacements = useCallback(async (signal?: AbortSignal) => {
    setPlacementsLoading(true);
    setPlacementsError('');
    try {
      const data = await apiRequest<Placement[]>('/placements', { signal });
      if (!signal?.aborted) setPlacements(data);
    } catch (error) {
      if (!signal?.aborted) setPlacementsError(errorText(error));
    } finally {
      if (!signal?.aborted) setPlacementsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (getToken() === null) return;
    const controller = new AbortController();

    void auth
      .me()
      .then((currentUser: AuthUser) => {
        if (controller.signal.aborted) return;
        setUser(currentUser);
        setSection(sectionFor(currentUser));
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        clearToken();
        setUser(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsCheckingSession(false);
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!user || user.role === 'unassigned') return;
    const controller = new AbortController();
    void loadPlacements(controller.signal);
    return () => controller.abort();
  }, [user, loadPlacements]);

  async function handleLogout() {
    try {
      await auth.logout();
    } finally {
      clearToken();
      setUser(null);
      setPlacements([]);
      setSection('today');
    }
  }

  function handleAuthenticated(currentUser: AuthUser) {
    setUser(currentUser);
    setSection(sectionFor(currentUser));
  }

  if (isCheckingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper px-6">
        <div className="flex items-center gap-3 text-small text-ink-muted">
          <Spinner />
          <span>Opening your record…</span>
        </div>
      </div>
    );
  }

  if (user === null) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const placement = placements[0] ?? null;
  const canUpload = user.role === 'student' && placement !== null;
  const uploadBlockedReason =
    user.role === 'student' && !placementsLoading && placement === null
      ? 'A document can be attached once the OJT administrator records your placement.'
      : undefined;

  return (
    <AppShell
      user={user}
      section={section}
      onNavigate={(next) => {
        setReviewPlacement(null);
        setSection(next);
      }}
      onLogout={() => void handleLogout()}
    >
      {section === 'today' &&
        (user.role === 'student' ? (
          <StudentTodayScreen
            placement={placement}
            isLoading={placementsLoading}
            error={placementsError}
          />
        ) : user.role === 'unassigned' ? (
          <div className="mx-auto max-w-4xl">
            <PageHeader
              eyebrow="OJT record"
              title="Account recorded"
              description="Your sign-in works. An OJT administrator still needs to place your account."
            />
            <div className="mt-6 grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
              <Panel className="flex items-center justify-center">
                <div className="text-center">
                  <BrandMark className="mx-auto" />
                  <p className="mt-4 font-display text-h2 text-ink">OJT Manager</p>
                  <p className="mt-1 text-micro text-ink-muted">Records office</p>
                </div>
              </Panel>
              <Panel>
                <EmptyState
                  icon="users"
                  title="Waiting for placement"
                  description="Nothing more is needed from you right now. Once the administrator assigns your role or placement, your record will open here. You can sign out and come back later."
                  action={
                    <Button variant="secondary" onClick={() => void handleLogout()}>
                      Sign out
                    </Button>
                  }
                />
              </Panel>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-4xl">
            <PageHeader
              eyebrow="OJT record"
              title="Today"
              description="The daily attendance record is kept by students."
            />
            <div className="mt-6">
              <EmptyState
                icon="clock"
                title="No daily record for this role"
                description="Use Placements to review student records and hours, or Documents for submitted files."
                action={
                  <Button variant="secondary" onClick={() => setSection('placements')}>
                    Go to placements
                  </Button>
                }
              />
            </div>
          </div>
        ))}

      {section === 'history' && user.role === 'student' && <StudentHistoryScreen />}

      {section === 'placements' && (
        <PlacementsScreen
          user={user}
          placements={placements}
          loading={placementsLoading}
          error={placementsError}
          onRetry={() => void loadPlacements()}
          onOpenSetup={user.role === 'admin' ? () => setSection('setup') : undefined}
          onPlacementChange={(placement) =>
            setPlacements((list) =>
              list.map((item) => (item.id === placement.id ? placement : item)),
            )
          }
        />
      )}

      {section === 'reviews' && user.role === 'supervisor' && (
        <ReviewsScreen user={user} placements={placements} initialPlacement={reviewPlacement} />
      )}
      {section === 'monitoring' && user.role === 'supervisor' && (
        <SupervisorTools
          user={user}
          placements={placements}
          onApplied={() => void loadPlacements()}
          onReview={(id) => {
            setReviewPlacement(id);
            setSection('reviews');
          }}
        />
      )}
      {section === 'milestones' && <MilestonesScreen user={user} />}

      {section === 'documents' && (
        <DocumentsScreen
          user={user}
          canUpload={canUpload}
          uploadBlockedReason={uploadBlockedReason}
        />
      )}

      {section === 'setup' && user.role === 'admin' && (
        <div className="space-y-5">
          <AdminSetupScreen
            placements={placements}
            placementsLoading={placementsLoading}
            placementsError={placementsError}
            onRetryPlacements={() => void loadPlacements()}
            onPlacementChange={(placement) =>
              setPlacements((list) =>
                list.some((i) => i.id === placement.id)
                  ? list.map((i) => (i.id === placement.id ? placement : i))
                  : [...list, placement],
              )
            }
          />
          <AdminExport placements={placements} />
        </div>
      )}
    </AppShell>
  );
}

export default App;
