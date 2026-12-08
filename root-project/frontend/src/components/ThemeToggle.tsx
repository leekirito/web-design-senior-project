import { useEffect, useState } from 'react';
import { Button } from './Button';

type Theme = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'ojt-theme';

function readTheme(): Theme {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system';
}

function systemPrefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function applyTheme(theme: Theme, prefersDark: boolean): void {
  const dark = theme === 'dark' || (theme === 'system' && prefersDark);
  document.documentElement.classList.toggle('dark', dark);
}

export function ThemeToggle({
  className,
  variant = 'ghost',
}: {
  className?: string;
  variant?: 'ghost' | 'inverse';
}) {
  const [theme, setTheme] = useState<Theme>(readTheme);
  const [prefersDark, setPrefersDark] = useState(systemPrefersDark);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => setPrefersDark(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    applyTheme(theme, prefersDark);
    localStorage.setItem(STORAGE_KEY, theme);
  }, [theme, prefersDark]);

  const isDark = theme === 'dark' || (theme === 'system' && prefersDark);
  const next = isDark ? 'light' : 'dark';
  const label = `Switch to ${next} theme`;

  return (
    <Button
      variant={variant}
      size="sm"
      onClick={() => setTheme(next)}
      aria-label={label}
      title={label}
      leadingIcon={isDark ? 'sun' : 'moon'}
      className={className}
    >
      {isDark ? 'Light' : 'Dark'}
    </Button>
  );
}
