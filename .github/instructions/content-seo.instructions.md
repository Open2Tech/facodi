---
description: "Use when editing docs, marketing copy, SEO metadata, structured data, sitemap/robots/manifest files, or brand assets and copy."
name: "Docs Branding SEO Rules"
applyTo: "{README.md,DESIGN.md,docs/**/*.md,index.html,public/robots.txt,public/sitemap.xml,public/site.webmanifest}"
---
# Docs, Branding, and SEO Rules

- Public-facing copy is for `FACODI` (open digital campus). `Open 2 Technology` / `O2T` is the organization. Do not reintroduce `Tube O2` or `Monynha` branding unless the text is explicitly historical.
- The canonical FACODI origin is `https://facodi.com` (`SITE_ORIGIN` in [src/shared/seo/seo.ts](../../src/shared/seo/seo.ts)); `www` has no DNS. Page metadata goes through `PageSeo` with descriptors from `seo.ts`; keep the `seo:start/end` block in `index.html` in sync with `homeMeta` (covered by `seo.test.ts`). `bun run build` also generates per-route public snapshots and `dist/sitemap.xml` from the FACODI public Data API; keep private routes out. Auth callbacks still use the app origin.
- Keep metadata in [index.html](../../index.html) and [public/site.webmanifest](../../public/site.webmanifest) aligned with FACODI branding.
- Treat [public/social-preview-default.png](../../public/social-preview-default.png) as the default social share image currently used by metadata. Do not swap preview assets without updating metadata references and verifying the image still fits a `1200x630` share card.
- When editing [public/site.webmanifest](../../public/site.webmanifest), keep the app name, short name, theme colors, and icon set consistent with the current product branding and favicon assets in [public](../../public).
- [public/robots.txt](../../public/robots.txt) declares the canonical build-generated sitemap. Do not create a manual sitemap in `public/`; `scripts/generate-seo-snapshots.mjs` writes `dist/sitemap.xml`, `llms.txt` and `llms-full.txt` from public page metadata. Keep private routes out, fail builds on essential catalogue errors, and do not add learning-graph queries to page discovery.
- Use the [FACODI v4 guide](../../docs/facodi-identidade-v4.md) for voice, colour usage and channel specifications. Use [DESIGN.md](../../DESIGN.md), [src/index.css](../../src/index.css) and [tailwind.config.ts](../../tailwind.config.ts) for the existing HSL design system and component roles.
- Keep the HSL channel format, existing token names and semantic roles when adapting visual references. Keep `:root`, `.dark` and Tailwind mappings as the basis for the site's colours.
