'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useBoardCopy } from '@/lib/board-copy';

export function OpenCosting({
  sport,
  boardEventId,
  name,
  names,
}: {
  sport: 'cricket' | 'football' | 'badminton';
  boardEventId: string;
  name: string;
  names?: string[];
}) {
  const { token } = useAuth();
  const copy = useBoardCopy();
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function open() {
    if (!token || pending) return;
    setPending(true);
    try {
      const path = sport === 'badminton' ? '/feather/events/link' : `/costing/${sport}/events/link`;
      const opened = await api<{ id: string }>(path, {
        method: 'POST',
        token,
        body: JSON.stringify({ boardEventId, name, names: names ?? [] }),
      });
      router.push(sport === 'badminton' ? `/feather/${opened.id}` : `/costing/${sport}/${opened.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : copy.couldNotOpen);
      setPending(false);
    }
  }

  return (
    <Button type="button" variant="outline" disabled={pending} onClick={() => void open()}>
      {copy.costing}
    </Button>
  );
}
