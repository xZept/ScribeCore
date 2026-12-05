'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import type { Editor } from '@tiptap/react';
import {
  ArrowLeft,
  CheckCircle2,
  CloudOff,
  History,
  Loader2,
  MessageSquare,
  Share2,
} from 'lucide-react';
import { saveDocumentContent } from '@/app/actions/documents';
import { createVersionSnapshot } from '@/app/actions/versions';
import { CommentsDrawer } from '@/components/editor/CommentsDrawer';
import {
  EditorToolbar,
  type EditorMode,
} from '@/components/editor/EditorToolbar';
import {
  ImportFileModal,
  type ImportFileResult,
} from '@/components/editor/ImportFileModal';
import { PresenceAvatars } from '@/components/editor/PresenceAvatars';
import { ShareModal } from '@/components/editor/ShareModal';
import {
  TiptapEditor,
  type TiptapEditorUpdatePayload,
} from '@/components/editor/TiptapEditor';
import { VersionHistoryDrawer } from '@/components/editor/VersionHistoryDrawer';
import { Badge, type BadgeVariant } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { tiptapJsonToMarkdown } from '@/lib/parsers/markdownExporter';
import {
  canEditDocument,
  canManageShares,
  canRestoreVersion,
  canSuggest,
} from '@/lib/permissions';
import { createClient } from '@/lib/supabase/client';
import type {
  DocBroadcastPayload,
  DocRole,
  DocumentComment,
  DocumentRecord,
  DocumentShare,
  DocumentVersion,
  PresenceState,
  PresenceStatus,
  Profile,
  TipTapJSONContent,
} from '@/lib/types';
import { cn } from '@/lib/utils';

export interface DocumentWorkspaceProps {
  document: DocumentRecord;
  role: DocRole;
  currentUser: Profile;
  initialShares: DocumentShare[];
  initialComments: DocumentComment[];
  initialVersions: DocumentVersion[];
}

type SaveStatus = 'saved' | 'saving' | 'error';

const ROLE_LABELS: Record<DocRole, string> = {
  owner: 'Owner',
  editor: 'Editor',
  commenter: 'Commenter',
  viewer: 'Viewer',
};

const ROLE_BADGE_VARIANT: Record<DocRole, BadgeVariant> = {
  owner: 'sky',
  editor: 'success',
  commenter: 'warning',
  viewer: 'default',
};

const AUTO_SAVE_DELAY_MS = 800;
const AUTO_SNAPSHOT_INTERVAL_MS = 600_000;

function getDefaultMode(role: DocRole): EditorMode {
  if (canEditDocument(role)) return 'editing';
  if (canSuggest(role)) return 'suggesting';
  return 'viewing';
}

function sanitizeFilename(title: string): string {
  const cleaned = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'document';
}

function toTipTapDocPayload(json: TipTapJSONContent): {
  type: 'doc';
  content?: Record<string, unknown>[];
} {
  return {
    type: 'doc',
    content: Array.isArray(json.content)
      ? (json.content as Record<string, unknown>[])
      : undefined,
  };
}

function findQuoteRange(
  editor: Editor,
  quote: string
): { from: number; to: number } | null {
  const target = quote.trim();
  if (!target) return null;

  let found: { from: number; to: number } | null = null;
  editor.state.doc.descendants((node, pos) => {
    if (found) return false;
    if (!node.isText || !node.text) return true;
    const index = node.text.indexOf(target);
    if (index !== -1) {
      found = {
        from: pos + index,
        to: pos + index + target.length,
      };
      return false;
    }
    return true;
  });

  return found;
}

export function DocumentWorkspace({
  document: initialDocument,
  role,
  currentUser,
  initialShares,
  initialComments,
  initialVersions,
}: DocumentWorkspaceProps) {
  const canEdit = canEditDocument(role);

  const [title, setTitle] = useState<string>(initialDocument.title);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [editorMode, setEditorMode] = useState<EditorMode>(() =>
    getDefaultMode(role)
  );
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');

  const [shares, setShares] = useState<DocumentShare[]>(initialShares);
  const [comments, setComments] = useState<DocumentComment[]>(initialComments);
  const [versions, setVersions] = useState<DocumentVersion[]>(initialVersions);
  const [collaborators, setCollaborators] = useState<PresenceState[]>([]);

  const [selectedQuote, setSelectedQuote] = useState<string>('');
  const [pendingInsertHtml, setPendingInsertHtml] = useState<string | null>(
    null
  );
  const [externalContent, setExternalContent] =
    useState<TipTapJSONContent | null>(null);

  const [shareOpen, setShareOpen] = useState<boolean>(false);
  const [commentsOpen, setCommentsOpen] = useState<boolean>(false);
  const [historyOpen, setHistoryOpen] = useState<boolean>(false);
  const [importOpen, setImportOpen] = useState<boolean>(false);
  const [isSavingSnapshot, setIsSavingSnapshot] = useState<boolean>(false);

  const titleRef = useRef<string>(initialDocument.title);
  const contentJsonRef = useRef<TipTapJSONContent>(initialDocument.content_json);
  const contentTextRef = useRef<string>(initialDocument.content_text);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasEditsSinceSnapshotRef = useRef<boolean>(false);
  const channelRef = useRef<ReturnType<
    ReturnType<typeof createClient>['channel']
  > | null>(null);

  const openCommentCount = useMemo(
    () => comments.filter((comment) => comment.status === 'open').length,
    [comments]
  );

  const presenceStatus: PresenceStatus =
    canEdit && editorMode === 'editing' ? 'editing' : 'viewing';
  const presenceStatusRef = useRef<PresenceStatus>(presenceStatus);

  const broadcastUpdate = useCallback(
    (nextTitle: string, nextContentJson: TipTapJSONContent) => {
      const channel = channelRef.current;
      if (!channel) return;

      const payload: DocBroadcastPayload = {
        senderId: currentUser.id,
        title: nextTitle,
        contentJson: nextContentJson,
        sentAt: new Date().toISOString(),
      };

      void channel.send({
        type: 'broadcast',
        event: 'doc-update',
        payload,
      });
    },
    [currentUser.id]
  );

  const flushSave = useCallback(async () => {
    if (!canEdit) return;
    setSaveStatus('saving');
    try {
      const result = await saveDocumentContent({
        documentId: initialDocument.id,
        title: titleRef.current.trim() || 'Untitled document',
        contentJson: toTipTapDocPayload(contentJsonRef.current),
        contentText: contentTextRef.current,
      });
      if (result.error) {
        setSaveStatus('error');
      } else {
        setSaveStatus('saved');
      }
    } catch {
      setSaveStatus('error');
    }
  }, [canEdit, initialDocument.id]);

  const scheduleAutoSave = useCallback(() => {
    if (!canEdit) return;
    setSaveStatus('saving');
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      void flushSave();
    }, AUTO_SAVE_DELAY_MS);
  }, [canEdit, flushSave]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  // Supabase Realtime: Presence + Broadcast
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel(`doc:${initialDocument.id}`, {
      config: {
        presence: {
          key: currentUser.id,
        },
      },
    });
    channelRef.current = channel;

    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState<PresenceState>();
      const byUser = new Map<string, PresenceState>();
      for (const entries of Object.values(state)) {
        for (const entry of entries) {
          if (entry && typeof entry.userId === 'string') {
            byUser.set(entry.userId, entry);
          }
        }
      }
      setCollaborators(Array.from(byUser.values()));
    });

    channel.on('broadcast', { event: 'doc-update' }, (message) => {
      const payload = message.payload as DocBroadcastPayload | undefined;
      if (!payload || payload.senderId === currentUser.id) {
        return;
      }
      if (
        typeof payload.title === 'string' &&
        payload.title !== titleRef.current
      ) {
        titleRef.current = payload.title;
        setTitle(payload.title);
      }
      if (payload.contentJson) {
        contentJsonRef.current = payload.contentJson;
        setExternalContent(payload.contentJson);
      }
    });

    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        const presencePayload: PresenceState = {
          userId: currentUser.id,
          email: currentUser.email,
          fullName: currentUser.full_name ?? '',
          avatarUrl: currentUser.avatar_url,
          role,
          status: presenceStatusRef.current,
          updatedAt: new Date().toISOString(),
        };
        void channel.track(presencePayload);
      }
    });

    return () => {
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [
    currentUser.avatar_url,
    currentUser.email,
    currentUser.full_name,
    currentUser.id,
    initialDocument.id,
    role,
  ]);

  useEffect(() => {
    presenceStatusRef.current = presenceStatus;
    const channel = channelRef.current;
    if (!channel) return;
    const presencePayload: PresenceState = {
      userId: currentUser.id,
      email: currentUser.email,
      fullName: currentUser.full_name ?? '',
      avatarUrl: currentUser.avatar_url,
      role,
      status: presenceStatus,
      updatedAt: new Date().toISOString(),
    };
    void channel.track(presencePayload);
  }, [
    currentUser.avatar_url,
    currentUser.email,
    currentUser.full_name,
    currentUser.id,
    presenceStatus,
    role,
  ]);

  // 10-minute active-editing auto-snapshot timer
  useEffect(() => {
    if (!canEdit) return;

    const interval = setInterval(() => {
      if (!hasEditsSinceSnapshotRef.current) {
        return;
      }
      hasEditsSinceSnapshotRef.current = false;
      void createVersionSnapshot({
        documentId: initialDocument.id,
        label: 'Auto-save',
        contentJson: toTipTapDocPayload(contentJsonRef.current),
      }).then((result) => {
        if (result.data) {
          const created = result.data;
          setVersions((prev) => [created, ...prev]);
        } else {
          hasEditsSinceSnapshotRef.current = true;
        }
      });
    }, AUTO_SNAPSHOT_INTERVAL_MS);

    return () => {
      clearInterval(interval);
    };
  }, [canEdit, initialDocument.id]);

  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle);
    titleRef.current = nextTitle;
    if (!canEdit) return;
    hasEditsSinceSnapshotRef.current = true;
    scheduleAutoSave();
    broadcastUpdate(nextTitle, contentJsonRef.current);
  };

  const handleEditorUpdate = useCallback(
    ({ contentJson, contentText }: TiptapEditorUpdatePayload) => {
      contentJsonRef.current = contentJson;
      contentTextRef.current = contentText;
      if (!canEdit) return;
      hasEditsSinceSnapshotRef.current = true;
      scheduleAutoSave();
      broadcastUpdate(titleRef.current, contentJson);
    },
    [broadcastUpdate, canEdit, scheduleAutoSave]
  );

  const handleSelectionQuote = useCallback((quote: string) => {
    setSelectedQuote(quote);
  }, []);

  const handleSaveSnapshot = useCallback(
    async (label?: string) => {
      if (!canEdit) return;
      setIsSavingSnapshot(true);
      try {
        const result = await createVersionSnapshot({
          documentId: initialDocument.id,
          label: label?.trim() || 'Manual snapshot',
          contentJson: toTipTapDocPayload(contentJsonRef.current),
        });
        if (result.data) {
          const created = result.data;
          setVersions((prev) => [created, ...prev]);
          hasEditsSinceSnapshotRef.current = false;
        }
      } finally {
        setIsSavingSnapshot(false);
      }
    },
    [canEdit, initialDocument.id]
  );

  const handleRestoredVersion = useCallback(
    (restoredJson: TipTapJSONContent) => {
      contentJsonRef.current = restoredJson;
      setExternalContent(restoredJson);
      hasEditsSinceSnapshotRef.current = false;
      setSaveStatus('saved');
      broadcastUpdate(titleRef.current, restoredJson);
    },
    [broadcastUpdate]
  );

  const handleApplySuggestion = useCallback(
    async (comment: DocumentComment) => {
      if (!editor || !canEdit || !comment.suggested_text) {
        return;
      }

      const range = comment.quote_text
        ? findQuoteRange(editor, comment.quote_text)
        : null;

      if (range) {
        editor
          .chain()
          .focus()
          .insertContentAt(range, comment.suggested_text)
          .run();
      } else {
        editor.chain().focus().insertContent(comment.suggested_text).run();
      }

      const updatedJson = editor.getJSON() as TipTapJSONContent;
      const updatedText = editor.getText();
      contentJsonRef.current = updatedJson;
      contentTextRef.current = updatedText;
      hasEditsSinceSnapshotRef.current = true;
      broadcastUpdate(titleRef.current, updatedJson);
      await flushSave();
    },
    [broadcastUpdate, canEdit, editor, flushSave]
  );

  const handleExportMarkdown = useCallback(() => {
    const markdown = tiptapJsonToMarkdown(contentJsonRef.current);
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement('a');
    anchor.href = url;
    anchor.download = `${sanitizeFilename(titleRef.current)}.md`;
    window.document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }, []);

  const handleExportPdf = useCallback(() => {
    window.print();
  }, []);

  const handleImportedFile = useCallback((result: ImportFileResult) => {
    setPendingInsertHtml(result.html);
  }, []);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Sticky Top Workspace Header */}
      <header className="no-print sticky top-0 z-30 border-b-2 border-[#0F172A] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link
              href="/dashboard"
              className="nb-btn inline-flex items-center gap-1.5 rounded-md bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-bold text-[#0F172A] hover:bg-[#E0F2FE]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Dashboard</span>
            </Link>

            {canEdit ? (
              <input
                type="text"
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                aria-label="Document title"
                placeholder="Untitled document"
                className="min-w-0 flex-1 rounded-md border-2 border-transparent bg-transparent px-2 py-1 text-base font-extrabold text-[#0F172A] transition-colors hover:border-[#CBD5E1] focus:border-[#0F172A] focus:bg-white focus:outline-none sm:text-lg"
              />
            ) : (
              <h1 className="min-w-0 flex-1 truncate px-2 text-base font-extrabold text-[#0F172A] sm:text-lg">
                {title || 'Untitled document'}
              </h1>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Save Status Pill */}
            <span
              role="status"
              aria-live="polite"
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md border-2 border-[#0F172A] px-2.5 py-1 text-xs font-bold shadow-[2px_2px_0px_#0F172A]',
                saveStatus === 'saved' && 'bg-[#E0F2FE] text-[#0F172A]',
                saveStatus === 'saving' && 'bg-[#FEF9C3] text-[#0F172A]',
                saveStatus === 'error' && 'bg-[#FEE2E2] text-[#991B1B]'
              )}
            >
              {saveStatus === 'saved' && (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Saved
                </>
              )}
              {saveStatus === 'saving' && (
                <>
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  Saving...
                </>
              )}
              {saveStatus === 'error' && (
                <>
                  <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
                  Offline/Error
                </>
              )}
            </span>

            <Badge variant={ROLE_BADGE_VARIANT[role]}>{ROLE_LABELS[role]}</Badge>

            <PresenceAvatars
              collaborators={collaborators}
              currentUserId={currentUser.id}
            />

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setCommentsOpen((prev) => !prev)}
            >
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              <span>Comments</span>
              {openCommentCount > 0 && (
                <span className="ml-0.5 rounded bg-[#38BDF8] px-1.5 py-0.2 text-[11px] font-extrabold text-[#0F172A]">
                  {openCommentCount}
                </span>
              )}
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setHistoryOpen((prev) => !prev)}
            >
              <History className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">History</span>
            </Button>

            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setShareOpen(true)}
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span>Share</span>
            </Button>
          </div>
        </div>

        {/* Formatting & Mode Toolbar */}
        <div className="mx-auto max-w-6xl border-t-2 border-[#0F172A] px-4 py-2 sm:px-6">
          <EditorToolbar
            editor={editor}
            role={role}
            editorMode={editorMode}
            onChangeMode={setEditorMode}
            onOpenImport={() => setImportOpen(true)}
            onSaveSnapshot={() => void handleSaveSnapshot()}
            onExportMarkdown={handleExportMarkdown}
            onExportPdf={handleExportPdf}
            isSavingSnapshot={isSavingSnapshot}
          />
        </div>
      </header>

      {/* Main Paper Canvas */}
      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="print-paper nb-card rounded-lg bg-white p-6 sm:p-10">
          <h1 className="mb-6 hidden text-3xl font-extrabold text-[#0F172A] print:block">
            {title || 'Untitled document'}
          </h1>
          <TiptapEditor
            initialContent={initialDocument.content_json}
            canEdit={canEdit}
            editorMode={editorMode}
            pendingInsertHtml={pendingInsertHtml}
            onInsertedHtml={() => setPendingInsertHtml(null)}
            externalContent={externalContent}
            onAppliedExternalContent={() => setExternalContent(null)}
            onUpdate={handleEditorUpdate}
            onSelectionQuote={handleSelectionQuote}
            onEditorReady={setEditor}
            className="min-h-[60vh] rounded-none border-0 p-0 shadow-none"
          />
        </div>
      </main>

      {/* Collaborator Share Modal */}
      <ShareModal
        open={shareOpen}
        onOpenChange={setShareOpen}
        documentId={initialDocument.id}
        shares={shares}
        canManage={canManageShares(role)}
        onSharesChange={setShares}
      />

      {/* Margin Comments & Suggestions Drawer */}
      <CommentsDrawer
        open={commentsOpen}
        onOpenChange={setCommentsOpen}
        documentId={initialDocument.id}
        comments={comments}
        role={role}
        selectedQuote={selectedQuote}
        suggestingMode={editorMode === 'suggesting'}
        onCommentsChange={setComments}
        onApplySuggestion={handleApplySuggestion}
      />

      {/* Version History Drawer */}
      <VersionHistoryDrawer
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        documentId={initialDocument.id}
        versions={versions}
        canRestore={canRestoreVersion(role)}
        onSaveSnapshot={handleSaveSnapshot}
        onRestored={handleRestoredVersion}
      />

      {/* Import File Modal (insert into active editor) */}
      <ImportFileModal
        open={importOpen}
        onOpenChange={setImportOpen}
        mode="insert"
        onImported={handleImportedFile}
      />
    </div>
  );
}
