import { redirect } from 'next/navigation';
import { DashboardClient } from '@/components/dashboard/DashboardClient';
import { createClient } from '@/lib/supabase/server';
import type {
  DocumentRecord,
  DocumentWithOwner,
  ProfileSummary,
  ShareRole,
  TipTapJSONContent,
} from '@/lib/types';

interface RawDocumentRow {
  id: string;
  owner_id: string;
  title: string;
  content_json: TipTapJSONContent;
  content_text: string;
  created_at: string;
  updated_at: string;
}

interface RawSharedDocumentRow extends RawDocumentRow {
  owner: ProfileSummary | ProfileSummary[] | null;
}

interface RawShareJoinRow {
  role: ShareRole;
  document: RawSharedDocumentRow | RawSharedDocumentRow[] | null;
}

function unwrapSingle<T>(value: T | T[] | null | undefined): T | null {
  if (!value) {
    return null;
  }
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect('/login');
  }

  const [profileResult, ownedResult, sharedResult] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, email, full_name, avatar_url')
      .eq('id', user.id)
      .maybeSingle(),
    supabase
      .from('documents')
      .select(
        'id, owner_id, title, content_json, content_text, created_at, updated_at'
      )
      .eq('owner_id', user.id)
      .order('updated_at', { ascending: false }),
    supabase
      .from('document_shares')
      .select(
        'role, document:documents(id, owner_id, title, content_json, content_text, created_at, updated_at, owner:profiles!documents_owner_id_fkey(id, email, full_name, avatar_url))'
      )
      .eq('user_id', user.id),
  ]);

  const metadata = user.user_metadata as
    | { full_name?: unknown; name?: unknown; avatar_url?: unknown }
    | undefined;

  const userProfile: ProfileSummary = profileResult.data ?? {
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
  };

  const ownedDocuments: DocumentWithOwner[] = (
    (ownedResult.data as DocumentRecord[] | null) ?? []
  ).map((doc) => ({
    ...doc,
    owner: userProfile,
    role: 'owner',
  }));

  const rawShares = (sharedResult.data as RawShareJoinRow[] | null) ?? [];
  const sharedDocuments: DocumentWithOwner[] = rawShares
    .reduce<DocumentWithOwner[]>((acc, row) => {
      const doc = unwrapSingle(row.document);
      if (!doc) {
        return acc;
      }
      const owner = unwrapSingle(doc.owner);
      acc.push({
        id: doc.id,
        owner_id: doc.owner_id,
        title: doc.title,
        content_json: doc.content_json,
        content_text: doc.content_text,
        created_at: doc.created_at,
        updated_at: doc.updated_at,
        owner,
        role: row.role,
      });
      return acc;
    }, [])
    .sort(
      (a, b) =>
        new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
    );

  return (
    <DashboardClient
      user={userProfile}
      ownedDocuments={ownedDocuments}
      sharedDocuments={sharedDocuments}
    />
  );
}
