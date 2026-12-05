'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Check,
  Clock,
  ExternalLink,
  Loader2,
  LogOut,
  Pencil,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { deleteDocument, renameDocument } from '@/app/actions/documents';
import { leaveSharedDocument } from '@/app/actions/shares';
import { Badge, type BadgeVariant } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { DocRole, DocumentWithOwner } from '@/lib/types';

export interface DocumentCardProps {
  doc: DocumentWithOwner;
  role: DocRole;
  onRenamed?: (documentId: string, newTitle: string) => void;
  onRemoved?: (documentId: string) => void;
}

const ROLE_LABELS: Record<DocRole, string> = {
  owner: 'Owner',
  editor: 'Editor',
  commenter: 'Commenter',
  viewer: 'Viewer',
};

const ROLE_BADGE_VARIANTS: Record<DocRole, BadgeVariant> = {
  owner: 'sky',
  editor: 'success',
  commenter: 'warning',
  viewer: 'default',
};

function formatUpdatedAt(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return 'Unknown';
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function getSnippet(contentText: string): string {
  const normalized = contentText.replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return 'Empty document — click Open to start writing.';
  }
  if (normalized.length <= 140) {
    return normalized;
  }
  return `${normalized.slice(0, 137)}...`;
}

export function DocumentCard({
  doc,
  role,
  onRenamed,
  onRemoved,
}: DocumentCardProps) {
  const canRename = role === 'owner' || role === 'editor';
  const isOwner = role === 'owner';

  const [isEditingTitle, setIsEditingTitle] = React.useState(false);
  const [titleDraft, setTitleDraft] = React.useState(doc.title);
  const [isSavingTitle, setIsSavingTitle] = React.useState(false);

  const [confirmingAction, setConfirmingAction] = React.useState<
    'delete' | 'leave' | null
  >(null);
  const [isRemoving, setIsRemoving] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  async function handleSaveTitle(): Promise<void> {
    const trimmed = titleDraft.trim();
    if (!trimmed) {
      setErrorMessage('Title cannot be empty.');
      return;
    }
    if (trimmed === doc.title) {
      setIsEditingTitle(false);
      setErrorMessage(null);
      return;
    }

    setIsSavingTitle(true);
    setErrorMessage(null);

    const result = await renameDocument({
      documentId: doc.id,
      title: trimmed,
    });

    setIsSavingTitle(false);

    if (result.error || !result.data) {
      setErrorMessage(result.error ?? 'Failed to rename document.');
      return;
    }

    setIsEditingTitle(false);
    onRenamed?.(doc.id, result.data.title);
  }

  function handleCancelRename(): void {
    setTitleDraft(doc.title);
    setIsEditingTitle(false);
    setErrorMessage(null);
  }

  async function handleConfirmRemove(): Promise<void> {
    if (isRemoving) {
      return;
    }

    setIsRemoving(true);
    setErrorMessage(null);

    const result = isOwner
      ? await deleteDocument({ documentId: doc.id })
      : await leaveSharedDocument({ documentId: doc.id });

    setIsRemoving(false);

    if (!result.success) {
      setErrorMessage(
        result.error ??
          (isOwner ? 'Failed to delete document.' : 'Failed to leave document.')
      );
      setConfirmingAction(null);
      return;
    }

    setConfirmingAction(null);
    onRemoved?.(doc.id);
  }

  const ownerEmail = doc.owner?.email ?? null;

  return (
    <Card className="flex h-full flex-col justify-between border-2 border-[#0F172A] bg-white shadow-[4px_4px_0px_#0F172A] transition-transform duration-100 hover:-translate-x-[1px] hover:-translate-y-[1px]">
      <div>
        <CardHeader className="space-y-3 pb-3">
          <div className="flex items-start justify-between gap-2">
            <Badge variant={ROLE_BADGE_VARIANTS[role]}>
              {ROLE_LABELS[role]}
            </Badge>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B]">
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{formatUpdatedAt(doc.updated_at)}</span>
            </span>
          </div>

          {isEditingTitle ? (
            <div className="flex items-center gap-1.5">
              <Input
                value={titleDraft}
                onChange={(event) => setTitleDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    void handleSaveTitle();
                  } else if (event.key === 'Escape') {
                    event.preventDefault();
                    handleCancelRename();
                  }
                }}
                maxLength={200}
                disabled={isSavingTitle}
                aria-label="Document title"
                className="h-9 text-sm font-bold"
                autoFocus
              />
              <Button
                type="button"
                variant="primary"
                size="icon"
                className="h-9 w-9 shrink-0"
                onClick={() => void handleSaveTitle()}
                disabled={isSavingTitle}
                aria-label="Save title"
              >
                {isSavingTitle ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-4 w-4" aria-hidden="true" />
                )}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="icon"
                className="h-9 w-9 shrink-0"
                onClick={handleCancelRename}
                disabled={isSavingTitle}
                aria-label="Cancel rename"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          ) : (
            <div className="flex items-start justify-between gap-2">
              <Link
                href={`/doc/${doc.id}`}
                className="line-clamp-2 text-lg font-extrabold leading-snug tracking-tight text-[#0F172A] hover:text-[#0284C7] hover:underline"
              >
                {doc.title}
              </Link>
              {canRename && (
                <button
                  type="button"
                  onClick={() => {
                    setTitleDraft(doc.title);
                    setIsEditingTitle(true);
                    setErrorMessage(null);
                  }}
                  aria-label={`Rename ${doc.title}`}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border-2 border-transparent text-[#334155] hover:border-[#0F172A] hover:bg-[#E0F2FE] hover:text-[#0F172A] cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {!isOwner && ownerEmail && (
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#334155]">
              <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Owner: {ownerEmail}</span>
            </p>
          )}
        </CardHeader>

        <CardContent className="pb-4">
          <p className="line-clamp-3 text-sm leading-relaxed text-[#334155]">
            {getSnippet(doc.content_text)}
          </p>

          {errorMessage && (
            <p
              role="alert"
              className="mt-3 rounded border-2 border-[#0F172A] bg-[#FEE2E2] px-2.5 py-1.5 text-xs font-semibold text-[#991B1B]"
            >
              {errorMessage}
            </p>
          )}
        </CardContent>
      </div>

      <CardFooter className="flex items-center justify-between gap-2 border-t-2 border-[#0F172A] bg-[#F8FAFC] px-5 py-3">
        {confirmingAction ? (
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#991B1B]">
              {confirmingAction === 'delete'
                ? 'Delete permanently?'
                : 'Leave shared doc?'}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => void handleConfirmRemove()}
                disabled={isRemoving}
              >
                {isRemoving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : confirmingAction === 'delete' ? (
                  'Delete'
                ) : (
                  'Leave'
                )}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setConfirmingAction(null)}
                disabled={isRemoving}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <>
            <Link
              href={`/doc/${doc.id}`}
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border-2 border-[#0F172A] bg-[#38BDF8] px-3 text-xs font-semibold text-[#0F172A] shadow-[3px_3px_0px_#0F172A] transition-all duration-100 hover:-translate-x-[1px] hover:-translate-y-[1px] hover:bg-[#0284C7] hover:text-white hover:shadow-[4px_4px_0px_#0F172A]"
            >
              <span>Open</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>

            {isOwner ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setConfirmingAction('delete');
                  setErrorMessage(null);
                }}
                className="hover:bg-[#FEE2E2] hover:text-[#991B1B]"
                aria-label={`Delete ${doc.title}`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete</span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setConfirmingAction('leave');
                  setErrorMessage(null);
                }}
                className="hover:bg-[#FEE2E2] hover:text-[#991B1B]"
                aria-label={`Leave ${doc.title}`}
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Leave</span>
              </Button>
            )}
          </>
        )}
      </CardFooter>
    </Card>
  );
}
