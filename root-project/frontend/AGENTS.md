# Frontend agent notes

## Stack
- React 19 + TypeScript + Vite 8 (`root-project/frontend`)
- Tailwind CSS v4 (`tailwindcss@^4.3.5`) via `@tailwindcss/vite` (no `tailwind.config.*`; Tailwind v4 is configured in CSS)
- Lint/format: `oxlint`, `prettier`

## Commands
Run from `root-project/frontend`:

```bash
npm run dev          # Vite dev server
npm run build        # tsc -b && vite build
npm run preview      # preview production build
npm run lint         # oxlint
npm run format       # prettier --write .
npm run format:check # prettier --check .
```

## Dev server / API
- Vite proxies `/api` to `http://127.0.0.1:8000` by default (override with `OJT_API_PROXY_TARGET` in `vite.config.ts`).
- The Laravel backend serves the API; keep frontend API calls under `/api`.

## Project layout
- `src/main.tsx` — app entry
- `src/App.tsx` — top-level app routing/state
- `src/index.css` — Tailwind import + design tokens/theme (`@theme inline`, CSS variables, light/dark)
- `src/layout/` — app shell/layout (`AppShell.tsx`)
- `src/screens/` — page-level screens (`AuthScreen.tsx`, `StudentTodayScreen.tsx`, `PlacementsScreen.tsx`, `DocumentsScreen.tsx`, `AdminSetupScreen.tsx`)
- `src/components/` — shared UI (`Brand.tsx`, `Button.tsx`, `Tabs.tsx`, `Field.tsx`, `Panel.tsx`, `DataTable.tsx`, `Feedback.tsx`, `StatusBadge.tsx`, `Icon.tsx`, `ThemeToggle.tsx`, etc.)
- `src/lib/` — utilities/client code (`api.ts`, `auth.ts`, `cn.ts`, `format.ts`, `types.ts`)

## Styling / UI conventions
- Use Tailwind utility classes; theme tokens are defined in `src/index.css` (colors like `paper/surface/ink/primary/accent`, radii, shadows, text sizes).
- Dark mode is class-based (`.dark` on the root; `@custom-variant dark (&:where(.dark, .dark *));`).
- Use `cn()` from `src/lib/cn.ts` for conditional class composition.
- Prefer existing components in `src/components/` and existing screen/layout patterns before adding new UI primitives.
- Keep changes consistent with the current "records office" visual language (calm, structured, token-driven; not generic template UI).
