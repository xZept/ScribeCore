'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import type { TipTapJSONContent, VersionRecord } from '@/lib/types';
import {
  createVersionSnapshotSchema,
  restoreVersionSnapshotSchema,
  type CreateVersionSnapshotInput,
  type RestoreVersionSnapshotInput,
} from '@/lib/validation/schemas';

const VERSION_SELECT =
  'id, document_id, created_by, label, content_json, created_at, creator:profiles(id, email, full_name, avatar_url)';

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

export async function createVersionSnapshot(
  input: CreateVersionSnapshotInput
): Promise<{ data?: VersionRecord; error?: string }> {
  const parsed = createVersionSnapshotSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }

  const { documentId, label, contentJson } = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: 'Unauthorized' };
  }

  const resolvedLabel =
    label && label.length > 0 ? label : 'Manual snapshot';

  const { data, error } = await supabase
    .from('document_versions')
    .insert({
      document_id: documentId,
      created_by: user.id,
      label: resolvedLabel,
      content_json: contentJson,
    })
    .select(VERSION_SELECT)
    .single();

  if (error || !data) {
    return { error: error?.message ?? 'Failed to create version snapshot' };
  }

  revalidatePath(`/doc/${documentId}`);
  return { data: data as unknown as VersionRecord };
}

export async function restoreVersionSnapshot(
  input: RestoreVersionSnapshotInput
): Promise<{ data?: { contentJson: TipTapJSONContent }; error?: string }> {
  const parsed = restoreVersionSnapshotSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }

  const { documentId, versionId } = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: 'Unauthorized' };
  }

  const { data: currentDoc, error: docError } = await supabase
    .from('documents')
    .select('content_json')
    .eq('id', documentId)
    .single();

  if (docError || !currentDoc) {
    return { error: docError?.message ?? 'Document not found' };
  }

  const { data: targetVersion, error: versionError } = await supabase
    .from('document_versions')
    .select('content_json')
    .eq('id', versionId)
    .eq('document_id', documentId)
    .single();

  if (versionError || !targetVersion) {
    return { error: versionError?.message ?? 'Version snapshot not found' };
  }

  const { error: backupError } = await supabase
    .from('document_versions')
    .insert({
      document_id: documentId,
      created_by: user.id,
      label: 'Pre-restore backup',
      content_json: currentDoc.content_json,
    });

  if (backupError) {
    return { error: backupError.message };
  }

  const restoredContent = targetVersion.content_json as TipTapJSONContent;
  const contentText = extractPlainText(restoredContent);

  const { error: updateError } = await supabase
    .from('documents')
    .update({
      content_json: restoredContent,
      content_text: contentText,
    })
    .eq('id', documentId);

  if (updateError) {
    return { error: updateError.message };
  }

  revalidatePath(`/doc/${documentId}`);
  return { data: { contentJson: restoredContent } };
}
