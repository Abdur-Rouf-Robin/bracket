'use client';

import { Crown, Trash2 } from 'lucide-react';
import type { ColDef, ICellRendererParams } from 'ag-grid-community';
import { Button } from '@/components/ui/button';
import { AppGrid } from '@/components/ui/app-grid';
import type { CommunityMember, CommunityRole } from '@/lib/types-platform';
import { RoleBadge } from './role-badge';
import { formatDate, initialsOf } from './types';

const ASSIGNABLE: Exclude<CommunityRole, 'OWNER'>[] = ['ADMIN', 'COLLABORATOR', 'AFFILIATE'];

type MemberContext = {
  canManage?: boolean;
  currentUserId?: string | null;
  isOwner?: boolean;
  onChangeRole?: (member: CommunityMember, role: Exclude<CommunityRole, 'OWNER'>) => void;
  onRemove?: (member: CommunityMember) => void;
  onTransfer?: (member: CommunityMember) => void;
  pendingId?: string | null;
};

export function MemberTable({
  members,
  canManage,
  currentUserId,
  isOwner,
  onChangeRole,
  onRemove,
  onTransfer,
  pendingId,
}: {
  members: CommunityMember[];
  canManage?: boolean;
  currentUserId?: string | null;
  isOwner?: boolean;
  onChangeRole?: (member: CommunityMember, role: Exclude<CommunityRole, 'OWNER'>) => void;
  onRemove?: (member: CommunityMember) => void;
  onTransfer?: (member: CommunityMember) => void;
  pendingId?: string | null;
}) {
  if (members.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-[var(--color-line)] p-6 text-center text-sm text-[var(--color-muted)]">
        No members yet.
      </p>
    );
  }

  const columns: ColDef<CommunityMember>[] = [
    {
      headerName: 'Member',
      minWidth: 200,
      flex: 1,
      pinned: 'left',
      cellRenderer: (params: ICellRendererParams<CommunityMember, unknown, MemberContext>) => {
        const m = params.data;
        if (!m) return null;
        return (
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--color-surface)] text-xs font-bold">
              {m.user.avatarUrl ? (
                <img src={m.user.avatarUrl} alt="" className="size-full object-cover" />
              ) : (
                initialsOf(m.user.name)
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate font-medium">
                {m.user.name}
                {m.user.id === params.context?.currentUserId && (
                  <span className="ml-1 text-xs text-[var(--color-muted)]">(you)</span>
                )}
              </p>
              <p className="truncate text-xs text-[var(--color-muted)]">
                {m.user.email ?? (m.user.username ? `@${m.user.username}` : '')}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      headerName: 'Role',
      minWidth: 150,
      cellRenderer: (params: ICellRendererParams<CommunityMember, unknown, MemberContext>) => {
        const m = params.data;
        const ctx = params.context;
        if (!m) return null;
        const isMemberOwner = m.role === 'OWNER';
        const busy = ctx?.pendingId === m.id;
        if (ctx?.canManage && !isMemberOwner && ctx.onChangeRole) {
          return (
            <select
              className="field-select w-auto py-1 text-xs"
              value={m.role}
              disabled={busy}
              onChange={(e) =>
                ctx.onChangeRole?.(m, e.target.value as Exclude<CommunityRole, 'OWNER'>)
              }
            >
              {ASSIGNABLE.map((r) => (
                <option key={r} value={r}>
                  {r.charAt(0) + r.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          );
        }
        return <RoleBadge role={m.role} />;
      },
    },
    {
      headerName: 'Joined',
      minWidth: 120,
      valueGetter: (p) => formatDate(p.data?.createdAt),
    },
    ...(canManage
      ? ([
          {
            headerName: 'Actions',
            minWidth: 120,
            sortable: false,
            cellRenderer: (params: ICellRendererParams<CommunityMember, unknown, MemberContext>) => {
              const m = params.data;
              const ctx = params.context;
              if (!m || !ctx) return null;
              const isMemberOwner = m.role === 'OWNER';
              const busy = ctx.pendingId === m.id;
              return (
                <div className="flex items-center justify-end gap-1">
                  {ctx.isOwner && !isMemberOwner && ctx.onTransfer && (
                    <Button
                      type="button"
                      variant="ghost"
                      className="px-2 py-1"
                      title="Transfer ownership"
                      disabled={busy}
                      onClick={() => ctx.onTransfer?.(m)}
                    >
                      <Crown className="size-4" />
                    </Button>
                  )}
                  {!isMemberOwner && ctx.onRemove && (
                    <Button
                      type="button"
                      variant="ghost"
                      className="px-2 py-1 hover:text-[var(--color-danger)]"
                      title="Remove"
                      disabled={busy}
                      onClick={() => ctx.onRemove?.(m)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </div>
              );
            },
          },
        ] satisfies ColDef<CommunityMember>[])
      : []),
  ];

  return (
    <AppGrid
      rows={members}
      columns={columns}
      getRowId={(m) => m.id}
      rowHeight={56}
      context={{ canManage, currentUserId, isOwner, onChangeRole, onRemove, onTransfer, pendingId }}
    />
  );
}
