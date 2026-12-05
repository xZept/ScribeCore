'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  FilePlus2,
  FileText,
  FileUp,
  FolderOpen,
  Loader2,
  LogOut,
  Users,
} from 'lucide-react';
import { createDocument } from '@/app/actions/documents';
import { DocumentCard } from '@/components/dashboard/DocumentCard';
import {
  ImportFileModal,
  type ImportFileResult,
} from '@/components/editor/ImportFileModal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { createClient } from '@/lib/supabase/client';
import type { DocumentWithOwner, ProfileSummary } from '@/lib/types';
import type { TipTapDocInput } from '@/lib/validation/schemas';

export interface DashboardClientProps {
  user: ProfileSummary;
  ownedDocuments: DocumentWithOwner[];
  sharedDocuments: DocumentWithOwner[];
}

type TipTapNode = Record<string, unknown>;

interface InlineMark {
  type: string;
}

function collectInlineNodes(
  node: Node,
  activeMarks: InlineMark[]
): TipTapNode[] {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? '';
    if (!text) {
      return [];
    }
    const textNode: TipTapNode = { type: 'text', text };
    if (activeMarks.length > 0) {
      textNode.marks = activeMarks.map((mark) => ({ type: mark.type }));
    }
    return [textNode];
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return [];
  }

  const element = node as HTMLElement;
  const tag = element.tagName.toLowerCase();

  if (tag === 'br') {
    return [{ type: 'hardBreak' }];
  }

  const nextMarks = [...activeMarks];
  if (tag === 'strong' || tag === 'b') {
    nextMarks.push({ type: 'bold' });
  } else if (tag === 'em' || tag === 'i') {
    nextMarks.push({ type: 'italic' });
  } else if (tag === 'u') {
    nextMarks.push({ type: 'underline' });
  } else if (tag === 's' || tag === 'del' || tag === 'strike') {
    nextMarks.push({ type: 'strike' });
  } else if (tag === 'code') {
    nextMarks.push({ type: 'code' });
  }

  const result: TipTapNode[] = [];
  for (const child of Array.from(element.childNodes)) {
    result.push(...collectInlineNodes(child, nextMarks));
  }
  return result;
}

function convertElementToBlocks(element: HTMLElement): TipTapNode[] {
  const tag = element.tagName.toLowerCase();

  if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4' || tag === 'h5' || tag === 'h6') {
    const level = Number(tag.slice(1));
    const content = collectInlineNodes(element, []);
    return [
      content.length > 0
        ? { type: 'heading', attrs: { level }, content }
        : { type: 'heading', attrs: { level } },
    ];
  }

  if (tag === 'p') {
    const content = collectInlineNodes(element, []);
    return [content.length > 0 ? { type: 'paragraph', content } : { type: 'paragraph' }];
  }

  if (tag === 'hr') {
    return [{ type: 'horizontalRule' }];
  }

  if (tag === 'pre') {
    const text = element.textContent ?? '';
    return [
      text
        ? { type: 'codeBlock', content: [{ type: 'text', text }] }
        : { type: 'codeBlock' },
    ];
  }

  if (tag === 'blockquote') {
    const innerBlocks: TipTapNode[] = [];
    for (const child of Array.from(element.children)) {
      if (child instanceof HTMLElement) {
        innerBlocks.push(...convertElementToBlocks(child));
      }
    }
    if (innerBlocks.length === 0) {
      const inline = collectInlineNodes(element, []);
      innerBlocks.push(
        inline.length > 0 ? { type: 'paragraph', content: inline } : { type: 'paragraph' }
      );
    }
    return [{ type: 'blockquote', content: innerBlocks }];
  }

  if (tag === 'ul' || tag === 'ol') {
    const listItems: TipTapNode[] = [];
    for (const child of Array.from(element.children)) {
      if (child instanceof HTMLElement && child.tagName.toLowerCase() === 'li') {
        const inline = collectInlineNodes(child, []);
        listItems.push({
          type: 'listItem',
          content: [
            inline.length > 0
              ? { type: 'paragraph', content: inline }
              : { type: 'paragraph' },
          ],
        });
      }
    }
    if (listItems.length === 0) {
      return [];
    }
    return [
      {
        type: tag === 'ul' ? 'bulletList' : 'orderedList',
        content: listItems,
      },
    ];
  }

  if (tag === 'div' || tag === 'section' || tag === 'article') {
    const blocks: TipTapNode[] = [];
    for (const child of Array.from(element.children)) {
      if (child instanceof HTMLElement) {
        blocks.push(...convertElementToBlocks(child));
      }
    }
    if (blocks.length > 0) {
      return blocks;
    }
  }

  const inline = collectInlineNodes(element, []);
  if (inline.length > 0) {
    return [{ type: 'paragraph', content: inline }];
  }
  return [];
}

function htmlToTipTapDoc(html: string, plainText: string): TipTapDocInput {
  const blocks: TipTapNode[] = [];

  if (typeof window !== 'undefined' && html.trim().length > 0) {
    const parser = new window.DOMParser();
    const parsed = parser.parseFromString(html, 'text/html');
    for (const child of Array.from(parsed.body.childNodes)) {
      if (child instanceof HTMLElement) {
        blocks.push(...convertElementToBlocks(child));
      } else if (child.nodeType === Node.TEXT_NODE) {
        const text = (child.textContent ?? '').trim();
        if (text) {
          blocks.push({
            type: 'paragraph',
            content: [{ type: 'text', text }],
          });
        }
      }
    }
  }

  if (blocks.length === 0) {
    const paragraphs = plainText
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0);

    if (paragraphs.length > 0) {
      for (const paragraph of paragraphs) {
        blocks.push({
          type: 'paragraph',
          content: [{ type: 'text', text: paragraph }],
        });
      }
    } else {
      blocks.push({ type: 'paragraph' });
    }
  }

  return {
    type: 'doc',
    content: blocks,
  };
}

function getInitials(user: ProfileSummary): string {
  const source = user.full_name?.trim() || user.email.trim();
  return source.slice(0, 2).toUpperCase();
}

export function DashboardClient({
  user,
  ownedDocuments: initialOwned,
  sharedDocuments: initialShared,
}: DashboardClientProps) {
  const router = useRouter();
  const [ownedDocs, setOwnedDocs] =
    React.useState<DocumentWithOwner[]>(initialOwned);
  const [sharedDocs, setSharedDocs] =
    React.useState<DocumentWithOwner[]>(initialShared);
  const [isCreatingBlank, setIsCreatingBlank] = React.useState(false);
  const [isSigningOut, setIsSigningOut] = React.useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);

  async function handleSignOut(): Promise<void> {
    setIsSigningOut(true);
    setActionError(null);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push('/login');
      router.refresh();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to sign out.'
      );
      setIsSigningOut(false);
    }
  }

  async function handleCreateBlankDoc(): Promise<void> {
    if (isCreatingBlank) {
      return;
    }
    setIsCreatingBlank(true);
    setActionError(null);

    const result = await createDocument({ title: 'Untitled Document' });
    if (result.error || !result.data) {
      setActionError(result.error ?? 'Failed to create document.');
      setIsCreatingBlank(false);
      return;
    }

    router.push(`/doc/${result.data.id}`);
  }

  async function handleImported(result: ImportFileResult): Promise<void> {
    setActionError(null);
    const contentJson = htmlToTipTapDoc(result.html, result.plainText);

    const created = await createDocument({
      title: result.title,
      contentJson,
      contentText: result.plainText,
    });

    if (created.error || !created.data) {
      setActionError(created.error ?? 'Failed to create imported document.');
      return;
    }

    router.push(`/doc/${created.data.id}`);
  }

  function handleOwnedRenamed(documentId: string, newTitle: string): void {
    setOwnedDocs((prev) =>
      prev.map((doc) =>
        doc.id === documentId ? { ...doc, title: newTitle } : doc
      )
    );
  }

  function handleOwnedRemoved(documentId: string): void {
    setOwnedDocs((prev) => prev.filter((doc) => doc.id !== documentId));
  }

  function handleSharedRenamed(documentId: string, newTitle: string): void {
    setSharedDocs((prev) =>
      prev.map((doc) =>
        doc.id === documentId ? { ...doc, title: newTitle } : doc
      )
    );
  }

  function handleSharedRemoved(documentId: string): void {
    setSharedDocs((prev) => prev.filter((doc) => doc.id !== documentId));
  }

  return (
    <div className="min-h-screen bg-[#E0F2FE] text-[#0F172A]">
      <header className="border-b-2 border-[#0F172A] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md border-2 border-[#0F172A] bg-[#38BDF8] shadow-[2px_2px_0px_#0F172A]">
              <FileText
                className="h-5 w-5 text-[#0F172A]"
                strokeWidth={2.5}
                aria-hidden="true"
              />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-[#0F172A]">
                ScribeCore
              </h1>
              <p className="text-xs font-semibold text-[#334155]">
                Document Workspace
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2.5 rounded-md border-2 border-[#0F172A] bg-[#F8FAFC] px-3 py-1.5 shadow-[2px_2px_0px_#0F172A]">
              {user.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.avatar_url}
                  alt={user.full_name ?? user.email}
                  className="h-7 w-7 rounded-full border-2 border-[#0F172A] object-cover"
                />
              ) : (
                <div className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#0F172A] bg-[#38BDF8] text-xs font-extrabold text-[#0F172A]">
                  {getInitials(user)}
                </div>
              )}
              <div className="hidden sm:block">
                {user.full_name && (
                  <p className="text-xs font-bold leading-tight text-[#0F172A]">
                    {user.full_name}
                  </p>
                )}
                <p className="text-xs font-medium text-[#334155]">
                  {user.email}
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void handleSignOut()}
              disabled={isSigningOut}
            >
              {isSigningOut ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-col justify-between gap-4 rounded-md border-2 border-[#0F172A] bg-white p-5 shadow-[4px_4px_0px_#0F172A] sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#0F172A]">
              Your Documents
            </h2>
            <p className="mt-1 text-sm font-medium text-[#334155]">
              Create a blank document, import an existing file, or pick up
              where you left off.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="primary"
              onClick={() => void handleCreateBlankDoc()}
              disabled={isCreatingBlank}
            >
              {isCreatingBlank ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Creating...</span>
                </>
              ) : (
                <>
                  <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                  <span>Create Blank Doc</span>
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setActionError(null);
                setIsImportModalOpen(true);
              }}
              disabled={isCreatingBlank}
            >
              <FileUp className="h-4 w-4" aria-hidden="true" />
              <span>Import Document</span>
            </Button>
          </div>
        </div>

        {actionError && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-2.5 rounded-md border-2 border-[#0F172A] bg-[#FEE2E2] p-3.5 text-sm font-semibold text-[#991B1B] shadow-[3px_3px_0px_#0F172A]"
          >
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]"
              aria-hidden="true"
            />
            <span>{actionError}</span>
          </div>
        )}

        <Tabs defaultValue="owned">
          <TabsList>
            <TabsTrigger value="owned" className="gap-2">
              <FolderOpen className="h-4 w-4" aria-hidden="true" />
              <span>Owned by Me</span>
              <Badge variant="outline" className="ml-1 px-1.5 py-0 text-[11px]">
                {ownedDocs.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="shared" className="gap-2">
              <Users className="h-4 w-4" aria-hidden="true" />
              <span>Shared with Me</span>
              <Badge variant="outline" className="ml-1 px-1.5 py-0 text-[11px]">
                {sharedDocs.length}
              </Badge>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="owned" className="mt-5">
            {ownedDocs.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-md border-2 border-dashed border-[#0F172A] bg-white px-6 py-14 text-center shadow-[4px_4px_0px_#0F172A]">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-md border-2 border-[#0F172A] bg-[#38BDF8] shadow-[2px_2px_0px_#0F172A]">
                  <FileText
                    className="h-6 w-6 text-[#0F172A]"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="text-lg font-extrabold text-[#0F172A]">
                  No documents yet
                </h3>
                <p className="mt-1 max-w-md text-sm font-medium text-[#334155]">
                  Create a blank document or import a .txt, .md, or .docx file
                  to get started.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <Button
                    type="button"
                    variant="primary"
                    onClick={() => void handleCreateBlankDoc()}
                    disabled={isCreatingBlank}
                  >
                    <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                    <span>Create Blank Doc</span>
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setIsImportModalOpen(true)}
                  >
                    <FileUp className="h-4 w-4" aria-hidden="true" />
                    <span>Import Document</span>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {ownedDocs.map((doc) => (
                  <DocumentCard
                    key={doc.id}
                    doc={doc}
                    role="owner"
                    onRenamed={handleOwnedRenamed}
                    onRemoved={handleOwnedRemoved}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="shared" className="mt-5">
            {sharedDocs.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-md border-2 border-dashed border-[#0F172A] bg-white px-6 py-14 text-center shadow-[4px_4px_0px_#0F172A]">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-md border-2 border-[#0F172A] bg-[#E0F2FE] shadow-[2px_2px_0px_#0F172A]">
                  <Users
                    className="h-6 w-6 text-[#0F172A]"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="text-lg font-extrabold text-[#0F172A]">
                  No shared documents
                </h3>
                <p className="mt-1 max-w-md text-sm font-medium text-[#334155]">
                  Documents that collaborators share with your email will appear
                  here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {sharedDocs.map((doc) => (
                  <DocumentCard
                    key={doc.id}
                    doc={doc}
                    role={doc.role ?? 'viewer'}
                    onRenamed={handleSharedRenamed}
                    onRemoved={handleSharedRemoved}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>

      <ImportFileModal
        open={isImportModalOpen}
        onOpenChange={setIsImportModalOpen}
        mode="create"
        onImported={handleImported}
      />
    </div>
  );
}
