# AI Rules for This Project

## Tech Stack (Bullet Points)
- **React 19** with **TypeScript** as the primary frontend framework
- **React Router** for client-side routing (routes defined in `src/App.tsx`)
- **StyleX** for FACODI components; **Tailwind CSS** for unmigrated surfaces
- **FACODI UI** in `src/components/ui`, built on native HTML and Radix for complex interactions
- **lucide-react** for consistent, lightweight icon set
- **React Query (tanstack/react-query)** for data fetching, caching, and background updates
- **React Hook Form** with **Zod** for form state management and validation
- **Bun lint/check** for static checks, using the existing ESLint-compatible configuration
- **Vite 8** as the build tool and dev server (already configured)
- **Bun** as the only package manager and script runner
- **Vitest** + React Testing Library for UI/StyleX tests; **bun test** for
  Node-compatible script tests

## Current Compatibility Notes (July 2026)
- `tailwindcss` stays pinned to `3.4.19` until the remaining consumers are migrated.
- `lucide-react` remains pinned to `0.462.0` because current icon imports rely on that export set.
- TypeScript 6 resolves the `@/*` alias through relative `paths` mappings without `baseUrl`.

## Library Usage Rules
| Concern / Feature | Allowed Library / Approach | Reason / Note |
|-------------------|----------------------------|---------------|
| **Routing** | React Router routing declared in `src/App.tsx` | Centralized routing; do not create custom history solutions |
| **Styling** | StyleX for new and migrated components; Tailwind for legacy surfaces | Use one `stylex.props()` call per element; see the [frontend architecture contract](docs/facodi-frontend-component-architecture.md) |
| **UI Components** | FACODI primitives (buttons, inputs, dialogs, etc.) | Extend a primitive only for a shared semantic need; compose it directly for individual use cases |
| **Icons** | lucide-react only | Import icons as named exports; do not use other icon libraries |
| **State Management** | React built‑in (`useState`, `useReducer`, `useContext`) for local/UI state; React Query for server state | Avoid external state libraries (Redux, MobX, etc.) unless explicitly approved |
| **Data Fetching** | TanStack Query (`useQuery`, `useMutation`) plus entity API modules | Handles caching, deduplication, background updates; do not fetch server data directly in components |
| **Forms** | React Hook Form + Zod schema validation | Centralizes validation logic; avoid uncontrolled form inputs or manual state for form fields |
| **Icons & Images** | lucide-react for icons; public static assets in `public/`; imported code assets may live under `src/assets/` if introduced | Keep the generic social preview at `public/placeholder.png` |
| **Utilities / Helpers** | Keep `src/lib/utils.ts` for `cn()` only; place business/shared utilities in `src/shared/lib/` | Matches project architecture conventions |
| **Testing** | Vitest for browser/StyleX; `bun test` for scripts + React Testing Library + user-event | Keep specialized Vite transforms; follow React Testing Library guidelines |
| **Package Manager** | Bun 1.5 only (`bun install`, `bun run`, `bunx`) | Keep `bun.lock` as the only lockfile; do not add pnpm, npm, or Yarn lockfiles |
| **Code Quality** | `bun lint` plus `bun check` through package scripts | Run `bun run lint` and `bun run typecheck` when relevant; do not disable rules without justification |
| **Absolute Imports** | Configured via `tsconfig.json` (`@/*`) | Use `@/` alias for imports from `src/`; avoid relative paths like `../../../components` |
| **File Organization** | - Entities: `src/entities/` (types/api/query keys) <br> - Features: `src/features/` (query/mutation orchestration) <br> - Components: `src/components/` (UI by domain) <br> - Pages: `src/pages/` (routes) <br> - Shared: `src/shared/` (cross-domain code, validation, API clients) | Follow Feature-Sliced conventions used by the current codebase |

## General Principles
- **Prefer composition over configuration**: Build UI by composing the smallest existing primitive; use Radix for complex interactions and typed StyleX styles for extension.
- **Keep components small and focused**: A component should have a single responsibility.
- **Avoid magic strings/numbers**: Extract to constants or config files.
- **No direct DOM manipulation**: Use React refs only when absolutely necessary (e.g., focus management) and wrap in a custom hook.
- **Environment variables**: Prefix client-exposed values with `VITE_`; keep Supabase service-role, OpenAI, Gemini, and Resend values server-side in Supabase secrets or runtime env.
- **Edge Functions**: The frontend invokes only the FACODI functions `facodi-submit-playlist` and `facodi-email-notifications`, from `src/entities/contribution`; `facodi-suggestion-analysis` runs only from pg_cron. Never call legacy Edge Functions, `public` RPCs, or Odoo; data access uses only the `facodi` schema.
- **Generated output**: Do not edit `dist/` by hand.
- **Commit messages**: Follow conventional style (`feat:`, `fix:`, `docs:`, etc.).
- **Branch naming**: `feature/...`, `bugfix/...`, `chore/...`.

## Source of Truth for Agent Instructions

- Always consult [`AGENTS.md`](AGENTS.md) first for repository-wide constraints.
- Follow scoped instruction files in [`.github/instructions/`](.github/instructions/) for frontend, Supabase/backend, i18n, and testing behavior.
- Treat historical sections in long-form docs as contextual background when they diverge from current architecture.

These rules ensure a maintainable, consistent codebase that leverages the chosen libraries effectively.
