import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { DocumentWorkspace } from '@/components/editor/DocumentWorkspace';
import { createClient } from '@/lib/supabase/server';
import type {
  CommentStatus,
  DocRole,
  DocumentComment,
  DocumentRecord,
  DocumentShare,
  DocumentVersion,
  Profile,
  ProfileSummary,
  ShareRole,
  TipTapJSONContent,
} from '@/lib/types';

interface DocPageProps {
  params: Promise<{ id: string }>;
}

const VALID_ROLES: ReadonlySet<DocRole> = new Set([
  'owner',
  'editor',
  'commenter',
  'viewer',
]);

function isDocRole(value: unknown): value is DocRole {
  return typeof value === 'string' && VALID_ROLES.has(value as DocRole);
}

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) {
    return null;
  }
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

interface RawShareRow {
  id: string;
  document_id: string;
  user_id: string | null;
  invited_email: string;
  role: ShareRole;
  created_at: string;
  profile: ProfileSummary | ProfileSummary[] | null;
}

interface RawCommentRow {
  id: string;
  document_id: string;
  author_id: string;
  quote_text: string | null;
  body: string;
  is_suggestion: boolean;
  suggested_text: string | null;
  status: CommentStatus;
  created_at: string;
  author: ProfileSummary | ProfileSummary[] | null;
}

interface RawVersionRow {
  id: string;
  document_id: string;
  created_by: string | null;
  label: string | null;
  content_json: TipTapJSONContent;
  created_at: string;
  creator: ProfileSummary | ProfileSummary[] | null;
}

export default async function DocumentPage({ params }: DocPageProps) {
  const { id } = await params;

  const parsedId = z.string().uuid().safeParse(id);
  if (!parsedId.success) {
    notFound();
  }
  const documentId = parsedId.data;

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect('/login');
  }

  const { data: roleData, error: roleError } = await supabase.rpc(
    'get_doc_role',
    { doc_id: documentId }
  );

  if (roleError || !isDocRole(roleData)) {
    notFound();
  }
  const role: DocRole = roleData;

  const [docResult, profileResult, sharesResult, commentsResult, versionsResult] =
    await Promise.all([
      supabase
        .from('documents')
        .select(
          'id, owner_id, title, content_json, content_text, created_at, updated_at'
        )
        .eq('id', documentId)
        .single(),
      supabase
        .from('profiles')
        .select('id, email, full_name, avatar_url, created_at')
        .eq('id', user.id)
        .maybeSingle(),
      role === 'owner'
        ? supabase
            .from('document_shares')
            .select(
              'id, document_id, user_id, invited_email, role, created_at, profile:profiles(id, email, full_name, avatar_url)'
            )
            .eq('document_id', documentId)
            .order('created_at', { ascending: true })
        : Promise.resolve({ data: [] as RawShareRow[], error: null }),
      supabase
        .from('document_comments')
        .select(
          'id, document_id, author_id, quote_text, body, is_suggestion, suggested_text, status, created_at, author:profiles(id, email, full_name, avatar_url)'
        )
        .eq('document_id', documentId)
        .order('created_at', { ascending: true }),
      supabase
        .from('document_versions')
        .select(
          'id, document_id, created_by, label, content_json, created_at, creator:profiles(id, email, full_name, avatar_url)'
        )
        .eq('document_id', documentId)
        .order('created_at', { ascending: false }),
    ]);

  if (docResult.error || !docResult.data) {
    notFound();
  }

  const document: DocumentRecord = docResult.data as DocumentRecord;

  const metadata = user.user_metadata as
    | { full_name?: unknown; name?: unknown; avatar_url?: unknown }
    | undefined;

  const currentUser: Profile = profileResult.data ?? {
    id: user.id,
    email: user.email ?? '',
    full_name:
      typeof metadata?.full_name === 'string'
        ? metadata.full_name
        : typeof metadata?.name === 'string'
          ? metadata.name
          : null,
    avatar_url:
      typeof metadata?.avatar_url === 'string' ? metadata.avatar_url : null,
    created_at: user.created_at ?? new Date().toISOString(),
  };

  const initialShares: DocumentShare[] = (
    (sharesResult.data ?? []) as RawShareRow[]
  ).map((row) => ({
    id: row.id,
    document_id: row.document_id,
    user_id: row.user_id,
    invited_email: row.invited_email,
    role: row.role,
    created_at: row.created_at,
    profile: unwrapSingle(row.profile),
  }));

  const initialComments: DocumentComment[] = (
    (commentsResult.data ?? []) as RawCommentRow[]
  ).map((row) => ({
    id: row.id,
    document_id: row.document_id,
    author_id: row.author_id,
    quote_text: row.quote_text,
    body: row.body,
    is_suggestion: row.is_suggestion,
    suggested_text: row.suggested_text,
    status: row.status,
    created_at: row.created_at,
    author: unwrapSingle(row.author),
  }));

  const initialVersions: DocumentVersion[] = (
    (versionsResult.data ?? []) as RawVersionRow[]
  ).map((row) => ({
    id: row.id,
    document_id: row.document_id,
    created_by: row.created_by,
    label: row.label,
    content_json: row.content_json,
    created_at: row.created_at,
    creator: unwrapSingle(row.creator),
  }));

  return (
    <DocumentWorkspace
      document={document}
      role={role}
      currentUser={currentUser}
      initialShares={initialShares}
      initialComments={initialComments}
      initialVersions={initialVersions}
    />
  );
}
