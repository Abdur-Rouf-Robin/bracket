'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { SiteHeader } from '@/components/site-header';
import { SportNav } from '@/components/sport-nav';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CRICKET_FORMAT_PRESETS, cricketFormatPreset, defaultBowlerLimits, type CricketFormat } from '@bracket/shared';
import { CricketCoinToss, type CoinTossResult } from '@/components/cricket-coin-toss-dynamic';
import { api } from '@/lib/api';
import { useBoardCopy } from '@/lib/board-copy';
import { useAuth } from '@/lib/auth';
import { Check, GripVertical, Shuffle, Trash2 } from 'lucide-react';
import { ImportPlayers } from '@/components/import-players';
import { useQuery } from '@tanstack/react-query';
import {
  bowlerLimitText,
  captainAria,
  formatName,
  lockAria,
  playersInSquad,
  squadHeading,
  useCricketCopy,
} from '@/lib/cricket-copy';

type PlayerRow = { id: string; name: string; captain: boolean; locked: boolean; substitute?: boolean };

export type InitialSquad = {
  homeTeamName?: string | null;
  awayTeamName?: string | null;
  homePlayers?: Array<{ id: string; name: string; captain?: boolean; locked?: boolean; substitute?: boolean }>;
  awayPlayers?: Array<{ id: string; name: string; captain?: boolean; locked?: boolean; substitute?: boolean }>;
  format?: CricketFormat | null;
  maxOvers?: number;
  ballsPerOver?: number;
  maxOversPerBowler?: number;
  maxBowlersAtLimit?: number;
  strikeRotationMode?: 'AUTO' | 'MANUAL';
};

function playersFromSquad(
  prefix: string,
  players: InitialSquad['homePlayers'],
): PlayerRow[] {
  if (!players?.length) return defaultPlayers(prefix, 11);
  const rows = players.map((player, index) => ({
    id: player.id || `${prefix}-p${index + 1}`,
    name: player.name,
    captain: !!player.captain,
    locked: !!player.locked,
  }));
  if (!rows.some((row) => row.captain) && rows[0]) rows[0] = { ...rows[0], captain: true };
  return rows;
}

function defaultPlayers(prefix: string, count: number): PlayerRow[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `${prefix}-p${i + 1}`,
    name: `Player ${i + 1}`,
    captain: i === 0,
    locked: false,
  }));
}

function extraPlayers(prefix: string, players: InitialSquad['homePlayers']): PlayerRow[] {
  return (players ?? [])
    .filter((player) => player.substitute)
    .map((player, index) => ({
      id: player.id || `${prefix}-x${index + 1}`,
      name: player.name,
      captain: false,
      locked: false,
      substitute: true,
    }));
}

function resizeExtras(current: PlayerRow[], prefix: string, count: number): PlayerRow[] {
  const next = Math.min(15, Math.max(0, count));
  return Array.from({ length: next }, (_, i) => {
    const existing = current[i];
    return existing ?? {
      id: `${prefix}-x${i + 1}`,
      name: `Extra ${i + 1}`,
      captain: false,
      locked: false,
      substitute: true,
    };
  });
}

function resizeSquad(current: PlayerRow[], prefix: string, count: number): PlayerRow[] {
  const next = Math.min(30, Math.max(1, count));
  const rows = Array.from({ length: next }, (_, i) => {
    const existing = current[i];
    return existing ?? {
      id: `${prefix}-p${i + 1}`,
      name: `Player ${i + 1}`,
      captain: false,
      locked: false,
    };
  });
  if (!rows.some((row) => row.captain) && rows[0]) rows[0] = { ...rows[0], captain: true };
  return rows;
}

function shuffleSquad(rows: PlayerRow[]): PlayerRow[] {
  const slots = rows
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => !row.captain && !row.locked);
  const names = slots.map(({ row }) => row.name);
  for (let i = names.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const swap = names[i];
    names[i] = names[j]!;
    names[j] = swap!;
  }
  const next = rows.slice();
  slots.forEach(({ index }, slot) => {
    next[index] = { ...next[index]!, name: names[slot]! };
  });
  return next;
}

function SquadPlayerRow({
  player,
  index,
  teamName,
  canRemove,
  dragLabel,
  captainLabel,
  captainAriaLabel,
  lockAriaLabel,
  lockTitle,
  removeLabel,
  onCaptain,
  onName,
  onCommit,
  onLock,
  onRemove,
}: {
  player: PlayerRow;
  index: number;
  side: 'home' | 'away';
  teamName: string;
  canRemove: boolean;
  dragLabel: string;
  captainLabel: string;
  captainAriaLabel: string;
  lockAriaLabel: string;
  lockTitle: string;
  removeLabel: string;
  onCaptain: () => void;
  onName: (name: string) => void;
  onCommit: () => void;
  onLock: () => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: player.id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.45 : 1 }}
      className="flex items-center gap-1.5"
    >
      <button
        type="button"
        className="inline-flex size-9 shrink-0 cursor-grab items-center justify-center rounded-lg text-[var(--color-muted)] touch-none"
        aria-label={dragLabel}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-4" />
      </button>
      <button
        type="button"
        aria-label={captainAriaLabel}
        title={captainLabel}
        onClick={onCaptain}
        className={`inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
          player.captain
            ? 'bg-[var(--color-accent)] text-[var(--color-accent-fg)]'
            : 'border border-[var(--color-line)] text-[var(--color-muted)]'
        }`}
      >
        C
      </button>
      <Input
        value={player.name}
        onChange={(event) => onName(event.target.value)}
        onBlur={onCommit}
        className="h-9 text-sm"
        aria-label={`${teamName} player ${index + 1}`}
      />
      <button
        type="button"
        aria-pressed={player.locked || player.captain}
        aria-label={lockAriaLabel}
        title={lockTitle}
        disabled={player.captain}
        onClick={onLock}
        className={`inline-flex size-9 shrink-0 items-center justify-center rounded-lg border ${
          player.locked || player.captain
            ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/15 text-[var(--color-accent)]'
            : 'border-[var(--color-line)] text-transparent'
        }`}
      >
        <Check className="size-4" />
      </button>
      <button
        type="button"
        aria-label={removeLabel}
        disabled={!canRemove}
        onClick={onRemove}
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-[var(--color-danger)] disabled:opacity-30"
      >
        <Trash2 className="size-4" />
      </button>
    </div>
  );
}

export function FreeScoreboardSetup({
  eventId,
  eventName,
  initialHome,
  initialAway,
  initialSquad,
  onCancel,
}: {
  eventId: string;
  eventName: string;
  initialHome?: string | null;
  initialAway?: string | null;
  initialSquad?: InitialSquad | null;
  onCancel?: () => void;
}) {
  const router = useRouter();
  const { token } = useAuth();
  const copy = useCricketCopy();
  const board = useBoardCopy();
  const homeMarked = initialSquad?.homePlayers ?? [];
  const awayMarked = initialSquad?.awayPlayers ?? [];
  const homeHasExtras = homeMarked.some((player) => player.substitute);
  const awayHasExtras = awayMarked.some((player) => player.substitute);
  const homeSeed = playersFromSquad(
    'home',
    homeHasExtras ? homeMarked.filter((player) => !player.substitute) : homeMarked,
  );
  const awaySeed = playersFromSquad(
    'away',
    awayHasExtras ? awayMarked.filter((player) => !player.substitute) : awayMarked,
  );
  const homeExtraSeed = extraPlayers('home', homeMarked);
  const awayExtraSeed = extraPlayers('away', awayMarked);
  const [homeTeamName, setHomeTeamName] = useState(
    initialSquad?.homeTeamName?.trim() || initialHome?.trim() || 'Team A',
  );
  const [awayTeamName, setAwayTeamName] = useState(
    initialSquad?.awayTeamName?.trim() || initialAway?.trim() || 'Team B',
  );
  const [format, setFormat] = useState<CricketFormat>(initialSquad?.format ?? 'T20');
  const [maxOvers, setMaxOvers] = useState(String(initialSquad?.maxOvers ?? 20));
  const [ballsPerOver, setBallsPerOver] = useState(String(initialSquad?.ballsPerOver ?? 6));
  const [maxOversPerBowler, setMaxOversPerBowler] = useState(
    String(initialSquad?.maxOversPerBowler ?? 4),
  );
  const [maxBowlersAtLimit, setMaxBowlersAtLimit] = useState(
    String(initialSquad?.maxBowlersAtLimit ?? 5),
  );
  const [homeSquadSize, setHomeSquadSize] = useState(homeSeed.length);
  const [awaySquadSize, setAwaySquadSize] = useState(awaySeed.length);
  const [homePlayers, setHomePlayers] = useState(homeSeed);
  const [awayPlayers, setAwayPlayers] = useState(awaySeed);
  const [homeExtraCount, setHomeExtraCount] = useState(homeExtraSeed.length);
  const [awayExtraCount, setAwayExtraCount] = useState(awayExtraSeed.length);
  const [homeExtras, setHomeExtras] = useState(homeExtraSeed);
  const [awayExtras, setAwayExtras] = useState(awayExtraSeed);
  const savedNames = useRef(new Map([...homeSeed, ...awaySeed, ...homeExtraSeed, ...awayExtraSeed].map((player) => [player.id, player.name.trim()])));
  const [strikeRotationMode, setStrikeRotationMode] = useState<'AUTO' | 'MANUAL'>(
    initialSquad?.strikeRotationMode ?? 'AUTO',
  );
  const [tossWinnerSide, setTossWinnerSide] = useState<'home' | 'away'>('home');
  const [tossDecision, setTossDecision] = useState<'BAT' | 'BOWL'>('BAT');
  const [includeToss, setIncludeToss] = useState(true);
  const [tossDone, setTossDone] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function onHomeSquadSizeChange(raw: string) {
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    setHomeSquadSize(n);
    setHomePlayers((rows) => resizeSquad(rows, 'home', n));
  }

  function onAwaySquadSizeChange(raw: string) {
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    setAwaySquadSize(n);
    setAwayPlayers((rows) => resizeSquad(rows, 'away', n));
  }

  function onHomeExtraChange(raw: string) {
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    const capped = Math.min(15, Math.max(0, Math.min(n, 30 - homePlayers.length)));
    setHomeExtraCount(capped);
    setHomeExtras((rows) => resizeExtras(rows, 'home', capped));
  }

  function onAwayExtraChange(raw: string) {
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    const capped = Math.min(15, Math.max(0, Math.min(n, 30 - awayPlayers.length)));
    setAwayExtraCount(capped);
    setAwayExtras((rows) => resizeExtras(rows, 'away', capped));
  }

  function selectFormat(next: CricketFormat) {
    const preset = cricketFormatPreset(next);
    setFormat(next);
    setMaxOvers(String(preset.maxOvers));
    setBallsPerOver(String(preset.ballsPerOver));
    const limits = defaultBowlerLimits(preset.maxOvers, next);
    setMaxOversPerBowler(String(limits.maxOversPerBowler));
    setMaxBowlersAtLimit(String(limits.maxBowlersAtLimit));
  }

  function onMaxOversChange(raw: string) {
    setMaxOvers(raw);
    const overs = Number(raw);
    if (!Number.isFinite(overs) || overs < 0) return;
    if (format === 'CUSTOM') {
      const limits = defaultBowlerLimits(overs, 'CUSTOM');
      setMaxOversPerBowler(String(limits.maxOversPerBowler));
      setMaxBowlersAtLimit(String(limits.maxBowlersAtLimit));
    }
  }

  function onTossComplete(result: CoinTossResult) {
    setTossWinnerSide(result.winnerSide as 'home' | 'away');
    setTossDecision(result.decision);
    setTossDone(true);
  }

  async function create() {
    setLoading(true);
    setError('');
    try {
      const res = await api<{
        slug: string;
        editToken: string;
        url: string;
      }>(`/cricket/events/${eventId}/start`, {
        method: 'POST',
        token,
        body: JSON.stringify({
          title: eventName,
          homeTeamName,
          awayTeamName,
          homePlayers: [
            ...homePlayers
              .filter((p) => p.name.trim())
              .map((p) => ({ id: p.id, name: p.name.trim(), captain: p.captain, locked: p.locked, substitute: false })),
            ...homeExtras
              .filter((p) => p.name.trim())
              .map((p) => ({ id: p.id, name: p.name.trim(), captain: false, locked: false, substitute: true })),
          ],
          awayPlayers: [
            ...awayPlayers
              .filter((p) => p.name.trim())
              .map((p) => ({ id: p.id, name: p.name.trim(), captain: p.captain, locked: p.locked, substitute: false })),
            ...awayExtras
              .filter((p) => p.name.trim())
              .map((p) => ({ id: p.id, name: p.name.trim(), captain: false, locked: false, substitute: true })),
          ],
          format,
          maxOvers: Number(maxOvers),
          ballsPerOver: Number(ballsPerOver),
          inningsCount: cricketFormatPreset(format).inningsCount,
          maxOversPerBowler: Number(maxOversPerBowler),
          maxBowlersAtLimit: Number(maxBowlersAtLimit),
          strikeRotationMode,
          ...(includeToss
            ? { toss: { winnerSide: tossWinnerSide, decision: tossDecision } }
            : {}),
        }),
      });
      localStorage.setItem(`cricket-edit-${res.slug}`, res.editToken);
      router.push(`/sports/cricket/live/${res.slug}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create scoreboard');
    } finally {
      setLoading(false);
    }
  }

  async function commitName(playerId: string, raw: string) {
    const next = raw.trim().replace(/\s+/g, ' ');
    if (!token || !next || savedNames.current.get(playerId) === next) return;
    try {
      await api(`/cricket/events/${eventId}/players`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ id: playerId, name: next }),
      });
      savedNames.current.set(playerId, next);
    } catch (err) {
      setError(err instanceof Error ? err.message : board.couldNotOpen);
    }
  }

  function updatePlayer(side: 'home' | 'away', index: number, name: string) {
    const setter = side === 'home' ? setHomePlayers : setAwayPlayers;
    setter((rows) => rows.map((r, i) => (i === index ? { ...r, name } : r)));
  }

  function setCaptain(side: 'home' | 'away', index: number) {
    const setter = side === 'home' ? setHomePlayers : setAwayPlayers;
    setter((rows) => rows.map((row, i) => ({ ...row, captain: i === index })));
  }

  function toggleLocked(side: 'home' | 'away', index: number) {
    const setter = side === 'home' ? setHomePlayers : setAwayPlayers;
    setter((rows) =>
      rows.map((row, i) => (i === index ? { ...row, locked: !row.locked } : row)),
    );
  }

  function removePlayer(side: 'home' | 'away', index: number) {
    const current = side === 'home' ? homePlayers : awayPlayers;
    if (current.length < 2) return;
    const person = current[index];
    const name = person?.name.trim().replace(/\s+/g, ' ') ?? '';
    if (name && !/^Player \d+$/.test(name)) {
      if (!window.confirm(board.removePlayerMoney)) return;
      if (token) {
        void api(`/cricket/events/${eventId}/players/remove`, {
          method: 'POST',
          token,
          body: JSON.stringify({ name }),
        }).catch((err: Error) => setError(err.message));
      }
    }
    const next = current.filter((_, i) => i !== index);
    if (!next.some((row) => row.captain) && next[0]) next[0] = { ...next[0], captain: true };
    if (side === 'home') {
      setHomePlayers(next);
      setHomeSquadSize(next.length);
    } else {
      setAwayPlayers(next);
      setAwaySquadSize(next.length);
    }
  }

  function applyImported(incoming: string[]) {
    const queue = incoming.map((name) => name.trim()).filter((name) => name && !/^Player \d+$/.test(name));
    function fill(rows: PlayerRow[], prefix: string) {
      const next = rows.map((row) => {
        if (queue.length > 0 && /^Player \d+$/.test(row.name)) return { ...row, name: queue.shift()! };
        return row;
      });
      while (queue.length > 0 && next.length < 30) {
        next.push({ id: `${prefix}-x${next.length + 1}`, name: queue.shift()!, captain: false, locked: false });
      }
      return next;
    }
    const home = fill(homePlayers, 'home');
    const away = fill(awayPlayers, 'away');
    setHomePlayers(home);
    setAwayPlayers(away);
    setHomeSquadSize(home.length);
    setAwaySquadSize(away.length);
  }

  const otherEvents = useQuery({
    queryKey: ['cricket-events'],
    queryFn: () => api<Array<{ id: string; name: string; matchCount: number }>>('/cricket/events', { token }),
    enabled: !!token,
  });

  function shuffleBoth() {
    setHomePlayers((rows) => shuffleSquad(rows));
    setAwayPlayers((rows) => shuffleSquad(rows));
  }

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const [draggingId, setDraggingId] = useState<string | null>(null);

  function sideOf(id: string): 'home' | 'away' | null {
    if (homePlayers.some((row) => row.id === id)) return 'home';
    if (awayPlayers.some((row) => row.id === id)) return 'away';
    return null;
  }

  function onDragEnd(event: DragEndEvent) {
    setDraggingId(null);
    const activeId = String(event.active.id);
    const overId = event.over ? String(event.over.id) : '';
    if (!overId || activeId === overId) return;
    const from = sideOf(activeId);
    const to = sideOf(overId);
    if (!from || !to) return;
    if (from === to) {
      const rows = from === 'home' ? homePlayers : awayPlayers;
      const next = arrayMove(rows, rows.findIndex((row) => row.id === activeId), rows.findIndex((row) => row.id === overId));
      if (from === 'home') setHomePlayers(next);
      else setAwayPlayers(next);
      return;
    }
    const source = from === 'home' ? homePlayers : awayPlayers;
    const dest = to === 'home' ? homePlayers : awayPlayers;
    if (source.length < 2) return;
    const moving = source.find((row) => row.id === activeId);
    if (!moving) return;
    const sourceNext = source.filter((row) => row.id !== activeId);
    if (!sourceNext.some((row) => row.captain) && sourceNext[0]) sourceNext[0] = { ...sourceNext[0], captain: true };
    const destNext = dest.slice();
    const index = destNext.findIndex((row) => row.id === overId);
    destNext.splice(index < 0 ? destNext.length : index, 0, { ...moving, captain: false });
    if (from === 'home') {
      setHomePlayers(sourceNext);
      setAwayPlayers(destNext);
      setHomeSquadSize(sourceNext.length);
      setAwaySquadSize(destNext.length);
    } else {
      setAwayPlayers(sourceNext);
      setHomePlayers(destNext);
      setAwaySquadSize(sourceNext.length);
      setHomeSquadSize(destNext.length);
    }
  }

  const dragging = [...homePlayers, ...awayPlayers].find((row) => row.id === draggingId);

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <SportNav />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        <Link href="/sports/cricket/events" className="text-sm text-[var(--color-muted)] hover:text-[var(--color-ink)]">
          {copy.backEvents}
        </Link>
        <h1 className="font-display mt-4 text-3xl font-bold">
          {onCancel ? copy.newMatch : eventName}
        </h1>
        <p className="mt-2 text-[var(--color-muted)]">
          {onCancel ? `${eventName}. ${copy.setupSeries}` : copy.setupFresh}
        </p>

        <div className="gaming-card mt-8 space-y-6 rounded-xl p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>{copy.homeTeam}</Label>
              <Input className="mt-1" value={homeTeamName} onChange={(e) => setHomeTeamName(e.target.value)} />
            </div>
            <div>
              <Label>{copy.awayTeam}</Label>
              <Input className="mt-1" value={awayTeamName} onChange={(e) => setAwayTeamName(e.target.value)} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>{playersInSquad(copy, homeTeamName)}</Label>
              <Input
                type="number"
                min={1}
                max={30}
                className="mt-1"
                value={homeSquadSize}
                onChange={(e) => onHomeSquadSizeChange(e.target.value)}
              />
            </div>
            <div>
              <Label>{playersInSquad(copy, awayTeamName)}</Label>
              <Input
                type="number"
                min={1}
                max={30}
                className="mt-1"
                value={awaySquadSize}
                onChange={(e) => onAwaySquadSizeChange(e.target.value)}
              />
            </div>
            <div>
              <Label>{copy.additionalPlayers} · {homeTeamName}</Label>
              <Input
                type="number"
                min={0}
                max={15}
                className="mt-1"
                value={homeExtraCount}
                onChange={(e) => onHomeExtraChange(e.target.value)}
              />
            </div>
            <div>
              <Label>{copy.additionalPlayers} · {awayTeamName}</Label>
              <Input
                type="number"
                min={0}
                max={15}
                className="mt-1"
                value={awayExtraCount}
                onChange={(e) => onAwayExtraChange(e.target.value)}
              />
            </div>
          </div>
          <p className="text-xs text-[var(--color-muted)]">{copy.additionalHint}</p>

          <div>
            <Label>{copy.format}</Label>
            <div className="mt-2 flex flex-wrap gap-2">
              {(Object.keys(CRICKET_FORMAT_PRESETS) as CricketFormat[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => selectFormat(f)}
                  className={`rounded-md px-4 py-2 text-sm font-semibold ${
                    format === f
                      ? 'bg-[var(--color-accent)] text-[#041018]'
                      : 'border border-[var(--color-line)]'
                  }`}
                >
                    {formatName(copy, f, CRICKET_FORMAT_PRESETS[f].label)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>{copy.oversPerInnings}</Label>
              <Input
                type="number"
                min={0}
                max={300}
                className="mt-1"
                value={maxOvers}
                onChange={(e) => onMaxOversChange(e.target.value)}
                placeholder={format === 'CUSTOM' ? copy.exampleOvers : '20'}
              />
            </div>
            <div>
              <Label>{copy.ballsPerOver}</Label>
              <Input
                type="number"
                min={4}
                max={10}
                className="mt-1"
                value={ballsPerOver}
                onChange={(e) => setBallsPerOver(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>{copy.maxOversBowler}</Label>
              <Input
                type="number"
                min={1}
                max={50}
                className="mt-1"
                value={maxOversPerBowler}
                onChange={(e) => setMaxOversPerBowler(e.target.value)}
              />
            </div>
            <div>
              <Label>{copy.bowlersAtMax}</Label>
              <Input
                type="number"
                min={1}
                max={30}
                className="mt-1"
                value={maxBowlersAtLimit}
                onChange={(e) => setMaxBowlersAtLimit(e.target.value)}
              />
            </div>
          </div>
          <p className="text-xs text-[var(--color-muted)]">
            {bowlerLimitText(
              copy,
              maxOversPerBowler || '—',
              maxBowlersAtLimit || '—',
              String(Math.max(1, Number(maxOversPerBowler) - 1) || '—'),
            )}
          </p>

          <div>
            <Label>{copy.strikeRotation}</Label>
            <div className="mt-2 flex gap-2">
              {(['AUTO', 'MANUAL'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setStrikeRotationMode(mode)}
                  className={`rounded-md px-4 py-2 text-sm font-semibold ${
                    strikeRotationMode === mode
                      ? 'bg-[var(--color-accent)] text-[#041018]'
                      : 'border border-[var(--color-line)]'
                  }`}
                >
                  {mode === 'AUTO' ? copy.autoRules : copy.manual}
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs text-[var(--color-muted)]">
              {copy.strikeHelp}
            </p>
          </div>

          <div className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)]/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="text-sm font-semibold">{copy.toss}</Label>
              <label className="flex items-center gap-2 text-xs text-[var(--color-muted)]">
                <input
                  type="checkbox"
                  checked={includeToss}
                  onChange={(e) => {
                    setIncludeToss(e.target.checked);
                    if (!e.target.checked) setTossDone(false);
                  }}
                />
                {copy.recordToss}
              </label>
            </div>
            {includeToss ? (
              <div className="mt-3">
                <CricketCoinToss
                  homeName={homeTeamName || copy.homeTeam}
                  awayName={awayTeamName || copy.awayTeam}
                  homeSide="home"
                  awaySide="away"
                  onComplete={onTossComplete}
                />
              </div>
            ) : (
              <p className="mt-2 text-xs text-[var(--color-muted)]">
                {copy.tossLater}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-[var(--color-muted)]">
              {copy.captainHint} {copy.dragHint}
            </p>
            <Button type="button" variant="secondary" onClick={shuffleBoth}>
              <Shuffle />
              {copy.shuffle}
            </Button>
          </div>

          <ImportPlayers
            events={(otherEvents.data ?? []).map((row) => ({ id: row.id, name: row.name }))}
            currentId={eventId}
            loadNames={async (sourceId) => {
              const source = await api<{ squad?: InitialSquad | null }>(`/cricket/events/${sourceId}`, { token });
              return [...(source.squad?.homePlayers ?? []), ...(source.squad?.awayPlayers ?? [])]
                .map((player) => player.name)
                .filter((name) => name.trim() && !/^Player \d+$/.test(name.trim()));
            }}
            onImport={(_sourceId, names) => applyImported(names)}
          />

          <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={(event) => setDraggingId(String(event.active.id))}
            onDragEnd={onDragEnd}
            onDragCancel={() => setDraggingId(null)}
          >
            <div className="grid gap-6 sm:grid-cols-2">
              {([
                ['home', homeTeamName, homePlayers] as const,
                ['away', awayTeamName, awayPlayers] as const,
              ]).map(([side, teamName, players]) => (
                <div key={side}>
                  <p className="mb-2 text-sm font-semibold">{squadHeading(copy, teamName, players.length)}</p>
                  <SortableContext items={players.map((player) => player.id)} strategy={verticalListSortingStrategy}>
                    <div className="max-h-72 space-y-1 overflow-y-auto">
                      {players.map((player, index) => (
                        <SquadPlayerRow
                          key={player.id}
                          player={player}
                          index={index}
                          side={side}
                          teamName={teamName}
                          canRemove={players.length >= 2}
                          dragLabel={copy.dragPlayer}
                          captainLabel={copy.captain}
                          captainAriaLabel={captainAria(copy, player.name, player.captain)}
                          lockAriaLabel={lockAria(copy, player.name, player.locked || player.captain)}
                          lockTitle={player.captain ? copy.captain : player.locked ? copy.staysOnShuffle : copy.tickToKeep}
                          removeLabel={board.playerRemoved}
                          onCaptain={() => setCaptain(side, index)}
                          onName={(name) => updatePlayer(side, index, name)}
                          onCommit={() => void commitName(player.id, player.name)}
                          onLock={() => toggleLocked(side, index)}
                          onRemove={() => removePlayer(side, index)}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </div>
              ))}
            </div>
            <DragOverlay>
              {dragging ? (
                <div className="rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2 text-sm shadow">
                  {dragging.name}
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>

          {(homeExtras.length > 0 || awayExtras.length > 0) && (
            <div className="grid gap-6 sm:grid-cols-2">
              {([
                ['home', homeTeamName, homeExtras, setHomeExtras] as const,
                ['away', awayTeamName, awayExtras, setAwayExtras] as const,
              ]).map(([side, teamName, players, setPlayers]) => (
                <div key={`${side}-extra`}>
                  <p className="mb-2 text-sm font-semibold">
                    {copy.additionalPlayers} · {teamName} ({players.length})
                  </p>
                  <div className="space-y-1">
                    {players.map((player, index) => (
                      <Input
                        key={player.id}
                        value={player.name}
                        onChange={(event) => {
                          const name = event.target.value;
                          setPlayers((rows) => rows.map((row, i) => (i === index ? { ...row, name } : row)));
                        }}
                        onBlur={() => {
                          if (savedNames.current.has(player.id)) void commitName(player.id, player.name);
                        }}
                        className="h-9 text-sm"
                        aria-label={`${copy.additionalPlayers} ${teamName} ${index + 1}`}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {error && <p className="text-sm text-red-700">{error}</p>}

          <div className="flex flex-wrap gap-2">
            <Button onClick={create} disabled={loading || !token || (includeToss && !tossDone)}>
              {loading ? copy.starting : includeToss && !tossDone ? copy.completeToss : copy.startPlaying}
            </Button>
            {onCancel && (
              <Button type="button" variant="outline" onClick={onCancel} disabled={loading}>
                {copy.backToSeries}
              </Button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
