'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ListChecks, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { LiveListingButton } from '@/components/live-listing-button';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Tournament } from '@/lib/types';

export type SportTournamentRow = Pick<
  Tournament,
  'id' | 'name' | 'slug' | 'status' | 'format' | 'game' | 'createdById'
>;

export function SportTournamentList({
  tournaments,
  manageLabel,
}: {
  tournaments: SportTournamentRow[];
  manageLabel: string;
}) {
  const { user, token } = useAuth();
  const qc = useQueryClient();
  const [pendingDelete, setPendingDelete] = useState<SportTournamentRow | null>(null);

  const remove = useMutation({
    mutationFn: (row: SportTournamentRow) => {
      const path =
        user?.role === 'ADMIN' && row.createdById !== user.id
          ? `/admin/tournaments/${row.id}`
          : `/tournaments/${row.id}`;
      return api(path, { method: 'DELETE', token });
    },
    onSuccess: () => {
      toast.success('Tournament deleted');
      setPendingDelete(null);
      void qc.invalidateQueries({ queryKey: ['tournaments-browse'] });
      void qc.invalidateQueries({ queryKey: ['my-tournaments'] });
      void qc.invalidateQueries({ queryKey: ['live-listings'] });
    },
    onError: (err: Error) => toast.error(err.message || 'Could not delete tournament'),
  });

  return (
    <>
      <ul className="space-y-3">
        {tournaments.map((t) => {
          const canChange = !!user && (user.role === 'ADMIN' || t.createdById === user.id);
          return (
            <li
              key={t.id}
              className="gaming-card flex flex-wrap items-center justify-between gap-4 rounded-xl px-5 py-4"
            >
              <Link href={`/t/${t.slug}/manage?tab=matches`} className="min-w-0 flex-1">
                <h3 className="font-display text-lg font-bold">{t.name}</h3>
                <p className="text-sm text-[var(--color-muted)]">
                  {t.game?.name ? `${t.game.name} · ` : ''}
                  {t.format?.replaceAll('_', ' ')} · {t.status}
                </p>
              </Link>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Button size="icon-sm" variant="outline" asChild>
                  <Link
                    href={`/t/${t.slug}/manage?tab=matches`}
                    aria-label={`${manageLabel} ${t.name}`}
                    title={manageLabel}
                  >
                    <ListChecks />
                  </Link>
                </Button>
                <LiveListingButton kind="TOURNAMENT" targetId={t.id} />
                {canChange && (
                  <>
                    <Button size="icon-sm" variant="outline" asChild>
                      <Link
                        href={`/t/${t.slug}/manage?tab=settings&sub=tournament`}
                        aria-label={`Edit ${t.name}`}
                        title="Edit"
                      >
                        <Pencil />
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      className="text-[var(--color-danger)] hover:text-[var(--color-danger)]"
                      aria-label={`Delete ${t.name}`}
                      title="Delete"
                      onClick={() => setPendingDelete(t)}
                    >
                      <Trash2 />
                    </Button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <Dialog open={!!pendingDelete} onOpenChange={(open) => !open && !remove.isPending && setPendingDelete(null)}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Delete “{pendingDelete?.name}”?</DialogTitle>
            <DialogDescription>
              This permanently removes the tournament, its teams, matches, and results.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPendingDelete(null)} disabled={remove.isPending}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={remove.isPending}
              onClick={() => pendingDelete && remove.mutate(pendingDelete)}
            >
              <Trash2 /> Delete tournament
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
