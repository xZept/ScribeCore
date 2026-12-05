export type DocRole = 'owner' | 'editor' | 'commenter' | 'viewer';

export type ShareRole = Exclude<DocRole, 'owner'>;

export type CommentStatus = 'open' | 'resolved' | 'accepted' | 'rejected';

export type PresenceStatus = 'viewing' | 'editing';

export interface TipTapMark {
  type: string;
  attrs?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface TipTapJSONContent {
  type?: string;
  attrs?: Record<string, unknown>;
  content?: TipTapJSONContent[];
  marks?: TipTapMark[];
  text?: string;
  [key: string]: unknown;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
}

export type ProfileSummary = Pick<
  Profile,
  'id' | 'email' | 'full_name' | 'avatar_url'
>;

export interface DocumentRecord {
  id: string;
  owner_id: string;
  title: string;
  content_json: TipTapJSONContent;
  content_text: string;
  created_at: string;
  updated_at: string;
}

export interface DocumentWithOwner extends DocumentRecord {
  owner: ProfileSummary | null;
  role?: DocRole;
}

export interface DocumentShare {
  id: string;
  document_id: string;
  user_id: string | null;
  invited_email: string;
  role: ShareRole;
  created_at: string;
  profile?: ProfileSummary | null;
}

export interface DocumentComment {
  id: string;
  document_id: string;
  author_id: string;
  quote_text: string | null;
  body: string;
  is_suggestion: boolean;
  suggested_text: string | null;
  status: CommentStatus;
  created_at: string;
  author?: ProfileSummary | null;
}

export interface DocumentVersion {
  id: string;
  document_id: string;
  created_by: string | null;
  label: string | null;
  content_json: TipTapJSONContent;
  created_at: string;
  creator?: ProfileSummary | null;
}

export interface PresenceState {
  userId: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  role: DocRole;
  status: PresenceStatus;
  updatedAt: string;
}

export interface DocBroadcastPayload {
  senderId: string;
  title: string;
  contentJson: TipTapJSONContent;
  sentAt: string;
}

export type ShareRecord = DocumentShare;
export type CommentRecord = DocumentComment;
export type VersionRecord = DocumentVersion;
