---

description: "Actionable, dependency-ordered task list for ScribeCore Collaborative Rich-Text Document Editor"
---

# Tasks: ScribeCore Collaborative Rich-Text Document Editor

**Input**: Design documents from `specs/001-scribecore-editor/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/server-actions-and-routes.md`, `quickstart.md`

**Tests**: Automated Vitest tests are included for permissions, file import parsing/validation, Markdown export, and version restore integrity per the Constitution Testing Gate.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (`US1`–`US9`)
- Exact file paths are included in every task description.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Initialize Next.js 16 + TypeScript 5.8 (`strict: true`) + Tailwind CSS v4 + TipTap v2 + Supabase SSR + Vitest project structure and Neo-Brutalist Sky Blue design tokens.

- [X] T001 Initialize Next.js 16 App Router project with TypeScript 5.8 (`strict: true`), Tailwind CSS v4, and ESLint in `package.json` and `tsconfig.json`
- [X] T002 Install runtime and dev dependencies (`@supabase/ssr`, `@supabase/supabase-js`, `@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-underline`, `@tiptap/extension-placeholder`, `zod`, `mammoth`, `marked`, `lucide-react`, `vitest`) in `package.json`
- [X] T003 [P] Configure Vitest test runner and path aliases in `vitest.config.ts` and add `"test": "vitest run"` script to `package.json`
- [X] T004 [P] Configure Neo-Brutalist Sky Blue design tokens (`2px solid #0F172A`, `4px 4px 0px #0F172A`, `#38BDF8`/`#0284C7`, `#F8FAFC`/`#FFFFFF`, banning blurry shadows, `backdrop-blur`, and purple/pink gradients) and `@media print` PDF export rules in `src/app/globals.css`
- [X] T005 [P] Configure root layout with clean typography and `#F8FAFC` canvas in `src/app/layout.tsx` and environment template in `.env.example`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Database schema, RLS policies, auth triggers, Supabase SSR clients, middleware guard, shared Zod schemas, and Neo-Brutalist UI primitives.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T006 Create versioned SQL migration with `profiles`, `documents`, `document_shares`, `document_comments`, `document_versions`, indexes, `public.get_doc_role(doc_id uuid)` (`security definer`), `on_auth_user_created` trigger (profile upsert + pending `invited_email` binding), `set_updated_at()` trigger, and 4-role RLS policies on all 5 tables in `supabase/migrations/20261205000001_init_scribecore.sql`
- [X] T007 [P] Create browser Supabase client in `src/lib/supabase/client.ts` and Server Component / Server Action Supabase client in `src/lib/supabase/server.ts`
- [X] T008 [P] Create Supabase SSR session refresh helper in `src/lib/supabase/middleware.ts` and Next.js route guard redirecting unauthenticated `/dashboard` and `/doc/:id` requests to `/login` in `src/middleware.ts`
- [X] T009 [P] Define strict TypeScript domain types (`DocRole`, `Profile`, `DocumentRecord`, `DocumentShare`, `DocumentComment`, `DocumentVersion`) in `src/lib/types.ts`
- [X] T010 [P] Define shared `zod` validation schemas for documents, shares, comments/suggestions, versions, and file imports in `src/lib/validation/schemas.ts`
- [X] T011 [P] Implement pure role capability helpers (`canEditDocument`, `canComment`, `canSuggest`, `canReviewSuggestion`, `canManageShares`, `canDeleteDocument`, `canRestoreVersion`) in `src/lib/permissions.ts`
- [X] T012 [P] Create Neo-Brutalist Sky Blue UI primitives (`Button`, `Input`, `Badge`, `Card`, `Dialog`, `Sheet`, `Tabs`) in `src/components/ui/`

**Checkpoint**: Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 1 - Google Account Authentication & Profile Onboarding (Priority: P1) 🎯 MVP

**Goal**: Users sign in via "Continue with Google", get an automatic `public.profiles` row + pending share binding, and unauthenticated visitors are redirected to `/login`.

**Independent Test**: Visit `/dashboard` while signed out (redirects to `/login`), complete Google OAuth sign-in, verify profile creation and redirect to `/dashboard`.

- [X] T013 [P] [US1] Build Neo-Brutalist Sky Blue login card with "Continue with Google" OAuth trigger in `src/app/(auth)/login/page.tsx`
- [X] T014 [P] [US1] Implement Supabase PKCE OAuth code exchange handler (`GET /auth/callback`) with `zod` query validation in `src/app/auth/callback/route.ts`
- [X] T015 [US1] Implement root redirect (`/` -> `/dashboard` if authenticated, `/login` otherwise) in `src/app/page.tsx`

**Checkpoint**: User Story 1 is independently functional and testable.

---

## Phase 4: User Story 2 - Document Dashboard: Owned vs. Shared Management (Priority: P1)

**Goal**: Authenticated users manage "Owned by Me" (create blank, import, rename inline, delete) and "Shared with Me" (owner email, role badge, open, leave) documents.

**Independent Test**: Sign in, create a blank document, rename inline, delete it, and verify a shared document displays owner email and role badge.

- [X] T016 [US2] Implement `zod`-validated document CRUD Server Actions (`createDocument`, `renameDocument`, `deleteDocument`) in `src/app/actions/documents.ts`
- [X] T017 [P] [US2] Build Neo-Brutalist `DocumentCard` component displaying title, updated timestamp, owner email, role badge (`Editor`/`Commenter`/`Viewer`), inline rename, and Delete/Leave actions in `src/components/dashboard/DocumentCard.tsx`
- [X] T018 [US2] Build `DashboardClient` with "Owned by Me" and "Shared with Me" tabs, Create Blank Doc button, and Import Document trigger in `src/components/dashboard/DashboardClient.tsx`
- [X] T019 [US2] Implement protected dashboard Server Component fetching owned and shared documents in `src/app/(protected)/dashboard/page.tsx`

**Checkpoint**: User Stories 1 & 2 work independently.

---

## Phase 5: User Story 3 - Rich-Text Document Editing & Auto-Save (Priority: P1)

**Goal**: `Owner` and `Editor` edit rich text (Bold, Italic, Underline, H1/H2/H3/Paragraph, Bulleted/Numbered Lists, Undo/Redo) and inline title with debounced auto-save (`Saved`, `Saving...`, `Offline/Error`); `Commenter` and `Viewer` see a read-only body.

**Independent Test**: Open an owned doc, apply all toolbar formats, edit title, observe `Saving...` -> `Saved`, reload to verify persistence, and verify `Viewer` cannot edit.

- [X] T020 [P] [US3] Add `saveDocumentContent` (`zod`-validated `contentJson` + `contentText` + `title`) Server Action in `src/app/actions/documents.ts`
- [X] T021 [P] [US3] Build `EditorToolbar` with Bold, Italic, Underline, H1/H2/H3/Paragraph, Bulleted List, Numbered List, Undo/Redo, Mode switcher, and Export triggers in `src/components/editor/EditorToolbar.tsx`
- [X] T022 [US3] Build `TiptapEditor` (`StarterKit`, `Underline`, `Placeholder`, role-based `editable` enforcement) in `src/components/editor/TiptapEditor.tsx`
- [X] T023 [US3] Build `DocumentWorkspace` with inline title editing, debounced auto-save, and `Saved` / `Saving...` / `Offline/Error` status indicator in `src/components/editor/DocumentWorkspace.tsx`
- [X] T024 [US3] Implement protected document page resolving server-verified `get_doc_role` and initial document/comments/versions data in `src/app/(protected)/doc/[id]/page.tsx`

**Checkpoint**: Core MVP (Auth + Dashboard + Rich-Text Editor) is complete and independently testable.

---

## Phase 6: User Story 4 - File Upload & Document Import (Priority: P2)

**Goal**: Users import `.txt`, `.md`, or `.docx` files (max 5 MB) from the dashboard or inside an open editable document, preserving headings, bold/italic, and lists.

**Independent Test**: Upload valid `.txt`, `.md`, and `.docx` files and verify formatting; upload `.pdf` or `> 5 MB` file and verify rejection.

- [X] T025 [P] [US4] Write unit tests for `.txt`, `.md`, `.docx` parsing and invalid type / `> 5 MB` rejection in `tests/fileImporter.test.ts`
- [X] T026 [US4] Implement `validateImportFile` (`.txt`, `.md`, `.docx`, `<= 5 MB`) and `parseImportedBuffer` (`mammoth`, `marked`, plain-text) in `src/lib/parsers/fileImporter.ts`
- [X] T027 [US4] Implement `POST /api/import` multipart validation and conversion Route Handler in `src/app/api/import/route.ts`
- [X] T028 [US4] Build `ImportFileModal` dropzone explicitly stating `.txt`, `.md`, `.docx` (max 5 MB) for both dashboard ("Import Document") and editor ("Insert from File") in `src/components/editor/ImportFileModal.tsx`

**Checkpoint**: File import works independently from both dashboard and editor.

---

## Phase 7: User Story 5 - Role-Based Sharing & Access Management (Priority: P2)

**Goal**: `Owner` invites collaborators by Gmail with `Editor`/`Commenter`/`Viewer` roles (auto-linking existing profiles or storing pending `invited_email`), updates roles, or revokes access.

**Independent Test**: Share with existing and unregistered Gmail addresses, verify role badge and access, update role, and revoke access.

- [X] T029 [P] [US5] Write unit tests for 4-role permission boundaries (`owner`, `editor`, `commenter`, `viewer`) in `tests/permissions.test.ts`
- [X] T030 [US5] Implement `zod`-validated sharing Server Actions (`inviteCollaborator`, `updateCollaboratorRole`, `revokeCollaborator`, `leaveSharedDocument`) in `src/app/actions/shares.ts`
- [X] T031 [US5] Build `ShareModal` (Gmail input, role selector, collaborator list with role update and revoke controls) in `src/components/editor/ShareModal.tsx`

**Checkpoint**: Role-based sharing and pending invite binding work independently.

---

## Phase 8: User Story 6 - Real-Time Presence & Live Document Sync (Priority: P2)

**Goal**: Active collaborators' avatars, names, and live status ("Viewing"/"Editing") appear in the editor header, and edits sync live across open tabs via Supabase Realtime.

**Independent Test**: Open the same document in two authenticated sessions, verify presence avatars/status, and confirm edits in one tab appear live in the other.

- [X] T032 [P] [US6] Build `PresenceAvatars` component displaying active collaborators' avatars, names, and "Viewing"/"Editing" badges in `src/components/editor/PresenceAvatars.tsx`
- [X] T033 [US6] Integrate Supabase Realtime Presence (`doc:${id}`) and Broadcast (`doc-update`) sync with echo-loop prevention (`senderId !== currentUserId`) into `src/components/editor/TiptapEditor.tsx` and `src/components/editor/DocumentWorkspace.tsx`

**Checkpoint**: Real-time presence and live document sync work independently.

---

## Phase 9: User Story 7 - Margin Comments & Suggesting Mode (Priority: P3)

**Goal**: `Owner`, `Editor`, and `Commenter` post anchored margin comments and resolve threads; `Commenter` and `Editor` toggle Suggesting mode to propose edits that `Owner` or `Editor` can Accept or Reject; `Viewer` is read-only.

**Independent Test**: As `Commenter`, post a quote-anchored comment and a suggestion; as `Owner`, resolve the comment and Accept/Reject the suggestion.

- [X] T034 [US7] Implement `zod`-validated comment and suggestion Server Actions (`createCommentOrSuggestion`, `resolveComment`, `reviewSuggestion`) in `src/app/actions/comments.ts`
- [X] T035 [US7] Build `CommentsDrawer` with quote-anchored comment threads, resolve toggle, and Suggesting-mode Accept/Reject workflow in `src/components/editor/CommentsDrawer.tsx`
- [X] T036 [US7] Wire text selection quote capture and Suggesting-mode proposal submission into `src/components/editor/DocumentWorkspace.tsx`

**Checkpoint**: Commenting and Suggesting mode work independently.

---

## Phase 10: User Story 8 - Document Version History & Restoration (Priority: P3)

**Goal**: Manual "Save Version Snapshot" button + automatic 10-minute active-editing snapshots; `Owner` and `Editor` can restore a prior version after automatically snapshotting the current state.

**Independent Test**: Save a snapshot, make edits, restore the snapshot, and verify a `'Pre-restore backup'` snapshot was created before restoration.

- [X] T037 [US8] Implement `zod`-validated version Server Actions (`createVersionSnapshot`, `restoreVersionSnapshot` with pre-restore backup) in `src/app/actions/versions.ts`
- [X] T038 [US8] Build `VersionHistoryDrawer` listing snapshot timestamp, author, label, preview, and "Restore this version" action in `src/components/editor/VersionHistoryDrawer.tsx`
- [X] T039 [US8] Wire manual snapshot button and 10-minute active-editing auto-snapshot timer into `src/components/editor/DocumentWorkspace.tsx`

**Checkpoint**: Version history and safe restore work independently.

---

## Phase 11: User Story 9 - Export to Markdown & PDF (Priority: P3)

**Goal**: Any authorized user can export a document to clean GitHub-Flavored Markdown (`.md`) or print-optimized PDF (`.pdf`) with editor chrome hidden.

**Independent Test**: Export a formatted document to `.md` and verify GFM output; trigger `.pdf` export and verify print styles hide toolbars/drawers.

- [X] T040 [P] [US9] Write unit tests for deterministic TipTap JSON -> GitHub-Flavored Markdown conversion in `tests/markdownExporter.test.ts`
- [X] T041 [US9] Implement `tiptapJsonToMarkdown` converter in `src/lib/parsers/markdownExporter.ts`
- [X] T042 [US9] Wire `.md` file download and `window.print()` PDF export actions into `src/components/editor/EditorToolbar.tsx`

**Checkpoint**: All 9 user stories are independently functional.

---

## Phase 12: Polish & Cross-Cutting Concerns

**Purpose**: Documentation, strict type-checking, automated test verification, and quickstart validation.

- [X] T043 [P] Write `README.md` with local/Supabase/Vercel setup instructions, Google OAuth configuration, `.txt`/`.md`/`.docx` (max 5 MB) limits, live Vercel deployment link section, and ADRs (TipTap JSON vs. HTML; Supabase Realtime vs. Hocuspocus/Yjs)
- [X] T044 Run `npx tsc --noEmit` and `npm run test` to verify zero TypeScript strict errors and 100% passing Vitest suite
- [X] T045 Validate end-to-end flows against `specs/001-scribecore-editor/quickstart.md`

---

## Dependencies & Execution Order

- **Phase 1 (Setup)** -> **Phase 2 (Foundational)** (blocks all user stories)
- **Phase 3 (US1: Auth)** -> **Phase 4 (US2: Dashboard)** -> **Phase 5 (US3: Rich-Text Editor)** (core MVP path)
- **Phases 6, 7, 8 (P2: Import, Sharing, Realtime)** can proceed in parallel after Phase 5
- **Phases 9, 10, 11 (P3: Comments/Suggestions, Version History, Export)** can proceed in parallel after Phase 5
- **Phase 12 (Polish & Verification)** runs after all desired stories are complete

## Implementation Strategy

- **MVP First**: Complete Phases 1–5 (`T001`–`T024`) to deliver Google Auth, Owned/Shared Dashboard, and TipTap Rich-Text Editor with debounced auto-save.
- **Incremental Delivery**: Add P2 collaboration & import (`US4`–`US6`), then P3 review, history & export (`US7`–`US9`), and finish with `README.md` + `tsc --noEmit` + `vitest` gates.
