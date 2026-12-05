'use client';

import * as React from 'react';
import { Trash2, UserPlus } from 'lucide-react';
import {
  inviteCollaborator,
  revokeCollaborator,
  updateCollaboratorRole,
} from '@/app/actions/shares';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { DocumentShare, ShareRole } from '@/lib/types';

export interface ShareModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentId: string;
  shares: DocumentShare[];
  canManage: boolean;
  onSharesChange: (shares: DocumentShare[]) => void;
}

const ROLE_OPTIONS: { value: ShareRole; label: string }[] = [
  { value: 'editor', label: 'Editor' },
  { value: 'commenter', label: 'Commenter' },
  { value: 'viewer', label: 'Viewer' },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getInitials(nameOrEmail: string): string {
  const trimmed = nameOrEmail.trim();
  if (!trimmed) return '?';
  const parts = trimmed.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}

export function ShareModal({
  open,
  onOpenChange,
  documentId,
  shares,
  canManage,
  onSharesChange,
}: ShareModalProps) {
  const [email, setEmail] = React.useState('');
  const [role, setRole] = React.useState<ShareRole>('editor');
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isInviting, setIsInviting] = React.useState(false);
  const [updatingShareId, setUpdatingShareId] = React.useState<string | null>(
    null
  );
  const [revokingShareId, setRevokingShareId] = React.useState<string | null>(
    null
  );

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        setErrorMessage(null);
      }
      onOpenChange(nextOpen);
    },
    [onOpenChange]
  );

  const handleInviteSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    if (!canManage || isInviting) return;

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setErrorMessage('Please enter a collaborator Gmail address.');
      return;
    }

    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    setErrorMessage(null);
    setIsInviting(true);

    try {
      const result = await inviteCollaborator({
        documentId,
        email: normalizedEmail,
        role,
      });

      if (result.error || !result.data) {
        setErrorMessage(result.error ?? 'Failed to invite collaborator.');
        return;
      }

      const createdShare = result.data;
      const exists = shares.some((share) => share.id === createdShare.id);
      const nextShares = exists
        ? shares.map((share) =>
            share.id === createdShare.id ? createdShare : share
          )
        : [createdShare, ...shares];

      onSharesChange(nextShares);
      setEmail('');
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unexpected error while inviting collaborator.'
      );
    } finally {
      setIsInviting(false);
    }
  };

  const handleRoleChange = async (shareId: string, nextRole: ShareRole) => {
    if (!canManage || updatingShareId || revokingShareId) return;

    setErrorMessage(null);
    setUpdatingShareId(shareId);

    try {
      const result = await updateCollaboratorRole({
        shareId,
        documentId,
        role: nextRole,
      });

      if (result.error || !result.data) {
        setErrorMessage(result.error ?? 'Failed to update collaborator role.');
        return;
      }

      const updatedShare = result.data;
      onSharesChange(
        shares.map((share) =>
          share.id === updatedShare.id ? updatedShare : share
        )
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unexpected error while updating collaborator role.'
      );
    } finally {
      setUpdatingShareId(null);
    }
  };

  const handleRevoke = async (shareId: string) => {
    if (!canManage || updatingShareId || revokingShareId) return;

    setErrorMessage(null);
    setRevokingShareId(shareId);

    try {
      const result = await revokeCollaborator({
        shareId,
        documentId,
      });

      if (!result.success) {
        setErrorMessage(result.error ?? 'Failed to revoke collaborator.');
        return;
      }

      onSharesChange(shares.filter((share) => share.id !== shareId));
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unexpected error while revoking collaborator.'
      );
    } finally {
      setRevokingShareId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Share Document</DialogTitle>
          <DialogDescription>
            Invite collaborators by Gmail and manage their document permissions.
          </DialogDescription>
        </DialogHeader>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-md border-2 border-[#0F172A] bg-[#FEE2E2] px-3 py-2 text-sm font-semibold text-[#991B1B] shadow-[2px_2px_0px_#0F172A]"
          >
            {errorMessage}
          </div>
        )}

        {canManage ? (
          <form onSubmit={handleInviteSubmit} className="mt-4 space-y-2">
            <label
              htmlFor="share-collaborator-email"
              className="block text-xs font-bold uppercase tracking-wide text-[#0F172A]"
            >
              Invite collaborator
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="share-collaborator-email"
                type="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="collaborator@gmail.com"
                disabled={isInviting}
                className="flex-1"
              />
              <select
                aria-label="Collaborator role"
                value={role}
                onChange={(event) => setRole(event.target.value as ShareRole)}
                disabled={isInviting}
                className="h-10 rounded-md border-2 border-[#0F172A] bg-white px-3 text-sm font-semibold text-[#0F172A] shadow-[2px_2px_0px_#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {ROLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <Button type="submit" disabled={isInviting} className="shrink-0">
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                {isInviting ? 'Inviting...' : 'Invite'}
              </Button>
            </div>
          </form>
        ) : (
          <div className="mt-4 rounded-md border-2 border-[#0F172A] bg-[#E0F2FE] px-3 py-2 text-xs font-semibold text-[#0F172A] shadow-[2px_2px_0px_#0F172A]">
            Only the document owner can invite or modify collaborators.
          </div>
        )}

        <div className="mt-6">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#0F172A]">
            People with access ({shares.length})
          </h3>

          {shares.length === 0 ? (
            <div className="rounded-md border-2 border-dashed border-[#0F172A] bg-[#F8FAFC] px-4 py-6 text-center text-sm font-medium text-[#475569]">
              No collaborators have been invited yet.
            </div>
          ) : (
            <ul className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
              {shares.map((share) => {
                const profile = share.profile ?? null;
                const displayName =
                  profile?.full_name?.trim() || share.invited_email;
                const isPendingSignUp = !share.user_id || !profile;
                const isBusy =
                  updatingShareId === share.id || revokingShareId === share.id;

                return (
                  <li
                    key={share.id}
                    className="flex flex-col gap-2 rounded-md border-2 border-[#0F172A] bg-[#F8FAFC] p-3 shadow-[2px_2px_0px_#0F172A] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#0F172A] bg-[#E0F2FE] text-xs font-extrabold text-[#0F172A]">
                        {profile?.avatar_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={profile.avatar_url}
                            alt={displayName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span aria-hidden="true">
                            {getInitials(displayName)}
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-[#0F172A]">
                            {displayName}
                          </span>
                          {isPendingSignUp && (
                            <Badge variant="warning">Pending sign-up</Badge>
                          )}
                        </div>
                        <p className="truncate text-xs text-[#475569]">
                          {share.invited_email}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {canManage ? (
                        <>
                          <select
                            aria-label={`Role for ${share.invited_email}`}
                            value={share.role}
                            onChange={(event) =>
                              void handleRoleChange(
                                share.id,
                                event.target.value as ShareRole
                              )
                            }
                            disabled={isBusy}
                            className="h-8 rounded-md border-2 border-[#0F172A] bg-white px-2 text-xs font-bold text-[#0F172A] shadow-[2px_2px_0px_#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {ROLE_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>

                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => void handleRevoke(share.id)}
                            aria-label={`Revoke access for ${share.invited_email}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            {revokingShareId === share.id
                              ? 'Revoking...'
                              : 'Revoke'}
                          </Button>
                        </>
                      ) : (
                        <Badge variant="outline" className="capitalize">
                          {share.role}
                        </Badge>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
