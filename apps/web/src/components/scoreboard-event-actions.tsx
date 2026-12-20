'use client';

import Link from 'next/link';
import { Pencil, Trash2 } from 'lucide-react';
import { LiveListingButton, type LiveKind } from '@/components/live-listing-button';
import { Button } from '@/components/ui/button';

export function ScoreboardEventActions({
  kind,
  id,
  name,
  href,
  onDelete,
  deleting,
}: {
  kind: Extract<LiveKind, 'CRICKET' | 'FOOTBALL' | 'BADMINTON'>;
  id: string;
  name: string;
  href: string;
  onDelete: () => void;
  deleting?: boolean;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      <LiveListingButton kind={kind} targetId={id} />
      <Button size="icon-sm" variant="ghost" asChild>
        <Link href={href} aria-label={`Edit ${name}`} title="Edit">
          <Pencil />
        </Link>
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="text-[var(--color-danger)]"
        aria-label={`Delete ${name}`}
        title="Delete"
        disabled={deleting}
        onClick={onDelete}
      >
        <Trash2 />
      </Button>
    </div>
  );
}
