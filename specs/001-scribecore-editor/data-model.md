# Data Model & RLS Specification: ScribeCore

**Feature**: `001-scribecore-editor`  
**Migration Target**: `supabase/migrations/20261205000001_init_scribecore.sql`

## Entity-Relationship Overview

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "triggers upsert"
    PROFILES ||--o{ DOCUMENTS : "owns"
    DOCUMENTS ||--o{ DOCUMENT_SHARES : "shared via"
    PROFILES ||--o{ DOCUMENT_SHARES : "collaborates as"
    DOCUMENTS ||--o{ DOCUMENT_COMMENTS : "has"
    PROFILES ||--o{ DOCUMENT_COMMENTS : "authors"
    DOCUMENTS ||--o{ DOCUMENT_VERSIONS : "snapshots"
    PROFILES ||--o{ DOCUMENT_VERSIONS : "creates"
```

## Tables

### 1. `public.profiles`
Stores authenticated user metadata synced from Google OAuth via `auth.users`.

| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE` | Matches Supabase Auth UID |
| `email` | `text` | `UNIQUE NOT NULL` | Normalized lowercase email |
| `full_name` | `text` | nullable | From Google OAuth metadata |
| `avatar_url` | `text` | nullable | From Google OAuth metadata |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |

### 2. `public.documents`
Stores collaborative rich-text documents.

| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Document identifier |
| `owner_id` | `uuid` | `NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE` | Document owner |
| `title` | `text` | `NOT NULL DEFAULT 'Untitled Document'` | Editable inline title |
| `content_json` | `jsonb` | `NOT NULL DEFAULT '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb` | TipTap ProseMirror JSON |
| `content_text` | `text` | `NOT NULL DEFAULT ''` | Plain-text extract for search/preview |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Auto-updated via trigger |

**Indexes**:
- `idx_documents_owner_id` on `(owner_id)`
- `idx_documents_updated_at` on `(updated_at DESC)`

### 3. `public.document_shares`
Links documents to collaborators (`editor`, `commenter`, `viewer`) or pending email invitations.

| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Share record ID |
| `document_id` | `uuid` | `NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE` | Target document |
| `user_id` | `uuid` | `NULL REFERENCES public.profiles(id) ON DELETE CASCADE` | Null until invited email signs up |
| `invited_email` | `text` | `NOT NULL` | Stored lowercase; `UNIQUE(document_id, invited_email)` |
| `role` | `text` | `NOT NULL CHECK (role IN ('editor', 'commenter', 'viewer'))` | Granted permission tier |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Invite timestamp |

**Indexes**:
- `idx_document_shares_document_id` on `(document_id)`
- `idx_document_shares_user_id` on `(user_id)`
- `idx_document_shares_invited_email` on `(lower(invited_email))`

### 4. `public.document_comments`
Stores margin comment threads and structured Suggesting-mode proposals.

| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Comment/suggestion ID |
| `document_id` | `uuid` | `NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE` | Parent document |
| `author_id` | `uuid` | `NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE` | Comment/suggestion author |
| `quote_text` | `text` | nullable | Highlighted anchor quote |
| `body` | `text` | `NOT NULL` | Comment text or suggestion rationale |
| `is_suggestion` | `boolean` | `NOT NULL DEFAULT false` | True when created in Suggesting mode |
| `suggested_text` | `text` | nullable | Proposed replacement/insertion text |
| `status` | `text` | `NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'accepted', 'rejected'))` | Lifecycle state |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |

**State Transitions**:
- Regular comment (`is_suggestion = false`): `open` -> `resolved` (or reopened to `open`).
- Suggestion (`is_suggestion = true`): `open` -> `accepted` (applies `suggested_text` into document) or `open` -> `rejected`.

**Indexes**:
- `idx_document_comments_document_id` on `(document_id, created_at DESC)`
- `idx_document_comments_author_id` on `(author_id)`

### 5. `public.document_versions`
Stores manual and automatic (10-minute active editing) snapshots.

| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Snapshot ID |
| `document_id` | `uuid` | `NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE` | Parent document |
| `created_by` | `uuid` | `NULL REFERENCES public.profiles(id) ON DELETE SET NULL` | Author of snapshot |
| `label` | `text` | nullable | e.g., `'Manual snapshot'`, `'Auto-save'`, `'Pre-restore backup'` |
| `content_json` | `jsonb` | `NOT NULL` | Full TipTap JSON snapshot |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Snapshot timestamp |

**Indexes**:
- `idx_document_versions_document_id` on `(document_id, created_at DESC)`

## Database Functions & Triggers

1. **`public.get_doc_role(doc_id uuid) RETURNS text`** (`STABLE SECURITY DEFINER SET search_path = ''`):
   - Returns `'owner'` if `EXISTS (SELECT 1 FROM public.documents WHERE id = doc_id AND owner_id = auth.uid())`.
   - Otherwise returns `role` from `public.document_shares` where `document_id = doc_id AND user_id = auth.uid()`.
   - Otherwise returns `NULL`.
2. **`public.handle_new_user()`** (`SECURITY DEFINER SET search_path = ''`) attached to `AFTER INSERT ON auth.users` (`on_auth_user_created`):
   - Upserts `public.profiles` (`id`, `lower(email)`, `full_name`, `avatar_url`).
   - Binds pending shares: `UPDATE public.document_shares SET user_id = new.id WHERE lower(invited_email) = lower(new.email) AND user_id IS NULL`.
3. **`public.set_updated_at()`** trigger on `BEFORE UPDATE ON public.documents`:
   - Automatically sets `NEW.updated_at = now()`.

## Row-Level Security (RLS) Policy Matrix

All 5 tables MUST execute `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`.

| Table | `SELECT` | `INSERT` | `UPDATE` | `DELETE` |
| :--- | :--- | :--- | :--- | :--- |
| `profiles` | Authenticated users (for collaborator display/lookup) | Trigger only (or self `id = auth.uid()`) | Self only (`id = (select auth.uid())`) | None (cascades from `auth.users`) |
| `documents` | `get_doc_role(id) IN ('owner','editor','commenter','viewer')` | `owner_id = (select auth.uid())` | `get_doc_role(id) IN ('owner','editor')` | `get_doc_role(id) = 'owner'` |
| `document_shares` | `get_doc_role(document_id) = 'owner'` OR `user_id = (select auth.uid())` | `get_doc_role(document_id) = 'owner'` | `get_doc_role(document_id) = 'owner'` | `get_doc_role(document_id) = 'owner'` OR `user_id = (select auth.uid())` (allows "Leave shared doc") |
| `document_comments` | `get_doc_role(document_id) IN ('owner','editor','commenter','viewer')` | `get_doc_role(document_id) IN ('owner','editor','commenter') AND author_id = (select auth.uid())` | Comments (`is_suggestion = false`): `owner`, `editor`, or `commenter`; Suggestions (`is_suggestion = true`, accept/reject): `owner` or `editor` only | `get_doc_role(document_id) = 'owner'` OR `author_id = (select auth.uid())` |
| `document_versions` | `get_doc_role(document_id) IN ('owner','editor','commenter','viewer')` | `get_doc_role(document_id) IN ('owner','editor')` | None (immutable snapshots) | `get_doc_role(document_id) = 'owner'` |
