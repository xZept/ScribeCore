# Implementation Plan: ScribeCore Collaborative Rich-Text Document Editor

**Branch**: `001-scribecore-editor` | **Date**: 2026-12-05 | **Spec**: [spec.md](file:///c:/Users/allen/Documents/ScribeCore/specs/001-scribecore-editor/spec.md)

**Input**: Feature specification from `/specs/001-scribecore-editor/spec.md`

## Summary

ScribeCore is a full-stack collaborative rich-text document editor built on Next.js 16 (App Router), React 19, TypeScript 5.8 (`strict: true`), Tailwind CSS v4, shadcn/ui, TipTap v2, and Supabase Free Tier (PostgreSQL 17, Google OAuth, RLS, Realtime Presence & Broadcast). Documents are stored as validated TipTap JSON (`content_json` `jsonb`) plus plain-text extract (`content_text`), governed by a four-tier database-enforced RLS role model (`owner`, `editor`, `commenter`, `viewer`) via a `security definer` helper (`public.get_doc_role`). The UI adheres strictly to the Neo-Brutalist Sky Blue design system, supports `.txt`/`.md`/`.docx` (<= 5 MB) file import, real-time presence & broadcast sync, anchored comments & Suggesting mode, automatic/manual version history with safe restore, and `.md`/`.pdf` export.

## Technical Context

**Language/Version**: TypeScript 5.8 (`strict: true`), Node.js 20+, PostgreSQL 17 (SQL migrations)  
**Primary Dependencies**: Next.js 16 (App Router), React 19, Tailwind CSS v4, shadcn/ui, TipTap v2 (`@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-underline`, `@tiptap/extension-placeholder`), `@supabase/ssr`, `@supabase/supabase-js`, `zod`, `mammoth`, `marked`, `lucide-react`  
**Storage**: Supabase PostgreSQL 17 (`profiles`, `documents`, `document_shares`, `document_comments`, `document_versions`) with RLS enabled on all tables  
**Testing**: Vitest (`tests/permissions.test.ts`, `tests/fileImporter.test.ts`, `tests/markdownExporter.test.ts`, plus version restore logic coverage) + `tsc --noEmit`  
**Target Platform**: Web (Vercel Free Tier serverless/edge + modern desktop/tablet browsers)  
**Project Type**: Full-stack web application (Next.js App Router BFF + Supabase backend)  
**Performance Goals**: Auto-save debounce <= 1000ms reflecting `Saved` within 3s (`SC-003`); Realtime Presence & Broadcast propagation within 2s (`SC-006`)  
**Constraints**: 100% Vercel + Supabase Free Tier (zero paid services); Neo-Brutalist Sky Blue visual identity (no blurry shadows, glassmorphism, or purple/pink gradients); max file upload 5 MB (`.txt`, `.md`, `.docx`)  
**Scale/Scope**: Single-tenant free-tier collaborative editor supporting 4 roles, 5 core DB tables, 9 prioritized user stories, and automated Vitest verification

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / Gate | Pre-Design | Post-Design | Verification |
| :--- | :--- | :--- | :--- |
| **I. Pinned Tech Stack & Zero-Cost Free-Tier** | PASS | PASS | Next.js 16, React 19, TS 5.8, Tailwind v4, shadcn/ui, TipTap v2, Supabase Free Tier, Vercel Free Tier; zero paid external APIs or extra WS servers. |
| **II. Neo-Brutalist Sky Blue Visual Identity** | PASS | PASS | All surfaces, modals, drawers, and toolbars enforce `2px solid #0F172A`, `4px 4px 0px #0F172A`, `#38BDF8`/`#0284C7`, `#F8FAFC`/`#FFFFFF`; blurry shadows, `backdrop-blur`, and purple/pink gradients banned. |
| **III. Database-First Security & Role-Based RLS** | PASS | PASS | All 5 tables in `data-model.md` enable RLS and enforce `owner`/`editor`/`commenter`/`viewer` policies via `public.get_doc_role(doc_id)`. |
| **IV. Git-First Schema Migrations** | PASS | PASS | Complete schema, triggers, indexes, and RLS policies live in `supabase/migrations/20261205000001_init_scribecore.sql`. |
| **V. Strict Boundary Validation** | PASS | PASS | Every Server Action and Route Handler in `contracts/server-actions-and-routes.md` validates inputs with `zod`; TS `strict: true` enforced. |
| **Testing Gate** | PASS | PASS | Vitest suite covers permissions (`permissions.test.ts`), file import (`fileImporter.test.ts`), Markdown export (`markdownExporter.test.ts`), and version snapshot/restore integrity. |
| **Documentation Gate** | PASS | PASS | `README.md` includes local/Supabase/Vercel setup, `.txt`/`.md`/`.docx` (<= 5 MB) limits, live Vercel link placeholder/section, and ADRs (TipTap JSON vs. HTML; Supabase Realtime vs. Hocuspocus/Yjs). |

## Project Structure

### Documentation (this feature)

```text
specs/001-scribecore-editor/
├── plan.md                                  # This file (/speckit-plan output)
├── research.md                              # Phase 0 architecture research & ADR rationale
├── data-model.md                            # Phase 1 PostgreSQL schema, triggers, and RLS matrix
├── quickstart.md                            # Phase 1 setup and end-to-end validation guide
├── contracts/
│   └── server-actions-and-routes.md         # Phase 1 Server Actions, Route Handlers, Zod & Realtime contracts
└── tasks.md                                 # Phase 2 output (/speckit-tasks - not created here)
```

### Source Code (repository root)

```text
supabase/
└── migrations/
    └── 20261205000001_init_scribecore.sql   # Tables, indexes, get_doc_role(), on_auth_user_created, RLS

src/
├── middleware.ts                            # Supabase SSR session refresh + auth redirect guard
├── app/
│   ├── layout.tsx                           # Root layout, fonts, Neo-Brutalist canvas
│   ├── globals.css                          # Tailwind v4 tokens, Neo-Brutalist utilities, @media print PDF styles
│   ├── page.tsx                             # Root redirect (/dashboard or /login)
│   ├── (auth)/
│   │   └── login/
│   │       └── page.tsx                     # Neo-Brutalist Sky Blue login card with Google OAuth button
│   ├── auth/
│   │   └── callback/
│   │       └── route.ts                     # Supabase PKCE code exchange handler
│   ├── (protected)/
│   │   ├── dashboard/
│   │   │   └── page.tsx                     # Owned vs. Shared grids, Create/Import modals, Rename/Delete/Leave
│   │   └── doc/
│   │       └── [id]/
│   │           └── page.tsx                 # Server-verified role resolution + Editor workspace
│   ├── api/
│   │   └── import/
│   │       └── route.ts                     # Multipart .txt/.md/.docx (<= 5 MB) validation & conversion endpoint
│   └── actions/
│       ├── documents.ts                     # Zod-validated CRUD & auto-save Server Actions
│       ├── shares.ts                        # Invite, role update, revoke, leave Server Actions
│       ├── comments.ts                      # Comments, resolve, and suggestion accept/reject Server Actions
│       └── versions.ts                      # Manual/auto snapshot & safe restore Server Actions
├── components/
│   ├── ui/                                  # Neo-Brutalist styled shadcn/ui primitives (Button, Dialog, Sheet, Tabs, Badge, Input)
│   ├── dashboard/
│   │   ├── DashboardClient.tsx              # Owned vs. Shared tabs, inline rename, delete/leave confirmation
│   │   └── DocumentCard.tsx                 # Neo-Brutalist document card with role badge & actions
│   └── editor/
│       ├── DocumentWorkspace.tsx            # Orchestrates title auto-save, save status, drawers, and Realtime channel
│       ├── TiptapEditor.tsx                 # StarterKit + Underline + Placeholder + Realtime Broadcast sync
│       ├── EditorToolbar.tsx                # Bold, Italic, Underline, H1/H2/H3, Lists, Undo/Redo, Mode switcher, Export MD/PDF
│       ├── PresenceAvatars.tsx              # Supabase Realtime Presence active user badges ("Viewing"/"Editing")
│       ├── ShareModal.tsx                   # Invite by Gmail, role selector, revoke/change role
│       ├── CommentsDrawer.tsx               # Margin comments + Suggesting mode Accept/Reject workflow
│       ├── VersionHistoryDrawer.tsx         # Snapshot list + preview + one-click safe restore
│       └── ImportFileModal.tsx              # .txt, .md, .docx (<= 5 MB) dropzone + mammoth/marked conversion
└── lib/
    ├── supabase/
    │   ├── client.ts                        # Browser Supabase client (@supabase/ssr)
    │   ├── server.ts                        # Server Component / Server Action Supabase client
    │   └── middleware.ts                    # Session refresh helper for Next.js middleware
    ├── parsers/
    │   ├── fileImporter.ts                  # File validation + mammoth (.docx), marked (.md), .txt parser
    │   └── markdownExporter.ts              # Deterministic TipTap JSON -> GitHub-Flavored Markdown converter
    ├── validation/
    │   └── schemas.ts                       # Shared Zod schemas for documents, shares, comments, versions, imports
    ├── permissions.ts                       # Role capability helpers mirroring DB RLS policies
    └── types.ts                             # Strict TypeScript domain & database types

tests/
├── permissions.test.ts                      # Role boundary tests (owner, editor, commenter, viewer) + restore safety
├── fileImporter.test.ts                     # .txt, .md, .docx parsing + invalid type & >5 MB rejection tests
└── markdownExporter.test.ts                 # TipTap JSON -> GFM deterministic export tests

README.md                                    # Setup guide, file limits, Vercel link, and Architecture Decision Record (ADR)
```

**Structure Decision**: Single Next.js 16 App Router full-stack repository with colocated `supabase/migrations/` and top-level `tests/` directory, matching the pinned stack and user-specified component/library paths with zero unnecessary service boundaries.

## Architecture Decision Record (to be documented in `README.md`)

1. **ADR-001: TipTap JSON (`jsonb`) over Raw HTML Strings**
   - Storing structured ProseMirror/TipTap JSON in PostgreSQL `jsonb` alongside `content_text` prevents stored XSS vulnerabilities, enables deterministic GitHub-Flavored Markdown export (`markdownExporter.ts`), and guarantees clean, diffable snapshots in `document_versions`.
2. **ADR-002: Supabase Realtime Presence + Broadcast over Hocuspocus/Yjs WebSocket Server**
   - Using Supabase Realtime Presence (`doc:${id}`) for active user badges and Realtime Broadcast + debounced PostgreSQL saves for live sync fits 100% inside Vercel + Supabase Free Tiers with zero extra WebSocket infrastructure or paid services.

## Complexity Tracking

No Constitution Check violations. All architectural choices stay within the pinned free-tier stack and strict security/visual gates.
