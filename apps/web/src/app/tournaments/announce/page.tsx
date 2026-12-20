'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CURRENCY_OPTIONS } from '@bracket/shared';
import { SiteHeader } from '@/components/site-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Tournament } from '@/lib/types';

type Game = { id: string; name: string; category: string };

const FORMATS = [
  { value: 'SINGLE_ELIMINATION', label: 'Single elimination' },
  { value: 'DOUBLE_ELIMINATION', label: 'Double elimination' },
  { value: 'ROUND_ROBIN', label: 'Round robin' },
  { value: 'SWISS', label: 'Swiss' },
  { value: 'GROUPS_KNOCKOUT', label: 'Groups + knockout' },
] as const;

export default function AnnounceTournamentPage() {
  const { user, token, loading } = useAuth();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [gameId, setGameId] = useState('');
  const [format, setFormat] = useState<(typeof FORMATS)[number]['value']>('SINGLE_ELIMINATION');
  const [startAt, setStartAt] = useState('');
  const [venueType, setVenueType] = useState<'ONLINE' | 'PHYSICAL'>('ONLINE');
  const [venueName, setVenueName] = useState('');
  const [maxParticipants, setMaxParticipants] = useState(16);
  const [playersPerTeam, setPlayersPerTeam] = useState(1);
  const [entryFee, setEntryFee] = useState('0');
  const [currency, setCurrency] = useState('BDT');
  const [paymentInstructions, setPaymentInstructions] = useState('');

  const { data: games = [] } = useQuery({
    queryKey: ['games'],
    queryFn: () => api<Game[]>('/games'),
  });

  useEffect(() => {
    if (!loading && !user) router.replace('/login?next=/tournaments/announce');
  }, [loading, user, router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token || !name.trim()) return;
    setPending(true);
    setError('');
    try {
      const feeCents = Math.max(0, Math.round(Number(entryFee || 0) * 100));
      const created = await api<Tournament>('/tournaments', {
        method: 'POST',
        token,
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || null,
          gameId: gameId || null,
          isPublic: true,
          startAt: startAt ? new Date(startAt).toISOString() : null,
          venueType,
          venueName: venueName.trim() || null,
          settings: {
            registrationMode: 'OPEN_SIGNUP',
            signupPagePublic: true,
            autoApproveRegistrations: false,
            waitlistEnabled: true,
            requireTeamRegistration: playersPerTeam > 1,
            maxParticipants,
            playersPerTeam,
            entryFeeCents: feeCents,
            currency,
            paymentInstructions: paymentInstructions.trim() || null,
            browsableInIndex: true,
          },
        }),
      });
      await api(`/tournaments/${created.id}`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({
          settings: {
            registrationMode: 'OPEN_SIGNUP',
            signupPagePublic: true,
            autoApproveRegistrations: false,
            waitlistEnabled: true,
            requireTeamRegistration: playersPerTeam > 1,
            maxParticipants,
            playersPerTeam,
            entryFeeCents: feeCents,
            currency,
            paymentInstructions: paymentInstructions.trim() || null,
            browsableInIndex: true,
            stageMode: format === 'GROUPS_KNOCKOUT' ? 'TWO_STAGE' : 'SINGLE',
            singleStageFormat: format === 'GROUPS_KNOCKOUT' ? 'SINGLE_ELIMINATION' : format,
          },
        }),
      });
      toast.success('Tournament announced. Players can register now.');
      router.push(`/t/${created.slug}/manage?tab=registrations`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not announce the tournament');
    } finally {
      setPending(false);
    }
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen">
        <SiteHeader />
        <p className="p-8 text-[var(--color-muted)]">Loading…</p>
      </div>
    );
  }

  if (user.role !== 'ADMIN') {
    return (
      <div className="min-h-screen">
        <SiteHeader />
        <main className="container-page py-16 text-center">
          <h1 className="font-display text-3xl font-bold">Admin only</h1>
          <p className="mt-3 text-[var(--color-muted)]">
            Only an admin can announce an upcoming tournament.
          </p>
          <Link href="/#upcoming" className="mt-6 inline-block text-[var(--color-accent)]">
            See upcoming tournaments
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="container-page max-w-2xl py-8 sm:py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--color-accent)]">
          Admin
        </p>
        <h1 className="font-display mt-2 text-3xl font-bold">Announce a tournament</h1>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          Publish an upcoming event. Players can register online, then you check payment and accept each team.
        </p>

        <form onSubmit={onSubmit} className="mt-8 space-y-4">
          <div>
            <Label htmlFor="name">Tournament name</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} />
          </div>
          <div>
            <Label htmlFor="description">Details players should see</Label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
              className="field-textarea mt-1 min-h-28 w-full"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Game</Label>
              <Select
                value={gameId}
                onChange={setGameId}
                placeholder="Select game"
                options={games.map((g) => ({ value: g.id, label: g.name }))}
              />
            </div>
            <div>
              <Label>Format</Label>
              <Select
                value={format}
                onChange={(v) => v && setFormat(v as typeof format)}
                options={FORMATS.map((f) => ({ value: f.value, label: f.label }))}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="startAt">Start time</Label>
              <Input id="startAt" type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} />
            </div>
            <div>
              <Label>Venue</Label>
              <Select
                value={venueType}
                onChange={(v) => v && setVenueType(v as 'ONLINE' | 'PHYSICAL')}
                options={[
                  { value: 'ONLINE', label: 'Online' },
                  { value: 'PHYSICAL', label: 'Physical venue' },
                ]}
              />
            </div>
          </div>
          {venueType === 'PHYSICAL' && (
            <div>
              <Label htmlFor="venueName">Venue name</Label>
              <Input id="venueName" value={venueName} onChange={(e) => setVenueName(e.target.value)} />
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="maxParticipants">Max teams</Label>
              <Input
                id="maxParticipants"
                type="number"
                min={2}
                max={512}
                value={maxParticipants}
                onChange={(e) => setMaxParticipants(Number(e.target.value) || 2)}
              />
            </div>
            <div>
              <Label htmlFor="playersPerTeam">Players per team</Label>
              <Input
                id="playersPerTeam"
                type="number"
                min={1}
                max={20}
                value={playersPerTeam}
                onChange={(e) => setPlayersPerTeam(Number(e.target.value) || 1)}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="entryFee">Entry fee</Label>
              <Input
                id="entryFee"
                type="number"
                min={0}
                step="0.01"
                value={entryFee}
                onChange={(e) => setEntryFee(e.target.value)}
              />
            </div>
            <div>
              <Label>Currency</Label>
              <Select
                value={currency}
                onChange={(v) => v && setCurrency(v)}
                options={CURRENCY_OPTIONS.map((c) => ({ value: c.value, label: c.label }))}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="paymentInstructions">Payment instructions</Label>
            <textarea
              id="paymentInstructions"
              value={paymentInstructions}
              onChange={(e) => setPaymentInstructions(e.target.value)}
              maxLength={2000}
              placeholder="bKash / Nagad number, bank details, or how players should pay"
              className="field-textarea mt-1 min-h-24 w-full"
            />
            <p className="mt-1 text-xs text-[var(--color-muted)]">
              Players see this on the sign-up page. After they pay, you mark the fee paid and accept the team.
            </p>
          </div>
          {error && <p className="text-sm text-[var(--color-danger)]">{error}</p>}
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button type="submit" disabled={pending} className="w-full sm:w-auto">
              {pending ? 'Publishing…' : 'Publish upcoming tournament'}
            </Button>
            <Button type="button" variant="secondary" className="w-full sm:w-auto" asChild>
              <Link href="/tournaments/new">Advanced setup</Link>
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
