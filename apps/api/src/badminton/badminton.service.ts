import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash, randomBytes } from 'crypto';
import { dropFeatherPlayer } from '../feather/feather.service';
import { PrismaService } from '../prisma/prisma.service';

export type BadmintonSide = 'home' | 'away';

type PointRow = {
  id: string;
  sequence: number;
  side: string;
  playerName: string | null;
};

function isUniqueError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

/** Rally game: 21, win by 2, cap at 30. */
export function gameWinner(home: number, away: number): BadmintonSide | null {
  if (home >= 30 && home > away) return 'home';
  if (away >= 30 && away > home) return 'away';
  if (home >= 21 && home - away >= 2) return 'home';
  if (away >= 21 && away - home >= 2) return 'away';
  return null;
}

export function splitGames(points: Array<{ side: string }>) {
  const games: Array<{ home: number; away: number }> = [];
  let home = 0;
  let away = 0;
  let homeGames = 0;
  let awayGames = 0;

  const close = () => {
    const winner = gameWinner(home, away);
    if (!winner || homeGames >= 2 || awayGames >= 2) return false;
    games.push({ home, away });
    if (winner === 'home') homeGames += 1;
    else awayGames += 1;
    home = 0;
    away = 0;
    return true;
  };

  for (const point of points) {
    if (homeGames >= 2 || awayGames >= 2) break;
    close();
    if (homeGames >= 2 || awayGames >= 2) break;
    if (point.side === 'home') home += 1;
    else away += 1;
  }
  close();
  const matchWon = homeGames >= 2 || awayGames >= 2;
  const last = games[games.length - 1];
  return {
    games: matchWon ? games : [...games, { home, away }],
    homeGames,
    awayGames,
    homePoints: matchWon ? (last?.home ?? 0) : home,
    awayPoints: matchWon ? (last?.away ?? 0) : away,
    gameNumber: matchWon ? Math.max(games.length, 1) : games.length + 1,
    matchWon,
  };
}

function resultLine(status: string, home: string, away: string, homeGames: number, awayGames: number) {
  if (status !== 'FINISHED') return null;
  if (homeGames === awayGames) return `Finished ${homeGames}–${awayGames}`;
  if (homeGames > awayGames) return `${home} won ${homeGames}–${awayGames}`;
  return `${away} won ${awayGames}–${homeGames}`;
}

@Injectable()
export class BadmintonService {
  constructor(private readonly prisma: PrismaService) {}

  private makeSlug() {
    return randomBytes(6).toString('base64url').toLowerCase();
  }

  private makeEditToken() {
    return randomBytes(24).toString('base64url');
  }

  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private async requireEvent(ownerId: string, eventId: string) {
    const event = await this.prisma.badmintonEvent.findFirst({ where: { id: eventId, ownerId } });
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }

  private board(match: {
    slug: string;
    title: string;
    status: string;
    homeTeamName: string;
    awayTeamName: string;
    actions: PointRow[];
  }) {
    const chronological = [...match.actions].sort((a, b) => a.sequence - b.sequence);
    const split = splitGames(chronological);
    const status = split.matchWon ? 'FINISHED' : match.status;
    return {
      slug: match.slug,
      title: match.title,
      status,
      homeTeamName: match.homeTeamName,
      awayTeamName: match.awayTeamName,
      homeGames: split.homeGames,
      awayGames: split.awayGames,
      homePoints: split.homePoints,
      awayPoints: split.awayPoints,
      gameNumber: split.gameNumber,
      games: split.games,
      result: resultLine(status, match.homeTeamName, match.awayTeamName, split.homeGames, split.awayGames),
      actions: [...match.actions].sort((a, b) => b.sequence - a.sequence),
    };
  }

  async listEvents(ownerId: string) {
    const events = await this.prisma.badmintonEvent.findMany({
      where: { ownerId },
      orderBy: { updatedAt: 'desc' },
      include: {
        _count: { select: { matches: true, roster: true } },
        matches: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { homeTeamName: true, awayTeamName: true },
        },
      },
    });
    return events.map((event) => ({
      id: event.id,
      name: event.name,
      slug: event.slug,
      matchCount: event._count.matches,
      playerCount: event._count.roster,
      homeTeamName: event.matches[0]?.homeTeamName ?? null,
      awayTeamName: event.matches[0]?.awayTeamName ?? null,
    }));
  }

  async createEvent(ownerId: string, name: string) {
    const cleaned = name.trim();
    if (!cleaned || cleaned.length > 60) throw new BadRequestException('Name must be 1–60 characters');
    try {
      return await this.prisma.badmintonEvent.create({
        data: { ownerId, name: cleaned, shareSlug: this.makeSlug() },
        select: { id: true, name: true, slug: true, shareSlug: true },
      });
    } catch (err) {
      if (isUniqueError(err)) throw new BadRequestException('That event name is already used');
      throw err;
    }
  }

  private async ensureShareSlug(id: string, current: string | null) {
    if (current) return current;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const shareSlug = this.makeSlug();
      try {
        await this.prisma.badmintonEvent.update({ where: { id }, data: { shareSlug } });
        return shareSlug;
      } catch (err) {
        if (!isUniqueError(err)) throw err;
      }
    }
    throw new BadRequestException('Could not share this event');
  }

  private presentMatch(match: {
    slug: string;
    title: string;
    status: string;
    homeTeamName: string;
    awayTeamName: string;
    actions: Array<{ side: string; sequence: number; playerName?: string | null }>;
  }) {
    const split = splitGames(match.actions);
    const status = split.matchWon ? 'FINISHED' : match.status;
    return {
      slug: match.slug,
      title: match.title,
      status,
      homeTeamName: match.homeTeamName,
      awayTeamName: match.awayTeamName,
      homeGames: split.homeGames,
      awayGames: split.awayGames,
      games: split.games,
      result: resultLine(status, match.homeTeamName, match.awayTeamName, split.homeGames, split.awayGames),
      points: [...match.actions]
        .sort((a, b) => a.sequence - b.sequence)
        .map((action) => ({ side: action.side, playerName: action.playerName ?? null })),
    };
  }

  async getEvent(ownerId: string, eventId: string) {
    const event = await this.prisma.badmintonEvent.findFirst({
      where: { id: eventId, ownerId },
      include: {
        roster: { orderBy: { name: 'asc' }, select: { id: true, name: true } },
        matches: {
          orderBy: { createdAt: 'desc' },
          include: { actions: { select: { side: true, sequence: true, playerName: true }, orderBy: { sequence: 'asc' } } },
        },
      },
    });
    if (!event) throw new NotFoundException('Event not found');
    const shareSlug = await this.ensureShareSlug(event.id, event.shareSlug);
    return {
      id: event.id,
      name: event.name,
      slug: event.slug,
      shareSlug,
      roster: event.roster,
      matches: event.matches.map((match) => this.presentMatch(match)),
    };
  }

  async getPublic(shareSlug: string) {
    const event = await this.prisma.badmintonEvent.findFirst({
      where: { shareSlug },
      include: {
        matches: {
          orderBy: { createdAt: 'desc' },
          include: { actions: { select: { side: true, sequence: true, playerName: true }, orderBy: { sequence: 'asc' } } },
        },
      },
    });
    if (!event) throw new NotFoundException('Event not found');
    return {
      id: event.id,
      name: event.name,
      shareSlug: event.shareSlug,
      matches: event.matches.map((match) => this.presentMatch(match)),
    };
  }

  async removeEvent(ownerId: string, eventId: string) {
    await this.requireEvent(ownerId, eventId);
    await this.prisma.badmintonEvent.delete({ where: { id: eventId } });
    return { ok: true };
  }

  async startEvent(ownerId: string, eventId: string, homeTeamName: string, awayTeamName: string) {
    const event = await this.requireEvent(ownerId, eventId);
    const count = await this.prisma.badmintonMatch.count({ where: { eventId } });
    const editToken = this.makeEditToken();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const slug = this.makeSlug();
      try {
        const match = await this.prisma.badmintonMatch.create({
          data: {
            slug,
            title: `${event.name} · Match ${count + 1}`,
            ownerId,
            eventId,
            editTokenHash: this.hashToken(editToken),
            homeTeamName: homeTeamName.trim(),
            awayTeamName: awayTeamName.trim(),
          },
        });
        await this.prisma.badmintonEvent.update({ where: { id: eventId }, data: { slug } });
        return { id: match.id, slug, editToken };
      } catch (err) {
        if (!isUniqueError(err)) throw err;
      }
    }
    throw new BadRequestException('Could not start the match');
  }

  async resumeBySlug(ownerId: string, slug: string) {
    const match = await this.prisma.badmintonMatch.findFirst({
      where: { slug, ownerId },
      include: { event: { select: { id: true, name: true, ownerId: true } } },
    });
    if (!match || (match.event && match.event.ownerId !== ownerId)) {
      throw new NotFoundException('Match not found');
    }
    const editToken = this.makeEditToken();
    await this.prisma.badmintonMatch.update({
      where: { id: match.id },
      data: { editTokenHash: this.hashToken(editToken) },
    });
    return { id: match.event?.id ?? null, name: match.event?.name ?? match.title, slug: match.slug, editToken };
  }

  async getBoard(slug: string) {
    const match = await this.prisma.badmintonMatch.findUnique({
      where: { slug },
      include: { actions: { select: { id: true, sequence: true, side: true, playerName: true } } },
    });
    if (!match) throw new NotFoundException('Match not found');
    const roster = match.eventId
      ? await this.prisma.badmintonRosterPlayer.findMany({
          where: { eventId: match.eventId },
          orderBy: { name: 'asc' },
          select: { id: true, name: true },
        })
      : [];
    return { ...this.board(match), eventId: match.eventId, roster };
  }

  private async editable(slug: string, token: string | undefined) {
    if (!token) throw new UnauthorizedException('Missing edit token');
    const match = await this.prisma.badmintonMatch.findUnique({
      where: { slug },
      include: { actions: { select: { side: true }, orderBy: { sequence: 'asc' } } },
    });
    if (!match || match.editTokenHash !== this.hashToken(token)) {
      throw new UnauthorizedException('This scoreboard is locked');
    }
    return match;
  }

  async addPoint(slug: string, token: string | undefined, input: { side: BadmintonSide; playerName?: string }) {
    const match = await this.editable(slug, token);
    if (match.status !== 'LIVE') throw new BadRequestException('This match is finished');
    if (splitGames(match.actions).matchWon) throw new BadRequestException('This match is finished');
    const last = await this.prisma.badmintonPoint.findFirst({
      where: { matchId: match.id },
      orderBy: { sequence: 'desc' },
      select: { sequence: true },
    });
    const playerName = input.playerName?.trim() || null;
    await this.prisma.badmintonPoint.create({
      data: {
        matchId: match.id,
        sequence: (last?.sequence ?? 0) + 1,
        side: input.side,
        playerName,
      },
    });
    await this.rememberName(match.eventId, playerName);
    const board = await this.getBoard(slug);
    if (board.status === 'FINISHED') {
      await this.prisma.badmintonMatch.update({ where: { id: match.id }, data: { status: 'FINISHED' } });
    }
    return board;
  }

  async undo(slug: string, token: string | undefined) {
    const match = await this.editable(slug, token);
    const last = await this.prisma.badmintonPoint.findFirst({
      where: { matchId: match.id },
      orderBy: { sequence: 'desc' },
    });
    if (!last) throw new BadRequestException('Nothing to undo');
    await this.prisma.badmintonPoint.delete({ where: { id: last.id } });
    const board = await this.getBoard(slug);
    const status = board.homeGames >= 2 || board.awayGames >= 2 ? 'FINISHED' : 'LIVE';
    await this.prisma.badmintonMatch.update({
      where: { id: match.id },
      data: { status },
    });
    return this.getBoard(slug);
  }

  async setStatus(slug: string, token: string | undefined, status: 'LIVE' | 'FINISHED') {
    const match = await this.editable(slug, token);
    if (status === 'LIVE' && splitGames(match.actions).matchWon) {
      throw new BadRequestException('This match is already won');
    }
    await this.prisma.badmintonMatch.update({ where: { id: match.id }, data: { status } });
    return this.getBoard(slug);
  }

  async updatePoint(
    slug: string,
    token: string | undefined,
    actionId: string,
    input: { playerName?: string; side?: BadmintonSide },
  ) {
    const match = await this.editable(slug, token);
    const point = await this.prisma.badmintonPoint.findFirst({ where: { id: actionId, matchId: match.id } });
    if (!point) throw new NotFoundException('Point not found');
    const data: { playerName?: string | null; side?: BadmintonSide } = {};
    if (input.playerName !== undefined) data.playerName = input.playerName.trim() || null;
    if (input.side) data.side = input.side;
    const sideChanged = !!input.side && input.side !== point.side;
    if (Object.keys(data).length > 0) {
      await this.prisma.badmintonPoint.update({ where: { id: point.id }, data });
    }
    if (data.playerName) await this.rememberName(match.eventId, data.playerName);
    if (sideChanged) {
      const before = splitGames(match.actions);
      const remaining = await this.prisma.badmintonPoint.findMany({
        where: { matchId: match.id },
        select: { side: true },
        orderBy: { sequence: 'asc' },
      });
      const after = splitGames(remaining);
      const status = after.matchWon ? 'FINISHED' : before.matchWon ? 'LIVE' : match.status;
      if (status !== match.status) {
        await this.prisma.badmintonMatch.update({ where: { id: match.id }, data: { status } });
      }
    }
    return this.getBoard(slug);
  }

  async removePoint(slug: string, token: string | undefined, actionId: string) {
    const match = await this.editable(slug, token);
    const point = await this.prisma.badmintonPoint.findFirst({ where: { id: actionId, matchId: match.id } });
    if (!point) throw new NotFoundException('Point not found');
    const before = splitGames(match.actions);
    await this.prisma.badmintonPoint.delete({ where: { id: point.id } });
    const remaining = await this.prisma.badmintonPoint.findMany({
      where: { matchId: match.id },
      select: { side: true },
      orderBy: { sequence: 'asc' },
    });
    const after = splitGames(remaining);
    const status = after.matchWon ? 'FINISHED' : before.matchWon ? 'LIVE' : match.status;
    if (status !== match.status) {
      await this.prisma.badmintonMatch.update({ where: { id: match.id }, data: { status } });
    }
    return this.getBoard(slug);
  }

  async addRosterPlayer(ownerId: string, eventId: string, name: string) {
    await this.requireEvent(ownerId, eventId);
    const cleaned = name.trim().replace(/\s+/g, ' ');
    if (cleaned.length < 1 || cleaned.length > 40) throw new BadRequestException('Name must be 1–40 characters');
    try {
      return await this.prisma.badmintonRosterPlayer.create({
        data: { eventId, name: cleaned },
        select: { id: true, name: true },
      });
    } catch (err) {
      if (isUniqueError(err)) throw new BadRequestException('That name is already on this event');
      throw err;
    }
  }

  async renameRosterPlayer(ownerId: string, eventId: string, playerId: string, name: string) {
    const event = await this.requireEvent(ownerId, eventId);
    const cleaned = name.trim().replace(/\s+/g, ' ');
    if (cleaned.length < 1 || cleaned.length > 40) throw new BadRequestException('Name must be 1–40 characters');
    const player = await this.prisma.badmintonRosterPlayer.findFirst({ where: { id: playerId, eventId } });
    if (!player) throw new NotFoundException('Player not found');
    if (player.name === cleaned) return { id: player.id, name: player.name };
    const feather = await this.prisma.featherEvent.findFirst({
      where: { ownerId: event.ownerId, boardEventId: eventId },
      select: { id: true },
    });
    if (feather) {
      const clash = await this.prisma.featherPlayer.findFirst({ where: { eventId: feather.id, name: cleaned } });
      if (clash) throw new BadRequestException('That name is already on this event');
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const updated = await tx.badmintonRosterPlayer.update({
          where: { id: playerId },
          data: { name: cleaned },
          select: { id: true, name: true },
        });
        await tx.badmintonPoint.updateMany({
          where: { playerName: player.name, match: { eventId } },
          data: { playerName: cleaned },
        });
        if (feather) {
          await tx.featherPlayer.updateMany({
            where: { eventId: feather.id, name: player.name },
            data: { name: cleaned },
          });
        }
        return updated;
      });
    } catch (err) {
      if (isUniqueError(err)) throw new BadRequestException('That name is already on this event');
      throw err;
    }
  }

  async removeRosterPlayer(ownerId: string, eventId: string, playerId: string) {
    const event = await this.requireEvent(ownerId, eventId);
    const player = await this.prisma.badmintonRosterPlayer.findFirst({ where: { id: playerId, eventId } });
    if (!player) throw new NotFoundException('Player not found');
    await this.prisma.$transaction(async (tx) => {
      await tx.badmintonPoint.updateMany({
        where: { playerName: player.name, match: { eventId } },
        data: { playerName: null },
      });
      await tx.badmintonRosterPlayer.delete({ where: { id: playerId } });
      const feather = await tx.featherEvent.findFirst({
        where: { ownerId: event.ownerId, boardEventId: eventId },
        select: { id: true },
      });
      if (!feather) return;
      const payer = await tx.featherPlayer.findFirst({ where: { eventId: feather.id, name: player.name }, select: { id: true } });
      if (payer) await dropFeatherPlayer(tx, payer.id, feather.id);
    });
    return { ok: true };
  }

  async importRoster(ownerId: string, eventId: string, sourceEventId?: string, names?: string[]) {
    await this.requireEvent(ownerId, eventId);
    let picked: Array<{ name: string }>;
    if (sourceEventId) {
      if (sourceEventId === eventId) throw new BadRequestException('Choose a different event');
      await this.requireEvent(ownerId, sourceEventId);
      const rows = await this.prisma.badmintonRosterPlayer.findMany({
        where: { eventId: sourceEventId },
        select: { name: true },
        orderBy: { name: 'asc' },
      });
      const wanted = names?.map((name) => name.trim().toLowerCase());
      picked = wanted?.length ? rows.filter((row) => wanted.includes(row.name.toLowerCase())) : rows;
    } else {
      picked = (names ?? []).map((name) => ({ name: name.trim().replace(/\s+/g, ' ') })).filter((row) => row.name);
    }
    const existing = await this.prisma.badmintonRosterPlayer.findMany({ where: { eventId }, select: { name: true } });
    const have = new Set(existing.map((row) => row.name.toLowerCase()));
    let added = 0;
    for (const row of picked) {
      if (row.name.length < 1 || row.name.length > 40 || have.has(row.name.toLowerCase())) continue;
      try {
        await this.prisma.badmintonRosterPlayer.create({ data: { eventId, name: row.name } });
        have.add(row.name.toLowerCase());
        added += 1;
      } catch (err) {
        if (!isUniqueError(err)) throw err;
      }
    }
    return { added };
  }

  private async rememberName(eventId: string | null, name: string | null) {
    const cleaned = name?.trim().slice(0, 40);
    if (!eventId || !cleaned) return;
    await this.prisma.badmintonRosterPlayer.upsert({
      where: { eventId_name: { eventId, name: cleaned } },
      create: { eventId, name: cleaned },
      update: {},
    });
  }
}
