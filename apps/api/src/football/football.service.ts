import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash, randomBytes } from 'crypto';
import { dropLedgerPlayer } from '../ledger/ledger.service';
import { PrismaService } from '../prisma/prisma.service';

const KINDS = ['GOAL', 'OWN_GOAL', 'YELLOW', 'RED'] as const;
const SIDES = ['home', 'away'] as const;

export type FootballKind = (typeof KINDS)[number];
export type FootballSide = (typeof SIDES)[number];

type ActionRow = {
  id: string;
  sequence: number;
  kind: string;
  side: string;
  playerName: string | null;
};

function isUniqueError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

function tally(actions: Array<{ kind: string; side: string }>) {
  const score = {
    homeGoals: 0,
    awayGoals: 0,
    homeYellow: 0,
    awayYellow: 0,
    homeRed: 0,
    awayRed: 0,
  };
  for (const action of actions) {
    if (action.kind === 'GOAL') {
      if (action.side === 'home') score.homeGoals += 1;
      else score.awayGoals += 1;
    } else if (action.kind === 'OWN_GOAL') {
      if (action.side === 'home') score.awayGoals += 1;
      else score.homeGoals += 1;
    } else if (action.kind === 'YELLOW') {
      if (action.side === 'home') score.homeYellow += 1;
      else score.awayYellow += 1;
    } else if (action.kind === 'RED') {
      if (action.side === 'home') score.homeRed += 1;
      else score.awayRed += 1;
    }
  }
  return score;
}

function resultLine(
  status: string,
  home: string,
  away: string,
  homeGoals: number,
  awayGoals: number,
) {
  if (status !== 'FINISHED') return null;
  if (homeGoals === awayGoals) return `Draw ${homeGoals}–${awayGoals}`;
  if (homeGoals > awayGoals) return `${home} won ${homeGoals}–${awayGoals}`;
  return `${away} won ${awayGoals}–${homeGoals}`;
}

@Injectable()
export class FootballService {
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
    const event = await this.prisma.footballEvent.findFirst({
      where: { id: eventId, ownerId },
    });
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }

  private board(
    match: {
      slug: string;
      title: string;
      status: string;
      homeTeamName: string;
      awayTeamName: string;
      actions: ActionRow[];
    },
  ) {
    const score = tally(match.actions);
    return {
      slug: match.slug,
      title: match.title,
      status: match.status,
      homeTeamName: match.homeTeamName,
      awayTeamName: match.awayTeamName,
      ...score,
      result: resultLine(
        match.status,
        match.homeTeamName,
        match.awayTeamName,
        score.homeGoals,
        score.awayGoals,
      ),
      actions: [...match.actions].sort((a, b) => b.sequence - a.sequence),
    };
  }

  async listEvents(ownerId: string) {
    const events = await this.prisma.footballEvent.findMany({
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
    if (!cleaned || cleaned.length > 60) {
      throw new BadRequestException('Name must be 1–60 characters');
    }
    try {
      return await this.prisma.footballEvent.create({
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
        await this.prisma.footballEvent.update({ where: { id }, data: { shareSlug } });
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
    actions: Array<{ kind: string; side: string; playerName: string | null; sequence: number }>;
  }) {
    const score = tally(match.actions);
    const ordered = [...match.actions].sort((a, b) => a.sequence - b.sequence);
    const line = (action: (typeof ordered)[number]) => ({
      kind: action.kind,
      side: action.side,
      playerName: action.playerName,
    });
    const goals = ordered.filter((action) => action.kind === 'GOAL' || action.kind === 'OWN_GOAL').map(line);
    const cards = ordered.filter((action) => action.kind === 'YELLOW' || action.kind === 'RED').map(line);
    return {
      slug: match.slug,
      title: match.title,
      status: match.status,
      homeTeamName: match.homeTeamName,
      awayTeamName: match.awayTeamName,
      homeGoals: score.homeGoals,
      awayGoals: score.awayGoals,
      homeYellow: score.homeYellow,
      awayYellow: score.awayYellow,
      homeRed: score.homeRed,
      awayRed: score.awayRed,
      result: resultLine(match.status, match.homeTeamName, match.awayTeamName, score.homeGoals, score.awayGoals),
      goals,
      cards,
    };
  }

  async getEvent(ownerId: string, eventId: string) {
    const event = await this.prisma.footballEvent.findFirst({
      where: { id: eventId, ownerId },
      include: {
        roster: { orderBy: { name: 'asc' }, select: { id: true, name: true } },
        matches: {
          orderBy: { createdAt: 'desc' },
          include: { actions: { select: { kind: true, side: true, playerName: true, sequence: true } } },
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
    const event = await this.prisma.footballEvent.findFirst({
      where: { shareSlug },
      include: {
        matches: {
          orderBy: { createdAt: 'desc' },
          include: { actions: { select: { kind: true, side: true, playerName: true, sequence: true } } },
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
    await this.prisma.footballEvent.delete({ where: { id: eventId } });
    return { ok: true };
  }

  async startEvent(
    ownerId: string,
    eventId: string,
    homeTeamName: string,
    awayTeamName: string,
  ) {
    const event = await this.requireEvent(ownerId, eventId);
    const count = await this.prisma.footballMatch.count({ where: { eventId } });
    const editToken = this.makeEditToken();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const slug = this.makeSlug();
      try {
        const match = await this.prisma.footballMatch.create({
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
        await this.prisma.footballEvent.update({
          where: { id: eventId },
          data: { slug },
        });
        return { id: match.id, slug, editToken };
      } catch (err) {
        if (!isUniqueError(err)) throw err;
      }
    }
    throw new BadRequestException('Could not start the match');
  }

  async resumeBySlug(ownerId: string, slug: string) {
    const match = await this.prisma.footballMatch.findFirst({
      where: { slug, ownerId },
      include: { event: { select: { id: true, name: true, ownerId: true } } },
    });
    if (!match || (match.event && match.event.ownerId !== ownerId)) {
      throw new NotFoundException('Match not found');
    }
    const editToken = this.makeEditToken();
    await this.prisma.footballMatch.update({
      where: { id: match.id },
      data: { editTokenHash: this.hashToken(editToken) },
    });
    return {
      id: match.event?.id ?? null,
      name: match.event?.name ?? match.title,
      slug: match.slug,
      editToken,
    };
  }

  async getBoard(slug: string) {
    const match = await this.prisma.footballMatch.findUnique({
      where: { slug },
      include: {
        actions: {
          select: { id: true, sequence: true, kind: true, side: true, playerName: true },
        },
      },
    });
    if (!match) throw new NotFoundException('Match not found');
    const roster = match.eventId
      ? await this.prisma.footballRosterPlayer.findMany({
          where: { eventId: match.eventId },
          orderBy: { name: 'asc' },
          select: { id: true, name: true },
        })
      : [];
    return { ...this.board(match), eventId: match.eventId, roster };
  }

  async addRosterPlayer(ownerId: string, eventId: string, name: string) {
    await this.requireEvent(ownerId, eventId);
    const cleaned = name.trim().replace(/\s+/g, ' ');
    if (cleaned.length < 1 || cleaned.length > 40) throw new BadRequestException('Name must be 1–40 characters');
    try {
      return await this.prisma.footballRosterPlayer.create({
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
    const player = await this.prisma.footballRosterPlayer.findFirst({ where: { id: playerId, eventId } });
    if (!player) throw new NotFoundException('Player not found');
    if (player.name === cleaned) return { id: player.id, name: player.name };
    const ledger = await this.prisma.ledgerEvent.findFirst({
      where: { ownerId: event.ownerId, sport: 'FOOTBALL', boardEventId: eventId },
      select: { id: true },
    });
    if (ledger) {
      const clash = await this.prisma.ledgerPlayer.findFirst({ where: { eventId: ledger.id, name: cleaned } });
      if (clash) throw new BadRequestException('That name is already on this event');
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const updated = await tx.footballRosterPlayer.update({
          where: { id: playerId },
          data: { name: cleaned },
          select: { id: true, name: true },
        });
        await tx.footballAction.updateMany({
          where: { playerName: player.name, match: { eventId } },
          data: { playerName: cleaned },
        });
        if (ledger) {
          await tx.ledgerPlayer.updateMany({
            where: { eventId: ledger.id, name: player.name },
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
    const player = await this.prisma.footballRosterPlayer.findFirst({ where: { id: playerId, eventId } });
    if (!player) throw new NotFoundException('Player not found');
    await this.prisma.$transaction(async (tx) => {
      await tx.footballAction.updateMany({
        where: { playerName: player.name, match: { eventId } },
        data: { playerName: null },
      });
      await tx.footballRosterPlayer.delete({ where: { id: playerId } });
      const ledger = await tx.ledgerEvent.findFirst({
        where: { ownerId: event.ownerId, sport: 'FOOTBALL', boardEventId: eventId },
        select: { id: true },
      });
      if (!ledger) return;
      const payer = await tx.ledgerPlayer.findFirst({ where: { eventId: ledger.id, name: player.name }, select: { id: true } });
      if (payer) await dropLedgerPlayer(tx, payer.id);
    });
    return { ok: true };
  }

  async importRoster(ownerId: string, eventId: string, sourceEventId?: string, names?: string[]) {
    await this.requireEvent(ownerId, eventId);
    let picked: Array<{ name: string }>;
    if (sourceEventId) {
      if (sourceEventId === eventId) throw new BadRequestException('Choose a different event');
      await this.requireEvent(ownerId, sourceEventId);
      const rows = await this.prisma.footballRosterPlayer.findMany({
        where: { eventId: sourceEventId },
        select: { name: true },
        orderBy: { name: 'asc' },
      });
      const wanted = names?.map((name) => name.trim().toLowerCase());
      picked = wanted?.length ? rows.filter((row) => wanted.includes(row.name.toLowerCase())) : rows;
    } else {
      picked = (names ?? []).map((name) => ({ name: name.trim().replace(/\s+/g, ' ') })).filter((row) => row.name);
    }
    const existing = await this.prisma.footballRosterPlayer.findMany({ where: { eventId }, select: { name: true } });
    const have = new Set(existing.map((row) => row.name.toLowerCase()));
    let added = 0;
    for (const row of picked) {
      if (row.name.length < 1 || row.name.length > 40 || have.has(row.name.toLowerCase())) continue;
      try {
        await this.prisma.footballRosterPlayer.create({ data: { eventId, name: row.name } });
        have.add(row.name.toLowerCase());
        added += 1;
      } catch (err) {
        if (!isUniqueError(err)) throw err;
      }
    }
    return { added };
  }

  private async editable(slug: string, token: string | undefined) {
    if (!token) throw new UnauthorizedException('Missing edit token');
    const match = await this.prisma.footballMatch.findUnique({ where: { slug } });
    if (!match || match.editTokenHash !== this.hashToken(token)) {
      throw new UnauthorizedException('This scoreboard is locked');
    }
    return match;
  }

  async addAction(
    slug: string,
    token: string | undefined,
    input: { kind: FootballKind; side: FootballSide; playerName?: string },
  ) {
    const match = await this.editable(slug, token);
    if (match.status !== 'LIVE') throw new BadRequestException('This match is finished');
    const playerName = input.playerName?.trim() || null;
    const last = await this.prisma.footballAction.findFirst({
      where: { matchId: match.id },
      orderBy: { sequence: 'desc' },
      select: { sequence: true },
    });
    try {
      await this.prisma.footballAction.create({
        data: {
          matchId: match.id,
          sequence: (last?.sequence ?? 0) + 1,
          kind: input.kind,
          side: input.side,
          playerName,
        },
      });
    } catch (err) {
      if (isUniqueError(err)) throw new BadRequestException('Try that again');
      throw err;
    }
    if (playerName && match.eventId) {
      await this.prisma.footballRosterPlayer.upsert({
        where: { eventId_name: { eventId: match.eventId, name: playerName.slice(0, 40) } },
        create: { eventId: match.eventId, name: playerName.slice(0, 40) },
        update: {},
      });
    }
    return this.getBoard(slug);
  }

  async undo(slug: string, token: string | undefined) {
    const match = await this.editable(slug, token);
    if (match.status !== 'LIVE') throw new BadRequestException('This match is finished');
    const last = await this.prisma.footballAction.findFirst({
      where: { matchId: match.id },
      orderBy: { sequence: 'desc' },
    });
    if (!last) throw new BadRequestException('Nothing to undo');
    await this.prisma.footballAction.delete({ where: { id: last.id } });
    return this.getBoard(slug);
  }

  async setStatus(slug: string, token: string | undefined, status: 'LIVE' | 'FINISHED') {
    const match = await this.editable(slug, token);
    await this.prisma.footballMatch.update({
      where: { id: match.id },
      data: { status },
    });
    return this.getBoard(slug);
  }

  async updateAction(
    slug: string,
    token: string | undefined,
    actionId: string,
    input: { playerName?: string; kind?: FootballKind; side?: FootballSide },
  ) {
    const match = await this.editable(slug, token);
    const action = await this.prisma.footballAction.findFirst({ where: { id: actionId, matchId: match.id } });
    if (!action) throw new NotFoundException('Line not found');
    const data: { playerName?: string | null; kind?: FootballKind; side?: FootballSide } = {};
    if (input.playerName !== undefined) data.playerName = input.playerName.trim() || null;
    if (input.kind) data.kind = input.kind;
    if (input.side) data.side = input.side;
    if (Object.keys(data).length > 0) {
      await this.prisma.footballAction.update({ where: { id: action.id }, data });
    }
    const cleaned = data.playerName;
    if (cleaned && match.eventId) {
      const name = cleaned.slice(0, 40);
      await this.prisma.footballRosterPlayer.upsert({
        where: { eventId_name: { eventId: match.eventId, name } },
        create: { eventId: match.eventId, name },
        update: {},
      });
    }
    return this.getBoard(slug);
  }

  async removeAction(slug: string, token: string | undefined, actionId: string) {
    const match = await this.editable(slug, token);
    const action = await this.prisma.footballAction.findFirst({ where: { id: actionId, matchId: match.id } });
    if (!action) throw new NotFoundException('Line not found');
    await this.prisma.footballAction.delete({ where: { id: action.id } });
    return this.getBoard(slug);
  }
}
