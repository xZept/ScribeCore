'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import type { ProfileSummary, ShareRecord } from '@/lib/types';
import {
  inviteCollaboratorSchema,
  leaveSharedDocumentSchema,
  revokeCollaboratorSchema,
  updateCollaboratorRoleSchema,
  type InviteCollaboratorInput,
  type LeaveSharedDocumentInput,
  type RevokeCollaboratorInput,
  type UpdateCollaboratorRoleInput,
} from '@/lib/validation/schemas';

const SHARE_SELECT_COLUMNS =
  'id, document_id, user_id, invited_email, role, created_at, profile:profiles(id, email, full_name, avatar_url)';

function normalizeShareRow(row: {
  id: string;
  document_id: string;
  user_id: string | null;
  invited_email: string;
  role: ShareRecord['role'];
  created_at: string;
  profile: ProfileSummary | ProfileSummary[] | null;
}): ShareRecord {
  const profile = Array.isArray(row.profile)
    ? (row.profile[0] ?? null)
    : row.profile;

  return {
    id: row.id,
    document_id: row.document_id,
    user_id: row.user_id,
    invited_email: row.invited_email,
    role: row.role,
    created_at: row.created_at,
    profile,
  };
}

export async function inviteCollaborator(
  input: InviteCollaboratorInput
): Promise<{ data?: ShareRecord; error?: string }> {
  const parsed = inviteCollaboratorSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid invite input' };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: 'Unauthorized' };
  }

  if (user.email?.toLowerCase() === parsed.data.email) {
    return { error: 'You cannot invite yourself to this document' };
  }

  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('id')
    .eq('email', parsed.data.email)
    .maybeSingle();

  const { data, error } = await supabase
    .from('document_shares')
    .upsert(
      {
        document_id: parsed.data.documentId,
        invited_email: parsed.data.email,
        user_id: existingProfile?.id ?? null,
        role: parsed.data.role,
      },
      { onConflict: 'document_id,invited_email' }
    )
    .select(SHARE_SELECT_COLUMNS)
    .single();

  if (error || !data) {
    return { error: error?.message ?? 'Failed to invite collaborator' };
  }

  revalidatePath(`/doc/${parsed.data.documentId}`);
  return { data: normalizeShareRow(data) };
}

export async function updateCollaboratorRole(
  input: UpdateCollaboratorRoleInput
): Promise<{ data?: ShareRecord; error?: string }> {
  const parsed = updateCollaboratorRoleSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? 'Invalid role update input',
    };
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
    .from('document_shares')
    .update({ role: parsed.data.role })
    .eq('id', parsed.data.shareId)
    .eq('document_id', parsed.data.documentId)
    .select(SHARE_SELECT_COLUMNS)
    .single();

  if (error || !data) {
    return { error: error?.message ?? 'Failed to update collaborator role' };
  }

  revalidatePath(`/doc/${parsed.data.documentId}`);
  return { data: normalizeShareRow(data) };
}

export async function revokeCollaborator(
  input: RevokeCollaboratorInput
): Promise<{ success: boolean; error?: string }> {
  const parsed = revokeCollaboratorSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid revoke input',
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
    .from('document_shares')
    .delete()
    .eq('id', parsed.data.shareId)
    .eq('document_id', parsed.data.documentId)
    .select('id');

  if (error) {
    return { success: false, error: error.message };
  }

  if (!data || data.length === 0) {
    return {
      success: false,
      error: 'Collaborator not found or permission denied',
    };
  }

  revalidatePath(`/doc/${parsed.data.documentId}`);
  return { success: true };
}

export async function leaveSharedDocument(
  input: LeaveSharedDocumentInput
): Promise<{ success: boolean; error?: string }> {
  const parsed = leaveSharedDocumentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Invalid leave request',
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
    .from('document_shares')
    .delete()
    .eq('document_id', parsed.data.documentId)
    .eq('user_id', user.id)
    .select('id');

  if (error) {
    return { success: false, error: error.message };
  }

  if (!data || data.length === 0) {
    return {
      success: false,
      error: 'Share record not found or permission denied',
    };
  }

  revalidatePath('/dashboard');
  revalidatePath(`/doc/${parsed.data.documentId}`);
  return { success: true };
}
