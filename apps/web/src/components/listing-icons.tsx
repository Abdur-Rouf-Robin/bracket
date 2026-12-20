'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ListChecks, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { LiveListingButton, type LiveKind } from '@/components/live-listing-button';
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

function useCanChange(ownerId?: string | null) {
  const { user } = useAuth();
  return !!user && (user.role === 'ADMIN' || (!!ownerId && ownerId === user.id));
}

export function TournamentListingIcons({
  id,
  slug,
  name,
  createdById,
  manageLabel = 'Manage matches',
}: {
  id: string;
  slug: string;
  name: string;
  createdById?: string | null;
  manageLabel?: string;
}) {
  const { user, token } = useAuth();
  const qc = useQueryClient();
  const canChange = useCanChange(createdById);
  const [open, setOpen] = useState(false);

  const remove = useMutation({
    mutationFn: () => {
      const path =
        user?.role === 'ADMIN' && createdById !== user.id
          ? `/admin/tournaments/${id}`
          : `/tournaments/${id}`;
      return api(path, { method: 'DELETE', token });
    },
    onSuccess: () => {
      toast.success('Tournament deleted');
      setOpen(false);
      void qc.invalidateQueries({ queryKey: ['tournaments-browse'] });
      void qc.invalidateQueries({ queryKey: ['my-tournaments'] });
      void qc.invalidateQueries({ queryKey: ['discover-landing'] });
      void qc.invalidateQueries({ queryKey: ['tournament-search'] });
      void qc.invalidateQueries({ queryKey: ['live-listings'] });
      void qc.invalidateQueries({ queryKey: ['community'] });
    },
    onError: (err: Error) => toast.error(err.message || 'Could not delete tournament'),
  });

  return (
    <>
      <div className="flex shrink-0 items-center gap-1">
        <LiveListingButton kind="TOURNAMENT" targetId={id} />
        {canChange && (
          <>
            <Button size="icon-sm" variant="outline" asChild>
              <Link
                href={`/t/${slug}/manage?tab=matches`}
                aria-label={`${manageLabel}: ${name}`}
                title={manageLabel}
              >
                <ListChecks />
              </Link>
            </Button>
            <Button size="icon-sm" variant="outline" asChild>
              <Link
                href={`/t/${slug}/manage?tab=settings&sub=tournament`}
                aria-label={`Edit ${name}`}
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
              aria-label={`Delete ${name}`}
              title="Delete"
              onClick={() => setOpen(true)}
            >
              <Trash2 />
            </Button>
          </>
        )}
      </div>
      <Dialog open={open} onOpenChange={(next) => !remove.isPending && setOpen(next)}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Delete “{name}”?</DialogTitle>
            <DialogDescription>
              This permanently removes the tournament, its teams, matches, and results.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={remove.isPending}>
              Cancel
            </Button>
            <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>
              <Trash2 /> Delete tournament
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function EventListingIcons({
  id,
  slug,
  name,
  ownerId,
  kind = 'EVENT',
}: {
  id: string;
  slug: string;
  name: string;
  ownerId?: string | null;
  kind?: Extract<LiveKind, 'EVENT'>;
}) {
  const { user, token } = useAuth();
  const qc = useQueryClient();
  const canChange = useCanChange(ownerId);
  const [open, setOpen] = useState(false);

  const remove = useMutation({
    mutationFn: () => api(`/events/${id}`, { method: 'DELETE', token }),
    onSuccess: () => {
      toast.success('Event deleted');
      setOpen(false);
      void qc.invalidateQueries({ queryKey: ['events'] });
      void qc.invalidateQueries({ queryKey: ['events-mine'] });
      void qc.invalidateQueries({ queryKey: ['live-listings'] });
      void qc.invalidateQueries({ queryKey: ['community'] });
    },
    onError: (err: Error) => toast.error(err.message || 'Could not delete event'),
  });

  if (!canChange && user?.role !== 'ADMIN') return null;

  return (
    <>
      <div className="flex shrink-0 items-center gap-1">
        <LiveListingButton kind={kind} targetId={id} />
        {canChange && (
          <>
            <Button size="icon-sm" variant="outline" asChild>
              <Link href={`/e/${slug}/manage`} aria-label={`Edit ${name}`} title="Edit">
                <Pencil />
              </Link>
            </Button>
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              className="text-[var(--color-danger)] hover:text-[var(--color-danger)]"
              aria-label={`Delete ${name}`}
              title="Delete"
              onClick={() => setOpen(true)}
            >
              <Trash2 />
            </Button>
          </>
        )}
      </div>
      <Dialog open={open} onOpenChange={(next) => !remove.isPending && setOpen(next)}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Delete “{name}”?</DialogTitle>
            <DialogDescription>
              This removes the event page. Tournaments inside it stay, but they are no longer grouped under this event.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={remove.isPending}>
              Cancel
            </Button>
            <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>
              <Trash2 /> Delete event
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
