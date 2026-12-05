import { z } from 'zod';

export const TipTapDocSchema = z.object({
  type: z.literal('doc'),
  content: z.array(z.record(z.unknown())).optional(),
});

export const authCallbackQuerySchema = z.object({
  code: z.string().min(1),
  next: z
    .string()
    .startsWith('/')
    .refine((val) => !val.startsWith('//'), {
      message: 'Redirect path must be a relative path',
    })
    .optional(),
});

export const createDocumentSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  contentJson: TipTapDocSchema.optional(),
  contentText: z.string().optional(),
});

export const renameDocumentSchema = z.object({
  documentId: z.string().uuid(),
  title: z.string().trim().min(1).max(200),
});

export const saveDocumentContentSchema = z.object({
  documentId: z.string().uuid(),
  title: z.string().trim().min(1).max(200),
  contentJson: TipTapDocSchema,
  contentText: z.string(),
});

export const deleteDocumentSchema = z.object({
  documentId: z.string().uuid(),
});

const shareRoleSchema = z.enum(['editor', 'commenter', 'viewer']);

export const inviteCollaboratorSchema = z.object({
  documentId: z.string().uuid(),
  email: z
    .string()
    .trim()
    .email()
    .transform((e) => e.toLowerCase()),
  role: shareRoleSchema,
});

export const updateCollaboratorRoleSchema = z.object({
  shareId: z.string().uuid(),
  documentId: z.string().uuid(),
  role: shareRoleSchema,
});

export const revokeCollaboratorSchema = z.object({
  shareId: z.string().uuid(),
  documentId: z.string().uuid(),
});

export const leaveSharedDocumentSchema = z.object({
  documentId: z.string().uuid(),
});

export const createCommentOrSuggestionSchema = z.object({
  documentId: z.string().uuid(),
  quoteText: z.string().max(1000).optional(),
  body: z.string().trim().min(1).max(5000),
  isSuggestion: z.boolean().default(false),
  suggestedText: z.string().max(10000).optional(),
});

export const resolveCommentSchema = z.object({
  commentId: z.string().uuid(),
  documentId: z.string().uuid(),
  status: z.enum(['open', 'resolved']),
});

export const reviewSuggestionSchema = z.object({
  commentId: z.string().uuid(),
  documentId: z.string().uuid(),
  decision: z.enum(['accepted', 'rejected']),
});

export const createVersionSnapshotSchema = z.object({
  documentId: z.string().uuid(),
  label: z.string().trim().max(120).optional(),
  contentJson: TipTapDocSchema,
});

export const restoreVersionSnapshotSchema = z.object({
  documentId: z.string().uuid(),
  versionId: z.string().uuid(),
});

export type TipTapDocInput = z.infer<typeof TipTapDocSchema>;
export type AuthCallbackQueryInput = z.infer<typeof authCallbackQuerySchema>;
export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;
export type RenameDocumentInput = z.infer<typeof renameDocumentSchema>;
export type SaveDocumentContentInput = z.infer<typeof saveDocumentContentSchema>;
export type DeleteDocumentInput = z.infer<typeof deleteDocumentSchema>;
export type InviteCollaboratorInput = z.infer<typeof inviteCollaboratorSchema>;
export type UpdateCollaboratorRoleInput = z.infer<
  typeof updateCollaboratorRoleSchema
>;
export type RevokeCollaboratorInput = z.infer<typeof revokeCollaboratorSchema>;
export type LeaveSharedDocumentInput = z.infer<typeof leaveSharedDocumentSchema>;
export type CreateCommentOrSuggestionInput = z.infer<
  typeof createCommentOrSuggestionSchema
>;
export type ResolveCommentInput = z.infer<typeof resolveCommentSchema>;
export type ReviewSuggestionInput = z.infer<typeof reviewSuggestionSchema>;
export type CreateVersionSnapshotInput = z.infer<
  typeof createVersionSnapshotSchema
>;
export type RestoreVersionSnapshotInput = z.infer<
  typeof restoreVersionSnapshotSchema
>;
