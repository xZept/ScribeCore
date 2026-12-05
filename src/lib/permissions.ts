import type { DocRole } from '@/lib/types';

const VIEW_ROLES: ReadonlySet<DocRole> = new Set([
  'owner',
  'editor',
  'commenter',
  'viewer',
]);

const EDIT_ROLES: ReadonlySet<DocRole> = new Set(['owner', 'editor']);

const COMMENT_ROLES: ReadonlySet<DocRole> = new Set([
  'owner',
  'editor',
  'commenter',
]);

function hasRole(role: DocRole | null, allowed: ReadonlySet<DocRole>): boolean {
  return role !== null && allowed.has(role);
}

/**
 * Returns true if the role can view the document, its comments, and version history.
 */
export function canViewDocument(role: DocRole | null): boolean {
  return hasRole(role, VIEW_ROLES);
}

/**
 * Returns true if the role can edit document title and content.
 */
export function canEditDocument(role: DocRole | null): boolean {
  return hasRole(role, EDIT_ROLES);
}

/**
 * Returns true if the role can create and resolve regular margin comments.
 */
export function canComment(role: DocRole | null): boolean {
  return hasRole(role, COMMENT_ROLES);
}

/**
 * Returns true if the role can propose edits in Suggesting mode.
 */
export function canSuggest(role: DocRole | null): boolean {
  return hasRole(role, COMMENT_ROLES);
}

/**
 * Returns true if the role can accept or reject pending suggestions.
 */
export function canReviewSuggestion(role: DocRole | null): boolean {
  return hasRole(role, EDIT_ROLES);
}

/**
 * Returns true if the role can invite, update, or revoke document collaborators.
 */
export function canManageShares(role: DocRole | null): boolean {
  return role === 'owner';
}

/**
 * Returns true if the role can permanently delete the document.
 */
export function canDeleteDocument(role: DocRole | null): boolean {
  return role === 'owner';
}

/**
 * Returns true if the role can create or restore document version snapshots.
 */
export function canRestoreVersion(role: DocRole | null): boolean {
  return hasRole(role, EDIT_ROLES);
}
