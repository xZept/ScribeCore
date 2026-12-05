'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import type { CommentRecord } from '@/lib/types';
import {
  createCommentOrSuggestionSchema,
  resolveCommentSchema,
  reviewSuggestionSchema,
  type CreateCommentOrSuggestionInput,
  type ResolveCommentInput,
  type ReviewSuggestionInput,
} from '@/lib/validation/schemas';

const COMMENT_SELECT =
  'id, document_id, author_id, quote_text, body, is_suggestion, suggested_text, status, created_at, author:profiles(id, email, full_name, avatar_url)';

export async function createCommentOrSuggestion(
  input: CreateCommentOrSuggestionInput
): Promise<{ data?: CommentRecord; error?: string }> {
  const parsed = createCommentOrSuggestionSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }

  const { documentId, quoteText, body, isSuggestion, suggestedText } =
    parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: 'Unauthorized' };
  }

  const { data, error } = await supabase
    .from('document_comments')
    .insert({
      document_id: documentId,
      author_id: user.id,
      quote_text: quoteText ?? null,
      body,
      is_suggestion: isSuggestion,
      suggested_text: suggestedText ?? null,
      status: 'open',
    })
    .select(COMMENT_SELECT)
    .single();

  if (error || !data) {
    return { error: error?.message ?? 'Failed to create comment' };
  }

  revalidatePath(`/doc/${documentId}`);
  return { data: data as unknown as CommentRecord };
}

export async function resolveComment(
  input: ResolveCommentInput
): Promise<{ data?: CommentRecord; error?: string }> {
  const parsed = resolveCommentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }

  const { commentId, documentId, status } = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: 'Unauthorized' };
  }

  const { data, error } = await supabase
    .from('document_comments')
    .update({ status })
    .eq('id', commentId)
    .eq('document_id', documentId)
    .eq('is_suggestion', false)
    .select(COMMENT_SELECT)
    .single();

  if (error || !data) {
    return { error: error?.message ?? 'Failed to update comment' };
  }

  revalidatePath(`/doc/${documentId}`);
  return { data: data as unknown as CommentRecord };
}

export async function reviewSuggestion(
  input: ReviewSuggestionInput
): Promise<{ data?: CommentRecord; error?: string }> {
  const parsed = reviewSuggestionSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }

  const { commentId, documentId, decision } = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: 'Unauthorized' };
  }

  const { data, error } = await supabase
    .from('document_comments')
    .update({ status: decision })
    .eq('id', commentId)
    .eq('document_id', documentId)
    .eq('is_suggestion', true)
    .select(COMMENT_SELECT)
    .single();

  if (error || !data) {
    return { error: error?.message ?? 'Failed to review suggestion' };
  }

  revalidatePath(`/doc/${documentId}`);
  return { data: data as unknown as CommentRecord };
}
