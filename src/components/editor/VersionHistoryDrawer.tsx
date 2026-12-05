'use client';

import * as React from 'react';
import { History, RotateCcw, Save } from 'lucide-react';
import { restoreVersionSnapshot } from '@/app/actions/versions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import type { DocumentVersion, TipTapJSONContent } from '@/lib/types';

export interface VersionHistoryDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentId: string;
  versions: DocumentVersion[];
  canRestore: boolean;
  onSaveSnapshot: (label?: string) => Promise<void>;
  onRestored: (contentJson: TipTapJSONContent) => void;
}

function extractPlainText(node: TipTapJSONContent | null | undefined): string {
  if (!node) return '';
  if (typeof node.text === 'string') return node.text;
  if (node.type === 'hardBreak') return '\n';
  if (!Array.isArray(node.content) || node.content.length === 0) return '';

  const isInlineContainer =
    node.type === 'paragraph' ||
    node.type === 'heading' ||
    node.type === 'codeBlock';

  const parts = node.content.map((child) => extractPlainText(child));
  return isInlineContainer
    ? parts.join('')
    : parts.filter(Boolean).join('\n');
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function getCreatorDisplay(version: DocumentVersion): string {
  const name = version.creator?.full_name?.trim();
  if (name) return name;
  const email = version.creator?.email?.trim();
  if (email) return email;
  return 'Unknown collaborator';
}

export function VersionHistoryDrawer({
  open,
  onOpenChange,
  documentId,
  versions,
  canRestore,
  onSaveSnapshot,
  onRestored,
}: VersionHistoryDrawerProps) {
  const [label, setLabel] = React.useState('');
  const [isSaving, setIsSaving] = React.useState(false);
  const [restoringId, setRestoringId] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const sortedVersions = React.useMemo(() => {
    return [...versions].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [versions]);

  async function handleSaveSnapshot(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canRestore || isSaving) return;

    setIsSaving(true);
    setErrorMessage(null);

    try {
      const trimmedLabel = label.trim();
      await onSaveSnapshot(trimmedLabel.length > 0 ? trimmedLabel : undefined);
      setLabel('');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to save version snapshot.'
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleRestore(version: DocumentVersion) {
    if (!canRestore || restoringId) return;

    setRestoringId(version.id);
    setErrorMessage(null);

    try {
      const result = await restoreVersionSnapshot({
        documentId,
        versionId: version.id,
      });

      if (result.error || !result.data) {
        setErrorMessage(result.error ?? 'Failed to restore version.');
        return;
      }

      onRestored(result.data.contentJson);
    } finally {
      setRestoringId(null);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex flex-col gap-4 overflow-hidden">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <History className="h-5 w-5" aria-hidden="true" />
            <span>Version History</span>
          </SheetTitle>
          <SheetDescription>
            Review saved snapshots and restore earlier document revisions.
          </SheetDescription>
        </SheetHeader>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-md border-2 border-[#0F172A] bg-[#FEE2E2] px-3 py-2 text-xs font-semibold text-[#991B1B]"
          >
            {errorMessage}
          </div>
        )}

        {canRestore && (
          <form
            onSubmit={handleSaveSnapshot}
            className="flex flex-col gap-2 rounded-md border-2 border-[#0F172A] bg-[#F8FAFC] p-3 shadow-[2px_2px_0px_#0F172A]"
          >
            <label
              htmlFor="snapshot-label-input"
              className="text-xs font-bold text-[#0F172A]"
            >
              Snapshot label (optional)
            </label>
            <Input
              id="snapshot-label-input"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Before final review"
              maxLength={120}
              disabled={isSaving}
            />
            <Button type="submit" size="sm" disabled={isSaving}>
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isSaving ? 'Saving Snapshot...' : 'Save Version Snapshot'}
              </span>
            </Button>
          </form>
        )}

        <div className="flex-1 space-y-3 overflow-y-auto pr-1">
          {sortedVersions.length === 0 ? (
            <div className="rounded-md border-2 border-dashed border-[#CBD5E1] p-6 text-center text-sm text-[#64748B]">
              No version snapshots saved yet.
            </div>
          ) : (
            sortedVersions.map((version) => {
              const preview = extractPlainText(version.content_json).trim();
              const isRestoring = restoringId === version.id;

              return (
                <article
                  key={version.id}
                  className="flex flex-col gap-2 rounded-md border-2 border-[#0F172A] bg-white p-3 shadow-[2px_2px_0px_#0F172A]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Badge variant="sky" className="max-w-full truncate">
                        {version.label || 'Manual snapshot'}
                      </Badge>
                      <p className="mt-1.5 text-xs font-semibold text-[#0F172A]">
                        {getCreatorDisplay(version)}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {formatTimestamp(version.created_at)}
                      </p>
                    </div>
                  </div>

                  <p className="line-clamp-3 rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-2 text-xs text-[#334155]">
                    {preview || 'Empty document'}
                  </p>

                  {canRestore && (
                    <div className="flex justify-end pt-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={Boolean(restoringId)}
                        onClick={() => handleRestore(version)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {isRestoring ? 'Restoring...' : 'Restore this version'}
                        </span>
                      </Button>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
