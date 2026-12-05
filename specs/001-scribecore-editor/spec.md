# Feature Specification: ScribeCore Collaborative Rich-Text Document Editor

**Feature Branch**: `001-scribecore-editor`  
**Created**: 2026-12-05  
**Status**: Draft  
**Input**: User description: "Build ScribeCore, a full-stack collaborative rich-text document editor with Supabase persistence and Gmail (Google OAuth) authentication."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Google Account Authentication & Profile Onboarding (Priority: P1)

A user visits ScribeCore and signs in with their Google account ("Continue with Google"). On their first sign-in, their profile (display name, email address, and avatar) is automatically created and stored so collaborators can identify them. Unauthenticated visitors attempting to access the dashboard or any document directly are redirected to the sign-in screen.

**Why this priority**: Authentication and identity are prerequisites for document ownership, role-based access control, and collaboration.

**Independent Test**: Can be fully tested by visiting protected pages while signed out (verifying redirect to sign-in), completing Google sign-in as a new user, and verifying the user's profile appears and persists across page reloads.

**Acceptance Scenarios**:

1. **Given** an unauthenticated visitor, **When** they navigate to the dashboard or a document page, **Then** they are redirected to the sign-in page.
2. **Given** an unauthenticated user on the sign-in page, **When** they complete "Continue with Google" for the first time, **Then** their user profile (email, full name, and avatar) is automatically created and they are redirected to the dashboard.
3. **Given** a returning authenticated user, **When** they sign in again, **Then** their existing profile is updated if needed without creating duplicate accounts, and any pending document invitations matching their email are automatically linked to their account.

---

### User Story 2 - Document Dashboard: Owned vs. Shared Management (Priority: P1)

An authenticated user lands on the dashboard, which clearly separates documents into two sections or tabs: **"Owned by Me"** and **"Shared with Me"**. From the dashboard, users can create a new blank document, import a supported file as a new document, rename owned documents inline, delete owned documents, open any accessible document, or leave a document shared with them.

**Why this priority**: The dashboard is the primary hub for creating, organizing, and accessing all documents.

**Independent Test**: Can be tested by signing in, creating a blank document, renaming it inline, deleting it, and viewing a document shared by another user with the owner's email and the user's role badge displayed.

**Acceptance Scenarios**:

1. **Given** an authenticated user on the dashboard, **When** they view **"Owned by Me"**, **Then** they see only documents they own along with actions to create a blank document, import a file, rename inline, or delete each document.
2. **Given** an authenticated user on the dashboard, **When** they view **"Shared with Me"**, **Then** they see documents shared with them, each displaying the owner's email address and the user's granted role badge (`Editor`, `Commenter`, or `Viewer`), with actions to open or leave the document.
3. **Given** a document owner on the dashboard, **When** they rename an owned document inline or delete it (with confirmation), **Then** the change persists across reloads and deleted documents are no longer accessible to any collaborator.

---

### User Story 3 - Rich-Text Document Editing & Auto-Save (Priority: P1)

An authorized user (`Owner` or `Editor`) opens a document in the rich-text editor, formats content using a formatting toolbar (Bold, Italic, Underline, Headings H1/H2/H3/Paragraph, Bulleted List, Numbered List, Undo/Redo), and renames the document title inline. Changes to both title and body auto-save automatically with a visible save status indicator (`Saved`, `Saving...`, `Offline/Error`), while `Commenter` and `Viewer` users see a read-only document body.

**Why this priority**: Core document authoring and persistence represent the central value proposition of ScribeCore.

**Independent Test**: Can be tested by opening an owned document, applying each toolbar formatting option, editing the title, observing the save status transition from `Saving...` to `Saved`, reloading the page to confirm persistence, and opening the same document as a `Viewer` to confirm editing controls are disabled and edits are rejected.

**Acceptance Scenarios**:

1. **Given** an `Owner` or `Editor` in the document editor, **When** they apply Bold, Italic, Underline, Headings (`H1`, `H2`, `H3`, `Paragraph`), Bulleted List, Numbered List, or Undo/Redo, **Then** the document renders the formatting immediately and persists both structured rich-text content and plain-text searchable content.
2. **Given** an `Owner` or `Editor` typing in the title or body, **When** edits are made, **Then** the save status indicator transitions from `Saving...` to `Saved` after a brief debounce, or displays `Offline/Error` if saving fails.
3. **Given** a `Commenter` or `Viewer` opening a document, **When** the editor loads, **Then** the document body is strictly read-only and formatting/editing actions cannot modify the persisted document.

---

### User Story 4 - File Upload & Document Import (Priority: P2)

Users can import `.txt`, `.md`, or `.docx` files (up to 5 MB) either from the dashboard ("Import Document") to create a new document, or from within an open editable document ("Insert from File") to insert parsed content. The upload interface clearly states the supported formats and size limit, and converts headings, bold/italic emphasis, and lists into clean rich-text structure.

**Why this priority**: Importing existing drafts reduces friction for users migrating work into ScribeCore.

**Independent Test**: Can be tested by uploading valid `.txt`, `.md`, and `.docx` files (verifying headings, bold/italic, and lists are preserved), and attempting to upload an unsupported file type or a file exceeding 5 MB (verifying clear rejection).

**Acceptance Scenarios**:

1. **Given** a user in the import modal (from dashboard or open editor), **When** they view the dropzone, **Then** it explicitly states the supported formats (`.txt`, `.md`, `.docx`) and maximum file size (`5 MB`).
2. **Given** a user uploading a valid `.txt`, `.md`, or `.docx` file under 5 MB, **When** the import completes, **Then** headings, bold/italic formatting, and lists are preserved in the resulting document content.
3. **Given** a user attempting to upload an unsupported file format (e.g., `.pdf`, `.exe`) or a file larger than 5 MB, **When** the file is selected or submitted, **Then** the upload is rejected with a clear, user-friendly error message and no partial content is saved.

---

### User Story 5 - Role-Based Sharing & Access Management (Priority: P2)

A document `Owner` opens the "Share" modal, enters a collaborator's Gmail address, and assigns a role (`Editor`, `Commenter`, or `Viewer`). If the collaborator already has a ScribeCore profile, access is granted immediately; if not yet registered, a pending invitation is stored and automatically bound when that user signs in with Google for the first time. The `Owner` can update any collaborator's role or revoke access at any time, and authorization is strictly enforced at the data layer.

**Why this priority**: Controlled sharing enables multi-user workflows while protecting document integrity.

**Independent Test**: Can be tested by sharing a document with both an existing user and an unregistered email, verifying the existing user sees it in "Shared with Me" immediately, signing in as the unregistered user to verify auto-binding, changing their role, and revoking access.

**Acceptance Scenarios**:

1. **Given** a document `Owner` in the Share modal, **When** they invite an existing user's Gmail with a role (`Editor`, `Commenter`, or `Viewer`), **Then** the collaborator immediately gains access with that role and sees the document under "Shared with Me".
2. **Given** a document `Owner` inviting an email not yet registered in ScribeCore, **When** the invite is created, **Then** it is stored as a pending invitation and automatically binds to that user's account upon their first Google sign-in.
3. **Given** a document `Owner` viewing the collaborator list, **When** they change a collaborator's role or revoke access, **Then** the new permissions take effect immediately and revoked users can no longer view or modify the document.
4. **Given** a non-owner (`Editor`, `Commenter`, or `Viewer`), **When** they view a shared document, **Then** they cannot access owner-only sharing management or delete the document.

---

### User Story 6 - Real-Time Presence & Live Document Sync (Priority: P2)

When multiple collaborators open the same document, the editor header displays active collaborators' avatars, names, and live status ("Viewing" or "Editing"). Edits made by an `Owner` or `Editor` synchronize live across other open tabs and collaborator sessions.

**Why this priority**: Real-time awareness and live sync prevent conflicting edits and make collaboration feel responsive.

**Independent Test**: Can be tested by opening the same document in two authenticated browser sessions, verifying both avatars and status badges appear in the header, and typing in one session to confirm the content updates live in the other session.

**Acceptance Scenarios**:

1. **Given** two or more collaborators viewing the same document, **When** they are active in the editor, **Then** the header displays each active collaborator's avatar, name, and live status ("Viewing" or "Editing").
2. **Given** an `Owner` or `Editor` actively editing a document, **When** they make content changes, **Then** those updates appear in real time in other collaborators' open views of the same document.

---

### User Story 7 - Margin Comments & Suggesting Mode (Priority: P3)

Authorized users (`Owner`, `Editor`, `Commenter`) can highlight text to open and post margin comment threads anchored to the selected quote, and resolve threads. `Commenter` and `Editor` users can toggle **"Suggesting"** mode to propose text insertions or replacements as structured suggestions, which an `Owner` or `Editor` can **Accept** (applying the change into the document) or **Reject**. `Viewer` users have read-only access to comments and cannot post comments or suggestions.

**Why this priority**: Review, feedback, and proposed edits complete the collaborative editing lifecycle without requiring direct edit rights for reviewers.

**Independent Test**: Can be tested by signing in as a `Commenter`, adding a comment anchored to a text quote, toggling Suggesting mode to propose a replacement, and then signing in as the `Owner` to resolve the comment and accept or reject the suggestion.

**Acceptance Scenarios**:

1. **Given** an `Owner`, `Editor`, or `Commenter` selecting text in a document, **When** they add a comment, **Then** a comment thread anchored to the quoted text is created and visible in the margin drawer, and can be marked resolved.
2. **Given** a `Commenter` or `Editor` with **"Suggesting"** mode enabled, **When** they propose a text insertion or replacement, **Then** it is recorded as a structured suggestion rather than directly overwriting the document.
3. **Given** an `Owner` or `Editor` reviewing a pending suggestion, **When** they click **Accept**, **Then** the proposed change is applied to the document; when they click **Reject**, the suggestion is dismissed without altering the document.
4. **Given** a `Viewer` opening a document, **When** they view the comment drawer, **Then** they can read existing comments and suggestions but cannot create, resolve, accept, or reject them.

---

### User Story 8 - Document Version History & Restoration (Priority: P3)

Collaborators can open a slide-over Version History drawer to view saved snapshots with timestamp, author, and preview. Snapshots are created manually via a "Save Version Snapshot" button and automatically every 10 minutes of active editing. `Owner` and `Editor` users can click **"Restore this version"**, which automatically saves the current document state as a snapshot before restoring the selected historical version.

**Why this priority**: Version history protects against accidental edits or unwanted changes during collaboration.

**Independent Test**: Can be tested by making edits, clicking "Save Version Snapshot", making further edits, opening Version History, and restoring the earlier snapshot while verifying the pre-restore state was also preserved as a snapshot.

**Acceptance Scenarios**:

1. **Given** an `Owner` or `Editor` in the editor, **When** they click "Save Version Snapshot" or edit actively for 10 minutes, **Then** a new version snapshot is recorded with timestamp, author, and content preview.
2. **Given** an `Owner` or `Editor` viewing the Version History drawer, **When** they click **"Restore this version"**, **Then** the current document state is saved as a snapshot first, and the document content reverts to the selected version.
3. **Given** a `Commenter` or `Viewer`, **When** they view Version History, **Then** they cannot restore versions or trigger manual snapshots.

---

### User Story 9 - Export to Markdown & PDF (Priority: P3)

Any user with access to a document can export it as a clean GitHub-Flavored Markdown (`.md`) file download or as a print-optimized PDF (`.pdf`) with toolbars, sidebars, and drawers hidden and crisp typography applied.

**Why this priority**: Portable exports allow users to share or archive finished documents outside ScribeCore.

**Independent Test**: Can be tested by exporting a formatted document (with headings, bold/italic, and lists) to `.md` and verifying valid Markdown output, and triggering PDF export/print preview to verify toolbars and sidebars are hidden.

**Acceptance Scenarios**:

1. **Given** any user viewing an accessible document, **When** they select **Export Markdown (`.md`)**, **Then** the document's rich-text structure is converted into clean GitHub-Flavored Markdown and downloaded as a `.md` file.
2. **Given** any user viewing an accessible document, **When** they select **Export PDF (`.pdf`)**, **Then** the document renders in a clean print-optimized layout with editor toolbars, navigation, and sidebars hidden.

---

### Edge Cases

- What happens when a user's session expires or they sign out while editing a document? Unsaved changes trigger the `Offline/Error` save indicator, and subsequent navigation or protected actions redirect to sign-in without corrupting persisted content.
- What happens when an `Owner` attempts to invite an invalid email address or invites themselves? The system validates email format, rejects invalid addresses, and prevents duplicate or self-invitations.
- What happens when a collaborator's access is revoked while they have the document open? Real-time or subsequent save/read operations are rejected and the user is informed they no longer have access.
- What happens when two `Editor`s edit the same document simultaneously? Live sync updates both views, and version snapshots preserve recovery points if conflicting edits occur.
- What happens when an imported `.docx`, `.md`, or `.txt` file is empty, corrupted, or uses an unexpected encoding? The parser rejects malformed files with a clear error message and handles empty valid files gracefully without crashing.
- What happens when a user clicks "Leave" on a shared document? Their collaboration record is removed, the document disappears from their "Shared with Me" list, and other collaborators' access remains unaffected.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST authenticate users exclusively via Google account sign-in ("Continue with Google") and redirect unauthenticated visitors away from protected dashboard and document views to the sign-in screen.
- **FR-002**: System MUST automatically create or update a user profile (identifier, email, full name, avatar URL) on first and subsequent sign-ins, and automatically bind any pending document invitations matching the user's email.
- **FR-003**: System MUST present a dashboard with distinct **"Owned by Me"** and **"Shared with Me"** views, showing the owner's email and the current user's role badge (`Editor`, `Commenter`, or `Viewer`) on shared items.
- **FR-004**: System MUST allow document owners to create blank documents, import files as new documents, rename owned documents inline, and delete owned documents, while allowing shared users to open or leave shared documents.
- **FR-005**: System MUST provide a rich-text editor supporting Bold, Italic, Underline, Headings (`H1`, `H2`, `H3`, `Paragraph`), Bulleted List, Numbered List, and Undo/Redo, persisting both structured rich-text content and plain-text searchable content.
- **FR-006**: System MUST support inline document title renaming and debounced auto-save with a visible status indicator showing `Saved`, `Saving...`, or `Offline/Error`.
- **FR-007**: System MUST enforce four-tier role permissions (`Owner`, `Editor`, `Commenter`, `Viewer`) in both the user interface and the data/authorization layer:
  - `Owner`: Full editing, formatting, sharing/revoking access, deleting the document, commenting, accepting/rejecting suggestions, and restoring versions.
  - `Editor`: Full editing, formatting, commenting, toggling Suggesting mode, accepting/rejecting suggestions, and restoring versions; cannot delete the document or manage sharing.
  - `Commenter`: Read-only document body; can add/resolve comments and post suggestions in Suggesting mode.
  - `Viewer`: Strictly read-only document body and read-only comments/history.
- **FR-008**: System MUST support importing `.txt`, `.md`, and `.docx` files up to `5 MB` from the dashboard ("Import Document") or inside an open editable document ("Insert from File"), preserving headings, bold/italic emphasis, and lists, and rejecting unsupported formats or oversized files.
- **FR-009**: System MUST display the supported file formats (`.txt`, `.md`, `.docx`) and `5 MB` size limit explicitly in the upload modal dropzone and project documentation.
- **FR-010**: System MUST allow a document `Owner` to share a document by Gmail address with a chosen role (`Editor`, `Commenter`, `Viewer`), immediately linking existing profiles or storing pending invites for unregistered emails, and allowing role updates or access revocation at any time.
- **FR-011**: System MUST display active collaborators in the editor header (avatar, name, and "Viewing" or "Editing" status) and synchronize document edits in real time across open collaborator sessions.
- **FR-012**: System MUST support margin comment threads anchored to selected text quotes (with quote text, comment body, author, and resolved state) and a toggleable **"Suggesting"** mode for `Commenter` and `Editor` roles whose proposals can be accepted or rejected by `Owner` or `Editor`.
- **FR-013**: System MUST support manual version snapshots ("Save Version Snapshot"), automatic snapshots every 10 minutes of active editing, and a Version History drawer where `Owner` and `Editor` users can restore a prior version after automatically snapshotting the current state.
- **FR-014**: System MUST allow authorized users to export any accessible document to GitHub-Flavored Markdown (`.md`) and print-optimized PDF (`.pdf`) with editor chrome hidden.
- **FR-015**: All UI surfaces, dialogs, toolbars, and cards MUST follow a consistent high-contrast visual design system with crisp dark borders, hard zero-blur offset shadows, sky-blue primary accents, and clean slate/white paper surfaces.

### Key Entities *(include if feature involves data)*

- **User Profile**: Represents an authenticated user; stores unique identifier, Gmail address, full name, and avatar URL.
- **Document**: Represents a collaborative rich-text document; stores unique identifier, title, structured rich-text content, plain-text extract, owner reference, and creation/update timestamps.
- **Document Collaborator / Invitation**: Links a document to a collaborator with a granted role (`Editor`, `Commenter`, `Viewer`); stores either a linked user profile or a pending `invited_email` until first sign-in.
- **Document Comment**: Represents an anchored margin comment thread; stores document reference, author reference, quoted anchor text, comment body, resolved status, and timestamps.
- **Document Suggestion**: Represents a proposed edit made in Suggesting mode; stores document reference, author reference, target quote/position, proposed content, status (`pending`, `accepted`, `rejected`), and timestamps.
- **Document Version Snapshot**: Represents a point-in-time backup of a document; stores document reference, author reference, snapshot title/content, and creation timestamp.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Unauthenticated requests to protected dashboard or document pages redirect to the sign-in screen in 100% of attempts.
- **SC-002**: New users can complete Google sign-in and land on their initialized dashboard in under 30 seconds, with any pending email invitations automatically active.
- **SC-003**: Document edits and title renames auto-save and reflect `Saved` status within 3 seconds of idle typing under normal network conditions.
- **SC-004**: 100% of unauthorized actions (e.g., a `Viewer` or `Commenter` attempting to edit document content, or a non-owner attempting to delete or share a document) are blocked at both the UI and data-access layers.
- **SC-005**: Valid `.txt`, `.md`, and `.docx` files up to `5 MB` import cleanly with headings, bold/italic, and lists preserved, while 100% of unsupported file types or files over `5 MB` are rejected with a clear error.
- **SC-006**: Active collaborators appear in the presence header and live document edits propagate to other open collaborator sessions within 2 seconds.
- **SC-007**: Restoring any historical version snapshot preserves the pre-restore state as a new snapshot in 100% of restore operations, preventing accidental data loss.
- **SC-008**: Exported `.md` files preserve document headings, emphasis, and lists in valid GitHub-Flavored Markdown, and PDF print exports render without toolbars or sidebars.

## Assumptions

- Target users sign in with Google/Gmail accounts; non-Google authentication providers (e.g., email/password) are out of scope.
- Collaboration operates within a free-tier cloud persistence and real-time messaging budget, assuming typical small-to-medium document sizes and team collaboration concurrency.
- PDF export leverages the browser's print-to-PDF engine paired with dedicated print stylesheets for crisp typography and zero external paid PDF rendering dependencies.
- Mobile viewports remain usable for reading and basic actions, while the primary rich-text editing and margin-commenting experience is optimized for desktop and tablet screens.
