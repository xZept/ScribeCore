import { describe, expect, it } from 'vitest';
import {
  canComment,
  canDeleteDocument,
  canEditDocument,
  canManageShares,
  canRestoreVersion,
  canReviewSuggestion,
  canSuggest,
  canViewDocument,
} from '@/lib/permissions';
import type { DocRole } from '@/lib/types';

type RoleOrNull = DocRole | null;

describe('permissions helpers', () => {
  const matrix: Array<{
    role: RoleOrNull;
    view: boolean;
    edit: boolean;
    comment: boolean;
    suggest: boolean;
    reviewSuggestion: boolean;
    manageShares: boolean;
    deleteDocument: boolean;
    restoreVersion: boolean;
  }> = [
    {
      role: 'owner',
      view: true,
      edit: true,
      comment: true,
      suggest: true,
      reviewSuggestion: true,
      manageShares: true,
      deleteDocument: true,
      restoreVersion: true,
    },
    {
      role: 'editor',
      view: true,
      edit: true,
      comment: true,
      suggest: true,
      reviewSuggestion: true,
      manageShares: false,
      deleteDocument: false,
      restoreVersion: true,
    },
    {
      role: 'commenter',
      view: true,
      edit: false,
      comment: true,
      suggest: true,
      reviewSuggestion: false,
      manageShares: false,
      deleteDocument: false,
      restoreVersion: false,
    },
    {
      role: 'viewer',
      view: true,
      edit: false,
      comment: false,
      suggest: false,
      reviewSuggestion: false,
      manageShares: false,
      deleteDocument: false,
      restoreVersion: false,
    },
    {
      role: null,
      view: false,
      edit: false,
      comment: false,
      suggest: false,
      reviewSuggestion: false,
      manageShares: false,
      deleteDocument: false,
      restoreVersion: false,
    },
  ];

  it.each(matrix)(
    'enforces capability matrix for role=$role',
    ({
      role,
      view,
      edit,
      comment,
      suggest,
      reviewSuggestion,
      manageShares,
      deleteDocument,
      restoreVersion,
    }) => {
      expect(canViewDocument(role)).toBe(view);
      expect(canEditDocument(role)).toBe(edit);
      expect(canComment(role)).toBe(comment);
      expect(canSuggest(role)).toBe(suggest);
      expect(canReviewSuggestion(role)).toBe(reviewSuggestion);
      expect(canManageShares(role)).toBe(manageShares);
      expect(canDeleteDocument(role)).toBe(deleteDocument);
      expect(canRestoreVersion(role)).toBe(restoreVersion);
    }
  );
});
