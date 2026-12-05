'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import {
  createDocumentSchema,
  deleteDocumentSchema,
  renameDocumentSchema,
  saveDocumentContentSchema,
  type CreateDocumentInput,
  type DeleteDocumentInput,
  type RenameDocumentInput,
  type SaveDocumentContentInput,
} from '@/lib/validation/schemas';

const DEFAULT_CONTENT_JSON = {
  type: 'doc' as const,
  content: [{ type: 'paragraph' }],
};

export async function createDocument(
  input: CreateDocumentInput = {}
): Promise<{ data?: { id: string }; error?: string }> {
  const parsed = createDocumentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid document input' };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: 'Unauthorized' };
  }

  const { data, error } = await supabase
    .from('documents')
    .insert({
      owner_id: user.id,
      title: parsed.data.title ?? 'Untitled Document',
      content_json: parsed.data.contentJson ?? DEFAULT_CONTENT_JSON,
      content_text: parsed.data.contentText ?? '',
    })
    .select('id')
    .single();

  if (error || !data) {
    return { error: error?.message ?? 'Failed to create document' };
  }

  revalidatePath('/dashboard');
  return { data: { id: data.id } };
}

export async function renameDocument(
  input: RenameDocumentInput
): Promise<{ data?: { id: string; title: string }; error?: string }> {
  const parsed = renameDocumentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid rename input' };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: 'Unauthorized' };
  }

  const { data, error } = await supabase
    .from('documents')
    .update({ title: parsed.data.title })
    .eq('id', parsed.data.documentId)
    .select('id, title')
    .single();

  if (error || !data) {
    return { error: error?.message ?? 'Failed to rename document' };
  }

  revalidatePath('/dashboard');
  revalidatePath(`/doc/${parsed.data.documentId}`);
  return { data: { id: data.id, title: data.title } };
}

export async function saveDocumentContent(
  input: SaveDocumentContentInput
): Promise<{ data?: { updatedAt: string }; error?: string }> {
  const parsed = saveDocumentContentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid document content' };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: 'Unauthorized' };
  }

  const { data, error } = await supabase
    .from('documents')
    .update({
      title: parsed.data.title,
      content_json: parsed.data.contentJson,
      content_text: parsed.data.contentText,
    })
    .eq('id', parsed.data.documentId)
    .select('updated_at')
    .single();

  if (error || !data) {
    return { error: error?.message ?? 'Failed to save document' };
  }

  return { data: { updatedAt: data.updated_at } };
}

export async function deleteDocument(
  input: DeleteDocumentInput
): Promise<{ success: boolean; error?: string }> {
  const parsed = deleteDocumentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid document ID',
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { success: false, error: 'Unauthorized' };
  }

  const { data, error } = await supabase
    .from('documents')
    .delete()
    .eq('id', parsed.data.documentId)
    .select('id');

  if (error) {
    return { success: false, error: error.message };
  }

  if (!data || data.length === 0) {
    return {
      success: false,
      error: 'Document not found or permission denied',
    };
  }

  revalidatePath('/dashboard');
  return { success: true };
}
