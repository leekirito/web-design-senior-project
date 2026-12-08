import { useState, type FormEvent } from 'react';
import { errorText } from '../lib/api';
import { auth, type AuthUser } from '../lib/auth';
import { BrandMark } from '../components/Brand';
import { Button } from '../components/Button';
import { TextField } from '../components/Field';
import { InlineAlert } from '../components/Feedback';
import { Icon } from '../components/Icon';
import { Tabs } from '../components/Tabs';
import { ThemeToggle } from '../components/ThemeToggle';

type AuthMode = 'login' | 'register';

const demoAccounts = [
  { label: 'Student', email: 'student@ojt.test', detail: 'Sam Dela Cruz' },
  { label: 'Industry mentor', email: 'mentor@ojt.test', detail: 'Mia Santos' },
  { label: 'Faculty advisor', email: 'advisor@ojt.test', detail: 'Ada Reyes' },
  { label: 'Administrator', email: 'admin@ojt.test', detail: 'OJT Administrator' },
];

export function AuthScreen({ onAuthenticated }: { onAuthenticated: (user: AuthUser) => void }) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setError('');

    try {
      const user =
        mode === 'register'
          ? await auth.register({
              name,
              email,
              password,
              password_confirmation: passwordConfirmation,
            })
          : await auth.login({ email, password });

      setPassword('');
      setPasswordConfirmation('');
      onAuthenticated(user);
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setIsSubmitting(false);
    }
  }

  function fillDemoAccount(accountEmail: string) {
    setMode('login');
    setEmail(accountEmail);
    setPassword('password');
    setError('');
  }

  function changeMode(next: AuthMode) {
    setMode(next);
    setError('');
  }

  return (
    <div className="min-h-screen bg-paper lg:grid lg:h-dvh lg:min-h-0 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:overflow-hidden">
      <aside className="relative hidden overflow-hidden bg-brand text-on-brand lg:flex lg:h-full lg:flex-col">
        <div className="relative flex h-full flex-col justify-between px-10 py-10 xl:px-14">
          <div className="flex items-center gap-3">
            <BrandMark />
            <div>
              <p className="text-body font-semibold leading-tight tracking-[-0.01em] text-on-brand">OJT Manager</p>
              <p className="text-micro text-on-brand/55">Records office</p>
            </div>
          </div>

          <div className="max-w-[30rem]">
            <p className="text-small font-medium tracking-[0.01em] text-accent-on-brand">On-the-job training records</p>
            <h1 className="mt-4 font-display text-display font-medium text-balance text-on-brand">
              A record of work, kept properly.
            </h1>
            <p className="mt-5 max-w-[46ch] text-body text-on-brand/70">
              Placements, attendance, daily logs, and approvals stay in one orderly file — from the
              first clock-in to the final sign-off.
            </p>

            <div className="mt-9 rounded-panel border border-on-brand/20 bg-on-brand/[0.04] p-4">
              <div className="flex items-center justify-between gap-4 border-b border-on-brand/15 pb-3">
                <p className="text-micro font-medium tracking-wide text-on-brand/55">
                  Two-step review
                </p>
                <span className="text-micro text-on-brand/40">Daily log</span>
              </div>
              <ol className="mt-3 flex flex-col gap-3">
                <li className="flex items-center gap-3">
                  <span className="flex size-7 items-center justify-center rounded-full border border-success-border bg-success-bg text-success">
                    <Icon name="check" size={14} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-small font-semibold text-on-brand">Industry mentor</p>
                    <p className="text-micro text-on-brand/50">Reviewed on site</p>
                  </div>
                  <span className="inline-flex -rotate-1 items-center gap-1 rounded-[3px] border-2 border-double border-accent-on-brand/80 px-2 py-0.5 text-micro font-semibold tracking-[0.02em] text-accent-on-brand">
                    <Icon name="check" size={12} />
                    Approved
                  </span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="flex size-7 items-center justify-center rounded-full border border-on-brand/20 bg-on-brand/5 text-on-brand/60">
                    <Icon name="clock" size={14} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-small font-semibold text-on-brand">Faculty advisor</p>
                    <p className="text-micro text-on-brand/50">Awaiting review</p>
                  </div>
                  <span className="rounded-[4px] border border-on-brand/20 px-2 py-0.5 text-micro font-medium text-on-brand/55">
                    Pending
                  </span>
                </li>
              </ol>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-on-brand/15 pt-4 text-micro text-on-brand/40">
            <span>Attendance · Daily logs · Approvals</span>
            <span className="tabular-nums">S.Y. 2026–2027</span>
          </div>
        </div>
      </aside>

      <main className="flex min-h-screen flex-col px-4 py-6 sm:px-8 sm:py-10 lg:h-full lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:[scrollbar-gutter:stable]">
        <div className="flex items-center justify-between gap-3 lg:justify-end">
          <div className="flex items-center gap-2 lg:hidden">
            <BrandMark size="sm" tone="ink" />
            <span className="text-body font-semibold tracking-[-0.01em] text-ink">OJT Manager</span>
          </div>
          <ThemeToggle />
        </div>

        <div className="mx-auto flex w-full max-w-[26rem] flex-1 flex-col justify-center py-8">
          <div>
            <p className="text-micro font-semibold tracking-[0.08em] text-accent uppercase">OJT Records Office</p>
            <h2 className="mt-3 text-h1 font-semibold tracking-[-0.02em] text-balance text-ink">
              {mode === 'login' ? 'Sign in to your record' : 'Create your account'}
            </h2>
            <p className="mt-3 max-w-[42ch] text-small text-ink-muted">
              {mode === 'login'
                ? 'Use the account your OJT administrator issued you.'
                : 'New accounts start unassigned until the administrator places them.'}
            </p>
          </div>

          <Tabs
            label="Authentication mode"
            className="mt-6"
            value={mode}
            onChange={changeMode}
            items={[
              { id: 'login', label: 'Log in' },
              { id: 'register', label: 'Register' },
            ]}
          />

          <form onSubmit={(event) => void submit(event)} className="mt-5 flex flex-col gap-4">
            {mode === 'register' && (
              <TextField
                label="Full name"
                name="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
                maxLength={255}
                required
              />
            )}

            <TextField
              label="Email address"
              name="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              maxLength={255}
              required
            />

            <TextField
              label="Password"
              name="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              minLength={mode === 'register' ? 8 : undefined}
              hint={mode === 'register' ? 'At least 8 characters.' : undefined}
              required
            />

            {mode === 'register' && (
              <TextField
                label="Confirm password"
                name="password_confirmation"
                type="password"
                value={passwordConfirmation}
                onChange={(event) => setPasswordConfirmation(event.target.value)}
                autoComplete="new-password"
                minLength={8}
                required
              />
            )}

            {error && (
              <InlineAlert tone="danger" title="Could not continue">
                {error}
              </InlineAlert>
            )}

            <Button
              type="submit"
              size="lg"
              fullWidth
              loading={isSubmitting}
              trailingIcon={isSubmitting ? undefined : 'arrowRight'}
            >
              {isSubmitting ? 'Please wait' : mode === 'login' ? 'Log in' : 'Create account'}
            </Button>
          </form>

          <details className="mt-6 rounded-panel border border-line bg-surface-2/50 px-4 py-2">
            <summary className="flex min-h-8 cursor-pointer items-center text-small font-medium text-ink">
              Demo accounts
            </summary>
            <p className="mt-2 text-micro text-ink-muted">
              Every demo account uses the password <span className="font-semibold">password</span>.
              Select one to fill the form.
            </p>
            <ul className="mt-3 flex flex-col gap-1">
              {demoAccounts.map((account) => (
                <li key={account.email}>
                  <button
                    type="button"
                    onClick={() => fillDemoAccount(account.email)}
                    className="flex min-h-11 w-full items-center justify-between gap-3 rounded-control px-2 py-1.5 text-left transition-colors hover:bg-surface"
                  >
                    <span className="min-w-0">
                      <span className="block text-small font-medium text-ink">{account.label}</span>
                      <span className="block truncate text-micro text-ink-muted">
                        {account.detail} · {account.email}
                      </span>
                    </span>
                    <Icon name="arrowRight" size={15} className="shrink-0 text-ink-muted" />
                  </button>
                </li>
              ))}
            </ul>
          </details>
        </div>
      </main>
    </div>
  );
}
