# Technical Research & Architecture Decisions: ScribeCore

**Feature**: `001-scribecore-editor`  
**Date**: 2026-12-05

## 1. Rich-Text Persistence: TipTap JSON (`jsonb`) vs. Raw HTML

- **Decision**: Persist editor state as structured TipTap/ProseMirror JSON in `public.documents.content_json` (`jsonb`) alongside a plain-text extract in `public.documents.content_text` (`text`).
- **Rationale**:
  - Eliminates stored XSS risk inherent in persisting and re-hydrating raw HTML strings across collaborators.
  - Enables deterministic, lossless conversion to GitHub-Flavored Markdown (`.md`) without brittle HTML-to-Markdown regex or DOM scraping.
  - Produces clean, compact, diffable version snapshots in `public.document_versions` and supports server-side Zod validation of document structure.
  - Maintaining `content_text` enables fast plain-text previews and future full-text search without traversing JSON trees.
- **Alternatives Considered**:
  - *Raw HTML strings*: Rejected due to XSS sanitization overhead, inconsistent serialization across browsers, and fragile Markdown export.
  - *Markdown-only storage*: Rejected because underline formatting and structured ProseMirror node attributes do not round-trip cleanly through pure Markdown.

## 2. Real-Time Collaboration: Supabase Realtime Presence + Broadcast vs. Dedicated Yjs/Hocuspocus Server

- **Decision**: Use Supabase Realtime Presence (`doc:${id}`) for active collaborator avatars/status ("Viewing" / "Editing") and Supabase Realtime Broadcast (paired with debounced PostgreSQL persistence) for live document synchronization.
- **Rationale**:
  - Operates 100% inside the Vercel + Supabase Free Tier with zero additional WebSocket servers, VPS hosting, or paid SaaS dependencies (Constitution Principle I).
  - Presence natively tracks user join/leave and ephemeral state (`viewing` vs. `editing`) without writing to Postgres.
  - Broadcast delivers sub-second document updates across open collaborator tabs while debounced saves (`~1000ms`) persist authoritative state to `public.documents` under RLS enforcement.
- **Alternatives Considered**:
  - *Hocuspocus / Yjs WebSocket server*: Rejected because persistent WebSocket servers cannot run on Vercel serverless functions and require a separate always-on host.
  - *Postgres Changes (`postgres_changes`) alone*: Rejected as the sole sync mechanism because high-frequency typing would generate excessive DB writes and latency; Broadcast handles fast live sync while debounced DB writes handle durability.

## 3. Authorization & RLS Architecture: `security definer` Helper `get_doc_role`

- **Decision**: Implement `public.get_doc_role(doc_id uuid)` as a `STABLE SECURITY DEFINER` function with `SET search_path = ''` that checks `public.documents.owner_id` first and falls back to `public.document_shares` for `(select auth.uid())`.
- **Rationale**:
  - Prevents infinite RLS recursion when policies on `documents`, `document_shares`, `document_comments`, and `document_versions` reference one another.
  - Centralizes the four-tier role hierarchy (`owner`, `editor`, `commenter`, `viewer`) in one auditable PostgreSQL function enforced at the database layer (Constitution Principle III).
  - Wrapping `auth.uid()` in `(select auth.uid())` allows PostgreSQL to evaluate it once per query (initPlan optimization) rather than per row.
- **Alternatives Considered**:
  - *Inline subqueries in every RLS policy*: Rejected due to circular policy evaluation between `documents` and `document_shares` and duplicated authorization logic.
  - *Application-layer-only checks*: Rejected as a violation of Constitution Principle III (Database-First Security).

## 4. Authentication & Pending Invite Auto-Binding

- **Decision**: Use `@supabase/ssr` with Next.js 16 App Router PKCE OAuth (`src/app/auth/callback/route.ts`) and a PostgreSQL `AFTER INSERT ON auth.users` trigger (`on_auth_user_created`) that upserts `public.profiles` and updates `public.document_shares SET user_id = new.id WHERE lower(invited_email) = lower(new.email) AND user_id IS NULL`.
- **Rationale**:
  - Guarantees atomic profile creation and pending share binding on first Google sign-in without race conditions in client callbacks.
  - Case-insensitive email matching (`lower(...)`) prevents invite mismatches caused by Gmail capitalization differences.
  - Next.js `proxy.ts` / `middleware.ts` refreshes Supabase SSR session cookies and redirects unauthenticated requests from `/dashboard` and `/doc/[id]` to `/login`.
- **Alternatives Considered**:
  - *Client-side profile upsert after OAuth redirect*: Rejected because partial failures or direct API calls could leave authenticated users without a `public.profiles` row or unbound shares.

## 5. File Import (`.txt`, `.md`, `.docx`) & Export (`.md`, `.pdf`)

- **Decision**:
  - **Import**: Validate file extension, MIME type, and size (`<= 5 MB`) with Zod + guard utilities; parse `.docx` via `mammoth`, `.md` via `marked`, and `.txt` via paragraph splitting into sanitized TipTap-compatible HTML/JSON preserving headings (`H1`–`H3`), bold/italic, and bulleted/numbered lists.
  - **Export Markdown**: Deterministic recursive TipTap JSON-to-GFM serializer in `src/lib/parsers/markdownExporter.ts`.
  - **Export PDF**: Dedicated `@media print` stylesheet in `src/app/globals.css` hiding toolbars, headers, sidebars, and drawers, triggered via `window.print()`.
- **Rationale**:
  - Zero external paid conversion APIs; deterministic and unit-testable in Vitest (`fileImporter.test.ts`, `markdownExporter.test.ts`).
  - `@media print` produces crisp vector text PDFs natively in modern browsers with zero server CPU/memory overhead on Vercel Free Tier.
- **Alternatives Considered**:
  - *Server-side Puppeteer/Playwright PDF rendering*: Rejected due to Vercel serverless bundle size limits and cold-start latency.

## 6. Visual System: Neo-Brutalist Sky Blue on Tailwind CSS v4 + shadcn/ui

- **Decision**: Define CSS custom properties and utility classes in `src/app/globals.css` enforcing `2px solid #0F172A` borders, `4px 4px 0px #0F172A` hard offset shadows, `#38BDF8` / `#0284C7` Sky Blue accents, and `#F8FAFC` / `#FFFFFF` surfaces, overriding default shadcn/ui soft shadows and translucent overlays.
- **Rationale**: Directly enforces Constitution Principle II across all primitives (buttons, cards, dialogs, drawers, inputs, badges, and toolbars).
