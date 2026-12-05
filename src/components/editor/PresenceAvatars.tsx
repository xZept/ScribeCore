'use client';

import type { PresenceState } from '@/lib/types';

export interface PresenceAvatarsProps {
  collaborators: PresenceState[];
  currentUserId: string;
}

function getInitials(fullName: string, email: string): string {
  const trimmedName = fullName.trim();
  if (trimmedName.length > 0) {
    const parts = trimmedName.split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
    }
    return trimmedName.slice(0, 2).toUpperCase();
  }

  const localPart = email.split('@')[0] ?? '';
  return (localPart.slice(0, 2) || '?').toUpperCase();
}

export function PresenceAvatars({
  collaborators,
  currentUserId,
}: PresenceAvatarsProps) {
  const activeCollaborators = collaborators.filter(
    (collaborator) => collaborator.userId !== currentUserId
  );

  if (activeCollaborators.length === 0) {
    return null;
  }

  return (
    <div
      className="flex flex-wrap items-center gap-2"
      aria-label="Active collaborators"
    >
      {activeCollaborators.map((collaborator) => {
        const displayName = collaborator.fullName.trim() || collaborator.email;
        const initials = getInitials(
          collaborator.fullName,
          collaborator.email
        );
        const isEditing = collaborator.status === 'editing';

        return (
          <div
            key={collaborator.userId}
            title={`${displayName} (${collaborator.email})`}
            className="flex items-center gap-2 rounded-md border-2 border-[#0F172A] bg-white px-2.5 py-1 text-[#0F172A] shadow-[2px_2px_0px_#0F172A]"
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#0F172A] bg-[#E0F2FE] text-xs font-extrabold text-[#0F172A]">
              {collaborator.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={collaborator.avatarUrl}
                  alt={displayName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span aria-hidden="true">{initials}</span>
              )}
            </div>

            <div className="flex min-w-0 flex-col">
              <span className="max-w-[140px] truncate text-xs font-bold leading-tight text-[#0F172A]">
                {displayName}
              </span>
              {collaborator.fullName.trim() && (
                <span className="max-w-[140px] truncate text-[10px] font-medium leading-tight text-[#475569]">
                  {collaborator.email}
                </span>
              )}
            </div>

            <span
              className={`inline-flex items-center rounded-md border-2 border-[#0F172A] px-2 py-0.5 text-[11px] font-bold tracking-tight text-[#0F172A] shadow-[2px_2px_0px_#0F172A] ${
                isEditing ? 'bg-[#38BDF8]' : 'bg-[#E0F2FE]'
              }`}
            >
              {isEditing ? 'Editing' : 'Viewing'}
            </span>
          </div>
        );
      })}
    </div>
  );
}
