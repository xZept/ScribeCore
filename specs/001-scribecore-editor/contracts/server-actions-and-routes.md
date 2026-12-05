# Interface & API Contracts: ScribeCore

**Feature**: `001-scribecore-editor`  
**Validation Rule**: Every Server Action and Route Handler MUST validate all inputs with `zod` before executing business logic or Supabase queries (Constitution Principle V).

## 1. Auth Route Handlers

### `GET /auth/callback` (`src/app/auth/callback/route.ts`)
- **Query Params (Zod)**: `{ code: z.string().min(1), next: z.string().startsWith('/').optional() }`
- **Behavior**: Exchanges PKCE `code` for Supabase session via `supabase.auth.exchangeCodeForSession(code)` and redirects to `next ?? '/dashboard'`, or `/login?error=auth_callback_failed` on failure.

### Auth Session Guard (`src/middleware.ts`)
- Refreshes Supabase SSR session cookies on incoming requests.
- Redirects unauthenticated visitors on `/dashboard` and `/doc/:id` to `/login`.
- Redirects authenticated visitors on `/login` to `/dashboard`.

## 2. Document Server Actions (`src/app/actions/documents.ts`)

| Action | Input Schema (Zod) | Allowed Roles | Return Shape |
| :--- | :--- | :--- | :--- |
| `createDocument` | `{ title?: z.string().trim().min(1).max(200), contentJson?: TipTapDocSchema, contentText?: z.string() }` | Authenticated | `{ data?: { id: string }, error?: string }` |
| `renameDocument` | `{ documentId: z.string().uuid(), title: z.string().trim().min(1).max(200) }` | `owner`, `editor` | `{ data?: { id: string; title: string }, error?: string }` |
| `saveDocumentContent` | `{ documentId: z.string().uuid(), title: z.string().trim().min(1).max(200), contentJson: TipTapDocSchema, contentText: z.string() }` | `owner`, `editor` | `{ data?: { updatedAt: string }, error?: string }` |
| `deleteDocument` | `{ documentId: z.string().uuid() }` | `owner` | `{ success: boolean, error?: string }` |

## 3. Sharing Server Actions (`src/app/actions/shares.ts`)

| Action | Input Schema (Zod) | Allowed Roles | Return Shape |
| :--- | :--- | :--- | :--- |
| `inviteCollaborator` | `{ documentId: z.string().uuid(), email: z.string().trim().email().transform(e => e.toLowerCase()), role: z.enum(['editor', 'commenter', 'viewer']) }` | `owner` | `{ data?: ShareRecord, error?: string }` (rejects self-invite; auto-links `user_id` if profile exists) |
| `updateCollaboratorRole` | `{ shareId: z.string().uuid(), documentId: z.string().uuid(), role: z.enum(['editor', 'commenter', 'viewer']) }` | `owner` | `{ data?: ShareRecord, error?: string }` |
| `revokeCollaborator` | `{ shareId: z.string().uuid(), documentId: z.string().uuid() }` | `owner` | `{ success: boolean, error?: string }` |
| `leaveSharedDocument` | `{ documentId: z.string().uuid() }` | Self (`editor`, `commenter`, `viewer`) | `{ success: boolean, error?: string }` |

## 4. Comments & Suggestions Server Actions (`src/app/actions/comments.ts`)

| Action | Input Schema (Zod) | Allowed Roles | Return Shape |
| :--- | :--- | :--- | :--- |
| `createCommentOrSuggestion` | `{ documentId: z.string().uuid(), quoteText: z.string().max(1000).optional(), body: z.string().trim().min(1).max(5000), isSuggestion: z.boolean().default(false), suggestedText: z.string().max(10000).optional() }` | `owner`, `editor`, `commenter` | `{ data?: CommentRecord, error?: string }` |
| `resolveComment` | `{ commentId: z.string().uuid(), documentId: z.string().uuid(), status: z.enum(['open', 'resolved']) }` | `owner`, `editor`, `commenter` | `{ data?: CommentRecord, error?: string }` |
| `reviewSuggestion` | `{ commentId: z.string().uuid(), documentId: z.string().uuid(), decision: z.enum(['accepted', 'rejected']) }` | `owner`, `editor` | `{ data?: CommentRecord, error?: string }` |

## 5. Version History Server Actions (`src/app/actions/versions.ts`)

| Action | Input Schema (Zod) | Allowed Roles | Return Shape |
| :--- | :--- | :--- | :--- |
| `createVersionSnapshot` | `{ documentId: z.string().uuid(), label: z.string().trim().max(120).optional(), contentJson: TipTapDocSchema }` | `owner`, `editor` | `{ data?: VersionRecord, error?: string }` |
| `restoreVersionSnapshot` | `{ documentId: z.string().uuid(), versionId: z.string().uuid() }` | `owner`, `editor` | `{ data?: { contentJson: JSONContent }, error?: string }` (saves current state as `'Pre-restore backup'` snapshot first, then updates `documents`) |

## 6. File Import Route Handler (`src/app/api/import/route.ts`)

- **Method**: `POST` (`multipart/form-data` with field `file`)
- **Validation**:
  - Extension MUST be `.txt`, `.md`, or `.docx`.
  - Size MUST be `> 0` and `<= 5 * 1024 * 1024` bytes (`5 MB`).
- **Response (`200 OK`)**: `{ title: string, html: string, plainText: string }`
- **Error (`400 Bad Request` / `413 Payload Too Large`)**: `{ error: string }`

## 7. Realtime Channel Contract (`doc:${documentId}`)

- **Presence Payload**:
  ```ts
  type PresenceState = {
    userId: string;
    email: string;
    fullName: string;
    avatarUrl: string | null;
    role: 'owner' | 'editor' | 'commenter' | 'viewer';
    status: 'viewing' | 'editing';
    updatedAt: string;
  };
  ```
- **Broadcast Event (`doc-update`)**:
  ```ts
  type DocBroadcastPayload = {
    senderId: string;
    title: string;
    contentJson: Record<string, unknown>;
    sentAt: string;
  };
  ```
  Receivers ignore events where `senderId === currentUserId` to prevent cursor jumps/echo loops.

## 8. Parser & Exporter Library Contracts

- `src/lib/parsers/fileImporter.ts`:
  - `validateImportFile(file: { name: string; size: number; type?: string }): { valid: true; extension: '.txt' | '.md' | '.docx' } | { valid: false; error: string }`
  - `parseImportedBuffer(buffer: ArrayBuffer | Buffer, filename: string): Promise<{ html: string; plainText: string }>`
- `src/lib/parsers/markdownExporter.ts`:
  - `tiptapJsonToMarkdown(doc: JSONContent): string`
  - Converts headings (`H1`–`H3`), paragraphs, bold, italic, underline (clean fallback/HTML `<u>`), bullet lists, ordered lists, and nested structures to clean GFM.
- `src/lib/permissions.ts`:
  - Pure role-capability helpers (`canEditDocument`, `canComment`, `canSuggest`, `canReviewSuggestion`, `canManageShares`, `canDeleteDocument`, `canRestoreVersion`) mirroring the PostgreSQL RLS matrix for UI affordances and unit testing.
