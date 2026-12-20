'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  CricketInningsStatus,
  REALTIME_EVENTS,
  teamsFromCricketToss,
  bowlingLegalBallsFromRows,
  canSelectBowler,
  defaultBowlerLimits,
  CRICKET_FORMAT_PRESETS,
  cricketFormatPreset,
  type BowlerLimitSettings,
  type CricketFormat,
  type CricketBallInput,
  type CricketCorrectLimitsInput,
  type CricketReassignBallInput,
  type CricketRenameOnBoardInput,
  type CricketScoreboard,
  type CricketWicketType,
} from '@bracket/shared';
import { ArrowLeftRight, ChevronDown, CloudRain, MoreHorizontal, Settings, Undo2 } from 'lucide-react';
import { io } from 'socket.io-client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { CricketCoinToss } from '@/components/cricket-coin-toss-dynamic';
import { CricketFixPanel } from '@/components/cricket-fix-panel';
import { api } from '@/lib/api';
import { endReasonLabel, localizeCricketResult, localizeDismissal, useCricketCopy, wicketLabel } from '@/lib/cricket-copy';
import type { Match, Team, Tournament } from '@/lib/types';

const SETUP_FORMATS = Object.keys(CRICKET_FORMAT_PRESETS) as CricketFormat[];

function parseSetupOvers(value: string, label = 'Overs') {
  const maxOvers = Number(value);
  if (!Number.isFinite(maxOvers) || maxOvers < 0 || maxOvers > 300) {
    throw new Error(`${label} must be between 0 (unlimited) and 300`);
  }
  return maxOvers;
}

function parseBallsPerOver(value: string) {
  const ballsPerOver = Number(value);
  if (!Number.isFinite(ballsPerOver) || ballsPerOver < 4 || ballsPerOver > 10) {
    throw new Error('Balls per over must be between 4 and 10');
  }
  return ballsPerOver;
}

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? 'http://localhost:3001';

const scoreField =
  'h-9 w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-2 text-sm';

const padBtn =
  'flex h-11 items-center justify-center rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] text-sm font-semibold text-[var(--color-ink)] transition active:translate-y-px disabled:opacity-40 sm:h-12';

const iconBtn =
  'inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] text-[var(--color-ink)] transition active:translate-y-px disabled:opacity-40 sm:size-9';

const setRow = (hot: boolean) =>
  `flex h-11 overflow-hidden rounded-xl border bg-[var(--color-surface)] ${
    hot ? 'border-sky-500' : 'border-[var(--color-line)]'
  }`;

const setSelect =
  'h-full w-full appearance-none bg-transparent pl-3 pr-8 text-sm text-[var(--color-ink)] outline-none';

const setBtn =
  'h-full shrink-0 border-l border-inherit bg-[var(--color-accent)] px-4 text-sm font-semibold text-[var(--color-accent-fg)] transition active:brightness-95 disabled:opacity-40';

type TournamentProps = {
  variant?: 'tournament';
  match: Match;
  tournament: Tournament;
  token: string;
  canEdit: boolean;
  /** Corner score only. Used on the public site while someone else is scoring. */
  scoreOnly?: boolean;
};

type StandaloneProps = {
  variant: 'standalone';
  slug: string;
  editToken?: string;
  canEdit: boolean;
  scoreOnly?: boolean;
};

type Props = TournamentProps | StandaloneProps;

function isStandalone(p: Props): p is StandaloneProps {
  return p.variant === 'standalone';
}

function playersForTeam(team?: { players?: Array<{ id: string; name: string }> } | null) {
  return team?.players ?? [];
}

/** Match cards do not always nest the squad. The tournament team list does. */
function withRoster<T extends { id: string; players?: Array<{ id: string; name: string }> } | null | undefined>(
  team: T,
  tournament: { teams?: Array<{ id: string; players?: Array<{ id: string; name: string }> }> } | null,
): T {
  if (!team) return team;
  if (team.players?.length) return team;
  const listed = tournament?.teams?.find((item) => item.id === team.id);
  if (!listed?.players?.length) return team;
  return { ...team, players: listed.players };
}

function playerOptions(
  players: Array<{ id: string; name: string }>,
  excludeId?: string | null,
) {
  return excludeId ? players.filter((p) => p.id !== excludeId) : players;
}

function bowlerOptions(
  players: Array<{ id: string; name: string }>,
  lastOverBowlerId?: string | null,
  overCompletePending = false,
  bowlingLegalBalls?: Record<string, number>,
  limits?: BowlerLimitSettings,
) {
  let list = players;
  if (overCompletePending && lastOverBowlerId) {
    list = list.filter((p) => p.id !== lastOverBowlerId);
  }
  if (bowlingLegalBalls && limits) {
    list = list.filter((p) => canSelectBowler(p.id, bowlingLegalBalls, limits));
  }
  return list;
}

function CricketScoreFloat({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    setMounted(true);
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setCompact(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  if (!mounted) return null;
  if (compact) {
    return (
      <div className="sticky top-[calc(var(--header-h)+env(safe-area-inset-top,0px)+0.35rem)] z-30 mb-3 rounded-2xl border border-[var(--color-line)] bg-[var(--color-card)] px-3 py-2.5 text-center shadow-[var(--shadow-card)]">
        {children}
      </div>
    );
  }
  return createPortal(
    <div className="fixed right-3 top-[6.6rem] z-[45] w-40 rounded-2xl border border-[var(--color-line)] bg-[var(--color-card)]/95 px-3 py-2.5 text-center shadow-[var(--shadow-pop)] backdrop-blur-md">
      {children}
    </div>,
    document.body,
  );
}

export function CricketScoreboardPanel(props: Props) {
  const router = useRouter();
  const copy = useCricketCopy();
  const standalone = isStandalone(props);
  const match = standalone ? null : props.match;
  const tournament = standalone ? null : props.tournament;
  const homeSquad = standalone ? null : withRoster(match!.homeTeam, tournament);
  const awaySquad = standalone ? null : withRoster(match!.awayTeam, tournament);
  const token = standalone ? props.editToken : props.token;
  const canEdit = props.canEdit;
  const slug = standalone ? props.slug : props.tournament.slug;
  const boardKey = standalone ? ['cricket-standalone', slug] : ['cricket', match!.id];
  const apiBase = standalone
    ? `/cricket/standalone/${slug}`
    : `/matches/${match!.id}/cricket`;

  const apiOpts = (method: string, body?: unknown) => ({
    method,
    ...(standalone
      ? {
          headers: { 'x-cricket-edit-token': token ?? '' },
          body: body ? JSON.stringify(body) : undefined,
        }
      : {
          token,
          body: body ? JSON.stringify(body) : undefined,
        }),
  });

  const qc = useQueryClient();
  const [error, setError] = useState('');
  const [wicketOpen, setWicketOpen] = useState(false);
  const [extraOpen, setExtraOpen] = useState<'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE' | null>(null);
  const [dock, setDock] = useState<null | 'dls' | 'more'>(null);
  const [fixOpen, setFixOpen] = useState(false);
  const [sheet, setSheet] = useState<'board' | 1 | 2>('board');
  const [sheetPart, setSheetPart] = useState<'batting' | 'bowling'>('batting');
  const [wicketType, setWicketType] = useState<CricketWicketType>('LBW');
  const [dismissedId, setDismissedId] = useState('');
  const [fielderId, setFielderId] = useState('');
  const [dlsOvers, setDlsOvers] = useState('');

  const [setupFormat, setSetupFormat] = useState<CricketFormat>('T20');
  const [customMaxOvers, setCustomMaxOvers] = useState('20');
  const [customBallsPerOver, setCustomBallsPerOver] = useState('6');
  const [maxOversPerBowler, setMaxOversPerBowler] = useState('4');
  const [maxBowlersAtLimit, setMaxBowlersAtLimit] = useState('5');
  const [strikeRotationMode, setStrikeRotationMode] = useState<'AUTO' | 'MANUAL'>('AUTO');
  const [inningsNum, setInningsNum] = useState(1);
  const [battingSide, setBattingSide] = useState<'home' | 'away'>('home');
  const [battingTeamId, setBattingTeamId] = useState(match?.homeTeamId ?? 'home');
  const [bowlingTeamId, setBowlingTeamId] = useState(match?.awayTeamId ?? 'away');
  const [strikerId, setStrikerId] = useState('');
  const [nonStrikerId, setNonStrikerId] = useState('');
  const [bowlerId, setBowlerId] = useState('');
  const [newBowlerId, setNewBowlerId] = useState('');
  const [newBatsmanId, setNewBatsmanId] = useState('');
  const [wicketPending, setWicketPending] = useState(false);
  const [tossWinnerId, setTossWinnerId] = useState(
    standalone ? 'home' : (match?.homeTeamId ?? ''),
  );
  const [tossDecision, setTossDecision] = useState<'BAT' | 'BOWL'>('BAT');

  const homeSide = standalone ? 'home' : (match?.homeTeamId ?? 'home');
  const awaySide = standalone ? 'away' : (match?.awayTeamId ?? 'away');

  const enableToss =
    standalone ||
    (tournament?.settings as { enableToss?: boolean } | undefined)?.enableToss ===
      true;

  const { data: board, isLoading } = useQuery({
    queryKey: boardKey,
    queryFn: () => api<CricketScoreboard>(apiBase),
  });

  useEffect(() => {
    const key = standalone
      ? (['cricket-standalone', slug] as const)
      : (['cricket', match!.id] as const);
    const roomId = standalone ? `standalone:${slug}` : tournament!.id;
    const watchedId = standalone ? slug : match!.id;
    const s = io(WS_URL, { transports: ['websocket'] });
    const join = () => {
      s.emit('tournament:join', { tournamentId: roomId });
    };
    if (s.connected) join();
    s.on('connect', join);
    const onCricket = (payload: { matchId: string; scoreboard: CricketScoreboard }) => {
      if (payload.matchId === watchedId) {
        qc.setQueryData(key, payload.scoreboard);
      }
    };
    s.on(REALTIME_EVENTS.CRICKET_UPDATED, onCricket);
    return () => {
      s.off('connect', join);
      s.off(REALTIME_EVENTS.CRICKET_UPDATED, onCricket);
      if (s.connected) s.emit('tournament:leave', { tournamentId: roomId });
      s.disconnect();
    };
  }, [standalone, slug, tournament?.id, match?.id, qc]);

  const battingTeam = useMemo(() => {
    if (standalone) {
      return battingSide === 'home'
        ? { players: board?.homeRoster ?? [] }
        : { players: board?.awayRoster ?? [] };
    }
    return match!.homeTeamId === battingTeamId ? homeSquad : awaySquad;
  }, [standalone, battingSide, board, battingTeamId, match, homeSquad, awaySquad]);

  const bowlingTeam = useMemo(() => {
    if (standalone) {
      return battingSide === 'home'
        ? { players: board?.awayRoster ?? [] }
        : { players: board?.homeRoster ?? [] };
    }
    return match!.homeTeamId === bowlingTeamId ? homeSquad : awaySquad;
  }, [standalone, battingSide, board, bowlingTeamId, match, homeSquad, awaySquad]);

  const activeInnings = board?.innings.find(
    (i) => i.status === CricketInningsStatus.IN_PROGRESS,
  );
  const scoreInnings =
    activeInnings ??
    [...(board?.innings ?? [])].reverse().find((inn) => inn.status !== 'NOT_STARTED');

  const maxWickets = activeInnings?.maxWicketsForInnings ?? board?.maxWickets ?? 10;
  const lastManStanding =
    !!activeInnings && activeInnings.wickets >= maxWickets - 1;
  const needsStriker = !!activeInnings && !activeInnings.strikerId;
  const needsNonStriker =
    !!activeInnings && !activeInnings.nonStrikerId && !lastManStanding;
  const needsNewBatsman = needsStriker || needsNonStriker;
  const needsBowlerChange = !!activeInnings && activeInnings.overCompletePending;
  const isManualStrike = (board?.strikeRotationMode ?? 'AUTO') === 'MANUAL';
  const regularDone = (board?.innings ?? []).filter(
    (inn) => !inn.isSuperOver && inn.status === 'COMPLETED',
  ).length;
  const matchDone =
    (board?.format ?? 'T20') !== 'TEST' &&
    regularDone >= 2 &&
    !board?.resultPending &&
    !activeInnings &&
    !board?.superOverPending;
  const canRecordBall =
    !!activeInnings &&
    !needsNewBatsman &&
    !needsBowlerChange &&
    !!activeInnings.strikerId &&
    !!activeInnings.currentBowlerId;

  const activeBattingRoster = useMemo(() => {
    if (!activeInnings) return [];
    if (standalone) {
      const rows = activeInnings.battingTeamId === 'home'
        ? board?.homeRoster ?? []
        : board?.awayRoster ?? [];
      return rows.filter((player) => !player.substitute);
    }
    return activeInnings.battingTeamId === match!.homeTeamId
      ? homeSquad?.players ?? []
      : awaySquad?.players ?? [];
  }, [activeInnings, standalone, board, match, homeSquad, awaySquad]);

  const activeBowlingRoster = useMemo(() => {
    if (!activeInnings) return [];
    if (standalone) {
      const rows = activeInnings.bowlingTeamId === 'home'
        ? board?.homeRoster ?? []
        : board?.awayRoster ?? [];
      return rows.filter((player) => !player.substitute);
    }
    return activeInnings.bowlingTeamId === match!.homeTeamId
      ? homeSquad?.players ?? []
      : awaySquad?.players ?? [];
  }, [activeInnings, standalone, board, match, homeSquad, awaySquad]);

  const bowlerLimitSettings = useMemo((): BowlerLimitSettings | undefined => {
    if (!board) return undefined;
    return {
      maxOversPerBowler: board.maxOversPerBowler,
      maxBowlersAtLimit: board.maxBowlersAtLimit,
      ballsPerOver: board.ballsPerOver,
    };
  }, [board]);

  const activeBowlingLegalBalls = useMemo(() => {
    if (!activeInnings) return {};
    return bowlingLegalBallsFromRows(activeInnings.bowling);
  }, [activeInnings]);

  const availableBatsmen = useMemo(() => {
    if (!activeInnings) return [];
    const outIds = new Set(
      activeInnings.batting.filter((b) => b.isOut).map((b) => b.playerId),
    );
    const atCrease = new Set(
      [activeInnings.strikerId, activeInnings.nonStrikerId].filter(Boolean),
    );
    return activeBattingRoster.filter(
      (p) => !outIds.has(p.id) && !atCrease.has(p.id),
    );
  }, [activeInnings, activeBattingRoster]);

  const creaseBatsmen = useMemo(() => {
    if (!activeInnings) return [];
    return activeBattingRoster.filter(
      (p) =>
        p.id === activeInnings.strikerId || p.id === activeInnings.nonStrikerId,
    );
  }, [activeInnings, activeBattingRoster]);

  const incomingBatsmenOptions = useMemo(
    () => availableBatsmen.filter((p) => p.id !== dismissedId),
    [availableBatsmen, dismissedId],
  );

  function playerName(id: string | null | undefined) {
    if (!id) return null;
    return (
      activeBattingRoster.find((p) => p.id === id)?.name ??
      activeInnings?.batting.find((b) => b.playerId === id)?.playerName ??
      null
    );
  }

  useEffect(() => {
    if (!board?.configured) return;
    setCustomMaxOvers(String(board.maxOvers));
    setCustomBallsPerOver(String(board.ballsPerOver));
    setMaxOversPerBowler(String(board.maxOversPerBowler));
    setMaxBowlersAtLimit(String(board.maxBowlersAtLimit));
    if (board.format) setSetupFormat(board.format);
  }, [
    board?.configured,
    board?.maxOvers,
    board?.ballsPerOver,
    board?.maxOversPerBowler,
    board?.maxBowlersAtLimit,
    board?.format,
  ]);

  const nextInnings = useMemo(() => {
    if (!board) return null;
    const played = board.innings.filter((i) => !i.isSuperOver).length;
    const n = Math.min(Math.max(board.inningsCount, 1), played + 1);
    const homeKey = standalone ? 'home' : match?.homeTeamId;
    const awayKey = standalone ? 'away' : match?.awayTeamId;
    if (!board.toss || !homeKey || !awayKey) {
      return { n, batting: null as string | null, bowling: null as string | null };
    }
    const first = teamsFromCricketToss(board.toss, homeKey, awayKey);
    let useFirst = n % 2 === 1;
    if (board.followOn?.enforced && n >= 3) useFirst = n === 4;
    return {
      n,
      batting: useFirst ? first.battingTeamId : first.bowlingTeamId,
      bowling: useFirst ? first.bowlingTeamId : first.battingTeamId,
    };
  }, [board, standalone, match?.homeTeamId, match?.awayTeamId]);

  useEffect(() => {
    if (!nextInnings?.batting || !nextInnings.bowling) return;
    setInningsNum(nextInnings.n);
    if (standalone) {
      setBattingSide(nextInnings.batting as 'home' | 'away');
    } else {
      setBattingTeamId(nextInnings.batting);
      setBowlingTeamId(nextInnings.bowling);
    }
  }, [nextInnings, standalone]);

  function buildSetupPayload() {
    return {
      format: setupFormat,
      strikeRotationMode,
      maxOvers: parseSetupOvers(customMaxOvers),
      ballsPerOver: parseBallsPerOver(customBallsPerOver),
      maxOversPerBowler: parseSetupOvers(maxOversPerBowler, 'Max overs per bowler'),
      maxBowlersAtLimit: parseSetupOvers(maxBowlersAtLimit, 'Bowlers at max'),
      inningsCount: cricketFormatPreset(setupFormat).inningsCount,
    };
  }

  function selectSetupFormat(format: CricketFormat) {
    setSetupFormat(format);
    const preset = cricketFormatPreset(format);
    setCustomMaxOvers(String(preset.maxOvers));
    setCustomBallsPerOver(String(preset.ballsPerOver));
    const limits = defaultBowlerLimits(preset.maxOvers, format);
    setMaxOversPerBowler(String(limits.maxOversPerBowler));
    setMaxBowlersAtLimit(String(limits.maxBowlersAtLimit));
  }

  const matchScoringStarted = !!board?.innings.some((i) => i.legalBalls > 0);
  const needsToss =
    enableToss && inningsNum === 1 && !board?.toss && !matchScoringStarted;

  const tossMut = useMutation({
    mutationFn: () =>
      api<CricketScoreboard>(
        `${apiBase}/toss`,
        apiOpts(
          'POST',
          standalone
            ? {
                winnerSide: tossWinnerId as 'home' | 'away',
                decision: tossDecision,
              }
            : {
                winnerTeamId: tossWinnerId,
                decision: tossDecision,
              },
        ),
      ),
    onSuccess: (data) => {
      qc.setQueryData(boardKey, data);
      setError('');
    },
    onError: (e: Error) => setError(e.message),
  });

  const parsedCustomOvers = Number(customMaxOvers);
  const inningsMaxOvers =
    activeInnings?.revisedMaxOvers ??
    board?.maxOvers ??
    (Number.isFinite(parsedCustomOvers) ? parsedCustomOvers : 20);

  const startMut = useMutation({
    mutationFn: async () => {
      if (!board?.configured) {
        await api(`${apiBase}/setup`, apiOpts('POST', buildSetupPayload()));
      }

      const inningsNumber = nextInnings?.n ?? inningsNum;
      const side = nextInnings?.batting ?? (standalone ? battingSide : battingTeamId);
      const bowlSide = nextInnings?.bowling ?? bowlingTeamId;

      return api(
        `${apiBase}/innings/start`,
        apiOpts(
          'POST',
          standalone
            ? {
                inningsNumber,
                battingSide: side,
                strikerId,
                nonStrikerId,
                bowlerId,
              }
            : {
                inningsNumber,
                battingTeamId: side,
                bowlingTeamId: bowlSide,
                strikerId,
                nonStrikerId,
                bowlerId,
              },
        ),
      );
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: boardKey }),
    onError: (e: Error) => setError(e.message),
  });

  const ballMut = useMutation({
    mutationFn: (body: CricketBallInput) =>
      api<CricketScoreboard>(`${apiBase}/ball`, apiOpts('POST', body)),
    onSuccess: (data) => {
      qc.setQueryData(boardKey, data);
      setWicketOpen(false);
      setExtraOpen(null);
      setError('');
    },
    onError: (e: Error) => setError(e.message),
  });

  const undoMut = useMutation({
    mutationFn: () =>
      api<
        CricketScoreboard & {
          undone: {
            isWicket: boolean;
            wicketType: CricketWicketType | null;
            dismissedPlayerId: string | null;
            fielderId: string | null;
            incomingId: string | null;
          } | null;
        }
      >(`${apiBase}/undo`, apiOpts('POST')),
    onSuccess: (data) => {
      const { undone, ...board } = data;
      qc.setQueryData(boardKey, board);
      setError('');
      if (undone?.wicketType || undone?.dismissedPlayerId) {
        setWicketOpen(true);
        setExtraOpen(null);
        setDock(null);
        if (undone.wicketType) setWicketType(undone.wicketType);
        setDismissedId(undone.dismissedPlayerId ?? '');
        setFielderId(undone.fielderId ?? '');
        setNewBatsmanId(undone.incomingId ?? '');
      }
    },
    onError: (e: Error) => setError(e.message),
  });

  const bowlerMut = useMutation({
    mutationFn: () =>
      api<CricketScoreboard>(`${apiBase}/bowler`, apiOpts('POST', { bowlerId: newBowlerId })),
    onSuccess: (data) => qc.setQueryData(boardKey, data),
    onError: (e: Error) => setError(e.message),
  });

  const batsmenMut = useMutation({
    mutationFn: (body: { strikerId?: string; nonStrikerId?: string }) =>
      api<CricketScoreboard>(`${apiBase}/batsmen`, apiOpts('POST', body)),
    onSuccess: (data) => {
      qc.setQueryData(boardKey, data);
      setNewBatsmanId('');
      setError('');
    },
    onError: (e: Error) => setError(e.message),
  });

  const fixLimitsMut = useMutation({
    mutationFn: (body: CricketCorrectLimitsInput) =>
      api<CricketScoreboard>(`${apiBase}/correct`, apiOpts('POST', body)),
    onSuccess: (data) => {
      qc.setQueryData(boardKey, data);
      setError('');
    },
    onError: (e: Error) => setError(e.message),
  });

  const fixBallMut = useMutation({
    mutationFn: (body: CricketReassignBallInput) =>
      api<CricketScoreboard>(`${apiBase}/balls/reassign`, apiOpts('POST', body)),
    onSuccess: (data) => {
      qc.setQueryData(boardKey, data);
      setError('');
    },
    onError: (e: Error) => setError(e.message),
  });

  const subMut = useMutation({
    mutationFn: (body: { fromId: string; toId: string; moveScore?: boolean }) =>
      api<CricketScoreboard>(`${apiBase}/substitute`, apiOpts('POST', body)),
    onSuccess: (data) => {
      qc.setQueryData(boardKey, data);
      setError('');
    },
    onError: (e: Error) => setError(e.message),
  });

  const fixNameMut = useMutation({
    mutationFn: (body: CricketRenameOnBoardInput) =>
      api<CricketScoreboard>(`${apiBase}/players/rename`, apiOpts('POST', body)),
    onSuccess: (data) => {
      qc.setQueryData(boardKey, data);
      setError('');
    },
    onError: (e: Error) => setError(e.message),
  });

  const swapStrikeMut = useMutation({
    mutationFn: () => api<CricketScoreboard>(`${apiBase}/swap-strike`, apiOpts('POST')),
    onSuccess: (data) => qc.setQueryData(boardKey, data),
    onError: (e: Error) => setError(e.message),
  });

  const endMut = useMutation({
    mutationFn: (reason: string) =>
      api<CricketScoreboard>(`${apiBase}/innings/end`, apiOpts('POST', { reason })),
    onSuccess: (data) => {
      qc.setQueryData(boardKey, data);
      if (!standalone) void qc.invalidateQueries({ queryKey: ['tournament'] });
    },
    onError: (e: Error) => setError(e.message),
  });

  const declareMut = useMutation({
    mutationFn: () =>
      api<CricketScoreboard>(`${apiBase}/innings/declare`, apiOpts('POST', { inningsNumber: inningsNum })),
    onSuccess: (data) => qc.setQueryData(boardKey, data),
    onError: (e: Error) => setError(e.message),
  });

  const followOnMut = useMutation({
    mutationFn: (enforce: boolean) =>
      api<CricketScoreboard>(`${apiBase}/follow-on`, apiOpts('POST', { enforce })),
    onSuccess: (data) => qc.setQueryData(boardKey, data),
    onError: (e: Error) => setError(e.message),
  });

  const dlsMut = useMutation({
    mutationFn: () =>
      api<CricketScoreboard>(`${apiBase}/dls`, apiOpts('POST', {
        revisedMaxOvers: Number(dlsOvers),
      })),
    onSuccess: (data) => qc.setQueryData(boardKey, data),
    onError: (e: Error) => setError(e.message),
  });

  const superOverMut = useMutation({
    mutationFn: () =>
      api<CricketScoreboard>(`${apiBase}/super-over/start`, apiOpts('POST', {
        strikerId,
        nonStrikerId,
        bowlerId,
      })),
    onSuccess: (data) => {
      qc.setQueryData(boardKey, data);
      setError('');
    },
    onError: (e: Error) => setError(e.message),
  });

  const abandonMut = useMutation({
    mutationFn: (reason: 'NO_RESULT' | 'ABANDONED') =>
      api<CricketScoreboard>(`${apiBase}/abandon`, apiOpts('POST', { reason })),
    onSuccess: (data) => {
      qc.setQueryData(boardKey, data);
      if (!standalone) void qc.invalidateQueries({ queryKey: ['tournament'] });
    },
    onError: (e: Error) => setError(e.message),
  });

  const settleMut = useMutation({
    mutationFn: () => api<CricketScoreboard>(`${apiBase}/result/finalize`, apiOpts('POST')),
    onSuccess: (data) => {
      qc.setQueryData(boardKey, data);
      setError('');
      if (!standalone) void qc.invalidateQueries({ queryKey: ['tournament'] });
    },
    onError: (e: Error) => setError(e.message),
  });

  const continueMut = useMutation({
    mutationFn: () => api<CricketScoreboard>(`${apiBase}/result/continue`, apiOpts('POST')),
    onSuccess: (data) => {
      qc.setQueryData(boardKey, data);
      setError('');
    },
    onError: (e: Error) => setError(e.message),
  });

  const superOverPending = !!board?.superOverPending;

  const homeHasPlayers = standalone
    ? (board?.homeRoster?.length ?? 0) > 0
    : (homeSquad?.players?.length ?? 0) > 0;
  const awayHasPlayers = standalone
    ? (board?.awayRoster?.length ?? 0) > 0
    : (awaySquad?.players?.length ?? 0) > 0;
  const needsSquads = !standalone && canEdit && (!homeHasPlayers || !awayHasPlayers);

  const ensureSquadsMut = useMutation({
    mutationFn: () =>
      api<CricketScoreboard>(`${apiBase}/ensure-squads`, apiOpts('POST')),
    onSuccess: (data) => {
      qc.setQueryData(boardKey, data);
      if (!standalone && slug) {
        void qc.invalidateQueries({ queryKey: ['tournament', slug] });
      }
      setError('');
    },
    onError: (e: Error) => setError(e.message),
  });

  const superInningsDone =
    board?.innings.filter(
      (i) => i.isSuperOver && i.status === CricketInningsStatus.COMPLETED,
    ).length ?? 0;

  const superOverTeams = useMemo(() => {
    if (!board) return null;
    const regular = board.innings.filter((i) => !i.isSuperOver);
    const second =
      regular.find((i) => i.inningsNumber === 2) ??
      [...regular].reverse().find((i) => i.status === CricketInningsStatus.COMPLETED);
    const superDone = board.innings.filter(
      (i) => i.isSuperOver && i.status === CricketInningsStatus.COMPLETED,
    );
    const teamFor = (id: string) => {
      if (standalone) {
        return {
          id,
          players: id === 'home' ? (board.homeRoster ?? []) : (board.awayRoster ?? []),
        };
      }
      if (!match) return { id, players: [] };
      return id === match.homeTeamId ? homeSquad : awaySquad;
    };
    if (superDone.length >= 1) {
      const firstSo = superDone[0]!;
      return {
        battingTeamId: firstSo.bowlingTeamId,
        bowlingTeamId: firstSo.battingTeamId,
        battingTeam: teamFor(firstSo.bowlingTeamId),
        bowlingTeam: teamFor(firstSo.battingTeamId),
      };
    }
    if (second) {
      return {
        battingTeamId: second.battingTeamId,
        bowlingTeamId: second.bowlingTeamId,
        battingTeam: teamFor(second.battingTeamId),
        bowlingTeam: teamFor(second.bowlingTeamId),
      };
    }
    return null;
  }, [board, match, standalone, homeSquad, awaySquad]);

  function recordRuns(runsOffBat: number) {
    ballMut.mutate({ runsOffBat, extraType: 'NONE', extraRuns: 0, isWicket: false });
  }

  function recordExtra(
    extraType: 'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE',
    extraRuns: number,
    runsOffBat = 0,
  ) {
    ballMut.mutate({ runsOffBat, extraType, extraRuns, isWicket: false });
  }

  async function recordWicket() {
    if (!dismissedId) {
      setError('Select dismissed batsman');
      return;
    }
    const incomingId = newBatsmanId;
    if (!lastManStanding && !incomingId) {
      setError('Select the incoming batsman');
      return;
    }

    setWicketPending(true);
    setError('');
    try {
      const data = await ballMut.mutateAsync({
        runsOffBat: 0,
        extraType: 'NONE',
        extraRuns: 0,
        isWicket: wicketType !== 'RETIRED_HURT',
        wicketType,
        dismissedPlayerId: dismissedId,
        fielderId: fielderId || undefined,
      });
      qc.setQueryData(boardKey, data);

      const inn = data.innings.find(
        (i) => i.status === CricketInningsStatus.IN_PROGRESS,
      );
      const needsReplacement =
        !!inn &&
        inn.wickets < maxWickets - 1 &&
        (!inn.strikerId || !inn.nonStrikerId);

      if (needsReplacement && incomingId) {
        const body = !inn.strikerId
          ? { strikerId: incomingId }
          : { nonStrikerId: incomingId };
        const updated = await batsmenMut.mutateAsync(body);
        qc.setQueryData(boardKey, updated);
      }

      setWicketOpen(false);
      setNewBatsmanId('');
      setDismissedId('');
      setFielderId('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not record wicket');
    } finally {
      setWicketPending(false);
    }
  }

  function confirmNewBatsman() {
    if (!newBatsmanId) {
      setError('Select incoming batsman');
      return;
    }
    if (needsStriker) {
      batsmenMut.mutate({ strikerId: newBatsmanId });
    } else if (needsNonStriker) {
      batsmenMut.mutate({ nonStrikerId: newBatsmanId });
    }
  }

  function openExtra(kind: 'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE') {
    setExtraOpen((cur) => (cur === kind ? null : kind));
    setWicketOpen(false);
    setDock(null);
  }

  function openWicket() {
    setWicketOpen((open) => !open);
    setExtraOpen(null);
    setDock(null);
  }

  function openDock(next: 'dls' | 'more') {
    setDock((cur) => (cur === next ? null : next));
    setExtraOpen(null);
    setWicketOpen(false);
  }

  function showFix() {
    setFixOpen((open) => !open);
    setDock(null);
  }

  function sideRoster(teamId: string): Array<{ id: string; name: string; substitute?: boolean }> {
    if (standalone) {
      return teamId === 'home' ? (board?.homeRoster ?? []) : (board?.awayRoster ?? []);
    }
    if (!match) return [];
    return teamId === match.homeTeamId
      ? (homeSquad?.players ?? [])
      : (awaySquad?.players ?? []);
  }

  function rosterFor(teamId: string) {
    return sideRoster(teamId).filter((player) => !player.substitute);
  }

  function extrasFor(teamId: string) {
    return sideRoster(teamId).filter((player) => player.substitute);
  }

  if (isLoading) {
    return canEdit ? <p className="text-[var(--color-muted)]">{copy.loadingBoard}</p> : null;
  }
  if (!canEdit && !board?.configured) {
    return null;
  }

  const float = scoreInnings ? (
        <CricketScoreFloat>
          <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
            {scoreInnings.isSuperOver ? copy.superOver : `${copy.innings} ${scoreInnings.inningsNumber}`}
            {' · '}
            {scoreInnings.battingTeamName}
          </p>
          <p className="font-display mt-1 text-4xl font-bold leading-none tabular-nums">
            {scoreInnings.runs}/{scoreInnings.wickets}
          </p>
          <p className="mt-1 font-mono text-xs text-[var(--color-muted)]">
            {scoreInnings.oversDisplay}
            {inningsMaxOvers > 0 ? `/${inningsMaxOvers}` : ''} ov · RR {scoreInnings.runRate}
          </p>
          {(scoreInnings.requiredRunRate != null || scoreInnings.targetRuns != null || board?.powerplay?.active) && (
            <p className="mt-0.5 font-mono text-[10px] text-[var(--color-muted)]">
              {scoreInnings.targetRuns != null && `Tgt ${scoreInnings.targetRuns}`}
              {scoreInnings.requiredRunRate != null && ` · RRR ${scoreInnings.requiredRunRate}`}
              {board?.powerplay?.active && (
                <span className="font-semibold text-amber-600">
                  {scoreInnings.targetRuns != null || scoreInnings.requiredRunRate != null ? ' · ' : ''}
                  PP {board.powerplay.ballsUsed}/{board.powerplay.ballsTotal}
                </span>
              )}
            </p>
          )}
          {(board?.innings ?? [])
            .filter((inn) => inn.id !== scoreInnings.id && inn.status !== 'NOT_STARTED')
            .map((inn) => (
              <p key={inn.id} className="mt-1 truncate font-mono text-[10px] text-[var(--color-muted)]">
                {inn.isSuperOver ? copy.superOver : `${copy.innings} ${inn.inningsNumber}`} {inn.runs}/{inn.wickets}
              </p>
            ))}
        </CricketScoreFloat>
  ) : null;

  if (props.scoreOnly) return float;

  return (
    <div className="space-y-3">
      {float}

      <div className="md:pr-44">
        <h2 className="font-display text-lg font-bold leading-tight sm:text-xl">
          {standalone
            ? `${board?.homeTeamName} vs ${board?.awayTeamName}`
            : `${match!.homeTeam?.name} vs ${match!.awayTeam?.name}`}
        </h2>
        <p className="truncate text-xs text-[var(--color-muted)]">
          {board?.matchSummary.result
            ? localizeCricketResult(copy, board.matchSummary.result)
            : board?.configured
              ? `${CRICKET_FORMAT_PRESETS[board.format ?? 'T20']?.label ?? board.format} · ${board.maxOvers <= 0 ? 'unlimited' : `${board.maxOvers} ov`}`
              : 'Cricket scoreboard'}
          {board?.matchSummary.homePoints != null &&
            ` · Pts ${board.matchSummary.homePoints}–${board.matchSummary.awayPoints}`}
        </p>
        {board?.mvp && (
          <p className="mt-1 text-xs font-semibold">
            {copy.mvp}: {board.mvp.playerName}
            {board.mvp.teamName ? ` (${board.mvp.teamName})` : ''} · {board.mvp.points}
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {([
            ['board', copy.scoreboardTab],
            [1, `${copy.innings} 1`],
            [2, `${copy.innings} 2`],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSheet(id)}
              className={`h-8 rounded-full px-3 text-xs font-semibold ${
                sheet === id
                  ? 'bg-white text-[#161a20]'
                  : 'border border-[var(--color-line)] text-[var(--color-muted)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {board?.toss && (
        <p className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] px-4 py-2 text-sm">
          <span className="font-semibold">{board.toss.winnerTeamName}</span> won the toss
          and elected to{' '}
          <span className="font-semibold">
            {board.toss.decision === 'BAT' ? 'bat' : 'bowl'}
          </span>
          .
        </p>
      )}

      {error && (
        <p className="rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-700">{error}</p>
      )}

      {canEdit && board?.configured && fixOpen && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-50 bg-black/40"
            aria-label={copy.fixSetup}
            onClick={() => setFixOpen(false)}
          />
          <aside
            id="cricket-setup"
            className="fixed inset-x-0 bottom-0 top-[calc(var(--header-h)+env(safe-area-inset-top,0px))] z-50 w-full overflow-y-auto border-t border-[var(--color-line)] bg-[var(--color-card)] p-3 shadow-xl sm:inset-x-auto sm:right-0 sm:w-[min(100%,24rem)] sm:border-l sm:border-t-0"
          >
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold">{copy.fixSetup}</p>
              <button
                type="button"
                className="inline-flex size-8 items-center justify-center rounded-lg border border-[var(--color-line)] text-sm"
                aria-label={copy.fixSetup}
                onClick={() => setFixOpen(false)}
              >
                ×
              </button>
            </div>
            <CricketFixPanel
              copy={copy}
              maxOvers={board.maxOvers}
              maxOversPerBowler={board.maxOversPerBowler}
              maxBowlersAtLimit={board.maxBowlersAtLimit}
              innings={board.innings}
              squads={[
                {
                  id: homeSide,
                  name: standalone
                    ? (board.homeTeamName ?? '')
                    : (match?.homeTeam?.name ?? board.homeTeamName ?? ''),
                },
                {
                  id: awaySide,
                  name: standalone
                    ? (board.awayTeamName ?? '')
                    : (match?.awayTeam?.name ?? board.awayTeamName ?? ''),
                },
              ]}
              rosterFor={rosterFor}
              extrasFor={extrasFor}
              strikeRotationMode={board.strikeRotationMode ?? 'AUTO'}
              onStrike={async (mode) => {
                try {
                  const data = await api<CricketScoreboard>(
                    `${apiBase}/strike`,
                    apiOpts('POST', { strikeRotationMode: mode }),
                  );
                  qc.setQueryData(boardKey, data);
                  setError('');
                } catch (e) {
                  setError(e instanceof Error ? e.message : 'Could not change strike');
                  throw e;
                }
              }}
              onLimits={(body) => fixLimitsMut.mutateAsync(body)}
              onCrease={(body) => batsmenMut.mutateAsync(body)}
              onRename={(body) => fixNameMut.mutateAsync(body)}
              onSubstitute={(body) => subMut.mutateAsync(body)}
              onReassign={(body) => fixBallMut.mutateAsync(body)}
              onCollapse={() => setFixOpen(false)}
            />
          </aside>
        </>
      )}

      {needsSquads && (
        <section className="gaming-card rounded-xl border-amber-500/40 p-5 space-y-3">
          <h3 className="font-display font-bold text-amber-800 dark:text-amber-200">
            Add players to both teams
          </h3>
          <p className="text-sm text-[var(--color-muted)]">
            {!homeHasPlayers && !awayHasPlayers
              ? 'Neither team has players yet. Add a default squad before starting the innings.'
              : !homeHasPlayers
                ? `${match?.homeTeam?.name ?? 'Home team'} has no players.`
                : `${match?.awayTeam?.name ?? 'Away team'} has no players.`}
          </p>
          <Button
            onClick={() => ensureSquadsMut.mutate()}
            disabled={ensureSquadsMut.isPending}
          >
            {ensureSquadsMut.isPending ? 'Adding…' : 'Add default squad (11 players per team)'}
          </Button>
        </section>
      )}

      {canEdit && enableToss && !activeInnings && !matchScoringStarted && (
        <section className="gaming-card rounded-xl border border-[var(--color-accent)]/30 p-5 space-y-4">
          <h3 className="font-display font-bold">Toss</h3>
          {board?.toss ? (
            <CricketCoinToss
              homeName={
                standalone
                  ? (board.homeTeamName ?? 'Home')
                  : (match!.homeTeam?.name ?? 'Home')
              }
              awayName={
                standalone
                  ? (board.awayTeamName ?? 'Away')
                  : (match!.awayTeam?.name ?? 'Away')
              }
              homeSide={homeSide}
              awaySide={awaySide}
              onComplete={() => {}}
              recorded={{
                winnerName: board.toss.winnerTeamName,
                decision: board.toss.decision,
              }}
            />
          ) : (
            <>
              <p className="text-sm text-[var(--color-muted)]">
                Pick who calls heads or tails, flip the coin, then choose bat or bowl.
              </p>
              <CricketCoinToss
                homeName={
                  standalone
                    ? (board?.homeTeamName ?? 'Home')
                    : (match!.homeTeam?.name ?? 'Home')
                }
                awayName={
                  standalone
                    ? (board?.awayTeamName ?? 'Away')
                    : (match!.awayTeam?.name ?? 'Away')
                }
                homeSide={homeSide}
                awaySide={awaySide}
                onComplete={(result) => {
                  setTossWinnerId(result.winnerSide);
                  setTossDecision(result.decision);
                }}
                onSave={() => tossMut.mutate()}
                saving={tossMut.isPending}
              />
            </>
          )}
        </section>
      )}

      {canEdit && board?.resultPending && !superOverPending && (
        <section className="gaming-card rounded-xl p-5 space-y-3">
          <h3 className="font-display font-bold">{copy.inningsChoice}</h3>
          <div className="flex flex-wrap gap-2">
            {board.format === 'TEST' && board.inningsCount < 4 && (
              <Button
                type="button"
                variant="outline"
                disabled={continueMut.isPending || settleMut.isPending}
                onClick={() => continueMut.mutate()}
              >
                {copy.anotherInnings}
              </Button>
            )}
            <Button
              type="button"
              disabled={settleMut.isPending || continueMut.isPending}
              onClick={() => settleMut.mutate()}
            >
              {board.format === 'TEST' ? copy.finalizeResult : copy.completeMatch}
            </Button>
          </div>
        </section>
      )}

      {canEdit && !activeInnings && !superOverPending && !board?.resultPending && board?.followOn?.available && (
        <section className="gaming-card rounded-xl border-amber-500/40 p-5 space-y-3">
          <h3 className="font-display font-bold">Follow-on available</h3>
          <p className="text-sm text-[var(--color-muted)]">
            Lead of {board.followOn.lead} runs after two innings (ICC margin {board.followOn.margin}).
            Enforce the follow-on so the side batting second bats again.
          </p>
          <Button onClick={() => followOnMut.mutate(true)} disabled={followOnMut.isPending}>
            Enforce follow-on
          </Button>
        </section>
      )}

      {canEdit && matchDone && (
        <section className="gaming-card rounded-xl p-5 space-y-3">
          <h3 className="font-display font-bold">
            {board?.matchSummary.result
              ? localizeCricketResult(copy, board.matchSummary.result)
              : copy.completeMatch}
          </h3>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => {
                if (standalone && board?.eventId) {
                  router.push(`/sports/cricket/events/${board.eventId}?new=1`);
                  return;
                }
                router.push('/sports/cricket/events');
              }}
            >
              {copy.newMatch}
            </Button>
            {standalone && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  if (board?.eventId) {
                    router.push(`/sports/cricket/events/${board.eventId}`);
                    return;
                  }
                  router.push('/sports/cricket/events');
                }}
              >
                {copy.finishBoard}
              </Button>
            )}
          </div>
        </section>
      )}

      {canEdit && !matchDone && !activeInnings && !superOverPending && !board?.resultPending && (
        <section className="gaming-card rounded-xl p-5 space-y-4">
          <h3 className="font-display font-bold">{copy.startInnings}</h3>
          {!board?.configured && (
            <>
              <p className="text-sm text-[var(--color-muted)]">
                Choose format and overs — used for run rate, projected score, and NRR.
              </p>
              <div className="flex flex-wrap gap-2">
                {SETUP_FORMATS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => selectSetupFormat(f)}
                    className={`rounded-md px-4 py-2 text-sm font-semibold ${
                      setupFormat === f
                        ? 'bg-[var(--color-accent)] text-[#041018]'
                        : 'border border-[var(--color-line)]'
                    }`}
                  >
                    {CRICKET_FORMAT_PRESETS[f].label}
                  </button>
                ))}
              </div>
            </>
          )}
          {nextInnings?.batting && (
            <p className="text-sm text-[var(--color-muted)]">
              {['', '1st', '2nd', '3rd', '4th'][nextInnings.n] ?? `${nextInnings.n}th`} innings ·{' '}
              {standalone
                ? nextInnings.batting === 'home'
                  ? board?.homeTeamName
                  : board?.awayTeamName
                : nextInnings.batting === match?.homeTeamId
                  ? match?.homeTeam?.name
                  : match?.awayTeam?.name}{' '}
              batting
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {!nextInnings?.batting && (
              <>
                <div>
                  <Label>Innings</Label>
                  <select
                    className="mt-1 w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2"
                    value={inningsNum}
                    onChange={(e) => setInningsNum(Number(e.target.value))}
                  >
                    <option value={1}>1st innings</option>
                    <option value={2}>2nd innings</option>
                    {(board?.inningsCount ?? cricketFormatPreset(setupFormat).inningsCount) >= 3 && (
                      <option value={3}>3rd innings</option>
                    )}
                    {(board?.inningsCount ?? cricketFormatPreset(setupFormat).inningsCount) >= 4 && (
                      <option value={4}>4th innings</option>
                    )}
                  </select>
                </div>
                <div>
                  <Label>Batting team</Label>
                  {standalone ? (
                    <select
                      className="mt-1 w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2"
                      value={battingSide}
                      onChange={(e) => setBattingSide(e.target.value as 'home' | 'away')}
                    >
                      <option value="home">{board?.homeTeamName}</option>
                      <option value="away">{board?.awayTeamName}</option>
                    </select>
                  ) : (
                    <select
                      className="mt-1 w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2"
                      value={battingTeamId}
                      onChange={(e) => {
                        setBattingTeamId(e.target.value);
                        setBowlingTeamId(
                          e.target.value === match!.homeTeamId
                            ? match!.awayTeamId ?? ''
                            : match!.homeTeamId ?? '',
                        );
                      }}
                    >
                      <option value={match!.homeTeamId ?? ''}>{match!.homeTeam?.name}</option>
                      <option value={match!.awayTeamId ?? ''}>{match!.awayTeam?.name}</option>
                    </select>
                  )}
                </div>
              </>
            )}
            {!board?.configured && (
              <>
                <div>
                  <Label>Overs per innings (0 = unlimited)</Label>
                  <input
                    type="number"
                    min={0}
                    max={300}
                    className="mt-1 w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2"
                    value={customMaxOvers}
                    onChange={(e) => setCustomMaxOvers(e.target.value)}
                    placeholder={setupFormat === 'CUSTOM' ? 'e.g. 8' : '20'}
                  />
                </div>
                <div>
                  <Label>Balls per over</Label>
                  <input
                    type="number"
                    min={4}
                    max={10}
                    className="mt-1 w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2"
                    value={customBallsPerOver}
                    onChange={(e) => setCustomBallsPerOver(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Max overs per bowler</Label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    className="mt-1 w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2"
                    value={maxOversPerBowler}
                    onChange={(e) => setMaxOversPerBowler(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Bowlers allowed at max</Label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    className="mt-1 w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2"
                    value={maxBowlersAtLimit}
                    onChange={(e) => setMaxBowlersAtLimit(e.target.value)}
                  />
                </div>
              </>
            )}
            {matchScoringStarted && board?.configured && (
              <div className="sm:col-span-2 text-sm text-[var(--color-muted)]">
                Match limit: {board.maxOvers} overs · {board.ballsPerOver} balls/over
                · max {board.maxOversPerBowler} overs/bowler ({board.maxBowlersAtLimit} at full quota)
              </div>
            )}
            <div>
              <Label>{copy.striker}</Label>
              <select
                className="mt-1 w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2"
                value={strikerId}
                onChange={(e) => {
                  const v = e.target.value;
                  setStrikerId(v);
                  if (v && v === nonStrikerId) setNonStrikerId('');
                }}
                disabled={needsSquads}
              >
                <option value="">Select…</option>
                {playerOptions(playersForTeam(battingTeam as Team), nonStrikerId).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <Label>{copy.nonStriker}</Label>
              <select
                className="mt-1 w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2"
                value={nonStrikerId}
                onChange={(e) => {
                  const v = e.target.value;
                  setNonStrikerId(v);
                  if (v && v === strikerId) setStrikerId('');
                }}
                disabled={needsSquads}
              >
                <option value="">Select…</option>
                {playerOptions(playersForTeam(battingTeam as Team), strikerId).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <Label>Bowler</Label>
              <select
                className="mt-1 w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2"
                value={bowlerId}
                onChange={(e) => setBowlerId(e.target.value)}
                disabled={needsSquads}
              >
                <option value="">Select…</option>
                {bowlerOptions(
                  playersForTeam(bowlingTeam as Team),
                  null,
                  false,
                  {},
                  bowlerLimitSettings,
                ).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          </div>
          {!board?.configured && (
            <p className="text-xs text-[var(--color-muted)]">
              Each bowler up to {maxOversPerBowler} overs; only {maxBowlersAtLimit} may reach
              that limit (others capped at {Math.max(1, Number(maxOversPerBowler) - 1)}).
            </p>
          )}
          {!board?.configured && (
            <div>
              <Label>Strike rotation</Label>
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
                    {mode === 'AUTO' ? 'Auto' : 'Manual'}
                  </button>
                ))}
              </div>
            </div>
          )}
          <Button
            onClick={() => {
              try {
                if (!board?.configured) buildSetupPayload();
                startMut.mutate();
              } catch (e) {
                setError(e instanceof Error ? e.message : 'Invalid match settings');
              }
            }}
            disabled={
              startMut.isPending ||
              needsSquads ||
              !strikerId ||
              !nonStrikerId ||
              !bowlerId ||
              needsToss
            }
          >
            {needsToss ? copy.recordTossFirst : copy.startInnings}
          </Button>
        </section>
      )}

      {board?.configured && standalone && canEdit && !activeInnings && !board.resultPending && board.innings.length > 0 && (
        <section className="gaming-card rounded-xl p-5">
          <h3 className="font-display font-bold">Scoring options</h3>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Strike mode: {(board.strikeRotationMode ?? 'AUTO') === 'AUTO' ? 'Automatic' : 'Manual'}
          </p>
          <div className="mt-3 flex gap-2">
            {(['AUTO', 'MANUAL'] as const).map((mode) => (
              <Button
                key={mode}
                variant={board.strikeRotationMode === mode ? 'primary' : 'secondary'}
                onClick={() =>
                  api(`${apiBase}/setup`, apiOpts('POST', {
                    format: board.format ?? 'T20',
                    strikeRotationMode: mode,
                    maxOvers: board.maxOvers,
                    ballsPerOver: board.ballsPerOver,
                  }))
                    .then(() => qc.invalidateQueries({ queryKey: boardKey }))
                    .catch((e: Error) => setError(e.message))
                }
              >
                {mode === 'AUTO' ? 'Auto strike' : 'Manual strike'}
              </Button>
            ))}
          </div>
        </section>
      )}

      {board?.configured && superOverPending && !activeInnings && canEdit && (
        <section className="gaming-card rounded-xl border-amber-500/40 p-5 space-y-4">
          <h3 className="font-display font-bold text-amber-700">
            Super Over {superInningsDone > 0 ? '— chase innings' : 'required'}
          </h3>
          <p className="text-sm text-[var(--color-muted)]">
            {superInningsDone > 0
              ? 'First Super Over complete. Start the chasing team’s over (1 over, max 2 wickets).'
              : 'Match tied in knockout. Start the Super Over (team that batted second in the main match bats first).'}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>{copy.striker}</Label>
              <select
                className="mt-1 w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2"
                value={strikerId}
                onChange={(e) => {
                  const v = e.target.value;
                  setStrikerId(v);
                  if (v && v === nonStrikerId) setNonStrikerId('');
                }}
              >
                <option value="">Select…</option>
                {playerOptions(
                  playersForTeam(superOverTeams?.battingTeam),
                  nonStrikerId,
                ).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <Label>{copy.nonStriker}</Label>
              <select
                className="mt-1 w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2"
                value={nonStrikerId}
                onChange={(e) => {
                  const v = e.target.value;
                  setNonStrikerId(v);
                  if (v && v === strikerId) setStrikerId('');
                }}
              >
                <option value="">Select…</option>
                {playerOptions(
                  playersForTeam(superOverTeams?.battingTeam),
                  strikerId,
                ).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <Label>Bowler</Label>
              <select
                className="mt-1 w-full rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-2"
                value={bowlerId}
                onChange={(e) => setBowlerId(e.target.value)}
              >
                <option value="">Select…</option>
                {playersForTeam(superOverTeams?.bowlingTeam).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          </div>
          <Button
            onClick={() => superOverMut.mutate()}
            disabled={superOverMut.isPending || !strikerId || !nonStrikerId || !bowlerId}
          >
            {copy.startSuperOver}
          </Button>
        </section>
      )}

      {activeInnings && canEdit && (
        <section className="gaming-card space-y-2.5 rounded-2xl p-3">
          {(needsBowlerChange || needsNewBatsman) && (
            <p className={`rounded-xl border px-3 py-2 text-xs font-semibold ${needsNewBatsman ? 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-100' : 'border-sky-500/40 bg-sky-500/10 text-sky-900 dark:text-sky-100'}`}>
              {needsNewBatsman
                ? needsStriker
                  ? copy.pickFacing
                  : copy.pickIncoming
                : copy.overComplete}
              <span className="ml-1 font-normal">
                * {playerName(activeInnings.strikerId) ?? '—'}
                {!lastManStanding && ` · ${playerName(activeInnings.nonStrikerId) ?? '—'}`}
              </span>
            </p>
          )}

          {needsNewBatsman && (
            <div className={setRow(true)}>
              <div className="relative min-w-0 flex-1">
                <select
                  className={setSelect}
                  value={newBatsmanId}
                  onChange={(e) => setNewBatsmanId(e.target.value)}
                  aria-label={needsStriker ? copy.striker : copy.incoming}
                >
                  <option value="">{needsStriker ? copy.strikerPick : copy.incoming}</option>
                  {availableBatsmen.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-[var(--color-muted)]" />
              </div>
              <button
                type="button"
                className={setBtn}
                onClick={confirmNewBatsman}
                disabled={!newBatsmanId || batsmenMut.isPending}
              >
                {copy.set}
              </button>
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <div className="flex min-h-11 flex-1 items-center gap-1 overflow-x-auto sm:min-h-8">
              {activeInnings.currentOverBalls.length === 0 ? (
                <span className="text-xs text-[var(--color-muted)]">This over</span>
              ) : (
                activeInnings.currentOverBalls.map((b) => (
                  <span
                    key={b.id}
                    className={`inline-flex size-7 shrink-0 items-center justify-center rounded-full font-mono text-xs ${
                      b.isWicket
                        ? 'bg-red-500/20 text-red-700'
                        : b.totalRuns > 0
                          ? 'bg-[var(--color-accent)]/20'
                          : 'bg-[var(--color-surface)]'
                    }`}
                  >
                    {b.display}
                  </span>
                ))
              )}
            </div>
            {isManualStrike && (
              <button
                type="button"
                className={iconBtn}
                aria-label="Swap strike"
                title="Swap strike"
                disabled={!activeInnings.strikerId || !activeInnings.nonStrikerId || swapStrikeMut.isPending}
                onClick={() => swapStrikeMut.mutate()}
              >
                <ArrowLeftRight className="size-4" />
              </button>
            )}
            <button
              type="button"
              className={`${iconBtn} ${fixOpen ? 'border-[var(--color-accent)] text-[var(--color-accent)]' : ''}`}
              aria-label={copy.fixSetup}
              title={copy.fixSetup}
              onClick={showFix}
            >
              <Settings className="size-4" />
            </button>
            <button
              type="button"
              className={`${iconBtn} ${dock === 'dls' ? 'border-[var(--color-accent)] text-[var(--color-accent)]' : ''}`}
              aria-label="Rain, DLS"
              title="Rain — DLS"
              onClick={() => openDock('dls')}
            >
              <CloudRain className="size-4" />
            </button>
            <button
              type="button"
              className={`${iconBtn} ${dock === 'more' ? 'border-[var(--color-accent)] text-[var(--color-accent)]' : ''}`}
              aria-label="More match actions"
              title="End, declare"
              onClick={() => openDock('more')}
            >
              <MoreHorizontal className="size-4" />
            </button>
          </div>

          <div className="grid grid-cols-6 gap-1.5">
            {[0, 1, 2, 3, 4, 6].map((r) => (
              <button
                key={r}
                type="button"
                className={`${padBtn} font-mono text-lg`}
                onClick={() => recordRuns(r)}
                disabled={ballMut.isPending || !canRecordBall}
              >
                {r}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
            {(
              [
                ['WIDE', copy.wide],
                ['NO_BALL', copy.noBall],
                ['BYE', copy.bye],
                ['LEG_BYE', copy.legBye],
              ] as const
            ).map(([kind, label]) => (
              <button
                key={kind}
                type="button"
                className={`${padBtn} px-1 text-xs leading-tight sm:px-0.5 sm:text-sm ${extraOpen === kind ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/15' : ''}`}
                onClick={() => openExtra(kind)}
                disabled={!canRecordBall}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              className={`${padBtn} text-xs text-red-700 sm:text-sm ${wicketOpen ? 'border-red-500 bg-red-500/15' : 'bg-red-500/10'}`}
              onClick={openWicket}
              disabled={!canRecordBall}
            >
              {copy.wicket}
            </button>
            <button
              type="button"
              className={padBtn}
              aria-label={copy.undoLast}
              title={copy.undo}
              onClick={() => undoMut.mutate()}
              disabled={undoMut.isPending}
            >
              <Undo2 className="size-4" />
            </button>
          </div>

          <div className={setRow(needsBowlerChange)}>
            <div className="relative min-w-0 flex-1">
              <select
                className={setSelect}
                value={newBowlerId}
                onChange={(e) => setNewBowlerId(e.target.value)}
                aria-label={needsBowlerChange ? copy.nextBowler : copy.changeBowler}
              >
                <option value="">{needsBowlerChange ? copy.nextBowler : copy.changeBowler}</option>
                {bowlerOptions(
                  activeBowlingRoster,
                  activeInnings.lastOverBowlerId,
                  !!activeInnings.overCompletePending,
                  activeBowlingLegalBalls,
                  bowlerLimitSettings,
                ).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-[var(--color-muted)]" />
            </div>
            <button
              type="button"
              className={setBtn}
              onClick={() => bowlerMut.mutate()}
              disabled={!newBowlerId || bowlerMut.isPending}
            >
              {copy.set}
            </button>
          </div>

          {extraOpen && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold">{extraOpen.replace('_', ' ')}</span>
              {[0, 1, 2, 3, 4].map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`${padBtn} w-12 font-mono`}
                  onClick={() =>
                    recordExtra(extraOpen, extraOpen === 'WIDE' || extraOpen === 'NO_BALL' ? r + 1 : r)
                  }
                >
                  +{extraOpen === 'WIDE' || extraOpen === 'NO_BALL' ? r + 1 : r}
                </button>
              ))}
            </div>
          )}

          {wicketOpen && (
            <div className="grid gap-2 rounded-xl border border-red-500/30 bg-red-500/5 p-2.5 sm:grid-cols-2">
              <select
                className={scoreField}
                value={wicketType}
                aria-label={copy.dismissal}
                onChange={(e) => setWicketType(e.target.value as CricketWicketType)}
              >
                {['BOWLED', 'CAUGHT', 'LBW', 'RUN_OUT', 'STUMPED', 'HIT_WICKET', 'RETIRED', 'RETIRED_HURT', 'OBSTRUCTING', 'TIMED_OUT', 'OTHER'].map(
                  (w) => (
                    <option key={w} value={w}>{wicketLabel(copy, w)}</option>
                  ),
                )}
              </select>
              <select
                className={scoreField}
                value={dismissedId}
                aria-label={copy.whoOut}
                onChange={(e) => {
                  setDismissedId(e.target.value);
                  setNewBatsmanId('');
                }}
              >
                <option value="">{copy.whoOut}</option>
                {creaseBatsmen.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              {!lastManStanding && (
                <select
                  className={`${scoreField} sm:col-span-2`}
                  value={newBatsmanId}
                  aria-label="Incoming batsman"
                  onChange={(e) => setNewBatsmanId(e.target.value)}
                >
                  <option value="">Incoming batsman…</option>
                  {incomingBatsmenOptions.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              )}
              <select
                className={scoreField}
                value={fielderId}
                aria-label="Fielder"
                onChange={(e) => setFielderId(e.target.value)}
              >
                <option value="">Fielder (optional)</option>
                {activeBowlingRoster.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <button
                type="button"
                className="flex h-11 items-center justify-center rounded-xl bg-red-600 text-sm font-semibold text-white disabled:opacity-40"
                onClick={() => void recordWicket()}
                disabled={wicketPending || ballMut.isPending || batsmenMut.isPending}
              >
                {wicketPending ? 'Saving…' : 'Confirm wicket'}
              </button>
            </div>
          )}

          {dock === 'dls' && (
            <div className="flex gap-1.5">
              <input
                type="number"
                className={scoreField}
                value={dlsOvers}
                onChange={(e) => setDlsOvers(e.target.value)}
                placeholder="Revised overs"
                aria-label="Revised overs"
              />
              <button
                type="button"
                className={`${padBtn} w-20 shrink-0`}
                disabled={!dlsOvers || dlsMut.isPending}
                onClick={() => dlsMut.mutate()}
              >
                Apply
              </button>
            </div>
          )}

          {dock === 'more' && (
            <div className="flex flex-wrap gap-1.5">
              <button type="button" className={`${padBtn} px-3`} onClick={() => endMut.mutate('MANUAL')} disabled={endMut.isPending}>
                {copy.endInnings}
              </button>
              <button type="button" className={`${padBtn} px-3`} onClick={() => declareMut.mutate()} disabled={declareMut.isPending}>
                {copy.declare}
              </button>
              {!standalone && match?.status !== 'COMPLETED' && (
                <>
                  <button
                    type="button"
                    className={`${padBtn} px-3 text-amber-700`}
                    onClick={() => {
                      if (confirm(copy.noResultConfirm)) {
                        abandonMut.mutate('NO_RESULT');
                      }
                    }}
                    disabled={abandonMut.isPending}
                  >
                    {copy.noResult}
                  </button>
                  <button
                    type="button"
                    className={`${padBtn} px-3 text-red-700`}
                    onClick={() => {
                      if (confirm(copy.abandonConfirm)) {
                        abandonMut.mutate('ABANDONED');
                      }
                    }}
                    disabled={abandonMut.isPending}
                  >
                    {copy.abandon}
                  </button>
                </>
              )}
            </div>
          )}
        </section>
      )}

      {sheet === 'board' && (
        <section className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 text-[#161a20] [--color-accent:#0c7a56] [--color-ink:#161a20] [--color-line:#e4e7ec] [--color-muted:#5c6770]">
          {scoreInnings ? (
            <>
              <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
                {scoreInnings.isSuperOver ? copy.superOver : `${copy.innings} ${scoreInnings.inningsNumber}`}
                {' · '}
                {scoreInnings.battingTeamName}
                {' '}
                {scoreInnings.runs}/{scoreInnings.wickets} ({scoreInnings.oversDisplay})
              </p>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500">{copy.batting}</p>
                <ul className="mt-1 space-y-1">
                  {scoreInnings.batting.map((row) => (
                    <li key={row.playerId} className="flex items-baseline justify-between gap-3 text-sm">
                      <span>
                        {row.playerName}
                        <span className="mt-0.5 block text-[10px] text-neutral-500">
                          {row.isOut
                            ? localizeDismissal(copy, row.dismissal ?? '')
                            : row.playerId === scoreInnings.strikerId
                              ? copy.notOutStar
                              : copy.notOut}
                        </span>
                      </span>
                      <span className="font-mono">{row.runs} ({row.balls})</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="border-t border-neutral-200 pt-2">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500">{copy.bowling}</p>
                <ul className="mt-1 space-y-1">
                  {scoreInnings.bowling.map((row) => (
                    <li key={row.playerId} className="flex items-baseline justify-between gap-3 text-sm">
                      <span>
                        {row.playerName}
                        {row.playerId === scoreInnings.currentBowlerId && (
                          <span className="ml-1 text-[10px] font-semibold text-[#0c7a56]">{copy.bowler}</span>
                        )}
                      </span>
                      <span className="font-mono">{row.wickets}/{row.runs} ({row.overs})</span>
                    </li>
                  ))}
                  {scoreInnings.currentBowlerId &&
                    !scoreInnings.bowling.some((row) => row.playerId === scoreInnings.currentBowlerId) && (
                    <li className="flex items-baseline justify-between gap-3 text-sm">
                      <span>
                        {rosterFor(scoreInnings.bowlingTeamId).find((player) => player.id === scoreInnings.currentBowlerId)?.name ?? copy.bowler}
                        <span className="ml-1 text-[10px] font-semibold text-[#0c7a56]">{copy.bowler}</span>
                      </span>
                      <span className="font-mono">0/0 (0.0)</span>
                    </li>
                  )}
                </ul>
              </div>
            </>
          ) : (
            <ul className="space-y-1 text-sm">
              {(board?.innings ?? [])
                .filter((inn) => !inn.isSuperOver && inn.status !== 'NOT_STARTED')
                .map((inn) => (
                  <li key={inn.id} className="flex justify-between gap-3">
                    <span>{inn.battingTeamName}</span>
                    <span className="font-mono">{inn.runs}/{inn.wickets} ({inn.oversDisplay})</span>
                  </li>
                ))}
            </ul>
          )}
        </section>
      )}

      {board?.innings.map((inn) => {
        if (sheet === 'board' || inn.isSuperOver || inn.inningsNumber !== sheet) return null;
        const ended = endReasonLabel(copy, inn.endReason);
        return (
        <section key={inn.id} className="space-y-2 rounded-2xl border border-neutral-200 bg-white p-4 text-[#161a20] [--color-accent:#0c7a56] [--color-ink:#161a20] [--color-line:#e4e7ec] [--color-muted:#5c6770]">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSheetPart('batting')}
              className={`h-8 rounded-full px-3 text-xs font-semibold ${sheetPart === 'batting' ? 'bg-[#161a20] text-white' : 'border border-neutral-300'}`}
            >
              {copy.batting}
            </button>
            <button
              type="button"
              onClick={() => setSheetPart('bowling')}
              className={`h-8 rounded-full px-3 text-xs font-semibold ${sheetPart === 'bowling' ? 'bg-[#161a20] text-white' : 'border border-neutral-300'}`}
            >
              {copy.bowling}
            </button>
          </div>
          <h3 className="font-display break-words text-sm font-bold">
            {inn.isSuperOver ? copy.superOver : `${copy.innings} ${inn.inningsNumber}`} · {inn.battingTeamName}{' '}
            <span className="font-mono text-[var(--color-accent)]">
              {inn.runs}/{inn.wickets} ({inn.oversDisplay})
            </span>
            <span className="mt-0.5 block text-xs font-normal text-[var(--color-muted)] sm:mt-0 sm:ml-1 sm:inline">
              RR {inn.runRate}
              {ended && ` · ${ended}`}
            </span>
          </h3>

          {sheetPart === 'batting' && <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[var(--color-line)] text-left text-[var(--color-muted)]">
                  <th className="py-1 pr-2">{copy.batsman}</th>
                  <th className="px-1 py-1">{copy.runs}</th>
                  <th className="px-1 py-1">{copy.balls}</th>
                  <th className="hidden px-1 py-1 sm:table-cell">{copy.fours}</th>
                  <th className="hidden px-1 py-1 sm:table-cell">{copy.sixes}</th>
                  <th className="hidden px-1 py-1 md:table-cell">{copy.strikeRate}</th>
                  <th className="hidden px-1 py-1 md:table-cell">{copy.pts}</th>
                </tr>
              </thead>
              <tbody>
                {[...inn.batting.map((b) => ({ kind: 'bat' as const, row: b })), ...rosterFor(inn.battingTeamId)
                  .filter((player) => !inn.batting.some((row) => row.playerId === player.id))
                  .map((player) => ({ kind: 'wait' as const, player }))].map((item) => item.kind === 'bat' ? (
                  <tr key={item.row.playerId} className="border-b border-[var(--color-line)]/50">
                    <td className="py-1 pr-2">
                      {item.row.playerName}
                      {(board?.homeRoster?.some((p) => p.id === item.row.playerId && p.captain) ||
                        board?.awayRoster?.some((p) => p.id === item.row.playerId && p.captain)) && (
                        <span className="ml-1 text-[10px] font-bold text-[var(--color-accent)]">C</span>
                      )}
                      {item.row.isGoldenDuck && (
                        <span className="ml-1 rounded bg-red-500/20 px-1 text-[10px] text-red-700">{copy.goldenDuck}</span>
                      )}
                      {item.row.isDuck && !item.row.isGoldenDuck && (
                        <span className="ml-1 rounded bg-amber-500/20 px-1 text-[10px] text-amber-800">{copy.duck}</span>
                      )}
                      {item.row.isOut && item.row.dismissal && (
                        <span className="block text-[10px] text-[var(--color-muted)]">{localizeDismissal(copy, item.row.dismissal)}</span>
                      )}
                      {!item.row.isOut && (
                        <span className="text-[10px] text-[var(--color-accent)]">
                          {item.row.playerId === inn.strikerId ? ` ${copy.notOutStar}` : ` ${copy.notOut}`}
                        </span>
                      )}
                    </td>
                    <td className="px-1 py-1 font-mono">{item.row.runs}</td>
                    <td className="px-1 py-1 font-mono">{item.row.balls}</td>
                    <td className="hidden px-1 py-1 font-mono sm:table-cell">{item.row.fours}</td>
                    <td className="hidden px-1 py-1 font-mono sm:table-cell">{item.row.sixes}</td>
                    <td className="hidden px-1 py-1 font-mono md:table-cell">{item.row.strikeRate}</td>
                    <td className="hidden px-1 py-1 font-mono md:table-cell">{item.row.points}</td>
                  </tr>
                ) : (
                  <tr key={item.player.id} className="border-b border-[var(--color-line)]/50 text-[var(--color-muted)]">
                    <td className="py-1 pr-2">
                      {item.player.name}
                      {item.player.substitute !== true && (board?.homeRoster?.some((p) => p.id === item.player.id && p.captain) ||
                        board?.awayRoster?.some((p) => p.id === item.player.id && p.captain)) && (
                        <span className="ml-1 text-[10px] font-bold text-[var(--color-accent)]">C</span>
                      )}
                      <span className="block text-[10px]">
                        {inn.status === 'COMPLETED' ? copy.didNotBat : copy.yetToBat}
                      </span>
                    </td>
                    <td className="px-1 py-1 font-mono">—</td>
                    <td className="px-1 py-1 font-mono">—</td>
                    <td className="hidden px-1 py-1 font-mono sm:table-cell">—</td>
                    <td className="hidden px-1 py-1 font-mono sm:table-cell">—</td>
                    <td className="hidden px-1 py-1 font-mono md:table-cell">—</td>
                    <td className="hidden px-1 py-1 font-mono md:table-cell">—</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>}

          {sheetPart === 'bowling' && <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[var(--color-line)] text-left text-[var(--color-muted)]">
                  <th className="py-1 pr-2">{copy.bowler}</th>
                  <th className="px-1 py-1">{copy.overs}</th>
                  <th className="px-1 py-1">{copy.runs}</th>
                  <th className="px-1 py-1">{copy.wickets}</th>
                  <th className="hidden px-1 py-1 sm:table-cell">{copy.economy}</th>
                  <th className="hidden px-1 py-1 md:table-cell">{copy.pts}</th>
                </tr>
              </thead>
              <tbody>
                {inn.bowling.map((b) => (
                  <tr key={b.playerId} className="border-b border-[var(--color-line)]/50">
                    <td className="py-1 pr-2">{b.playerName}</td>
                    <td className="px-1 py-1 font-mono">{b.overs}</td>
                    <td className="px-1 py-1 font-mono">{b.runs}</td>
                    <td className="px-1 py-1 font-mono">{b.wickets}</td>
                    <td className="hidden px-1 py-1 font-mono sm:table-cell">{b.economy}</td>
                    <td className="hidden px-1 py-1 font-mono md:table-cell">{b.points}</td>
                  </tr>
                ))}
                {rosterFor(inn.bowlingTeamId)
                  .filter((player) => !inn.bowling.some((row) => row.playerId === player.id))
                  .map((player) => (
                    <tr key={player.id} className="border-b border-[var(--color-line)]/50 text-[var(--color-muted)]">
                      <td className="py-1 pr-2">
                        {player.name}
                        <span className="block text-[10px]">
                          {inn.status === 'COMPLETED' ? copy.didNotBowl : copy.yetToBowl}
                        </span>
                      </td>
                      <td className="px-1 py-1 font-mono">—</td>
                      <td className="px-1 py-1 font-mono">—</td>
                      <td className="px-1 py-1 font-mono">—</td>
                      <td className="hidden px-1 py-1 font-mono sm:table-cell">—</td>
                      <td className="hidden px-1 py-1 font-mono md:table-cell">—</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>}

          {sheetPart === 'batting' && inn.fallOfWickets.length > 0 && (
            <div>
              <p className="text-xs uppercase text-[var(--color-muted)]">{copy.fallOfWickets}</p>
              <p className="mt-1 text-sm">
                {inn.fallOfWickets.map((f) => (
                  <span key={f.wicket} className="mr-3">
                    {f.score}/{f.wicket} ({f.over}, {f.batsmanName})
                  </span>
                ))}
              </p>
            </div>
          )}

          {inn.recentBalls.length > 0 && (
            <div>
              <p className="text-xs uppercase text-[var(--color-muted)]">{copy.recentBalls}</p>
              <p className="mt-1 font-mono text-sm">
                {inn.recentBalls.map((b) => b.display).join(' · ')}
              </p>
            </div>
          )}
        </section>
        );
      })}
    </div>
  );
}
