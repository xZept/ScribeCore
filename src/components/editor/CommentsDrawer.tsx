'use client';

import * as React from 'react';
import { Check, MessageSquare, RotateCcw, Sparkles, X } from 'lucide-react';
import {
  createCommentOrSuggestion,
  resolveComment,
  reviewSuggestion,
} from '@/app/actions/comments';
import { Badge, type BadgeVariant } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  canComment,
  canReviewSuggestion,
  canSuggest,
} from '@/lib/permissions';
import type { CommentStatus, DocRole, DocumentComment } from '@/lib/types';

export interface CommentsDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentId: string;
  comments: DocumentComment[];
  role: DocRole;
  selectedQuote: string;
  suggestingMode: boolean;
  onCommentsChange: (comments: DocumentComment[]) => void;
  onApplySuggestion: (comment: DocumentComment) => Promise<void> | void;
}

const STATUS_BADGE_VARIANT: Record<CommentStatus, BadgeVariant> = {
  open: 'sky',
  resolved: 'default',
  accepted: 'success',
  rejected: 'danger',
};

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function getAuthorDisplay(comment: DocumentComment): string {
  const name = comment.author?.full_name?.trim();
  if (name) return name;
  const email = comment.author?.email?.trim();
  if (email) return email;
  return 'Unknown collaborator';
}

export function CommentsDrawer({
  open,
  onOpenChange,
  documentId,
  comments,
  role,
  selectedQuote,
  suggestingMode,
  onCommentsChange,
  onApplySuggestion,
}: CommentsDrawerProps) {
  const [body, setBody] = React.useState('');
  const [suggestedText, setSuggestedText] = React.useState('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [pendingId, setPendingId] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const userCanComment = canComment(role);
  const isProposalMode = suggestingMode && canSuggest(role);
  const userCanReview = canReviewSuggestion(role);
  const trimmedQuote = selectedQuote.trim();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userCanComment || isSubmitting) return;

    const trimmedBody = body.trim();
    if (!trimmedBody) {
      setErrorMessage('Please enter a comment before posting.');
      return;
    }

    const trimmedSuggested = suggestedText.trim();
    if (isProposalMode && !trimmedSuggested) {
      setErrorMessage('Please enter the suggested replacement text.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const result = await createCommentOrSuggestion({
        documentId,
        quoteText: trimmedQuote ? trimmedQuote.slice(0, 1000) : undefined,
        body: trimmedBody,
        isSuggestion: isProposalMode,
        suggestedText: isProposalMode ? trimmedSuggested : undefined,
      });

      if (result.error || !result.data) {
        setErrorMessage(result.error ?? 'Failed to post comment.');
        return;
      }

      onCommentsChange([result.data, ...comments]);
      setBody('');
      setSuggestedText('');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResolveToggle(comment: DocumentComment) {
    if (!userCanComment || comment.is_suggestion || pendingId) return;

    const nextStatus = comment.status === 'resolved' ? 'open' : 'resolved';
    setPendingId(comment.id);
    setErrorMessage(null);

    try {
      const result = await resolveComment({
        commentId: comment.id,
        documentId,
        status: nextStatus,
      });

      if (result.error || !result.data) {
        setErrorMessage(result.error ?? 'Failed to update comment status.');
        return;
      }

      const updated = result.data;
      onCommentsChange(
        comments.map((item) => (item.id === comment.id ? updated : item))
      );
    } finally {
      setPendingId(null);
    }
  }

  async function handleReviewSuggestion(
    comment: DocumentComment,
    decision: 'accepted' | 'rejected'
  ) {
    if (
      !userCanReview ||
      !comment.is_suggestion ||
      comment.status !== 'open' ||
      pendingId
    ) {
      return;
    }

    setPendingId(comment.id);
    setErrorMessage(null);

    try {
      const result = await reviewSuggestion({
        commentId: comment.id,
        documentId,
        decision,
      });

      if (result.error || !result.data) {
        setErrorMessage(result.error ?? 'Failed to review suggestion.');
        return;
      }

      const updated = result.data;
      if (decision === 'accepted') {
        await onApplySuggestion(updated);
      }

      onCommentsChange(
        comments.map((item) => (item.id === comment.id ? updated : item))
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to apply suggestion.'
      );
    } finally {
      setPendingId(null);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex flex-col gap-4 overflow-hidden">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5" aria-hidden="true" />
            <span>Comments &amp; Suggestions</span>
          </SheetTitle>
          <SheetDescription>
            {isProposalMode
              ? 'Suggesting mode is active. Propose edits for an editor to review.'
              : 'Discuss specific passages or review suggested edits.'}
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

        {userCanComment && (
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-2.5 rounded-md border-2 border-[#0F172A] bg-[#F8FAFC] p-3 shadow-[2px_2px_0px_#0F172A]"
          >
            {trimmedQuote && (
              <div className="rounded border-l-4 border-[#38BDF8] bg-white px-2.5 py-1.5 text-xs text-[#334155]">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#0284C7]">
                  Selected text
                </span>
                <p className="mt-0.5 line-clamp-3 italic">
                  &ldquo;{trimmedQuote}&rdquo;
                </p>
              </div>
            )}

            {isProposalMode && (
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="suggested-text-input"
                  className="flex items-center gap-1 text-xs font-bold text-[#0F172A]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#0284C7]" aria-hidden="true" />
                  <span>Suggested replacement</span>
                </label>
                <Input
                  id="suggested-text-input"
                  value={suggestedText}
                  onChange={(e) => setSuggestedText(e.target.value)}
                  placeholder="Enter proposed replacement text..."
                  maxLength={10000}
                  disabled={isSubmitting}
                />
              </div>
            )}

            <div className="flex flex-col gap-1">
              <label
                htmlFor="comment-body-input"
                className="text-xs font-bold text-[#0F172A]"
              >
                {isProposalMode ? 'Suggestion rationale' : 'Add a comment'}
              </label>
              <Input
                id="comment-body-input"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={
                  isProposalMode
                    ? 'Explain why this change helps...'
                    : 'Write a comment...'
                }
                maxLength={5000}
                disabled={isSubmitting}
              />
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                disabled={
                  isSubmitting ||
                  !body.trim() ||
                  (isProposalMode && !suggestedText.trim())
                }
              >
                {isSubmitting
                  ? 'Posting...'
                  : isProposalMode
                    ? 'Propose Edit'
                    : 'Post Comment'}
              </Button>
            </div>
          </form>
        )}

        <div className="flex-1 space-y-3 overflow-y-auto pr-1">
          {comments.length === 0 ? (
            <div className="rounded-md border-2 border-dashed border-[#CBD5E1] p-6 text-center text-sm text-[#64748B]">
              No comments or suggestions yet.
            </div>
          ) : (
            comments.map((comment) => {
              const isPending = pendingId === comment.id;
              return (
                <article
                  key={comment.id}
                  className="flex flex-col gap-2 rounded-md border-2 border-[#0F172A] bg-white p-3 shadow-[2px_2px_0px_#0F172A]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#0F172A]">
                        {getAuthorDisplay(comment)}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {formatTimestamp(comment.created_at)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {comment.is_suggestion && (
                        <Badge variant="warning">Suggestion</Badge>
                      )}
                      <Badge variant={STATUS_BADGE_VARIANT[comment.status]}>
                        {comment.status}
                      </Badge>
                    </div>
                  </div>

                  {comment.quote_text && (
                    <blockquote className="rounded border-l-4 border-[#38BDF8] bg-[#F8FAFC] px-2.5 py-1.5 text-xs italic text-[#334155]">
                      &ldquo;{comment.quote_text}&rdquo;
                    </blockquote>
                  )}

                  {comment.is_suggestion && comment.suggested_text !== null && (
                    <div className="rounded-md border-2 border-[#16A34A] bg-[#DCFCE7] px-2.5 py-2 text-xs text-[#14532D]">
                      <span className="block text-[10px] font-extrabold uppercase tracking-wider text-[#15803D]">
                        Proposed text
                      </span>
                      <p className="mt-0.5 whitespace-pre-wrap font-medium">
                        + {comment.suggested_text}
                      </p>
                    </div>
                  )}

                  <p className="whitespace-pre-wrap text-sm text-[#0F172A]">
                    {comment.body}
                  </p>

                  {!comment.is_suggestion && userCanComment && (
                    <div className="flex justify-end pt-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleResolveToggle(comment)}
                      >
                        {comment.status === 'resolved' ? (
                          <>
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isPending ? 'Updating...' : 'Reopen'}</span>
                          </>
                        ) : (
                          <>
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isPending ? 'Updating...' : 'Resolve'}</span>
                          </>
                        )}
                      </Button>
                    </div>
                  )}

                  {comment.is_suggestion &&
                    comment.status === 'open' &&
                    userCanReview && (
                      <div className="flex justify-end gap-2 pt-1">
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={isPending}
                          onClick={() =>
                            handleReviewSuggestion(comment, 'rejected')
                          }
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Reject</span>
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={isPending}
                          onClick={() =>
                            handleReviewSuggestion(comment, 'accepted')
                          }
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isPending ? 'Applying...' : 'Accept'}</span>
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
