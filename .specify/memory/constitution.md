<!--
Sync Impact Report
- Version change: template (unratified) → 1.0.0
- Modified principles:
  - [PRINCIPLE_1_NAME] → I. Pinned Tech Stack & Zero-Cost Free-Tier Architecture
  - [PRINCIPLE_2_NAME] → II. Neo-Brutalist Sky Blue Visual Identity (NON-NEGOTIABLE)
  - [PRINCIPLE_3_NAME] → III. Database-First Security & Role-Based RLS
  - [PRINCIPLE_4_NAME] → IV. Git-First Schema Migrations
  - [PRINCIPLE_5_NAME] → V. Strict Boundary Validation
- Added sections:
  - Visual Design System & Stack Constraints
  - Engineering Workflow & Quality Gates
- Removed sections: None
- Follow-up TODOs: None (all placeholders resolved)
-->

# ScribeCore Constitution

## Core Principles

### I. Pinned Tech Stack & Zero-Cost Free-Tier Architecture

ScribeCore MUST operate exclusively on its pinned, free-tier technology stack with zero paid
external services. Every runtime dependency, hosting target, and persistence layer MUST stay
within the free-tier boundaries of Vercel and Supabase. Deviations from the pinned framework,
language, or database versions are prohibited unless ratified via a MAJOR constitution amendment.

**Rationale**: Pinning exact versions and enforcing a zero-cost infrastructure ceiling guarantees
reproducible builds, eliminates surprise billing, and prevents architectural sprawl in a
lightweight Google Docs-inspired editor.

### II. Neo-Brutalist Sky Blue Visual Identity (NON-NEGOTIABLE)

Every UI surface, component, dialog, toolbar, and layout in ScribeCore MUST adhere strictly to
the Neo-Brutalist Sky Blue design system: crisp `2px solid #0F172A` borders, hard zero-blur
offset shadows (`4px 4px 0px #0F172A`), Sky Blue accents (`#38BDF8` and `#0284C7`), and high-contrast
slate/white surfaces (`#F8FAFC` canvas, `#FFFFFF` paper sheet and cards). Blurry drop shadows,
glassmorphism (`backdrop-blur`), and purple/pink gradients are strictly forbidden.

**Rationale**: A rigid, token-driven visual language keeps the collaborative editor distinct,
legible, and cohesive without visual drift across shadcn/ui and custom TipTap components.

### III. Database-First Security & Role-Based RLS

Every PostgreSQL table MUST have Row-Level Security (RLS) enabled before any application code
queries or mutates it. Access control MUST be enforced at the database layer through explicit
RLS policies covering all four document roles: `owner`, `editor`, `commenter`, and `viewer`.
Client-side role checks MAY be used for UI affordances only and MUST NEVER be trusted as a
security boundary.

**Rationale**: Enforcing authorization in PostgreSQL RLS guarantees that unauthorized reads,
writes, comments, or deletions are rejected even if a client request is tampered with or a
server route omits a check.

### IV. Git-First Schema Migrations

All database schema changes—including tables, columns, indexes, constraints, functions, triggers,
and RLS policies—MUST be authored as versioned SQL migration files in `supabase/migrations/*.sql`
and committed to Git. Schema changes MUST be applied cleanly via the Supabase CLI or Supabase MCP;
ad-hoc manual edits through the web dashboard that bypass migration files are forbidden.

**Rationale**: Git-tracked SQL migrations make database state auditable, reproducible across local
and hosted environments, and safely reviewable alongside application code.

### V. Strict Boundary Validation

All Next.js Server Actions and Route Handlers MUST validate every incoming payload, query
parameter, and route parameter with `zod` schemas before executing business logic or database
queries. TypeScript MUST be compiled with `strict: true` across the entire codebase, with no
unchecked `any` escapes at API or persistence boundaries.

**Rationale**: Runtime schema validation paired with strict static typing prevents malformed
inputs, privilege-escalation payloads, and silent data corruption from reaching PostgreSQL or
TipTap document storage.

## Visual Design System & Stack Constraints

### Pinned Technology Stack

- **Frontend & BFF**: Next.js 16 (App Router), React 19, TypeScript 5.8 (`strict: true`),
  Tailwind CSS v4, shadcn/ui, and TipTap v2 (ProseMirror rich-text engine).
- **Backend & Persistence**: Supabase Free Tier running PostgreSQL 17, Supabase Auth with
  Google/Gmail OAuth, Row-Level Security (RLS), and Supabase Realtime Presence & Broadcast.
- **Deployment**: Vercel Free Tier (serverless functions and edge-ready static assets).
- **External Services**: Zero paid external services are permitted.

### Neo-Brutalist Sky Blue Design Tokens

- **Primary Accents**: `#38BDF8` (Sky 400) for primary highlights/actions and `#0284C7` (Sky 600)
  for active/hover states and emphasis.
- **Borders & Structural Ink**: `2px solid #0F172A` (Slate 900) on structural containers, buttons,
  inputs, and cards.
- **Shadows**: Hard, zero-blur offset shadows (`4px 4px 0px #0F172A`) exclusively.
- **Surface Palette**: `#F8FAFC` for the application canvas; `#FFFFFF` for the document paper
  sheet and elevated cards.
- **Strictly Forbidden**: Blurry drop shadows (`box-shadow` with non-zero blur radius or Tailwind
  `shadow-sm`/`shadow-md`/`shadow-lg`), glassmorphism (`backdrop-blur`, translucent frosted
  panels), and purple or pink gradients.

## Engineering Workflow & Quality Gates

### Security & Validation Gate

- Every table created in `supabase/migrations/*.sql` MUST enable RLS (`ALTER TABLE ... ENABLE
  ROW LEVEL SECURITY;`) and define explicit policies for `owner`, `editor`, `commenter`, and
  `viewer` roles.
- Every Server Action and Route Handler MUST parse untrusted input through a `zod` schema and
  return structured validation errors on failure.

### Testing Gate

- The repository MUST include at least one automated integration/unit test suite executed via
  Vitest.
- The Vitest suite MUST verify:
  1. Permission boundaries across `owner`, `editor`, `commenter`, and `viewer` roles.
  2. File import parsing for supported document formats (`.txt`, `.md`, `.docx`) and rejection
     of unsupported types or oversized files (> 5 MB).
  3. Version snapshot creation and restoration integrity.
- All tests and TypeScript strict type-checks (`tsc --noEmit`) MUST pass before merging or
  deploying.

### Documentation Gate

- `README.md` MUST be kept up to date and MUST include:
  1. Exact local and Supabase/Vercel setup instructions (including environment variables and
     Google OAuth configuration).
  2. Supported file upload constraints: `.txt`, `.md`, and `.docx` files up to `5 MB`.
  3. The live Vercel deployment link.
  4. A concise Architecture Decision Record (ADR) documenting key stack and design choices.

## Governance

This constitution is the supreme engineering and visual authority for ScribeCore and supersedes
all ad-hoc conventions, templates, or informal practices.

- **Compliance Review**: Every specification, implementation plan, task list, and pull request
  MUST be checked against the Core Principles, Visual Design System, and Quality Gates before
  approval. Any deviation MUST be rejected or formally amended first.
- **Amendment Procedure**: Amendments require a documented rationale, explicit updates to this
  file, and a corresponding version bump. Temporary review notes (such as the Sync Impact Report)
  MUST be removed prior to committing final amendments.
- **Versioning Policy**: Constitution versions follow Semantic Versioning (`MAJOR.MINOR.PATCH`):
  - **MAJOR**: Backward-incompatible governance changes, principle removals, or changes to the
    pinned tech stack or forbidden visual rules.
  - **MINOR**: New principles, sections, or materially expanded engineering/quality gates.
  - **PATCH**: Clarifications, wording improvements, or non-semantic refinements.

**Version**: 1.0.0 | **Ratified**: 2026-12-05 | **Last Amended**: 2026-12-05
