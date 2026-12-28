---
description: "Use when editing frontend TypeScript/React files in src/, including entities/features/components/pages and query or form logic."
name: "Frontend Architecture Rules"
applyTo: "src/**/*.{ts,tsx}"
---
# Frontend Architecture Rules

- Keep Feature-Sliced boundaries used in this repo: entities for domain API/types/keys, features for orchestration hooks, components for UI, pages for routes, shared for cross-domain utilities.
- Keep server data access in feature query/mutation hooks and domain API modules; do not fetch directly inside presentational components.
- Reuse shared validation from [src/shared/lib/validation.ts](../../src/shared/lib/validation.ts); do not duplicate email/password/username schemas.
- Keep Supabase calls in entity API files using the shared `facodi`-schema client. The frontend invokes only the FACODI Edge Functions `facodi-submit-playlist` and `facodi-email-notifications` (in `src/entities/contribution`), never legacy functions, `public` RPCs, or Odoo.
- Reuse existing UI primitives. Use StyleX for new and migrated primitives, with tokens from [src/shared/design](../../src/shared/design). Use [cn()](../../src/lib/utils.ts) only on legacy utility-class surfaces; do not combine `className` or `style` with `stylex.props()` on one element.
- Use `Button layout="contextual"` for readable, wrapping actions and `asChild` with one `Link` or `a` for navigation. Pass local styles through its typed `xstyle`. Contextual buttons reject `className`; other layouts accept it only for existing Tailwind overrides.
- For Supabase UI examples and auth/upload/realtime work, read [the adoption contract](../../docs/facodi-supabase-ui-adoption.md). Prefer existing primitives and AuthProvider; never scaffold a second client, theme or auth implementation, force peer dependencies, or introduce Next.js/Vercel. Keep public learning pages accessible to guests, preserve safe redirects and identity-scoped caches, and validate access at the backend.
- Keep business utilities in [src/shared/lib](../../src/shared/lib), not in [src/lib](../../src/lib).
- Use alias imports with @/ and avoid deep relative import chains.
- For route additions, follow lazy-route registration in [src/App.tsx](../../src/App.tsx).
