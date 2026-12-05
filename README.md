# ScribeCore

A lightweight, real-time collaborative rich-text document editor inspired by Google Docs, styled with a **Neo-Brutalist Sky Blue** design system.

## Overview & Features

- **Collaborative Rich-Text Editing**: Built on **TipTap v2** with bold, italic, underline, headings, bulleted/ordered lists, blockquotes, and code blocks.
- **Real-Time Presence & Live Sync**: Live collaborator presence badges and low-latency document synchronization powered by **Supabase Realtime** (Presence + Broadcast) with debounced PostgreSQL persistence.
- **Document Management**: Create, rename, delete, search, and filter documents from a clean dashboard, plus shareable collaborator access controls (`owner`, `editor`, `viewer`) enforced via Row-Level Security (RLS).
- **File Import**: Upload and convert `.txt`, `.md`, and `.docx` files directly into editable TipTap documents.
- **Google Authentication**: Secure sign-in and session handling via **Supabase Auth** (Google OAuth) and `@supabase/ssr`.
- **Neo-Brutalist Sky Blue UI**: High-contrast `#0F172A` borders, crisp offset shadows, `#E0F2FE` / `#38BDF8` sky-blue surfaces, and responsive layout built with **Tailwind CSS v4**.

### Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router) |
| UI Library | React 19 |
| Language | TypeScript 5.8 |
| Styling | Tailwind CSS v4 |
| Rich-Text Editor | TipTap v2 |
| Backend / Auth / Realtime | Supabase Free Tier (PostgreSQL, Auth, Realtime) |
| Hosting | Vercel Free Tier |

---

## Live Deployment

- [Live Vercel Deployment](https://scribecore.vercel.app) *(Placeholder — update this link with your deployed Vercel production URL once published.)*

---

## Supported File Upload Constraints

ScribeCore supports importing local files into new or existing documents with the following limits:

- **Allowed file types**: `.txt`, `.md`, and `.docx`
- **Maximum file size**: `5 MB` per file

---

## Local & Supabase Setup

### 1. Prerequisites

- **Node.js 20+** and `npm`
- A **Supabase Free Tier** project ([supabase.com](https://supabase.com))
- **Supabase CLI** (`npm install -g supabase` or `npx supabase`)
- A **Google Cloud Console** project for OAuth credentials

### 2. Clone & Install Dependencies

```bash
git clone <your-repo-url>
cd ScribeCore
npm install
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your Supabase project values:

```bash
cp .env.example .env.local
```

Required variables in `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-supabase-anon-key>
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

### 4. Configure Google OAuth (Google Cloud Console & Supabase Auth)

1. In **Google Cloud Console** → **APIs & Services** → **Credentials**, create an **OAuth 2.0 Client ID** (Web application).
2. Add the Supabase callback URL to **Authorized redirect URIs**:
   ```text
   https://<project-ref>.supabase.co/auth/v1/callback
   ```
3. In your **Supabase Dashboard** → **Authentication** → **Providers** → **Google**, enable Google and paste your **Client ID** and **Client Secret**.
4. Under **Authentication** → **URL Configuration**, set **Site URL** to `http://localhost:3000` for local development and add your production Vercel URL to **Redirect URLs** (e.g. `https://scribecore.vercel.app/**`).

### 5. Run the Database Migration

Link your local workspace to your Supabase project and push the Git-tracked SQL migration (`supabase/migrations/20261205000001_init_scribecore.sql`):

```bash
supabase login
supabase link --project-ref <project-ref>
supabase db push
```

### 6. Verify & Run Locally

```bash
npm run typecheck
npm run test
npm run lint
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Vercel Free Tier Deployment

1. Push the repository to GitHub, GitLab, or Bitbucket.
2. Import the repository in the [Vercel Dashboard](https://vercel.com/new) (Hobby / Free Tier).
3. Configure the **Environment Variables** in Vercel Project Settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_SITE_URL` (set to your production Vercel URL, e.g., `https://scribecore.vercel.app`)
4. Deploy the project. Vercel will automatically run `next build`.
5. Update your **Supabase Dashboard** → **Authentication** → **URL Configuration** with the deployed `https://<your-app>.vercel.app` URL, and update the **Live Deployment** link in this `README.md`.

---

## Architecture Decision Records (ADR)

### ADR-001: TipTap JSON (`jsonb`) over Raw HTML Strings

- **Status**: Accepted
- **Context**: Collaborative rich-text documents need to be stored in PostgreSQL, synchronized over Realtime Broadcast, and hydrated reliably across clients without XSS risks or schema drift.
- **Decision**: Store and transmit document content as structured **TipTap / ProseMirror JSON** in a PostgreSQL `jsonb` column (`documents.content`), rather than raw HTML strings.
- **Consequences**:
  - **Pros**: Eliminates raw HTML injection/XSS vectors on load, preserves exact ProseMirror node/mark structure across clients, and enables structural validation and clean diffing/serialization.
  - **Cons**: Requires server/client conversion helpers (`mammoth` / `marked` / TipTap `generateJSON`) when importing `.docx` or `.md` files.

### ADR-002: Supabase Realtime Presence + Broadcast over Dedicated Yjs/Hocuspocus WebSocket Server

- **Status**: Accepted
- **Context**: ScribeCore targets zero-cost **Vercel Free Tier** and **Supabase Free Tier** hosting without running or maintaining separate long-lived stateful WebSocket infrastructure.
- **Decision**: Use **Supabase Realtime Presence** (active collaborator avatars/cursors) and **Supabase Realtime Broadcast** (ephemeral document updates) paired with debounced saves to PostgreSQL, instead of deploying a dedicated Yjs / Hocuspocus WebSocket server.
- **Consequences**:
  - **Pros**: Zero additional server infrastructure or DevOps overhead; stays 100% within Vercel Serverless + Supabase Free Tier limits; fast time-to-first-sync with built-in auth channel authorization.
  - **Cons**: Relies on last-write/broadcast-order reconciliation with debounced DB persistence rather than full CRDT state vectors, which is well-suited for lightweight collaborative editing at small-team scale.
