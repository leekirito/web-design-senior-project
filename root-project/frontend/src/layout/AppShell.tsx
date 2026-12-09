import type { ReactNode } from 'react';
import { cn } from '../lib/cn';
import { initials, roleLabel } from '../lib/format';
import type { AuthUser } from '../lib/auth';
import type { SectionId } from '../lib/types';
import { BrandMark } from '../components/Brand';
import { Icon, type IconName } from '../components/Icon';
import { ThemeToggle } from '../components/ThemeToggle';
import { NotificationsMenu } from '../components/NotificationsMenu';

interface NavItem {
  id: SectionId;
  label: string;
  icon: IconName;
}

const navigation: Record<AuthUser['role'], NavItem[]> = {
  student: [
    { id: 'today', label: 'Today', icon: 'clock' },
    { id: 'history', label: 'History', icon: 'clipboard' },
    { id: 'milestones', label: 'Milestones', icon: 'graduation' },
    { id: 'documents', label: 'Documents', icon: 'file' },
  ],
  supervisor: [
    { id: 'placements', label: 'Placements', icon: 'briefcase' },
    { id: 'monitoring', label: 'Monitoring', icon: 'users' },
    { id: 'reviews', label: 'Reviews', icon: 'checkCircle' },
    { id: 'milestones', label: 'Milestones', icon: 'graduation' },
    { id: 'documents', label: 'Documents', icon: 'file' },
  ],
  admin: [
    { id: 'placements', label: 'Placements', icon: 'briefcase' },
    { id: 'milestones', label: 'Milestones', icon: 'graduation' },
    { id: 'documents', label: 'Documents', icon: 'file' },
    { id: 'setup', label: 'Setup', icon: 'building' },
  ],
  unassigned: [],
};

function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-on-primary',
        size === 'sm' ? 'size-8 text-micro' : 'size-9 text-small',
      )}
    >
      {initials(name)}
    </span>
  );
}

function UserMenu({ user, onLogout }: { user: AuthUser; onLogout: () => void }) {
  return (
    <details className="group relative">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-control px-1.5 py-1 transition-colors hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
        <Avatar name={user.name} size="sm" />
        <span className="sr-only">Account menu</span>
        <span className="hidden min-w-0 text-left sm:block">
          <span className="block truncate text-small font-semibold text-ink">{user.name}</span>
          <span className="block truncate text-micro text-ink-muted">{roleLabel(user)}</span>
        </span>
        <Icon
          name="chevronDown"
          size={15}
          className="hidden text-ink-muted transition-transform group-open:rotate-180 sm:block"
        />
      </summary>
      <div className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-panel border border-line bg-surface shadow-panel">
        <div className="border-b border-line px-4 py-3">
          <p className="truncate text-small font-semibold text-ink">{user.name}</p>
          <p className="truncate text-micro text-ink-muted">{user.email}</p>
          <p className="mt-1.5 text-micro font-medium text-accent">{roleLabel(user)}</p>
        </div>
        <div className="p-1.5">
          <button
            type="button"
            onClick={onLogout}
            className="flex min-h-10 w-full items-center gap-2 rounded-control px-2.5 text-left text-small font-medium text-danger transition-colors hover:bg-danger-bg"
          >
            <Icon name="logout" size={16} />
            Log out
          </button>
        </div>
      </div>
    </details>
  );
}

export function AppShell({
  user,
  section,
  onNavigate,
  onLogout,
  children,
}: {
  user: AuthUser;
  section: SectionId;
  onNavigate: (section: SectionId) => void;
  onLogout: () => void;
  children: ReactNode;
}) {
  const items = navigation[user.role].filter(
    (item) => item.id !== 'milestones' || user.supervisor_type !== 'mentor',
  );
  const current = items.find((item) => item.id === section);

  return (
    <div className="min-h-screen bg-paper">
      <a
        href="#main"
        className="sr-only z-50 rounded-control bg-surface px-4 py-2 text-small font-semibold text-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:outline-2 focus:outline-focus"
      >
        Skip to content
      </a>

      <div className="lg:grid lg:min-h-screen lg:grid-cols-[232px_minmax(0,1fr)]">
        <aside className="relative hidden overflow-hidden bg-brand lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
          <div className="relative flex h-full flex-col px-4 py-5">
            <div className="flex items-center gap-3 px-1">
              <BrandMark />
              <div className="min-w-0">
                <p className="font-display text-h3 leading-tight text-on-brand">OJT Manager</p>
                <p className="text-micro text-on-brand/55">Records office</p>
              </div>
            </div>

            <nav aria-label="Primary" className="mt-8 flex flex-col gap-1">
              {items.map((item) => {
                const active = item.id === section;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex min-h-10 items-center gap-3 rounded-control border-l-2 px-3 text-left text-small font-medium transition-colors',
                      active
                        ? 'border-accent-on-brand bg-on-brand/10 text-on-brand'
                        : 'border-transparent text-on-brand/65 hover:bg-on-brand/5 hover:text-on-brand',
                    )}
                  >
                    <Icon
                      name={item.icon}
                      size={17}
                      className={active ? 'text-accent-on-brand' : 'text-on-brand/55'}
                    />
                    {item.label}
                  </button>
                );
              })}
            </nav>

            <div className="mt-auto border-t border-on-brand/15 pt-4">
              <div className="flex items-center gap-3 px-1">
                <Avatar name={user.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-small font-semibold text-on-brand">{user.name}</p>
                  <p className="truncate text-micro text-on-brand/55">{roleLabel(user)}</p>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label="Log out"
                  title="Log out"
                  className="flex size-9 shrink-0 items-center justify-center rounded-control text-on-brand/60 transition-colors hover:bg-on-brand/10 hover:text-on-brand"
                >
                  <Icon name="logout" size={17} />
                </button>
              </div>
              <p className="mt-4 px-1 text-micro text-on-brand/40">
                Attendance, logs, and approvals in one record.
              </p>
            </div>
          </div>
        </aside>

        <div className="flex min-h-screen min-w-0 flex-col">
          <header className="sticky top-0 z-30 border-b border-line bg-paper/85 backdrop-blur">
            <div className="mx-auto flex h-14 w-full max-w-[1240px] items-center justify-between gap-3 px-4 sm:px-6 lg:h-16 lg:px-8">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex items-center gap-2 lg:hidden">
                  <BrandMark size="sm" tone="ink" />
                  <span className="font-display text-h3 font-medium text-ink">OJT Manager</span>
                </div>
                <span className="hidden h-5 w-px bg-line lg:block" aria-hidden="true" />
                <div className="hidden min-w-0 lg:block">
                  <p className="truncate text-small font-semibold text-ink">
                    {current?.label ?? 'OJT Manager'}
                  </p>
                  <p className="truncate text-micro text-ink-muted">{roleLabel(user)}</p>
                </div>
              </div>

              <div className="flex items-center gap-1 sm:gap-2">
                <ThemeToggle />
                {user.role !== 'unassigned' && (
                  <NotificationsMenu key={user.id} onNavigate={onNavigate} />
                )}
                <UserMenu user={user} onLogout={onLogout} />
              </div>
            </div>
          </header>

          <main
            id="main"
            className="mx-auto w-full max-w-[1240px] flex-1 px-4 pt-5 pb-28 sm:px-6 sm:pt-6 lg:px-8 lg:pt-8 lg:pb-12"
          >
            <div key={section} className="animate-rise">
              {children}
            </div>
          </main>

          {items.length > 0 && (
            <nav
              aria-label="Primary"
              className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[max(0.35rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden"
            >
              <div className="mx-auto flex max-w-md items-stretch">
                {items.map((item) => {
                  const active = item.id === section;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigate(item.id)}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'relative flex min-h-14 flex-1 flex-col items-center justify-center gap-1 px-1 pt-1 text-micro font-medium transition-colors',
                        active ? 'text-primary' : 'text-ink-muted hover:text-ink',
                      )}
                    >
                      <span
                        className={cn(
                          'absolute inset-x-4 top-0 h-0.5 rounded-full',
                          active ? 'bg-accent' : 'bg-transparent',
                        )}
                        aria-hidden="true"
                      />
                      <Icon name={item.icon} size={20} />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
