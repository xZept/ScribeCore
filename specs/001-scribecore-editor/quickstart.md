# Quickstart & Validation Guide: ScribeCore

**Feature**: `001-scribecore-editor`  
**References**: [plan.md](file:///c:/Users/allen/Documents/ScribeCore/specs/001-scribecore-editor/plan.md) · [data-model.md](file:///c:/Users/allen/Documents/ScribeCore/specs/001-scribecore-editor/data-model.md) · [server-actions-and-routes.md](file:///c:/Users/allen/Documents/ScribeCore/specs/001-scribecore-editor/contracts/server-actions-and-routes.md)

## 1. Prerequisites

- Node.js 20+ and npm (or pnpm)
- Supabase project (Free Tier) with Google OAuth provider enabled in Supabase Auth
- Google Cloud OAuth 2.0 Client ID & Secret configured with callback URL `https://<project-ref>.supabase.co/auth/v1/callback`

## 2. Environment Variables (`.env.local`)

```env
NEXT_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-supabase-anon-key>
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

## 3. Database Migration

Apply the versioned SQL migration from Git (Constitution Principle IV):

```bash
supabase db push
```

Verify in Supabase that all 5 tables (`profiles`, `documents`, `document_shares`, `document_comments`, `document_versions`) have RLS enabled, `get_doc_role(uuid)` exists, and `on_auth_user_created` is attached to `auth.users`.

## 4. Install, Typecheck, Test, and Run

```bash
npm install
npx tsc --noEmit
npm run test
npm run dev
```

## 5. End-to-End Validation Scenarios

1. **Auth & Redirect (`SC-001`, `SC-002`)**:
   - Visit `http://localhost:3000/dashboard` while signed out -> verify redirect to `/login`.
   - Click **"Continue with Google"** -> verify profile row in `public.profiles` and redirect to `/dashboard`.
2. **Dashboard & Rich-Text Auto-Save (`SC-003`)**:
   - Create a blank document under **"Owned by Me"**, rename inline, apply Bold/Italic/Underline/H1-H3/Lists/Undo/Redo, verify status transitions `Saving...` -> `Saved`, reload and verify persistence.
3. **File Import Validation (`SC-005`)**:
   - Import `.txt`, `.md`, and `.docx` files (`<= 5 MB`) from dashboard and editor -> verify headings, emphasis, and lists are preserved.
   - Attempt to upload `.pdf` or a `> 5 MB` file -> verify immediate rejection with clear error message.
4. **Role-Based Sharing & RLS (`SC-004`)**:
   - Share with an existing Gmail as `Viewer` -> verify read-only UI and blocked writes.
   - Share with an unregistered Gmail as `Commenter` -> sign in with that account -> verify pending invite auto-binds, body is read-only, commenting & Suggesting mode work, and `Owner` can Accept/Reject suggestions.
   - Revoke access -> verify immediate access loss.
5. **Presence, Sync, Version History & Export (`SC-006`, `SC-007`, `SC-008`)**:
   - Open the same doc in two browser sessions -> verify presence avatars ("Viewing"/"Editing") and live sync.
   - Save a snapshot, edit, restore -> verify pre-restore backup snapshot is created automatically.
   - Export `.md` -> verify valid GFM download; Export `.pdf` -> verify print preview hides toolbars/sidebars.
