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
- `Button` variants and sizes are StyleX-owned. Its `className` remains temporarily for existing Tailwind layout/visual overrides; do not add new utility overrides to Button call sites. Replace legacy overrides with semantic props or StyleX recipes as those consumers are migrated.
- Keep business utilities in [src/shared/lib](../../src/shared/lib), not in [src/lib](../../src/lib).
- Use alias imports with @/ and avoid deep relative import chains.
- For route additions, follow lazy-route registration in [src/App.tsx](../../src/App.tsx).
