import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  forwardRef,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { dropLedgerPlayer } from '../ledger/ledger.service';
import {
  CricketExtraType,
  CricketFormat,
  CricketInningsEndReason,
  CricketInningsStatus,
  aggregateTeamRuns,
  computeDlsRevisedTarget,
  computeLeaguePoints,
  cricketChaseTarget,
  cricketFollowOnState,
  cricketFormatPreset,
  dismissalCountsAsWicket,
  formatCricketOvers,
  lastCompletedOverBowlerId,
  bowlingLegalBallsByBowler,
  canSelectBowler,
  maxLegalOversForBowler,
  resolveBowlerLimits,
  tournamentSettingsSchema,
  type CricketBallInput,
  type CricketCreateStandaloneInput,
  type CricketDeclareInput,
  type CricketDlsInput,
  type CricketAbandonInput,
  type CricketEndInningsInput,
  type CricketScoreboard,
  type CricketSetupInput,
  type CricketCorrectLimitsInput,
  type CricketReassignBallInput,
  type CricketRenameOnBoardInput,
  type CricketReplaceBatsmanInput,
  type CricketSubstituteInput,
  type CricketSetBatsmenInput,
  type CricketStandaloneStartInningsInput,
  type CricketStartInningsInput,
  type CricketStartSuperOverInput,
  type CricketManualReportInput,
  type CricketTossInput,
  type CricketStandaloneTossInput,
  type CricketFollowOnInput,
  parseCricketOvers,
  type PlayerMatchStatsInput,
} from '@bracket/shared';
import { MatchStatus } from '@prisma/client';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { TournamentsService } from '../tournaments/tournaments.service';
import { MatchesService } from '../matches/matches.service';
import { buildScoreboard, emptyScoreboard, playingSquadSize } from './cricket-board.util';
import { seriesMvp, summarizeSeries } from './cricket-series.util';

function rosterRows(raw: Prisma.JsonValue | null | undefined) {
  if (!Array.isArray(raw)) return [] as Array<{ id: string; name: string }>;
  return raw.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    if (typeof item.id !== 'string' || typeof item.name !== 'string') return [];
    return [{ id: item.id, name: item.name }];
  });
}

function renameRosterId(raw: Prisma.JsonValue | null | undefined, playerId: string, name: string) {
  if (!Array.isArray(raw)) return { value: [] as Prisma.InputJsonValue, changed: false };
  let changed = false;
  const value = raw.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item) || item.id !== playerId) return item;
    if (item.name === name) return item;
    changed = true;
    return { ...item, name };
  });
  return { value: value as Prisma.InputJsonValue, changed };
}

function setupFromInput(input: CricketSetupInput | CricketCreateStandaloneInput) {
  const format = input.format ?? 'T20';
  const preset = cricketFormatPreset(format);
  return {
    format,
    maxOvers: input.maxOvers ?? preset.maxOvers,
    ballsPerOver: input.ballsPerOver ?? preset.ballsPerOver,
    inningsCount: input.inningsCount ?? preset.inningsCount,
    followOnMargin: input.followOnMargin ?? preset.followOnMargin,
  };
}

@Injectable()
export class CricketService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tournaments: TournamentsService,
    @Inject(forwardRef(() => MatchesService))
    private readonly matches: MatchesService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async getScoreboard(matchId: string): Promise<CricketScoreboard> {
    const match = await this.loadMatch(matchId);
    const cricket = await this.loadCricketWithInnings({ matchId });
    const teamMap = new Map(
      [match.homeTeam, match.awayTeam]
        .filter(Boolean)
        .map((t) => [t!.id, t!.name]),
    );
    const toss = this.parseMatchToss(match, teamMap);

    if (!cricket) {
      return { ...emptyScoreboard({
        id: matchId,
        mode: 'TOURNAMENT',
        matchId,
        maxOvers: 20,
      }), toss };
    }

    const players = await this.loadPlayersForMatch(match);
    const playerMap = new Map(players.map((p) => [p.id, p.name]));
    const rosterSizes = new Map<string, number>();
    if (match.homeTeamId) {
      rosterSizes.set(
        match.homeTeamId,
        players.filter((p) => p.teamId === match.homeTeamId).length ||
          cricket.maxWickets + 1,
      );
    }
    if (match.awayTeamId) {
      rosterSizes.set(
        match.awayTeamId,
        players.filter((p) => p.teamId === match.awayTeamId).length ||
          cricket.maxWickets + 1,
      );
    }

    return { ...buildScoreboard(
      cricket as Parameters<typeof buildScoreboard>[0],
      teamMap,
      playerMap,
      match.homeTeamId,
      match.awayTeamId,
      rosterSizes,
    ), toss };
  }

  async recordToss(matchId: string, userId: string, input: CricketTossInput) {
    const match = await this.loadMatch(matchId);
    await this.assertCanScore(match, userId);

    const homeId = match.homeTeamId;
    const awayId = match.awayTeamId;
    if (!homeId || !awayId) {
      throw new BadRequestException('Both teams must be assigned before the toss');
    }
    if (![homeId, awayId].includes(input.winnerTeamId)) {
      throw new BadRequestException('Toss winner must be one of the match teams');
    }

    const cricket = await this.loadCricketWithInnings({ matchId });
    if (
      cricket?.innings.some(
        (i) =>
          i.status === CricketInningsStatus.IN_PROGRESS ||
          i.status === CricketInningsStatus.COMPLETED,
      )
    ) {
      throw new BadRequestException(
        'Toss cannot be changed after an innings has started',
      );
    }

    const existingMeta =
      match.matchMeta && typeof match.matchMeta === 'object'
        ? (match.matchMeta as Record<string, unknown>)
        : {};

    await this.prisma.match.update({
      where: { id: matchId },
      data: {
        matchMeta: {
          ...existingMeta,
          cricketToss: {
            winnerTeamId: input.winnerTeamId,
            decision: input.decision,
          },
        },
      },
    });

    await this.emitUpdate(match.tournamentId, matchId);
    return this.getScoreboard(matchId);
  }

  private parseMatchToss(
    match: Awaited<ReturnType<CricketService['loadMatch']>>,
    teamMap: Map<string, string>,
  ): CricketScoreboard['toss'] {
    const meta = match.matchMeta as { cricketToss?: CricketTossInput } | null;
    const toss = meta?.cricketToss;
    if (!toss?.winnerTeamId || !toss.decision) return null;
    return {
      winnerTeamId: toss.winnerTeamId,
      winnerTeamName: teamMap.get(toss.winnerTeamId) ?? 'Team',
      decision: toss.decision,
    };
  }

  async setup(matchId: string, userId: string, input: CricketSetupInput) {
    const match = await this.loadMatch(matchId);
    await this.assertCanScore(match, userId);

    const cfg = setupFromInput(input);
    const bowlerLimits = resolveBowlerLimits(cfg.maxOvers, cfg.format, input);

    const cricket = await this.prisma.cricketMatch.upsert({
      where: { matchId },
      create: {
        matchId,
        format: cfg.format as CricketFormat,
        maxOvers: cfg.maxOvers,
        maxWickets: input.maxWickets ?? 10,
        ballsPerOver: cfg.ballsPerOver,
        maxOversPerBowler: bowlerLimits.maxOversPerBowler,
        maxBowlersAtLimit: bowlerLimits.maxBowlersAtLimit,
        inningsCount: cfg.inningsCount,
        followOnMargin: cfg.followOnMargin,
        strikeRotationMode: input.strikeRotationMode ?? 'AUTO',
      },
      update: {
        format: cfg.format as CricketFormat,
        maxOvers: cfg.maxOvers,
        maxWickets: input.maxWickets ?? 10,
        ballsPerOver: cfg.ballsPerOver,
        maxOversPerBowler: bowlerLimits.maxOversPerBowler,
        maxBowlersAtLimit: bowlerLimits.maxBowlersAtLimit,
        inningsCount: cfg.inningsCount,
        followOnMargin: cfg.followOnMargin,
        strikeRotationMode: input.strikeRotationMode ?? 'AUTO',
      },
    });

    await this.emitUpdate(match.tournamentId, matchId);
    return cricket;
  }

  async startInnings(
    matchId: string,
    userId: string,
    input: CricketStartInningsInput,
  ) {
    const match = await this.loadMatch(matchId);
    await this.assertCanScore(match, userId);

    const cricket = await this.prisma.cricketMatch.findUnique({
      where: { matchId },
      include: { innings: true },
    });
    if (!cricket) {
      throw new BadRequestException('Configure cricket match first');
    }

    const teamIds = [match.homeTeamId, match.awayTeamId].filter(
      (id): id is string => !!id,
    );
    if (
      !teamIds.includes(input.battingTeamId) ||
      !teamIds.includes(input.bowlingTeamId)
    ) {
      throw new BadRequestException('Invalid batting or bowling team');
    }
    if (input.battingTeamId === input.bowlingTeamId) {
      throw new BadRequestException('Batting and bowling teams must differ');
    }
    if (input.strikerId === input.nonStrikerId) {
      throw new BadRequestException('Striker and non-striker must differ');
    }

    const fullCricket = await this.loadCricketWithInnings({ matchId });
    if (fullCricket) {
      this.assertBowlerAllowed(fullCricket, { balls: [] }, input.bowlerId);
    }

    const existing = cricket.innings.find(
      (i) => i.inningsNumber === input.inningsNumber,
    );
    if (existing?.status === CricketInningsStatus.COMPLETED) {
      throw new BadRequestException('Innings already completed');
    }

    const active = cricket.innings.find(
      (i) => i.status === CricketInningsStatus.IN_PROGRESS,
    );
    if (active && active.inningsNumber !== input.inningsNumber) {
      throw new BadRequestException('Another innings is in progress');
    }

    if (input.inningsNumber > 1) {
      const prev = cricket.innings.find(
        (i) => i.inningsNumber === input.inningsNumber - 1 && !i.isSuperOver,
      );
      if (!prev || prev.status !== CricketInningsStatus.COMPLETED) {
        throw new BadRequestException(
          `Innings ${input.inningsNumber - 1} must be completed first`,
        );
      }
    }

    const targetRuns = cricketChaseTarget({
      inningsCount: cricket.inningsCount,
      startingInningsNumber: input.inningsNumber,
      battingTeamId: input.battingTeamId,
      innings: cricket.innings,
    });

    const innings = await this.prisma.cricketInnings.upsert({
      where: {
        cricketMatchId_inningsNumber: {
          cricketMatchId: cricket.id,
          inningsNumber: input.inningsNumber,
        },
      },
      create: {
        cricketMatchId: cricket.id,
        inningsNumber: input.inningsNumber,
        battingTeamId: input.battingTeamId,
        bowlingTeamId: input.bowlingTeamId,
        strikerId: input.strikerId,
        nonStrikerId: input.nonStrikerId,
        currentBowlerId: input.bowlerId,
        targetRuns,
        status: CricketInningsStatus.IN_PROGRESS,
      },
      update: {
        battingTeamId: input.battingTeamId,
        bowlingTeamId: input.bowlingTeamId,
        strikerId: input.strikerId,
        nonStrikerId: input.nonStrikerId,
        currentBowlerId: input.bowlerId,
        targetRuns,
        status: CricketInningsStatus.IN_PROGRESS,
      },
    });

    if (match.status === MatchStatus.PENDING) {
      await this.prisma.match.update({
        where: { id: matchId },
        data: { status: MatchStatus.READY },
      });
    }

    await this.emitUpdate(match.tournamentId, matchId);
    return innings;
  }

  async recordBall(matchId: string, userId: string, input: CricketBallInput) {
    const match = await this.loadMatch(matchId);
    await this.assertCanScore(match, userId);

    const cricket = await this.loadCricketWithInnings({ matchId });
    if (!cricket) {
      throw new BadRequestException('Configure cricket match first');
    }

    const rosterSizes = await this.rosterSizesForMatch(match);
    const status = await this.recordBallCore(cricket, input, rosterSizes);

    if (status === CricketInningsStatus.COMPLETED) {
      await this.onInningsComplete(match, cricket, userId);
    }

    await this.emitUpdate(match.tournamentId, matchId);
    return this.getScoreboard(matchId);
  }

  async undoLastBall(matchId: string, userId: string) {
    const match = await this.loadMatch(matchId);
    await this.assertCanScore(match, userId);

    const cricket = await this.loadCricketWithInnings({ matchId });
    if (!cricket) throw new NotFoundException('Cricket match not configured');
    const undone = await this.undoRecordedBall(cricket);
    if (undone.reopened && match.status === MatchStatus.COMPLETED) {
      try {
        await this.matches.setResult(match.id, userId, {
          live: true,
          homeScore: match.homeScore ?? 0,
          awayScore: match.awayScore ?? 0,
          isDraw: false,
          isNoResult: false,
          force: false,
          winnersOnly: false,
          isForfeit: false,
          playerStats: [],
        });
      } catch {
        // The delivery is already removed. Keep the innings open even if the bracket row stays final.
      }
    }
    await this.emitUpdate(match.tournamentId, matchId);
    return { ...(await this.getScoreboard(matchId)), undone: undone.form };
  }

  /**
   * Remove the last ball and put the innings back to the moment before it:
   * score, wickets, strike, bowler, and a completed innings.
   */
  private async undoRecordedBall(
    cricket: NonNullable<Awaited<ReturnType<CricketService['loadCricketWithInnings']>>>,
  ) {
    const innings = [...cricket.innings].reverse().find((row) => row.balls.length > 0);
    const ball = innings?.balls.at(-1);
    if (!innings || !ball) throw new BadRequestException('No balls to undo');

    const remaining = innings.balls.slice(0, -1);
    let runs = 0;
    let wickets = 0;
    let legalBalls = 0;
    let extras = 0;
    for (const row of remaining) {
      runs += row.totalRuns;
      if (row.isWicket) wickets += 1;
      if (row.isLegalDelivery) legalBalls += 1;
      if (row.extraType !== 'NONE') extras += row.extraRuns;
    }

    const autoRotate = (cricket.strikeRotationMode ?? 'AUTO') === 'AUTO';
    const ballsPerOver = cricket.ballsPerOver || 6;
    const overEnded =
      ball.isLegalDelivery && innings.legalBalls > 0 && innings.legalBalls % ballsPerOver === 0;
    const wicketEvent =
      !!ball.dismissedPlayerId &&
      (ball.isWicket || ball.wicketType === 'RETIRED_HURT');

    let strikerId = innings.strikerId;
    let nonStrikerId = innings.nonStrikerId;
    let incomingId: string | null = null;

    if (wicketEvent && ball.dismissedPlayerId) {
      const dismissed = ball.dismissedPlayerId;
      if (dismissed === ball.batsmanId) {
        incomingId = strikerId && strikerId !== dismissed ? strikerId : null;
        strikerId = dismissed;
      } else {
        incomingId = nonStrikerId && nonStrikerId !== dismissed ? nonStrikerId : null;
        strikerId = ball.batsmanId;
        nonStrikerId = dismissed;
      }
    } else if (autoRotate && strikerId && nonStrikerId) {
      const strikeRuns =
        ball.runsOffBat +
        (ball.extraType === CricketExtraType.BYE || ball.extraType === CricketExtraType.LEG_BYE
          ? ball.extraRuns
          : 0);
      const oddRuns = strikeRuns % 2 === 1;
      const swapped = oddRuns !== overEnded;
      strikerId = ball.batsmanId;
      nonStrikerId = swapped ? innings.strikerId : innings.nonStrikerId;
    }

    const reopened = innings.status === CricketInningsStatus.COMPLETED;
    await this.prisma.$transaction([
      this.prisma.cricketBall.delete({ where: { id: ball.id } }),
      this.prisma.cricketInnings.update({
        where: { id: innings.id },
        data: {
          runs,
          wickets,
          legalBalls,
          extras,
          status: CricketInningsStatus.IN_PROGRESS,
          endReason: null,
          isAllOut: false,
          declared: reopened ? false : innings.declared,
          strikerId,
          nonStrikerId,
          currentBowlerId: overEnded ? ball.bowlerId : innings.currentBowlerId,
        },
      }),
    ]);
    await this.prisma.cricketMatch.update({
      where: { id: cricket.id },
      data: {
        resultSettled: false,
        homePoints: null,
        awayPoints: null,
        ...(reopened ? { superOverPending: false } : {}),
      },
    });

    return {
      reopened,
      form: wicketEvent
        ? {
            isWicket: ball.isWicket,
            wicketType: ball.wicketType,
            dismissedPlayerId: ball.dismissedPlayerId,
            fielderId: ball.fielderId,
            incomingId,
          }
        : null,
    };
  }

  async setBatsmen(
    matchId: string,
    userId: string,
    input: CricketSetBatsmenInput,
  ) {
    const match = await this.loadMatch(matchId);
    await this.assertCanScore(match, userId);

    const cricket = await this.loadCricketWithInnings({ matchId });
    if (!cricket) {
      throw new BadRequestException('Configure cricket match first');
    }

    const rosterSizes = await this.rosterSizesForMatch(match);
    await this.setBatsmenCore(cricket, input, rosterSizes);
    await this.emitUpdate(match.tournamentId, matchId);
    return this.getScoreboard(matchId);
  }

  async replaceBatsman(matchId: string, userId: string, input: CricketReplaceBatsmanInput) {
    const match = await this.loadMatch(matchId);
    await this.assertCanScore(match, userId);
    const cricket = await this.loadCricketWithInnings({ matchId });
    if (!cricket) throw new BadRequestException('Configure cricket match first');
    const innings = cricket.innings.find((i) => i.status === CricketInningsStatus.IN_PROGRESS);
    if (!innings) throw new BadRequestException('No innings in progress');
    const players = await this.loadPlayersForMatch(match);
    await this.replaceBatsmanCore(
      cricket,
      input,
      this.playerIdsForSide(cricket, innings.battingTeamId, players),
    );
    await this.emitUpdate(match.tournamentId, matchId);
    return this.getScoreboard(matchId);
  }

  async swapStrike(matchId: string, userId: string) {
    const match = await this.loadMatch(matchId);
    await this.assertCanScore(match, userId);

    const cricket = await this.loadCricketWithInnings({ matchId });
    if (!cricket) {
      throw new BadRequestException('Configure cricket match first');
    }

    await this.swapStrikeCore(cricket);
    await this.emitUpdate(match.tournamentId, matchId);
    return this.getScoreboard(matchId);
  }

  async changeBowler(matchId: string, userId: string, bowlerId: string) {
    const match = await this.loadMatch(matchId);
    await this.assertCanScore(match, userId);

    const cricket = await this.loadCricketWithInnings({ matchId });
    if (!cricket) {
      throw new BadRequestException('Configure cricket match first');
    }
    const innings = cricket.innings.find(
      (i) => i.status === CricketInningsStatus.IN_PROGRESS,
    );
    if (!innings) {
      throw new BadRequestException('No innings in progress');
    }

    if (!innings.currentBowlerId) {
      this.assertNotConsecutiveOverBowler(innings, cricket.ballsPerOver, bowlerId);
    }
    this.assertBowlerAllowed(cricket, innings, bowlerId);

    await this.prisma.cricketInnings.update({
      where: { id: innings.id },
      data: { currentBowlerId: bowlerId },
    });

    await this.emitUpdate(match.tournamentId, matchId);
    return this.getScoreboard(matchId);
  }

  async ensureSquads(matchId: string, userId: string, squadSize = 11) {
    const match = await this.loadMatch(matchId);
    await this.assertCanScore(match, userId);
    const size = Math.min(30, Math.max(2, Math.floor(squadSize)));

    for (const team of [match.homeTeam, match.awayTeam].filter(Boolean)) {
      const count = await this.prisma.teamPlayer.count({
        where: { teamId: team!.id },
      });
      if (count > 0) continue;
      await this.prisma.teamPlayer.createMany({
        data: Array.from({ length: size }, (_, i) => ({
          teamId: team!.id,
          name: `${team!.name} ${i + 1}`,
          order: i,
        })),
      });
    }

    await this.emitUpdate(match.tournamentId, matchId);
    return this.getScoreboard(matchId);
  }

  async endInnings(
    matchId: string,
    userId: string,
    input: CricketEndInningsInput = { reason: 'MANUAL' },
  ) {
    const match = await this.loadMatch(matchId);
    await this.assertCanScore(match, userId);

    const cricket = await this.prisma.cricketMatch.findUnique({
      where: { matchId },
      include: { innings: true },
    });
    if (!cricket) throw new NotFoundException();

    const innings = cricket.innings.find(
      (i) => i.status === CricketInningsStatus.IN_PROGRESS,
    );
    if (!innings) {
      throw new BadRequestException('No innings in progress');
    }

    await this.prisma.cricketInnings.update({
      where: { id: innings.id },
      data: {
        status: CricketInningsStatus.COMPLETED,
        endReason: input.reason as CricketInningsEndReason,
        isAllOut: input.reason === 'ALL_OUT',
        declared: input.reason === 'DECLARED',
      },
    });

    await this.onInningsComplete(match, cricket, userId);
    await this.emitUpdate(match.tournamentId, matchId);
    return this.getScoreboard(matchId);
  }

  async declareInnings(matchId: string, userId: string, input: CricketDeclareInput) {
    return this.endInnings(matchId, userId, { reason: 'DECLARED' });
  }

  async applyDls(matchId: string, userId: string, input: CricketDlsInput) {
    const match = await this.loadMatch(matchId);
    await this.assertCanScore(match, userId);
    const cricket = await this.prisma.cricketMatch.findUnique({
      where: { matchId },
      include: { innings: { orderBy: { inningsNumber: 'asc' } } },
    });
    if (!cricket) throw new NotFoundException();

    const first = cricket.innings.find((i) => i.inningsNumber === 1);
    const second = cricket.innings.find((i) => i.inningsNumber === 2);
    if (!first) throw new BadRequestException('First innings required for DLS');

    const dls = computeDlsRevisedTarget({
      firstInningsRuns: first.runs,
      firstInningsLegalBalls: first.legalBalls,
      firstInningsWickets: first.wickets,
      originalMaxOvers: cricket.maxOvers,
      revisedMaxOvers: input.revisedMaxOvers,
      ballsPerOver: cricket.ballsPerOver,
      chaseRuns: second?.runs,
      chaseLegalBalls: second?.legalBalls,
      chaseWickets: second?.wickets,
    });

    await this.prisma.cricketMatch.update({
      where: { id: cricket.id },
      data: { maxOvers: input.revisedMaxOvers },
    });

    if (second) {
      await this.prisma.cricketInnings.update({
        where: { id: second.id },
        data: {
          revisedMaxOvers: input.revisedMaxOvers,
          dlsParScore: dls.revisedTarget,
          targetRuns: dls.revisedTarget,
        },
      });
    } else if (first.status === CricketInningsStatus.COMPLETED) {
      await this.prisma.cricketInnings.create({
        data: {
          cricketMatchId: cricket.id,
          inningsNumber: 2,
          battingTeamId: first.bowlingTeamId,
          bowlingTeamId: first.battingTeamId,
          targetRuns: dls.revisedTarget,
          dlsParScore: dls.revisedTarget,
          revisedMaxOvers: input.revisedMaxOvers,
          status: CricketInningsStatus.NOT_STARTED,
        },
      });
    }

    await this.emitUpdate(match.tournamentId, matchId);
    return this.getScoreboard(matchId);
  }

  private async onInningsComplete(
    match: Awaited<ReturnType<CricketService['loadMatch']>>,
    cricket: { inningsCount: number; id: string },
    userId: string,
  ) {
    const full = await this.prisma.cricketMatch.findUnique({
      where: { id: cricket.id },
      include: { innings: { orderBy: { inningsNumber: 'asc' } } },
    });
    if (!full) return;

    const completed = full.innings.filter(
      (i) => i.status === CricketInningsStatus.COMPLETED,
    );
    const regularCompleted = completed.filter((i) => !i.isSuperOver);
    const superCompleted = completed.filter((i) => i.isSuperOver);

    if (superCompleted.length >= 2) {
      await this.prisma.cricketMatch.update({
        where: { id: full.id },
        data: { resultSettled: true },
      });
      await this.finalizeMatchFromCricket(match, userId);
      return;
    }

    if (superCompleted.length === 1 && regularCompleted.length >= full.inningsCount) {
      await this.prisma.cricketMatch.update({
        where: { id: full.id },
        data: { superOverPending: true },
      });
      return;
    }

    if (regularCompleted.length < full.inningsCount) {
      if (this.isInningsVictory(full, regularCompleted)) {
        await this.prisma.cricketMatch.update({
          where: { id: full.id },
          data: { resultSettled: true },
        });
        await this.finalizeMatchFromCricket(match, userId);
      }
      return;
    }

    const homeId = match.homeTeamId!;
    const awayId = match.awayTeamId!;
    const homeRuns = aggregateTeamRuns(regularCompleted, homeId);
    const awayRuns = aggregateTeamRuns(regularCompleted, awayId);

    if (
      homeRuns === awayRuns &&
      this.isKnockoutMatch(match) &&
      full.inningsCount <= 2 &&
      full.format !== 'TEST'
    ) {
      await this.prisma.cricketMatch.update({
        where: { id: full.id },
        data: { superOverPending: true },
      });
      return;
    }

    if (!full.resultSettled) return;
    await this.finalizeMatchFromCricket(match, userId);
  }

  private isInningsVictory(
    full: { followOnEnforced: boolean },
    regularCompleted: Array<{
      inningsNumber: number;
      battingTeamId: string;
      runs: number;
      isSuperOver?: boolean;
    }>,
  ) {
    if (!full.followOnEnforced || regularCompleted.length < 3) return false;
    const first = regularCompleted.find((i) => i.inningsNumber === 1);
    const second = regularCompleted.find((i) => i.inningsNumber === 2);
    if (!first || !second) return false;
    return (
      aggregateTeamRuns(regularCompleted, first.battingTeamId) >
      aggregateTeamRuns(regularCompleted, second.battingTeamId)
    );
  }

  async enforceFollowOn(
    matchId: string,
    userId: string,
    input: CricketFollowOnInput,
  ) {
    const match = await this.loadMatch(matchId);
    await this.assertCanScore(match, userId);
    const cricket = await this.loadCricketWithInnings({ matchId });
    if (!cricket) throw new BadRequestException('Configure cricket match first');
    await this.applyFollowOn(cricket, input.enforce);
    await this.emitUpdate(match.tournamentId, matchId);
    return this.getScoreboard(matchId);
  }

  async enforceStandaloneFollowOn(
    slug: string,
    token: string,
    input: CricketFollowOnInput,
  ) {
    await this.assertStandaloneEdit(slug, token);
    const cricket = await this.loadCricketWithInnings({ slug });
    if (!cricket) throw new NotFoundException();
    await this.applyFollowOn(cricket, input.enforce);
    await this.emitStandaloneUpdate(slug);
    return this.getStandaloneScoreboard(slug);
  }

  private async applyFollowOn(
    cricket: NonNullable<Awaited<ReturnType<CricketService['loadCricketWithInnings']>>>,
    enforce: boolean,
  ) {
    if (cricket.format === 'T20' || cricket.format === 'ODI' || cricket.format === 'HUNDRED') {
      throw new BadRequestException('Follow-on applies to Test and other multi-innings matches');
    }
    const state = cricketFollowOnState({
      format: cricket.format,
      inningsCount: Math.max(cricket.inningsCount, 4),
      followOnEnforced: cricket.followOnEnforced,
      followOnMargin: cricket.followOnMargin,
      innings: cricket.innings,
    });
    if (enforce && !state?.available && !cricket.followOnEnforced) {
      throw new BadRequestException(
        `Follow-on is not available (need a lead of ${state?.margin ?? 200} after the first two innings)`,
      );
    }
    if (cricket.innings.some((i) => i.inningsNumber >= 3 && i.status !== 'NOT_STARTED')) {
      throw new BadRequestException('Follow-on cannot be changed after the third innings starts');
    }
    await this.prisma.cricketMatch.update({
      where: { id: cricket.id },
      data: {
        followOnEnforced: enforce,
        inningsCount: Math.max(cricket.inningsCount, 4),
      },
    });
  }

  private isKnockoutMatch(
    match: Awaited<ReturnType<CricketService['loadMatch']>>,
  ) {
    const fmt = match.tournament.format;
    return (
      fmt === 'SINGLE_ELIMINATION' ||
      fmt === 'DOUBLE_ELIMINATION' ||
      (fmt === 'GROUPS_KNOCKOUT' && match.bracketSide !== 'GROUP')
    );
  }

  private buildPlayerStats(
    scoreboard: CricketScoreboard,
    homeTeamId: string,
    awayTeamId: string,
  ): PlayerMatchStatsInput[] {
    const byPlayer = new Map<string, PlayerMatchStatsInput>();

    for (const inn of scoreboard.innings.filter(
      (i) => !i.isSuperOver && i.status === CricketInningsStatus.COMPLETED,
    )) {
      for (const bat of inn.batting) {
        const teamId =
          inn.battingTeamId === homeTeamId || inn.battingTeamId === 'home'
            ? homeTeamId
            : awayTeamId;
        const cur =
          byPlayer.get(bat.playerId) ??
          ({
            playerId: bat.playerId,
            teamId,
            goals: 0,
            assists: 0,
            points: 0,
          } as PlayerMatchStatsInput);
        cur.goals = (cur.goals ?? 0) + bat.runs;
        cur.points = (cur.points ?? 0) + bat.points;
        cur.rating = bat.strikeRate;
        byPlayer.set(bat.playerId, cur);
      }
      for (const bowl of inn.bowling) {
        const teamId =
          inn.bowlingTeamId === homeTeamId || inn.bowlingTeamId === 'home'
            ? homeTeamId
            : awayTeamId;
        const cur =
          byPlayer.get(bowl.playerId) ??
          ({
            playerId: bowl.playerId,
            teamId,
            goals: 0,
            assists: 0,
            points: 0,
          } as PlayerMatchStatsInput);
        cur.assists = (cur.assists ?? 0) + bowl.wickets;
        cur.points = (cur.points ?? 0) + bowl.points;
        if (cur.rating == null) cur.rating = bowl.economy;
        byPlayer.set(bowl.playerId, cur);
      }
    }

    return [...byPlayer.values()];
  }

  private async finalizeMatchFromCricket(
    match: Awaited<ReturnType<CricketService['loadMatch']>>,
    userId: string,
    opts?: { matchMeta?: Record<string, unknown> | null },
  ) {
    const scoreboard = await this.getScoreboard(match.id);
    const homeId = match.homeTeamId!;
    const awayId = match.awayTeamId!;

    const regular = scoreboard.innings.filter(
      (i) => !i.isSuperOver && i.status === CricketInningsStatus.COMPLETED,
    );
    const superInns = scoreboard.innings.filter(
      (i) => i.isSuperOver && i.status === CricketInningsStatus.COMPLETED,
    );

    let homeRuns = aggregateTeamRuns(regular, homeId);
    let awayRuns = aggregateTeamRuns(regular, awayId);
    let winnerTeamId: string | null = null;
    let isDraw = false;

    if (superInns.length >= 2) {
      const homeSo = superInns.find((i) => i.battingTeamId === homeId);
      const awaySo = superInns.find((i) => i.battingTeamId === awayId);
      const hSo = homeSo?.runs ?? 0;
      const aSo = awaySo?.runs ?? 0;
      homeRuns = hSo;
      awayRuns = aSo;
      if (hSo === aSo) {
        isDraw = true;
      } else {
        winnerTeamId = hSo > aSo ? homeId : awayId;
      }
    } else {
      isDraw = homeRuns === awayRuns;
      winnerTeamId = isDraw ? null : homeRuns > awayRuns ? homeId : awayId;
    }

    await this.prisma.cricketMatch.update({
      where: { matchId: match.id },
      data: {
        superOverPending: false,
        resultSettled: true,
        homePoints: scoreboard.matchSummary.homePoints,
        awayPoints: scoreboard.matchSummary.awayPoints,
      },
    });

    const playerStats = this.buildPlayerStats(scoreboard, homeId, awayId);

    await this.matches.setResult(match.id, userId, {
      homeScore: homeRuns,
      awayScore: awayRuns,
      isDraw,
      isNoResult: false,
      winnerTeamId,
      force: match.status === MatchStatus.COMPLETED,
      winnersOnly: false,
      isForfeit: false,
      playerStats,
      matchMeta: opts?.matchMeta ?? undefined,
    });
  }

  async submitManualReport(
    matchId: string,
    userId: string,
    input: CricketManualReportInput,
  ) {
    const match = await this.loadMatch(matchId);
    await this.assertCanScore(match, userId);

    const homeId = match.homeTeamId;
    const awayId = match.awayTeamId;
    if (!homeId || !awayId) {
      throw new BadRequestException('Both teams must be assigned');
    }
    if (![homeId, awayId].includes(input.firstBattingTeamId)) {
      throw new BadRequestException('Invalid first batting team');
    }

    let cricket = await this.prisma.cricketMatch.findUnique({
      where: { matchId },
      include: { innings: { include: { balls: true } } },
    });
    if (!cricket) {
      await this.setup(matchId, userId, {
        format: 'T20',
        ballsPerOver: 6,
        inningsCount: 2,
        strikeRotationMode: 'AUTO',
      });
      cricket = await this.prisma.cricketMatch.findUnique({
        where: { matchId },
        include: { innings: { include: { balls: true } } },
      });
    }
    if (!cricket) {
      throw new BadRequestException('Could not configure cricket match');
    }

    const ballsPerOver = cricket.ballsPerOver;
    const maxWickets = cricket.maxWickets;
    const secondBattingTeamId =
      input.firstBattingTeamId === homeId ? awayId : homeId;

    let legalBalls1: number;
    let legalBalls2: number;
    try {
      legalBalls1 = parseCricketOvers(input.firstInnings.overs, ballsPerOver);
      legalBalls2 = parseCricketOvers(input.secondInnings.overs, ballsPerOver);
    } catch (err) {
      throw new BadRequestException(
        err instanceof Error ? err.message : 'Invalid overs',
      );
    }

    for (const inn of [input.firstInnings, input.secondInnings]) {
      if (inn.wickets > maxWickets) {
        throw new BadRequestException(
          `Wickets cannot exceed ${maxWickets} per innings`,
        );
      }
    }

    for (const inn of cricket.innings.filter((i) => i.inningsNumber <= 2)) {
      await this.prisma.cricketBall.deleteMany({ where: { inningsId: inn.id } });
    }

    const inningsRows = [
      {
        inningsNumber: 1,
        battingTeamId: input.firstBattingTeamId,
        bowlingTeamId: secondBattingTeamId,
        report: input.firstInnings,
        legalBalls: legalBalls1,
      },
      {
        inningsNumber: 2,
        battingTeamId: secondBattingTeamId,
        bowlingTeamId: input.firstBattingTeamId,
        report: input.secondInnings,
        legalBalls: legalBalls2,
      },
    ] as const;

    for (const row of inningsRows) {
      const isAllOut =
        row.report.allOut === true || row.report.wickets >= maxWickets;
      await this.prisma.cricketInnings.upsert({
        where: {
          cricketMatchId_inningsNumber: {
            cricketMatchId: cricket.id,
            inningsNumber: row.inningsNumber,
          },
        },
        create: {
          cricketMatchId: cricket.id,
          inningsNumber: row.inningsNumber,
          battingTeamId: row.battingTeamId,
          bowlingTeamId: row.bowlingTeamId,
          runs: row.report.runs,
          wickets: row.report.wickets,
          legalBalls: row.legalBalls,
          extras: row.report.extras ?? 0,
          isAllOut,
          status: CricketInningsStatus.COMPLETED,
          endReason: CricketInningsEndReason.MANUAL,
        },
        update: {
          battingTeamId: row.battingTeamId,
          bowlingTeamId: row.bowlingTeamId,
          runs: row.report.runs,
          wickets: row.report.wickets,
          legalBalls: row.legalBalls,
          extras: row.report.extras ?? 0,
          isAllOut,
          status: CricketInningsStatus.COMPLETED,
          endReason: CricketInningsEndReason.MANUAL,
          strikerId: null,
          nonStrikerId: null,
          currentBowlerId: null,
        },
      });
    }

    const cricketReport = {
      firstBattingTeamId: input.firstBattingTeamId,
      innings: inningsRows.map((row) => ({
        inningsNumber: row.inningsNumber,
        battingTeamId: row.battingTeamId,
        runs: row.report.runs,
        wickets: row.report.wickets,
        overs: row.report.overs.trim(),
        extras: row.report.extras ?? 0,
      })),
    };

    await this.finalizeMatchFromCricket(match, userId, {
      matchMeta: { cricketReport },
    });
    await this.emitUpdate(match.tournamentId, matchId);
    return this.getScoreboard(matchId);
  }

  async abandonMatch(
    matchId: string,
    userId: string,
    input: CricketAbandonInput,
  ) {
    const match = await this.loadMatch(matchId);
    await this.assertCanScore(match, userId);

    const cricket = await this.prisma.cricketMatch.findUnique({
      where: { matchId },
    });

    if (cricket) {
      const active = await this.prisma.cricketInnings.findFirst({
        where: {
          cricketMatchId: cricket.id,
          status: CricketInningsStatus.IN_PROGRESS,
        },
      });
      if (active) {
        await this.prisma.cricketInnings.update({
          where: { id: active.id },
          data: {
            status: CricketInningsStatus.COMPLETED,
            endReason: input.reason as CricketInningsEndReason,
          },
        });
      }
      await this.prisma.cricketMatch.update({
        where: { id: cricket.id },
        data: { superOverPending: false },
      });
    }

    await this.matches.setResult(matchId, userId, {
      homeScore: 0,
      awayScore: 0,
      isDraw: true,
      isNoResult: true,
      winnerTeamId: null,
      force: match.status === MatchStatus.COMPLETED,
      winnersOnly: false,
      isForfeit: false,
      playerStats: [],
    });

    await this.emitUpdate(match.tournamentId, matchId);
    return this.getScoreboard(matchId);
  }

  async startSuperOver(
    matchId: string,
    userId: string,
    input: CricketStartSuperOverInput,
  ) {
    const match = await this.loadMatch(matchId);
    await this.assertCanScore(match, userId);

    const cricket = await this.loadCricketWithInnings({ matchId });
    if (!cricket) {
      throw new BadRequestException('Configure cricket match first');
    }
    await this.applySuperOverInnings(cricket, input);
    await this.emitUpdate(match.tournamentId, matchId);
    return this.getScoreboard(matchId);
  }

  private async applySuperOverInnings(
    cricket: NonNullable<Awaited<ReturnType<CricketService['loadCricketWithInnings']>>>,
    input: CricketStartSuperOverInput,
  ) {
    const superActive = cricket.innings.find(
      (i) => i.isSuperOver && i.status === CricketInningsStatus.IN_PROGRESS,
    );
    if (superActive) {
      throw new BadRequestException('Super Over innings already in progress');
    }

    const superDone = cricket.innings.filter(
      (i) => i.isSuperOver && i.status === CricketInningsStatus.COMPLETED,
    );
    if (superDone.length >= 2) {
      throw new BadRequestException('Super Over already complete');
    }

    if (!cricket.superOverPending && superDone.length !== 1) {
      throw new BadRequestException('Super Over not required for this match');
    }

    let battingTeamId: string;
    let bowlingTeamId: string;
    let targetRuns: number | null = null;

    if (superDone.length === 0) {
      const lastRegular = [...cricket.innings]
        .reverse()
        .find((i) => !i.isSuperOver && i.status === CricketInningsStatus.COMPLETED);
      if (!lastRegular) {
        throw new BadRequestException('Regular innings must be complete');
      }
      battingTeamId = lastRegular.battingTeamId;
      bowlingTeamId = lastRegular.bowlingTeamId;
    } else {
      const firstSo = superDone[0]!;
      battingTeamId = firstSo.bowlingTeamId;
      bowlingTeamId = firstSo.battingTeamId;
      targetRuns = firstSo.runs + 1;
    }

    const nextNumber =
      Math.max(0, ...cricket.innings.map((i) => i.inningsNumber)) + 1;

    await this.prisma.cricketMatch.update({
      where: { id: cricket.id },
      data: { superOverPending: false },
    });

    await this.prisma.cricketInnings.create({
      data: {
        cricketMatchId: cricket.id,
        inningsNumber: nextNumber,
        battingTeamId,
        bowlingTeamId,
        strikerId: input.strikerId,
        nonStrikerId: input.nonStrikerId,
        currentBowlerId: input.bowlerId,
        targetRuns,
        revisedMaxOvers: 1,
        isSuperOver: true,
        status: CricketInningsStatus.IN_PROGRESS,
      },
    });
  }

  private async loadMatch(matchId: string) {
    const match = await this.prisma.match.findUnique({
      where: { id: matchId },
      include: {
        tournament: true,
        homeTeam: true,
        awayTeam: true,
      },
    });
    if (!match) throw new NotFoundException('Match not found');
    return match;
  }

  private async loadPlayersForMatch(
    match: Awaited<ReturnType<CricketService['loadMatch']>>,
  ) {
    const teamIds = [match.homeTeamId, match.awayTeamId].filter(
      (id): id is string => !!id,
    );
    return this.prisma.teamPlayer.findMany({
      where: { teamId: { in: teamIds } },
      orderBy: [{ teamId: 'asc' }, { order: 'asc' }],
    });
  }

  private async assertCanScore(
    match: Awaited<ReturnType<CricketService['loadMatch']>>,
    userId: string,
  ) {
    try {
      await this.tournaments.requireManage(match.tournamentId, userId);
      return;
    } catch {
      const settings = tournamentSettingsSchema.parse(
        match.tournament.settings ?? {},
      );
      if (!settings.allowParticipantsReportScores) {
        throw new ForbiddenException();
      }
      const teamIds = [match.homeTeamId, match.awayTeamId].filter(
        (id): id is string => !!id,
      );
      const onTeam = await this.prisma.team.findFirst({
        where: {
          tournamentId: match.tournamentId,
          registeredByUserId: userId,
          id: { in: teamIds },
        },
      });
      if (!onTeam) throw new ForbiddenException();
    }
  }

  private async emitUpdate(tournamentId: string, matchId: string) {
    const board = await this.getScoreboard(matchId);
    this.realtime.emitCricketUpdated(tournamentId, matchId, board);
  }

  private async emitStandaloneUpdate(slug: string) {
    const board = await this.getStandaloneScoreboard(slug);
    this.realtime.emitCricketUpdated(`standalone:${slug}`, slug, board);
  }

  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private makeSlug() {
    return randomBytes(6).toString('base64url').toLowerCase();
  }

  private makeEditToken() {
    return randomBytes(18).toString('base64url');
  }

  private async loadCricketWithInnings(where: { matchId?: string; slug?: string }) {
    return this.prisma.cricketMatch.findFirst({
      where,
      include: {
        innings: {
          orderBy: { inningsNumber: 'asc' },
          include: { balls: { orderBy: { sequence: 'asc' } } },
        },
      },
    });
  }

  private async assertStandaloneEdit(slug: string, token?: string) {
    const cricket = await this.prisma.cricketMatch.findFirst({
      where: { slug, mode: 'STANDALONE' },
    });
    if (!cricket) throw new NotFoundException('Scoreboard not found');
    if (!token || cricket.editTokenHash !== this.hashToken(token)) {
      throw new ForbiddenException('Invalid edit token');
    }
    return cricket;
  }

  private rosterMaps(cricket: {
    homeRoster: unknown;
    awayRoster: unknown;
    homeTeamName: string | null;
    awayTeamName: string | null;
  }) {
    const homeRoster = (cricket.homeRoster ?? []) as Array<{ id: string; name: string }>;
    const awayRoster = (cricket.awayRoster ?? []) as Array<{ id: string; name: string }>;
    const teamMap = new Map<string, string>([
      ['home', cricket.homeTeamName ?? 'Home'],
      ['away', cricket.awayTeamName ?? 'Away'],
    ]);
    const playerMap = new Map<string, string>();
    for (const p of homeRoster) playerMap.set(p.id, p.name);
    for (const p of awayRoster) playerMap.set(p.id, p.name);
    return { teamMap, playerMap, homeRoster, awayRoster };
  }

  async createStandalone(
    input: CricketCreateStandaloneInput,
    ownerId?: string,
    eventId?: string,
  ) {
    const cfg = setupFromInput(input);
    const slug = this.makeSlug();
    const editToken = this.makeEditToken();

    const playing = (players: Array<{ substitute?: boolean }>) => {
      const count = players.filter((player) => !player.substitute).length;
      return count > 0 ? count : players.length;
    };
    const maxWickets =
      input.maxWickets ??
      Math.max(
        Math.max(1, playing(input.homePlayers) - 1),
        Math.max(1, playing(input.awayPlayers) - 1),
      );
    const bowlerLimits = resolveBowlerLimits(cfg.maxOvers, cfg.format, input);

    const cricket = await this.prisma.cricketMatch.create({
      data: {
        mode: 'STANDALONE',
        slug,
        title: input.title ?? `${input.homeTeamName} vs ${input.awayTeamName}`,
        ownerId: ownerId ?? null,
        editTokenHash: this.hashToken(editToken),
        homeTeamName: input.homeTeamName,
        awayTeamName: input.awayTeamName,
        homeRoster: input.homePlayers,
        awayRoster: input.awayPlayers,
        format: cfg.format as CricketFormat,
        maxOvers: cfg.maxOvers,
        maxWickets,
        ballsPerOver: cfg.ballsPerOver,
        maxOversPerBowler: bowlerLimits.maxOversPerBowler,
        maxBowlersAtLimit: bowlerLimits.maxBowlersAtLimit,
        inningsCount: cfg.inningsCount,
        followOnMargin: cfg.followOnMargin,
        strikeRotationMode: input.strikeRotationMode ?? 'AUTO',
        tossWinnerSide: input.toss?.winnerSide ?? null,
        tossDecision: input.toss?.decision ?? null,
        eventId: eventId ?? null,
      },
    });

    return {
      id: cricket.id,
      slug,
      editToken,
      url: `/sports/cricket/live/${slug}`,
      apiPath: `/cricket/standalone/${slug}`,
    };
  }

  async getStandaloneScoreboard(slug: string): Promise<CricketScoreboard> {
    const cricket = await this.loadCricketWithInnings({ slug });
    if (!cricket || cricket.mode !== 'STANDALONE') {
      throw new NotFoundException('Scoreboard not found');
    }
    const { teamMap, playerMap } = this.rosterMaps(cricket);
    const board = buildScoreboard(
      cricket as Parameters<typeof buildScoreboard>[0],
      teamMap,
      playerMap,
      'home',
      'away',
    );
    return {
      ...board,
      eventId: cricket.eventId,
      homeRoster: (cricket.homeRoster ?? []) as CricketScoreboard['homeRoster'],
      awayRoster: (cricket.awayRoster ?? []) as CricketScoreboard['awayRoster'],
      toss: this.parseStandaloneToss(cricket),
    };
  }

  async recordStandaloneToss(
    slug: string,
    token: string,
    input: CricketStandaloneTossInput,
  ) {
    const cricket = await this.assertStandaloneEdit(slug, token);
    const full = await this.loadCricketWithInnings({ slug });
    if (
      full?.innings.some(
        (i) =>
          i.status === CricketInningsStatus.IN_PROGRESS ||
          i.status === CricketInningsStatus.COMPLETED,
      )
    ) {
      throw new BadRequestException(
        'Toss cannot be changed after an innings has started',
      );
    }

    await this.prisma.cricketMatch.update({
      where: { id: cricket.id },
      data: {
        tossWinnerSide: input.winnerSide,
        tossDecision: input.decision,
      },
    });

    await this.emitStandaloneUpdate(slug);
    return this.getStandaloneScoreboard(slug);
  }

  private parseStandaloneToss(
    cricket: {
      tossWinnerSide?: string | null;
      tossDecision?: string | null;
      homeTeamName?: string | null;
      awayTeamName?: string | null;
    },
  ): CricketScoreboard['toss'] {
    if (!cricket.tossWinnerSide || !cricket.tossDecision) return null;
    const side = cricket.tossWinnerSide as 'home' | 'away';
    return {
      winnerTeamId: side,
      winnerTeamName:
        side === 'home'
          ? (cricket.homeTeamName ?? 'Home')
          : (cricket.awayTeamName ?? 'Away'),
      decision: cricket.tossDecision as 'BAT' | 'BOWL',
    };
  }

  async setupStandalone(slug: string, token: string, input: CricketSetupInput) {
    await this.assertStandaloneEdit(slug, token);
    const cfg = setupFromInput(input);
    const bowlerLimits = resolveBowlerLimits(cfg.maxOvers, cfg.format, input);
    await this.prisma.cricketMatch.update({
      where: { slug },
      data: {
        format: cfg.format as CricketFormat,
        maxOvers: cfg.maxOvers,
        maxWickets: input.maxWickets ?? 10,
        ballsPerOver: cfg.ballsPerOver,
        maxOversPerBowler: bowlerLimits.maxOversPerBowler,
        maxBowlersAtLimit: bowlerLimits.maxBowlersAtLimit,
        inningsCount: cfg.inningsCount,
        followOnMargin: cfg.followOnMargin,
        strikeRotationMode: input.strikeRotationMode ?? 'AUTO',
      },
    });
    await this.emitStandaloneUpdate(slug);
    return this.getStandaloneScoreboard(slug);
  }

  async setStrikeMode(matchId: string, userId: string, mode: 'AUTO' | 'MANUAL') {
    const match = await this.loadMatch(matchId);
    await this.assertCanScore(match, userId);
    const cricket = await this.prisma.cricketMatch.findUnique({ where: { matchId } });
    if (!cricket) throw new BadRequestException('Configure cricket match first');
    await this.prisma.cricketMatch.update({
      where: { id: cricket.id },
      data: { strikeRotationMode: mode },
    });
    await this.emitUpdate(match.tournamentId, matchId);
    return this.getScoreboard(matchId);
  }

  async setStandaloneStrikeMode(slug: string, token: string, mode: 'AUTO' | 'MANUAL') {
    await this.assertStandaloneEdit(slug, token);
    await this.prisma.cricketMatch.update({
      where: { slug },
      data: { strikeRotationMode: mode },
    });
    await this.emitStandaloneUpdate(slug);
    return this.getStandaloneScoreboard(slug);
  }

  async startStandaloneInnings(
    slug: string,
    token: string,
    input: CricketStandaloneStartInningsInput,
  ) {
    const cricket = await this.assertStandaloneEdit(slug, token);
    const battingTeamId = input.battingSide;
    const bowlingTeamId = input.battingSide === 'home' ? 'away' : 'home';

    const full = await this.loadCricketWithInnings({ slug });
    if (!full) throw new NotFoundException();

    if (input.inningsNumber > 1) {
      const prev = full.innings.find(
        (i) => i.inningsNumber === input.inningsNumber - 1 && !i.isSuperOver,
      );
      if (!prev || prev.status !== CricketInningsStatus.COMPLETED) {
        throw new BadRequestException(
          `Innings ${input.inningsNumber - 1} must be completed first`,
        );
      }
    }

    const targetRuns = cricketChaseTarget({
      inningsCount: full.inningsCount,
      startingInningsNumber: input.inningsNumber,
      battingTeamId,
      innings: full.innings,
    });

    this.assertBowlerAllowed(full, { balls: [] }, input.bowlerId);

    await this.prisma.cricketInnings.upsert({
      where: {
        cricketMatchId_inningsNumber: {
          cricketMatchId: cricket.id,
          inningsNumber: input.inningsNumber,
        },
      },
      create: {
        cricketMatchId: cricket.id,
        inningsNumber: input.inningsNumber,
        battingTeamId,
        bowlingTeamId,
        strikerId: input.strikerId,
        nonStrikerId: input.nonStrikerId,
        currentBowlerId: input.bowlerId,
        targetRuns,
        status: CricketInningsStatus.IN_PROGRESS,
      },
      update: {
        battingTeamId,
        bowlingTeamId,
        strikerId: input.strikerId,
        nonStrikerId: input.nonStrikerId,
        currentBowlerId: input.bowlerId,
        targetRuns,
        status: CricketInningsStatus.IN_PROGRESS,
      },
    });

    await this.emitStandaloneUpdate(slug);
    return this.getStandaloneScoreboard(slug);
  }

  async recordStandaloneBall(slug: string, token: string, input: CricketBallInput) {
    await this.assertStandaloneEdit(slug, token);
    const cricket = await this.loadCricketWithInnings({ slug });
    if (!cricket) throw new NotFoundException();
    await this.recordBallCore(cricket, input);
    await this.finalizeStandaloneIfDone(cricket.id);
    await this.emitStandaloneUpdate(slug);
    return this.getStandaloneScoreboard(slug);
  }

  async undoStandaloneBall(slug: string, token: string) {
    await this.assertStandaloneEdit(slug, token);
    const cricket = await this.loadCricketWithInnings({ slug });
    if (!cricket) throw new NotFoundException();
    const undone = await this.undoRecordedBall(cricket);
    await this.emitStandaloneUpdate(slug);
    return { ...(await this.getStandaloneScoreboard(slug)), undone: undone.form };
  }

  async changeStandaloneBowler(slug: string, token: string, bowlerId: string) {
    await this.assertStandaloneEdit(slug, token);
    const cricket = await this.loadCricketWithInnings({ slug });
    if (!cricket) throw new NotFoundException();
    const innings = cricket.innings.find(
      (i) => i.status === CricketInningsStatus.IN_PROGRESS,
    );
    if (!innings) throw new BadRequestException('No innings in progress');
    if (!innings.currentBowlerId) {
      this.assertNotConsecutiveOverBowler(innings, cricket.ballsPerOver, bowlerId);
    }
    this.assertBowlerAllowed(cricket, innings, bowlerId);
    await this.prisma.cricketInnings.update({
      where: { id: innings.id },
      data: { currentBowlerId: bowlerId },
    });
    await this.emitStandaloneUpdate(slug);
    return this.getStandaloneScoreboard(slug);
  }

  async setStandaloneBatsmen(
    slug: string,
    token: string,
    input: CricketSetBatsmenInput,
  ) {
    await this.assertStandaloneEdit(slug, token);
    const cricket = await this.loadCricketWithInnings({ slug });
    if (!cricket) throw new NotFoundException();
    await this.setBatsmenCore(cricket, input);
    await this.emitStandaloneUpdate(slug);
    return this.getStandaloneScoreboard(slug);
  }

  async replaceStandaloneBatsman(slug: string, token: string, input: CricketReplaceBatsmanInput) {
    await this.assertStandaloneEdit(slug, token);
    const cricket = await this.loadCricketWithInnings({ slug });
    if (!cricket) throw new NotFoundException();
    const innings = cricket.innings.find((i) => i.status === CricketInningsStatus.IN_PROGRESS);
    if (!innings) throw new BadRequestException('No innings in progress');
    await this.replaceBatsmanCore(
      cricket,
      input,
      this.playerIdsForSide(cricket, innings.battingTeamId, []),
    );
    await this.emitStandaloneUpdate(slug);
    return this.getStandaloneScoreboard(slug);
  }

  async substituteStandalonePlayer(slug: string, token: string, input: CricketSubstituteInput) {
    await this.assertStandaloneEdit(slug, token);
    const cricket = await this.loadCricketWithInnings({ slug });
    if (!cricket) throw new NotFoundException();
    await this.applySubstitute(cricket, input);
    await this.emitStandaloneUpdate(slug);
    return this.getStandaloneScoreboard(slug);
  }

  async swapStandaloneStrike(slug: string, token: string) {
    await this.assertStandaloneEdit(slug, token);
    const cricket = await this.loadCricketWithInnings({ slug });
    if (!cricket) throw new NotFoundException();
    await this.swapStrikeCore(cricket);
    await this.emitStandaloneUpdate(slug);
    return this.getStandaloneScoreboard(slug);
  }

  async endStandaloneInnings(slug: string, token: string, input: CricketEndInningsInput) {
    await this.assertStandaloneEdit(slug, token);
    const innings = await this.prisma.cricketInnings.findFirst({
      where: {
        cricketMatch: { slug },
        status: CricketInningsStatus.IN_PROGRESS,
      },
    });
    if (!innings) throw new BadRequestException('No innings in progress');
    await this.prisma.cricketInnings.update({
      where: { id: innings.id },
      data: {
        status: CricketInningsStatus.COMPLETED,
        endReason: input.reason as CricketInningsEndReason,
        isAllOut: input.reason === 'ALL_OUT',
        declared: input.reason === 'DECLARED',
      },
    });
    const cricket = await this.prisma.cricketMatch.findFirst({ where: { slug } });
    if (cricket) await this.finalizeStandaloneIfDone(cricket.id);
    await this.emitStandaloneUpdate(slug);
    return this.getStandaloneScoreboard(slug);
  }

  async declareStandaloneInnings(slug: string, token: string, input: CricketDeclareInput) {
    return this.endStandaloneInnings(slug, token, { reason: 'DECLARED' });
  }

  async applyStandaloneDls(slug: string, token: string, input: CricketDlsInput) {
    await this.assertStandaloneEdit(slug, token);
    const cricket = await this.loadCricketWithInnings({ slug });
    if (!cricket) throw new NotFoundException();
    const first = cricket.innings.find((i) => i.inningsNumber === 1);
    const second = cricket.innings.find((i) => i.inningsNumber === 2);
    if (!first) throw new BadRequestException('First innings required for DLS');
    const dls = computeDlsRevisedTarget({
      firstInningsRuns: first.runs,
      firstInningsLegalBalls: first.legalBalls,
      firstInningsWickets: first.wickets,
      originalMaxOvers: cricket.maxOvers,
      revisedMaxOvers: input.revisedMaxOvers,
      ballsPerOver: cricket.ballsPerOver,
      chaseRuns: second?.runs,
      chaseLegalBalls: second?.legalBalls,
      chaseWickets: second?.wickets,
    });
    await this.prisma.cricketMatch.update({
      where: { id: cricket.id },
      data: { maxOvers: input.revisedMaxOvers },
    });
    if (second) {
      await this.prisma.cricketInnings.update({
        where: { id: second.id },
        data: {
          revisedMaxOvers: input.revisedMaxOvers,
          dlsParScore: dls.revisedTarget,
          targetRuns: dls.revisedTarget,
        },
      });
    }
    await this.emitStandaloneUpdate(slug);
    return this.getStandaloneScoreboard(slug);
  }

  private async recordBallCore(
    cricket: NonNullable<Awaited<ReturnType<CricketService['loadCricketWithInnings']>>>,
    input: CricketBallInput,
    rosterSizes?: Map<string, number>,
  ): Promise<CricketInningsStatus> {
    const innings = cricket.innings.find(
      (i) => i.status === CricketInningsStatus.IN_PROGRESS,
    );
    if (!innings) throw new BadRequestException('No innings in progress');
    this.assertCanRecordBall(innings, cricket, rosterSizes);
    if (input.isWicket && !input.dismissedPlayerId) {
      throw new BadRequestException('dismissedPlayerId required for wicket');
    }

    const autoRotate = (cricket.strikeRotationMode ?? 'AUTO') === 'AUTO';
    const isExtraWideOrNoBall =
      input.extraType === CricketExtraType.WIDE ||
      input.extraType === CricketExtraType.NO_BALL;
    const isLegalDelivery = !isExtraWideOrNoBall;
    if (isLegalDelivery && innings.currentBowlerId) {
      const legalBalls = bowlingLegalBallsByBowler(innings.balls);
      const current = legalBalls[innings.currentBowlerId] ?? 0;
      const settings = {
        maxOversPerBowler: cricket.maxOversPerBowler,
        maxBowlersAtLimit: cricket.maxBowlersAtLimit,
        ballsPerOver: cricket.ballsPerOver,
      };
      const maxOvers = maxLegalOversForBowler(
        innings.currentBowlerId,
        legalBalls,
        settings,
      );
      if (current >= maxOvers * cricket.ballsPerOver) {
        throw new BadRequestException(
          `Bowler has reached their limit (${maxOvers} overs)`,
        );
      }
    }
    const totalRuns = input.runsOffBat + input.extraRuns;
    const lastBall = innings.balls.at(-1);
    const sequence = (lastBall?.sequence ?? 0) + 1;
    const legalBefore = innings.legalBalls;
    const legalAfter = isLegalDelivery ? legalBefore + 1 : legalBefore;
    const ballsPerOver = cricket.ballsPerOver;
    const overNumber = isLegalDelivery
      ? Math.floor((legalAfter - 1) / ballsPerOver) + 1
      : Math.floor(legalBefore / ballsPerOver) + 1;
    const ballInOver = isLegalDelivery
      ? ((legalAfter - 1) % ballsPerOver) + 1
      : (lastBall?.ballInOver ?? 0) + 1;

    const countsWicket = dismissalCountsAsWicket(input.wicketType, input.isWicket);
    let wickets = innings.wickets + (countsWicket ? 1 : 0);
    let status = innings.status;
    let strikerId: string | null = innings.strikerId;
    let nonStrikerId: string | null = innings.nonStrikerId;
    let currentBowlerId: string | null = innings.currentBowlerId;

    const strikeRuns =
      input.runsOffBat +
      (input.extraType === CricketExtraType.BYE ||
      input.extraType === CricketExtraType.LEG_BYE
        ? input.extraRuns
        : 0);

    if ((input.isWicket || input.wicketType === 'RETIRED_HURT') && input.dismissedPlayerId) {
      if (input.dismissedPlayerId === strikerId) {
        strikerId = null;
      } else if (input.dismissedPlayerId === nonStrikerId) {
        nonStrikerId = null;
      }
    } else if (
      autoRotate &&
      strikeRuns % 2 === 1 &&
      strikerId &&
      nonStrikerId
    ) {
      [strikerId, nonStrikerId] = [nonStrikerId, strikerId];
    }

    const overComplete =
      isLegalDelivery && legalAfter > 0 && legalAfter % ballsPerOver === 0;
    if (autoRotate && overComplete && strikerId && nonStrikerId) {
      [strikerId, nonStrikerId] = [nonStrikerId, strikerId];
    }

    const maxWickets = this.maxWicketsForInnings(
      cricket,
      innings.battingTeamId,
      rosterSizes,
      innings.isSuperOver,
    );
    const unlimited =
      !innings.isSuperOver &&
      cricket.maxOvers <= 0 &&
      innings.revisedMaxOvers == null;
    const effectiveMax = innings.isSuperOver
      ? (innings.revisedMaxOvers ?? 1)
      : (innings.revisedMaxOvers ?? cricket.maxOvers);
    const maxLegalBalls = effectiveMax * ballsPerOver;
    let endReason: CricketInningsEndReason | null = null;
    let isAllOut = false;
    const runsAfter = innings.runs + totalRuns;
    const targetReached = innings.targetRuns != null && runsAfter >= innings.targetRuns;
    const inningsComplete =
      targetReached ||
      (!unlimited && effectiveMax > 0 && legalAfter >= maxLegalBalls) ||
      wickets >= maxWickets;
    if (inningsComplete) {
      status = CricketInningsStatus.COMPLETED;
      if (targetReached) {
        endReason = null;
        isAllOut = false;
      } else if (wickets >= maxWickets) {
        endReason = CricketInningsEndReason.ALL_OUT;
        isAllOut = true;
      } else {
        endReason = CricketInningsEndReason.OVERS_COMPLETE;
      }
    } else if (overComplete) {
      currentBowlerId = null;
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.cricketBall.create({
        data: {
          inningsId: innings.id,
          sequence,
          overNumber,
          ballInOver,
          batsmanId: innings.strikerId!,
          bowlerId: innings.currentBowlerId!,
          runsOffBat: input.runsOffBat,
          extraType: input.extraType as CricketExtraType,
          extraRuns: input.extraRuns,
          totalRuns,
          isLegalDelivery,
          isWicket: countsWicket,
          wicketType: input.wicketType ?? null,
          dismissedPlayerId: input.dismissedPlayerId ?? null,
          fielderId: input.fielderId ?? null,
          commentary: input.commentary ?? null,
        },
      });
      await tx.cricketInnings.update({
        where: { id: innings.id },
        data: {
          runs: innings.runs + totalRuns,
          wickets,
          legalBalls: legalAfter,
          extras:
            innings.extras +
            (input.extraType !== CricketExtraType.NONE ? input.extraRuns : 0),
          status,
          endReason,
          isAllOut,
          strikerId,
          nonStrikerId,
          currentBowlerId,
        },
      });
    });

    return status;
  }

  private maxWicketsForInnings(
    cricket: {
      maxWickets: number;
      mode: string;
      homeRoster?: unknown;
      awayRoster?: unknown;
    },
    battingTeamId: string,
    rosterSizes?: Map<string, number>,
    isSuperOver = false,
  ): number {
    if (isSuperOver) return 2;
    const fromMap = rosterSizes?.get(battingTeamId);
    if (fromMap != null && fromMap > 0) {
      return Math.max(1, fromMap - 1);
    }
    if (cricket.mode === 'STANDALONE') {
      const roster =
        battingTeamId === 'home'
          ? (cricket.homeRoster as unknown[] | undefined)
          : (cricket.awayRoster as unknown[] | undefined);
      const playing = playingSquadSize(roster);
      if (playing != null && playing > 0) {
        return Math.max(1, playing - 1);
      }
    }
    return cricket.maxWickets;
  }

  private async rosterSizesForMatch(match: {
    homeTeamId: string | null;
    awayTeamId: string | null;
  }) {
    const players = await this.loadPlayersForMatch(match as Parameters<CricketService['loadPlayersForMatch']>[0]);
    const rosterSizes = new Map<string, number>();
    if (match.homeTeamId) {
      rosterSizes.set(
        match.homeTeamId,
        players.filter((p) => p.teamId === match.homeTeamId).length || 11,
      );
    }
    if (match.awayTeamId) {
      rosterSizes.set(
        match.awayTeamId,
        players.filter((p) => p.teamId === match.awayTeamId).length || 11,
      );
    }
    return rosterSizes;
  }

  private assertCanRecordBall(
    innings: {
      battingTeamId: string;
      strikerId: string | null;
      nonStrikerId: string | null;
      currentBowlerId: string | null;
      wickets: number;
      legalBalls: number;
      isSuperOver?: boolean;
    },
    cricket: {
      maxWickets: number;
      mode: string;
      homeRoster?: unknown;
      awayRoster?: unknown;
      ballsPerOver: number;
    },
    rosterSizes?: Map<string, number>,
  ) {
    if (!innings.strikerId) {
      throw new BadRequestException('Set striker first');
    }
    if (!innings.currentBowlerId) {
      throw new BadRequestException('Select bowler before next delivery');
    }
    const maxWkts = this.maxWicketsForInnings(
      cricket,
      innings.battingTeamId,
      rosterSizes,
      innings.isSuperOver,
    );
    const lastMan = innings.wickets >= maxWkts - 1;
    if (!lastMan && !innings.nonStrikerId) {
      throw new BadRequestException('Select new batsman before next delivery');
    }
  }

  private assertNotConsecutiveOverBowler(
    innings: {
      legalBalls: number;
      balls: Array<{ bowlerId: string; isLegalDelivery: boolean }>;
    },
    ballsPerOver: number,
    bowlerId: string,
  ) {
    const prev = lastCompletedOverBowlerId(
      innings.balls,
      innings.legalBalls,
      ballsPerOver,
    );
    if (prev && prev === bowlerId) {
      throw new BadRequestException(
        'Same bowler cannot bowl consecutive overs',
      );
    }
  }

  private assertBowlerAllowed(
    cricket: {
      maxOversPerBowler: number;
      maxBowlersAtLimit: number;
      ballsPerOver: number;
    },
    innings: { balls: Array<{ bowlerId: string; isLegalDelivery: boolean }> },
    bowlerId: string,
  ) {
    const legalBalls = bowlingLegalBallsByBowler(innings.balls);
    const settings = {
      maxOversPerBowler: cricket.maxOversPerBowler,
      maxBowlersAtLimit: cricket.maxBowlersAtLimit,
      ballsPerOver: cricket.ballsPerOver,
    };
    if (!canSelectBowler(bowlerId, legalBalls, settings)) {
      const maxOvers = maxLegalOversForBowler(bowlerId, legalBalls, settings);
      throw new BadRequestException(
        `Bowler cannot bowl more than ${maxOvers} overs in this innings`,
      );
    }
  }

  private async swapStrikeCore(
    cricket: NonNullable<Awaited<ReturnType<CricketService['loadCricketWithInnings']>>>,
  ) {
    if ((cricket.strikeRotationMode ?? 'AUTO') !== 'MANUAL') {
      throw new BadRequestException('Strike swap only available in manual mode');
    }
    const innings = cricket.innings.find(
      (i) => i.status === CricketInningsStatus.IN_PROGRESS,
    );
    if (!innings) {
      throw new BadRequestException('No innings in progress');
    }
    if (!innings.strikerId || !innings.nonStrikerId) {
      throw new BadRequestException('Both batsmen required to swap strike');
    }
    await this.prisma.cricketInnings.update({
      where: { id: innings.id },
      data: {
        strikerId: innings.nonStrikerId,
        nonStrikerId: innings.strikerId,
      },
    });
  }

  private async setBatsmenCore(
    cricket: NonNullable<Awaited<ReturnType<CricketService['loadCricketWithInnings']>>>,
    input: CricketSetBatsmenInput,
    rosterSizes?: Map<string, number>,
  ) {
    const innings = cricket.innings.find(
      (i) => i.status === CricketInningsStatus.IN_PROGRESS,
    );
    if (!innings) {
      throw new BadRequestException('No innings in progress');
    }

    const strikerId = input.strikerId ?? innings.strikerId;
    let nonStrikerId = input.nonStrikerId ?? innings.nonStrikerId;
    const maxWkts = this.maxWicketsForInnings(
      cricket,
      innings.battingTeamId,
      rosterSizes,
    );
    const lastMan = innings.wickets >= maxWkts - 1;

    if (!strikerId) {
      throw new BadRequestException('Striker required');
    }
    if (!lastMan && !nonStrikerId) {
      throw new BadRequestException('Non-striker required');
    }
    if (nonStrikerId && strikerId === nonStrikerId) {
      throw new BadRequestException('Striker and non-striker must differ');
    }

    const dismissed = new Set(
      innings.balls
        .filter((b) => dismissalCountsAsWicket(b.wicketType, b.isWicket))
        .map((b) => b.dismissedPlayerId)
        .filter((id): id is string => !!id),
    );
    for (const id of [strikerId, nonStrikerId].filter(Boolean) as string[]) {
      if (dismissed.has(id)) {
        throw new BadRequestException('Cannot select a dismissed batsman');
      }
    }

    const nextNonStriker = lastMan ? null : nonStrikerId;
    const oldStriker = innings.strikerId;
    const oldNonStriker = innings.nonStrikerId;
    const swapped =
      !!oldStriker &&
      !!oldNonStriker &&
      !!strikerId &&
      !!nextNonStriker &&
      oldStriker === nextNonStriker &&
      oldNonStriker === strikerId;
    if (!swapped) {
      const staying = new Set([strikerId, nextNonStriker].filter(Boolean));
      const leaving = [oldStriker, oldNonStriker].filter(
        (id): id is string => !!id && !staying.has(id) && !dismissed.has(id) && !this.wasDismissed(innings, id),
      );
      const arriving = [strikerId, nextNonStriker].filter(
        (id): id is string => !!id && id !== oldStriker && id !== oldNonStriker,
      );
      for (let i = 0; i < leaving.length && i < arriving.length; i += 1) {
        await this.moveBatsmanBalls(innings.id, leaving[i]!, arriving[i]!);
      }
    }

    await this.prisma.cricketInnings.update({
      where: { id: innings.id },
      data: {
        strikerId,
        nonStrikerId: nextNonStriker,
      },
    });
  }

  private wasDismissed(
    innings: { balls: Array<{ dismissedPlayerId: string | null }> },
    playerId: string,
  ) {
    return innings.balls.some((ball) => ball.dismissedPlayerId === playerId);
  }

  /** Bowling figures move with a replaced player. */
  private async moveBowlerBalls(inningsId: string, fromId: string, toId: string) {
    if (fromId === toId) return;
    await this.prisma.cricketBall.updateMany({
      where: { inningsId, bowlerId: fromId },
      data: { bowlerId: toId },
    });
  }

  /** The score stays. Only the name on that line changes. */
  private async moveBatsmanBalls(inningsId: string, fromId: string, toId: string) {
    if (fromId === toId) return;
    await this.prisma.cricketBall.updateMany({
      where: { inningsId, batsmanId: fromId },
      data: { batsmanId: toId },
    });
    await this.prisma.cricketBall.updateMany({
      where: { inningsId, dismissedPlayerId: fromId },
      data: { dismissedPlayerId: toId },
    });
  }

  private async replaceBatsmanCore(
    cricket: NonNullable<Awaited<ReturnType<CricketService['loadCricketWithInnings']>>>,
    input: CricketReplaceBatsmanInput,
    rosterIds?: Set<string>,
  ) {
    const innings = cricket.innings.find(
      (i) => i.status === CricketInningsStatus.IN_PROGRESS,
    );
    if (!innings) throw new BadRequestException('No innings in progress');
    if (input.fromId === input.toId) {
      throw new BadRequestException('Pick a different batsman');
    }
    if (this.wasDismissed(innings, input.fromId) || this.wasDismissed(innings, input.toId)) {
      throw new BadRequestException('That batsman is out');
    }
    if (rosterIds && !rosterIds.has(input.toId)) {
      throw new BadRequestException('That player is not in this team');
    }
    const faced = innings.balls.some((ball) => ball.batsmanId === input.fromId);
    const atCrease = innings.strikerId === input.fromId || innings.nonStrikerId === input.fromId;
    if (!faced && !atCrease) {
      throw new BadRequestException('That batsman is not on the card');
    }
    await this.moveBatsmanBalls(innings.id, input.fromId, input.toId);
    await this.prisma.cricketInnings.update({
      where: { id: innings.id },
      data: {
        ...(innings.strikerId === input.fromId ? { strikerId: input.toId } : {}),
        ...(innings.nonStrikerId === input.fromId ? { nonStrikerId: input.toId } : {}),
      },
    });
  }

  /** The additional player joins the side. Wickets stay based on the original side. */
  private async applySubstitute(
    cricket: NonNullable<Awaited<ReturnType<CricketService['loadCricketWithInnings']>>>,
    input: CricketSubstituteInput,
  ) {
    if (input.fromId === input.toId) {
      throw new BadRequestException('Pick a different player');
    }
    const home = this.readRoster(cricket.homeRoster);
    const away = this.readRoster(cricket.awayRoster);
    const side = home.some((player) => player.id === input.fromId)
      ? 'home'
      : away.some((player) => player.id === input.fromId)
        ? 'away'
        : null;
    if (!side) throw new BadRequestException('That player is not in this match');
    const roster = side === 'home' ? home : away;
    const from = roster.find((player) => player.id === input.fromId);
    const to = roster.find((player) => player.id === input.toId);
    if (!from || !to) throw new BadRequestException('That player is not in this team');
    if (from.substitute && to.substitute) throw new BadRequestException('Pick a playing player');
    const moveScore = input.moveScore !== false;
    const innings = cricket.innings.find((row) => row.status === CricketInningsStatus.IN_PROGRESS);
    if (
      moveScore &&
      innings &&
      (this.wasDismissed(innings, from.id) || this.wasDismissed(innings, to.id))
    ) {
      throw new BadRequestException('That player is out');
    }
    if (from.substitute !== to.substitute) {
      const next = roster.map((player) => {
        if (player.id === from.id) return { ...player, substitute: !from.substitute };
        if (player.id === to.id) return { ...player, substitute: !to.substitute };
        return player;
      });
      await this.prisma.cricketMatch.update({
        where: { id: cricket.id },
        data: side === 'home' ? { homeRoster: next } : { awayRoster: next },
      });
    }

    if (!innings) return;
    const onSide =
      (side === 'home' && (innings.battingTeamId === 'home' || innings.bowlingTeamId === 'home')) ||
      (side === 'away' && (innings.battingTeamId === 'away' || innings.bowlingTeamId === 'away'));
    if (!onSide) return;
    if (moveScore) {
      await this.moveBatsmanBalls(innings.id, from.id, to.id);
      await this.moveBowlerBalls(innings.id, from.id, to.id);
    }
    const crease: { strikerId?: string; nonStrikerId?: string; currentBowlerId?: string } = {};
    if (innings.strikerId === from.id) crease.strikerId = to.id;
    if (innings.nonStrikerId === from.id) crease.nonStrikerId = to.id;
    if (innings.currentBowlerId === from.id) crease.currentBowlerId = to.id;
    if (Object.keys(crease).length > 0) {
      await this.prisma.cricketInnings.update({ where: { id: innings.id }, data: crease });
    }
  }

  private readRoster(raw: unknown) {
    if (!Array.isArray(raw)) return [] as Array<{
      id: string;
      name: string;
      captain?: boolean;
      locked?: boolean;
      substitute?: boolean;
    }>;
    return raw.flatMap((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
      const row = item as { id?: unknown; name?: unknown; captain?: unknown; locked?: unknown; substitute?: unknown };
      if (typeof row.id !== 'string' || typeof row.name !== 'string') return [];
      return [{
        id: row.id,
        name: row.name,
        captain: row.captain === true,
        locked: row.locked === true,
        substitute: row.substitute === true,
      }];
    });
  }

  private playerIdsForSide(
    cricket: { mode: string; homeRoster?: unknown; awayRoster?: unknown },
    teamId: string,
    players: Array<{ id: string; teamId: string }>,
  ) {
    if (cricket.mode === 'STANDALONE') {
      const rows = rosterRows(
        (teamId === 'home' ? cricket.homeRoster : cricket.awayRoster) as Prisma.JsonValue,
      );
      return new Set(rows.map((row) => row.id));
    }
    return new Set(players.filter((player) => player.teamId === teamId).map((player) => player.id));
  }

  /** Change total overs, the per-bowler cap, or how many bowlers may bowl that cap. */
  private async applyLimitCorrection(
    cricket: {
      id: string;
      maxOvers: number;
      ballsPerOver: number;
      innings: Array<{
        id: string;
        status: string;
        endReason: string | null;
        legalBalls: number;
        revisedMaxOvers: number | null;
        isSuperOver: boolean;
      }>;
    },
    input: CricketCorrectLimitsInput,
  ): Promise<'reopened' | 'completed' | 'updated'> {
    await this.prisma.cricketMatch.update({
      where: { id: cricket.id },
      data: {
        ...(input.maxOvers != null ? { maxOvers: input.maxOvers } : {}),
        ...(input.maxOversPerBowler != null
          ? { maxOversPerBowler: input.maxOversPerBowler }
          : {}),
        ...(input.maxBowlersAtLimit != null
          ? { maxBowlersAtLimit: input.maxBowlersAtLimit }
          : {}),
      },
    });
    if (input.maxOvers == null) return 'updated';

    const regular = cricket.innings.filter((inn) => !inn.isSuperOver);
    const latest = regular.at(-1);
    if (!latest) return 'updated';
    const ballsPerOver = cricket.ballsPerOver || 6;
    const newMax = input.maxOvers;
    const hasSuper = cricket.innings.some((inn) => inn.isSuperOver);
    const short =
      latest.revisedMaxOvers == null
        ? newMax === 0 || latest.legalBalls < newMax * ballsPerOver
        : latest.legalBalls < latest.revisedMaxOvers * ballsPerOver;

    if (
      !hasSuper &&
      latest.status === CricketInningsStatus.COMPLETED &&
      latest.endReason === CricketInningsEndReason.OVERS_COMPLETE &&
      short
    ) {
      await this.prisma.cricketInnings.update({
        where: { id: latest.id },
        data: {
          status: CricketInningsStatus.IN_PROGRESS,
          endReason: null,
          isAllOut: false,
        },
      });
      await this.prisma.cricketMatch.update({
        where: { id: cricket.id },
        data: { homePoints: null, awayPoints: null, superOverPending: false },
      });
      return 'reopened';
    }

    if (
      latest.status === CricketInningsStatus.IN_PROGRESS &&
      latest.revisedMaxOvers == null &&
      newMax > 0 &&
      latest.legalBalls >= newMax * ballsPerOver
    ) {
      await this.prisma.cricketInnings.update({
        where: { id: latest.id },
        data: {
          status: CricketInningsStatus.COMPLETED,
          endReason: CricketInningsEndReason.OVERS_COMPLETE,
          isAllOut: false,
        },
      });
      return 'completed';
    }
    return 'updated';
  }

  /**
   * Move credit for a delivery onto another batsman or bowler.
   * Innings totals stay. Later balls stay.
   */
  private async reassignBallCore(
    cricket: NonNullable<Awaited<ReturnType<CricketService['loadCricketWithInnings']>>>,
    input: CricketReassignBallInput,
    players: Array<{ id: string; teamId: string }>,
  ) {
    let innings: (typeof cricket.innings)[number] | undefined;
    let ball: (typeof cricket.innings)[number]['balls'][number] | undefined;
    for (const candidate of cricket.innings) {
      const found = candidate.balls.find((item) => item.id === input.ballId);
      if (found) {
        innings = candidate;
        ball = found;
        break;
      }
    }
    if (!innings || !ball) throw new NotFoundException('Ball not found');

    const battingIds = this.playerIdsForSide(cricket, innings.battingTeamId, players);
    const bowlingIds = this.playerIdsForSide(cricket, innings.bowlingTeamId, players);
    if (input.batsmanId && !battingIds.has(input.batsmanId)) {
      throw new BadRequestException('Pick a batsman from the batting side');
    }
    if (input.bowlerId && !bowlingIds.has(input.bowlerId)) {
      throw new BadRequestException('Pick a bowler from the bowling side');
    }

    const nextBatsman =
      input.batsmanId && input.batsmanId !== ball.batsmanId ? input.batsmanId : null;
    const nextBowler =
      input.bowlerId && input.bowlerId !== ball.bowlerId ? input.bowlerId : null;
    if (!nextBatsman && !nextBowler) return;

    const scope = input.bowlerScope ?? 'ball';
    const last = innings.balls.at(-1);
    const oldBowlerId = ball.bowlerId;
    const oldBatsmanId = ball.batsmanId;

    await this.prisma.$transaction(async (tx) => {
      if (nextBatsman) {
        await tx.cricketBall.update({
          where: { id: ball!.id },
          data: {
            batsmanId: nextBatsman,
            ...(ball!.dismissedPlayerId === oldBatsmanId
              ? { dismissedPlayerId: nextBatsman }
              : {}),
          },
        });
      }
      if (nextBowler) {
        await tx.cricketBall.updateMany({
          where:
            scope === 'innings'
              ? { inningsId: innings!.id, bowlerId: oldBowlerId }
              : scope === 'over'
                ? {
                    inningsId: innings!.id,
                    overNumber: ball!.overNumber,
                    bowlerId: oldBowlerId,
                  }
                : { id: ball!.id },
          data: { bowlerId: nextBowler },
        });
        const touchesCurrent =
          innings!.status === CricketInningsStatus.IN_PROGRESS &&
          innings!.currentBowlerId === oldBowlerId &&
          !!last &&
          (scope === 'innings' ||
            (scope === 'over' && last.overNumber === ball!.overNumber) ||
            (scope === 'ball' && last.id === ball!.id));
        if (touchesCurrent) {
          await tx.cricketInnings.update({
            where: { id: innings!.id },
            data: { currentBowlerId: nextBowler },
          });
        }
      }
    });
  }

  async correctLimits(matchId: string, userId: string, input: CricketCorrectLimitsInput) {
    const match = await this.loadMatch(matchId);
    await this.assertCanScore(match, userId);
    const cricket = await this.loadCricketWithInnings({ matchId });
    if (!cricket) throw new BadRequestException('Configure cricket match first');
    const outcome = await this.applyLimitCorrection(cricket, input);
    if (outcome === 'completed') await this.onInningsComplete(match, cricket, userId);
    await this.emitUpdate(match.tournamentId, matchId);
    return this.getScoreboard(matchId);
  }

  async correctStandaloneLimits(slug: string, token: string, input: CricketCorrectLimitsInput) {
    await this.assertStandaloneEdit(slug, token);
    const cricket = await this.loadCricketWithInnings({ slug });
    if (!cricket) throw new NotFoundException();
    const outcome = await this.applyLimitCorrection(cricket, input);
    if (outcome === 'completed') await this.finalizeStandaloneIfDone(cricket.id);
    await this.emitStandaloneUpdate(slug);
    return this.getStandaloneScoreboard(slug);
  }

  async reassignBall(matchId: string, userId: string, input: CricketReassignBallInput) {
    const match = await this.loadMatch(matchId);
    await this.assertCanScore(match, userId);
    const cricket = await this.loadCricketWithInnings({ matchId });
    if (!cricket) throw new BadRequestException('Configure cricket match first');
    const players = await this.loadPlayersForMatch(match);
    await this.reassignBallCore(cricket, input, players);
    await this.emitUpdate(match.tournamentId, matchId);
    return this.getScoreboard(matchId);
  }

  async reassignStandaloneBall(slug: string, token: string, input: CricketReassignBallInput) {
    await this.assertStandaloneEdit(slug, token);
    const cricket = await this.loadCricketWithInnings({ slug });
    if (!cricket) throw new NotFoundException();
    await this.reassignBallCore(cricket, input, []);
    await this.emitStandaloneUpdate(slug);
    return this.getStandaloneScoreboard(slug);
  }

  async renameOnBoard(matchId: string, userId: string, input: CricketRenameOnBoardInput) {
    const match = await this.loadMatch(matchId);
    await this.assertCanScore(match, userId);
    const players = await this.loadPlayersForMatch(match);
    const player = players.find((item) => item.id === input.playerId);
    if (!player) throw new NotFoundException('Player not found');
    const cleaned = input.name.trim().replace(/\s+/g, ' ');
    if (
      players.some(
        (item) =>
          item.id !== player.id &&
          item.teamId === player.teamId &&
          item.name.toLowerCase() === cleaned.toLowerCase(),
      )
    ) {
      throw new BadRequestException('That name is already on this team');
    }
    if (player.name !== cleaned) {
      await this.prisma.teamPlayer.update({
        where: { id: player.id },
        data: { name: cleaned },
      });
    }
    await this.emitUpdate(match.tournamentId, matchId);
    return this.getScoreboard(matchId);
  }

  async renameStandaloneOnBoard(slug: string, token: string, input: CricketRenameOnBoardInput) {
    const cricket = await this.assertStandaloneEdit(slug, token);
    const cleaned = input.name.trim().replace(/\s+/g, ' ');
    const home = rosterRows(cricket.homeRoster);
    const away = rosterRows(cricket.awayRoster);
    const onHome = home.some((row) => row.id === input.playerId);
    const side = onHome ? home : away;
    const current = side.find((row) => row.id === input.playerId);
    if (!current) throw new NotFoundException('Player not found');
    if (
      side.some(
        (row) => row.id !== current.id && row.name.toLowerCase() === cleaned.toLowerCase(),
      )
    ) {
      throw new BadRequestException('That name is already on this team');
    }
    if (current.name !== cleaned) {
      if (cricket.eventId && cricket.ownerId) {
        await this.renameSquadPlayer(cricket.ownerId, cricket.eventId, input.playerId, cleaned);
      } else {
        const homeUp = renameRosterId(cricket.homeRoster, input.playerId, cleaned);
        const awayUp = renameRosterId(cricket.awayRoster, input.playerId, cleaned);
        await this.prisma.cricketMatch.update({
          where: { id: cricket.id },
          data: {
            ...(homeUp.changed ? { homeRoster: homeUp.value } : {}),
            ...(awayUp.changed ? { awayRoster: awayUp.value } : {}),
          },
        });
      }
    }
    await this.emitStandaloneUpdate(slug);
    return this.getStandaloneScoreboard(slug);
  }

  private async finalizeStandaloneIfDone(cricketMatchId: string) {
    const cricket = await this.prisma.cricketMatch.findUnique({
      where: { id: cricketMatchId },
      include: { innings: true },
    });
    if (!cricket || cricket.mode !== 'STANDALONE') return;
    const completed = cricket.innings.filter(
      (i) => i.status === CricketInningsStatus.COMPLETED,
    );
    const regular = completed.filter((i) => !i.isSuperOver);
    const superDone = completed.filter((i) => i.isSuperOver);
    if (regular.length < cricket.inningsCount) {
      if (this.isInningsVictory(cricket, regular)) {
        const homeRuns = aggregateTeamRuns(regular, 'home');
        const awayRuns = aggregateTeamRuns(regular, 'away');
        await this.prisma.cricketMatch.update({
          where: { id: cricket.id },
          data: {
            homePoints: homeRuns > awayRuns ? computeLeaguePoints('win') : computeLeaguePoints('loss'),
            awayPoints: awayRuns > homeRuns ? computeLeaguePoints('win') : computeLeaguePoints('loss'),
            superOverPending: false,
            resultSettled: true,
          },
        });
      }
      return;
    }
    const homeRuns = aggregateTeamRuns(regular, 'home');
    const awayRuns = aggregateTeamRuns(regular, 'away');
    if (
      homeRuns === awayRuns &&
      cricket.inningsCount <= 2 &&
      cricket.format !== 'TEST' &&
      superDone.length < 2
    ) {
      await this.prisma.cricketMatch.update({
        where: { id: cricket.id },
        data: { superOverPending: true },
      });
      return;
    }
    if (superDone.length < 2 && !cricket.resultSettled) return;
    let homePoints = 0;
    let awayPoints = 0;
    if (superDone.length >= 2) {
      const hSo = superDone.find((i) => i.battingTeamId === 'home')?.runs ?? 0;
      const aSo = superDone.find((i) => i.battingTeamId === 'away')?.runs ?? 0;
      if (hSo === aSo) {
        homePoints = computeLeaguePoints('tie');
        awayPoints = computeLeaguePoints('tie');
      } else if (hSo > aSo) {
        homePoints = computeLeaguePoints('win');
        awayPoints = computeLeaguePoints('loss');
      } else {
        homePoints = computeLeaguePoints('loss');
        awayPoints = computeLeaguePoints('win');
      }
    } else if (homeRuns === awayRuns) {
      homePoints = computeLeaguePoints('tie');
      awayPoints = computeLeaguePoints('tie');
    } else if (homeRuns > awayRuns) {
      homePoints = computeLeaguePoints('win');
      awayPoints = computeLeaguePoints('loss');
    } else {
      homePoints = computeLeaguePoints('loss');
      awayPoints = computeLeaguePoints('win');
    }
    await this.prisma.cricketMatch.update({
      where: { id: cricket.id },
      data: { homePoints, awayPoints, superOverPending: false, resultSettled: true },
    });
  }

  async settleResult(matchId: string, userId: string) {
    const match = await this.loadMatch(matchId);
    await this.assertCanScore(match, userId);
    const cricket = await this.prisma.cricketMatch.findUnique({ where: { matchId } });
    if (!cricket) throw new NotFoundException();
    await this.prisma.cricketMatch.update({
      where: { id: cricket.id },
      data: { resultSettled: true, superOverPending: false },
    });
    await this.onInningsComplete(match, cricket, userId);
    await this.emitUpdate(match.tournamentId, matchId);
    return this.getScoreboard(matchId);
  }

  async continueInnings(matchId: string, userId: string) {
    const match = await this.loadMatch(matchId);
    await this.assertCanScore(match, userId);
    const cricket = await this.prisma.cricketMatch.findUnique({
      where: { matchId },
      include: { innings: true },
    });
    if (!cricket) throw new NotFoundException();
    const completed = cricket.innings.filter(
      (inn) => inn.status === CricketInningsStatus.COMPLETED && !inn.isSuperOver,
    ).length;
    if (cricket.inningsCount >= 4) {
      throw new BadRequestException('Four innings is the limit');
    }
    if (completed < cricket.inningsCount) {
      throw new BadRequestException('Finish the current innings first');
    }
    await this.prisma.cricketMatch.update({
      where: { id: cricket.id },
      data: { inningsCount: cricket.inningsCount + 1, resultSettled: false },
    });
    await this.emitUpdate(match.tournamentId, matchId);
    return this.getScoreboard(matchId);
  }

  async settleStandalone(slug: string, token: string) {
    const cricket = await this.assertStandaloneEdit(slug, token);
    await this.prisma.cricketMatch.update({
      where: { id: cricket.id },
      data: { resultSettled: true, superOverPending: false },
    });
    await this.finalizeStandaloneIfDone(cricket.id);
    await this.emitStandaloneUpdate(slug);
    return this.getStandaloneScoreboard(slug);
  }

  async continueStandalone(slug: string, token: string) {
    const cricket = await this.assertStandaloneEdit(slug, token);
    const full = await this.loadCricketWithInnings({ slug });
    if (!full) throw new NotFoundException();
    const completed = full.innings.filter(
      (inn) => inn.status === CricketInningsStatus.COMPLETED && !inn.isSuperOver,
    ).length;
    if (full.inningsCount >= 4) {
      throw new BadRequestException('Four innings is the limit');
    }
    if (completed < full.inningsCount) {
      throw new BadRequestException('Finish the current innings first');
    }
    await this.prisma.cricketMatch.update({
      where: { id: full.id },
      data: { inningsCount: full.inningsCount + 1, resultSettled: false },
    });
    await this.emitStandaloneUpdate(slug);
    return this.getStandaloneScoreboard(slug);
  }

  async startStandaloneSuperOver(
    slug: string,
    token: string,
    input: CricketStartSuperOverInput,
  ) {
    await this.assertStandaloneEdit(slug, token);
    const cricket = await this.loadCricketWithInnings({ slug });
    if (!cricket) throw new NotFoundException();
    await this.applySuperOverInnings(cricket, input);
    await this.emitStandaloneUpdate(slug);
    return this.getStandaloneScoreboard(slug);
  }

  async abandonStandalone(
    slug: string,
    token: string,
    input: { reason: 'NO_RESULT' | 'ABANDONED' },
  ) {
    await this.assertStandaloneEdit(slug, token);
    const cricket = await this.loadCricketWithInnings({ slug });
    if (!cricket) throw new NotFoundException();
    const active = cricket.innings.find(
      (i) => i.status === CricketInningsStatus.IN_PROGRESS,
    );
    if (active) {
      await this.prisma.cricketInnings.update({
        where: { id: active.id },
        data: {
          status: CricketInningsStatus.COMPLETED,
          endReason: input.reason as CricketInningsEndReason,
        },
      });
    }
    await this.prisma.cricketMatch.update({
      where: { id: cricket.id },
      data: { superOverPending: false, resultSettled: true, homePoints: 1, awayPoints: 1 },
    });
    await this.emitStandaloneUpdate(slug);
    return this.getStandaloneScoreboard(slug);
  }

  async listEvents(ownerId: string) {
    const events = await this.prisma.cricketEvent.findMany({
      where: { ownerId },
      orderBy: { createdAt: 'desc' },
    });
    const ids = events.map((event) => event.id);
    const slugs = events.map((event) => event.slug).filter((slug): slug is string => !!slug);
    const matches = ids.length
      ? await this.prisma.cricketMatch.findMany({
          where: {
            ownerId,
            mode: 'STANDALONE',
            OR: [
              { eventId: { in: ids } },
              ...(slugs.length ? [{ slug: { in: slugs } }] : []),
            ],
          },
          select: {
            eventId: true,
            slug: true,
            homeTeamName: true,
            awayTeamName: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        })
      : [];
    return events.map((event) => {
      const rows = matches.filter(
        (match) => match.eventId === event.id || (event.slug != null && match.slug === event.slug),
      );
      const seen = new Set<string>();
      const unique = rows.filter((match) => {
        const key = match.slug ?? match.eventId ?? '';
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      const latest = unique[0];
      return {
        id: event.id,
        name: event.name,
        slug: event.slug,
        matchCount: unique.length,
        homeTeamName: latest?.homeTeamName ?? null,
        awayTeamName: latest?.awayTeamName ?? null,
      };
    });
  }

  async getEvent(ownerId: string, eventId: string) {
    const event = await this.requireCricketEvent(ownerId, eventId);
    const or: Array<{ eventId: string } | { slug: string }> = [{ eventId: event.id }];
    if (event.slug) or.push({ slug: event.slug });
    const rows = await this.prisma.cricketMatch.findMany({
      where: { ownerId, mode: 'STANDALONE', OR: or },
      orderBy: { createdAt: 'desc' },
      select: { id: true, slug: true, createdAt: true },
    });
    const seen = new Set<string>();
    const items: Array<{ slug: string; createdAt: Date; board: CricketScoreboard }> = [];
    for (const row of rows) {
      if (!row.slug || seen.has(row.slug)) continue;
      seen.add(row.slug);
      try {
        const board = await this.getStandaloneScoreboard(row.slug);
        items.push({ slug: row.slug, createdAt: row.createdAt, board });
      } catch {
        // A missing scoreboard is skipped; the rest of the series still loads.
      }
    }
    const series = summarizeSeries(items);
    const shareSlug = await this.ensureShareSlug(event);
    const latest = items[0]?.board;
    const roster = (
      players: CricketScoreboard['homeRoster'],
    ) =>
      (players ?? []).map((player) => ({
        id: player.id,
        name: player.name,
        captain: !!player.captain,
        locked: !!player.locked,
        substitute: !!player.substitute,
      }));
    return {
      id: event.id,
      name: event.name,
      slug: event.slug,
      shareSlug,
      squad: latest
        ? {
            homeTeamName: latest.homeTeamName,
            awayTeamName: latest.awayTeamName,
            homePlayers: roster(latest.homeRoster),
            awayPlayers: roster(latest.awayRoster),
            format: latest.format,
            maxOvers: latest.maxOvers,
            ballsPerOver: latest.ballsPerOver,
            maxOversPerBowler: latest.maxOversPerBowler,
            maxBowlersAtLimit: latest.maxBowlersAtLimit,
            strikeRotationMode: latest.strikeRotationMode,
          }
        : null,
      ...series,
    };
  }

  async getPublicSeries(shareSlug: string) {
    const event = await this.prisma.cricketEvent.findFirst({ where: { shareSlug } });
    if (!event) throw new NotFoundException('Series not found');
    const or: Array<{ eventId: string } | { slug: string }> = [{ eventId: event.id }];
    if (event.slug) or.push({ slug: event.slug });
    const rows = await this.prisma.cricketMatch.findMany({
      where: { ownerId: event.ownerId, mode: 'STANDALONE', OR: or },
      orderBy: { createdAt: 'desc' },
      select: { slug: true, createdAt: true },
    });
    const seen = new Set<string>();
    const items: Array<{ slug: string; createdAt: Date; board: CricketScoreboard }> = [];
    for (const row of rows) {
      if (!row.slug || seen.has(row.slug)) continue;
      seen.add(row.slug);
      try {
        items.push({
          slug: row.slug,
          createdAt: row.createdAt,
          board: await this.getStandaloneScoreboard(row.slug),
        });
      } catch {
        // Skip a match that no longer has a scoreboard.
      }
    }
    return {
      id: event.id,
      name: event.name,
      shareSlug: event.shareSlug,
      ...summarizeSeries(items),
    };
  }

  async tournamentMvp(slug: string) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { slug },
      select: { matches: { select: { id: true } } },
    });
    if (!tournament) return { mvp: null };
    const boards: CricketScoreboard[] = [];
    for (const match of tournament.matches) {
      try {
        boards.push(await this.getScoreboard(match.id));
      } catch {
        // A non-cricket match has no board to score.
      }
    }
    return { mvp: seriesMvp(boards) };
  }

  async createEvent(ownerId: string, rawName: string) {
    const name = rawName.trim().replace(/\s+/g, ' ');
    if (name.length < 1 || name.length > 60) {
      throw new BadRequestException('Event name must be 1–60 characters');
    }
    try {
      const event = await this.prisma.cricketEvent.create({
        data: { ownerId, name, shareSlug: this.makeSlug() },
      });
      return { id: event.id, name: event.name, slug: null, shareSlug: event.shareSlug };
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new BadRequestException('That event name is already used');
      }
      throw err;
    }
  }

  async removeEvent(ownerId: string, eventId: string) {
    const event = await this.requireCricketEvent(ownerId, eventId);
    const or: Array<{ eventId: string } | { slug: string }> = [{ eventId: event.id }];
    if (event.slug) or.push({ slug: event.slug });
    await this.prisma.cricketMatch.deleteMany({
      where: { ownerId, mode: 'STANDALONE', OR: or },
    });
    await this.prisma.cricketEvent.delete({ where: { id: event.id } });
    return { ok: true };
  }

  async startEvent(
    ownerId: string,
    eventId: string,
    input: CricketCreateStandaloneInput,
  ) {
    const event = await this.requireCricketEvent(ownerId, eventId);
    const latest = await this.prisma.cricketMatch.findFirst({
      where: { eventId: event.id, ownerId, mode: 'STANDALONE' },
      orderBy: { createdAt: 'desc' },
      select: { homeRoster: true, awayRoster: true },
    });
    if (latest) {
      const previous = [...rosterRows(latest.homeRoster), ...rosterRows(latest.awayRoster)];
      for (const player of [...input.homePlayers, ...input.awayPlayers]) {
        const before = previous.find((row) => row.id === player.id);
        const next = player.name.trim().replace(/\s+/g, ' ');
        if (before && before.name !== next) await this.renameSquadPlayer(ownerId, event.id, player.id, next);
      }
    }
    const existing = await this.prisma.cricketMatch.count({
      where: { eventId: event.id, ownerId, mode: 'STANDALONE' },
    });
    const created = await this.createStandalone(
      { ...input, title: `${event.name} · Match ${existing + 1}` },
      ownerId,
      event.id,
    );
    await this.prisma.cricketEvent.update({
      where: { id: event.id },
      data: { slug: created.slug },
    });
    return created;
  }

  async renameSquadPlayer(ownerId: string, eventId: string, playerId: string, name: string) {
    const event = await this.requireCricketEvent(ownerId, eventId);
    const cleaned = name.trim().replace(/\s+/g, ' ');
    if (cleaned.length < 1 || cleaned.length > 80) throw new BadRequestException('Name must be 1–80 characters');
    const matches = await this.prisma.cricketMatch.findMany({
      where: { eventId: event.id, ownerId, mode: 'STANDALONE' },
      select: { id: true, homeRoster: true, awayRoster: true },
    });
    let oldName: string | null = null;
    for (const match of matches) {
      for (const row of [...rosterRows(match.homeRoster), ...rosterRows(match.awayRoster)]) {
        if (row.id === playerId && row.name !== cleaned) oldName = row.name;
      }
    }
    if (!oldName) return { id: playerId, name: cleaned };
    const previousName = oldName;
    const ledger = await this.prisma.ledgerEvent.findFirst({
      where: { ownerId, sport: 'CRICKET', boardEventId: event.id },
      select: { id: true },
    });
    if (ledger) {
      if (cleaned.length > 40) throw new BadRequestException('Name must be 1–40 characters');
      const clash = await this.prisma.ledgerPlayer.findFirst({ where: { eventId: ledger.id, name: cleaned } });
      if (clash) throw new BadRequestException('That name is already on this event');
    }
    await this.prisma.$transaction(async (tx) => {
      for (const match of matches) {
        const home = renameRosterId(match.homeRoster, playerId, cleaned);
        const away = renameRosterId(match.awayRoster, playerId, cleaned);
        if (!home.changed && !away.changed) continue;
        await tx.cricketMatch.update({
          where: { id: match.id },
          data: {
            ...(home.changed ? { homeRoster: home.value } : {}),
            ...(away.changed ? { awayRoster: away.value } : {}),
          },
        });
      }
      if (ledger) {
        await tx.ledgerPlayer.updateMany({
          where: { eventId: ledger.id, name: previousName },
          data: { name: cleaned },
        });
      }
    });
    return { id: playerId, name: cleaned };
  }

  async removeSquadPlayer(ownerId: string, eventId: string, name: string) {
    const event = await this.requireCricketEvent(ownerId, eventId);
    const cleaned = name.trim().replace(/\s+/g, ' ');
    if (!cleaned || /^Player \d+$/.test(cleaned)) return { ok: true };
    const ledger = await this.prisma.ledgerEvent.findFirst({
      where: { ownerId, sport: 'CRICKET', boardEventId: event.id },
      select: { id: true },
    });
    if (!ledger) return { ok: true };
    const player = await this.prisma.ledgerPlayer.findFirst({
      where: { eventId: ledger.id, name: cleaned },
      select: { id: true },
    });
    if (!player) return { ok: true };
    await this.prisma.$transaction((tx) => dropLedgerPlayer(tx, player.id));
    return { ok: true };
  }

  async resumeEvent(ownerId: string, eventId: string) {
    const event = await this.requireCricketEvent(ownerId, eventId);
    if (!event.slug) {
      return { id: event.id, name: event.name, slug: null, editToken: null };
    }
    return this.issueEditTokenForSlug(event, event.slug, true);
  }

  async resumeEventBySlug(ownerId: string, slug: string) {
    const match = await this.prisma.cricketMatch.findFirst({
      where: { slug, ownerId, mode: 'STANDALONE' },
    });
    if (!match) throw new NotFoundException('Scoreboard not found');
    const event = match.eventId
      ? await this.prisma.cricketEvent.findFirst({
          where: { id: match.eventId, ownerId },
        })
      : await this.prisma.cricketEvent.findFirst({ where: { ownerId, slug } });
    if (!event) throw new NotFoundException('Scoreboard not found');
    return this.issueEditTokenForSlug(event, slug, event.slug === slug);
  }

  private async issueEditTokenForSlug(
    event: { id: string; name: string; ownerId: string },
    slug: string,
    clearEventSlugIfMissing: boolean,
  ) {
    const editToken = this.makeEditToken();
    const updated = await this.prisma.cricketMatch.updateMany({
      where: { slug, ownerId: event.ownerId, mode: 'STANDALONE' },
      data: { editTokenHash: this.hashToken(editToken) },
    });
    if (updated.count === 0) {
      if (clearEventSlugIfMissing) {
        await this.prisma.cricketEvent.update({
          where: { id: event.id },
          data: { slug: null },
        });
      }
      return { id: event.id, name: event.name, slug: null, editToken: null };
    }
    return {
      id: event.id,
      name: event.name,
      slug,
      editToken,
    };
  }

  private async ensureShareSlug(event: { id: string; shareSlug: string | null }) {
    if (event.shareSlug) return event.shareSlug;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const shareSlug = this.makeSlug();
      try {
        await this.prisma.cricketEvent.update({
          where: { id: event.id },
          data: { shareSlug },
        });
        return shareSlug;
      } catch (err) {
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === 'P2002'
        ) {
          continue;
        }
        throw err;
      }
    }
    throw new BadRequestException('Could not create a series link');
  }

  private async requireCricketEvent(ownerId: string, eventId: string) {
    const event = await this.prisma.cricketEvent.findFirst({
      where: { id: eventId, ownerId },
    });
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }
}
