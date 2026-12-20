'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Home } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLocale } from '@/lib/locale';

export type LiveKind = 'TOURNAMENT' | 'EVENT' | 'CRICKET' | 'FOOTBALL' | 'BADMINTON';

type LiveCard = {
  kind: LiveKind;
  id: string;
  name: string;
  href: string;
  label: string;
};

export function LiveListingButton({
  kind,
  targetId,
}: {
  kind: LiveKind;
  targetId: string;
}) {
  const { user, token } = useAuth();
  const { locale } = useLocale();
  const qc = useQueryClient();
  const admin = user?.role === 'ADMIN';
  const { data } = useQuery({
    queryKey: ['live-listings'],
    queryFn: () => api<LiveCard[]>('/live/listings'),
    enabled: admin,
  });
  const on = !!data?.some((item) => item.kind === kind && item.id === targetId);
  const toggle = useMutation({
    mutationFn: () =>
      api('/live/listings', {
        method: 'POST',
        token,
        body: JSON.stringify({ kind, targetId, live: !on }),
      }),
    onSuccess: () => {
      toast.success(on ? 'Removed from the home page' : 'Showing on the home page');
      void qc.invalidateQueries({ queryKey: ['live-listings'] });
    },
    onError: (err: Error) => toast.error(err.message || 'Could not update the home page'),
  });
  if (!admin || !token || !targetId) return null;
  const label = on
    ? locale === 'bn'
      ? 'হোমপেজে আছে'
      : 'On the home page'
    : locale === 'bn'
      ? 'হোমে দেখান'
      : 'Show on home';
  return (
    <Button
      type="button"
      size="icon-sm"
      variant={on ? 'primary' : 'outline'}
      disabled={toggle.isPending}
      aria-label={label}
      title={label}
      onClick={() => toggle.mutate()}
    >
      <Home />
    </Button>
  );
}
