import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FeatherCurrency, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { DepositInput, FeatherCostInput, SessionInput } from './feather.schemas';

type MoneyBag = { BDT: number; USD: number };

function emptyBag(): MoneyBag {
  return { BDT: 0, USD: 0 };
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function asMoney(value: Prisma.Decimal | number | string): number {
  return roundMoney(Number(value));
}

function addMoney(bag: MoneyBag, currency: FeatherCurrency, amount: number) {
  bag[currency] = roundMoney(bag[currency] + amount);
}

function dhakaToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function parseDay(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) throw new BadRequestException('Use a real date');
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new BadRequestException('Use a real date');
  }
  if (iso > dhakaToday()) {
    throw new BadRequestException('Date cannot be in the future');
  }
  return date;
}

function dayString(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function cleanLabel(name: string, max: number, label: string): string {
  const cleaned = name.trim().replace(/\s+/g, ' ');
  if (cleaned.length < 1 || cleaned.length > max) {
    throw new BadRequestException(`${label} must be 1–${max} characters`);
  }
  return cleaned;
}

export async function dropFeatherPlayer(tx: Prisma.TransactionClient, playerId: string, eventId: string) {
  const links = await tx.featherSessionPlayer.findMany({
    where: { playerId },
    select: { sessionId: true },
  });
  await tx.featherPlayer.delete({ where: { id: playerId } });
  const sessionIds = links.map((link) => link.sessionId);
  if (!sessionIds.length) return;
  const sessions = await tx.featherSession.findMany({
    where: { id: { in: sessionIds }, eventId },
    select: { id: true, players: { select: { playerId: true } } },
  });
  const empty = sessions.filter((session) => session.players.length === 0).map((session) => session.id);
  if (empty.length) await tx.featherSession.deleteMany({ where: { id: { in: empty } } });
}

function isUniqueError(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002'
  );
}

const playerSelect = { id: true, name: true, sortOrder: true } as const;

@Injectable()
export class FeatherService {
  constructor(private readonly prisma: PrismaService) {}

  async listEvents(ownerId: string) {
    const events = await this.prisma.featherEvent.findMany({
      where: { ownerId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: { _count: { select: { players: true } } },
    });
    return events.map((event) => ({
      id: event.id,
      name: event.name,
      playerCount: event._count.players,
    }));
  }

  async openForBoard(ownerId: string, boardEventId: string, rawName: string, names: string[] = []) {
    const name = cleanLabel(rawName, 60, 'Event name');
    let event = await this.prisma.featherEvent.findFirst({ where: { ownerId, boardEventId } });
    if (!event) {
      const byName = await this.prisma.featherEvent.findFirst({ where: { ownerId, name } });
      if (byName && !byName.boardEventId) {
        event = await this.prisma.featherEvent.update({ where: { id: byName.id }, data: { boardEventId } });
      } else if (byName) {
        event = byName;
      } else {
        const last = await this.prisma.featherEvent.findFirst({
          where: { ownerId },
          orderBy: { sortOrder: 'desc' },
          select: { sortOrder: true },
        });
        try {
          event = await this.prisma.featherEvent.create({
            data: { ownerId, name, boardEventId, sortOrder: (last?.sortOrder ?? -1) + 1 },
          });
        } catch (err) {
          if (!isUniqueError(err)) throw err;
          event = await this.prisma.featherEvent.findFirst({ where: { ownerId, boardEventId } });
          if (!event) throw new BadRequestException('That event name is already used');
        }
      }
    }
    const added = await this.copyNames(event.id, names);
    return { id: event.id, name: event.name, boardEventId: event.boardEventId, added };
  }

  async getEvent(ownerId: string, eventId: string) {
    const event = await this.requireEvent(ownerId, eventId);
    return { id: event.id, name: event.name, boardEventId: event.boardEventId };
  }

  private async copyNames(eventId: string, names: string[]) {
    const existing = await this.prisma.featherPlayer.findMany({ where: { eventId }, select: { name: true } });
    const have = new Set(existing.map((row) => row.name.toLowerCase()));
    let added = 0;
    for (const raw of names) {
      const cleaned = raw.trim().replace(/\s+/g, ' ');
      if (cleaned.length < 1 || cleaned.length > 40 || have.has(cleaned.toLowerCase())) continue;
      const last = await this.prisma.featherPlayer.findFirst({
        where: { eventId },
        orderBy: { sortOrder: 'desc' },
        select: { sortOrder: true },
      });
      try {
        await this.prisma.featherPlayer.create({
          data: { eventId, name: cleaned, sortOrder: (last?.sortOrder ?? -1) + 1 },
        });
        have.add(cleaned.toLowerCase());
        added += 1;
      } catch (err) {
        if (!isUniqueError(err)) throw err;
      }
    }
    return added;
  }

  async importPlayers(ownerId: string, eventId: string, sourceEventId?: string, names?: string[]) {
    await this.requireEvent(ownerId, eventId);
    let picked: string[];
    if (sourceEventId) {
      if (sourceEventId === eventId) throw new BadRequestException('Choose a different event');
      await this.requireEvent(ownerId, sourceEventId);
      const rows = await this.prisma.featherPlayer.findMany({
        where: { eventId: sourceEventId },
        select: { name: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      });
      const wanted = names?.map((name) => name.trim().toLowerCase());
      picked = (wanted?.length ? rows.filter((row) => wanted.includes(row.name.toLowerCase())) : rows).map((row) => row.name);
    } else {
      picked = (names ?? []).map((name) => name.trim()).filter(Boolean);
    }
    const added = await this.copyNames(eventId, picked);
    return { added };
  }

  async createEvent(ownerId: string, rawName: string) {
    const name = cleanLabel(rawName, 60, 'Event name');
    await this.assertEventNameFree(ownerId, name);
    const last = await this.prisma.featherEvent.findFirst({
      where: { ownerId },
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    });
    try {
      const event = await this.prisma.featherEvent.create({
        data: { ownerId, name, sortOrder: (last?.sortOrder ?? -1) + 1 },
      });
      return { id: event.id, name: event.name, playerCount: 0 };
    } catch (err) {
      if (isUniqueError(err)) {
        throw new BadRequestException('That event name is already used');
      }
      throw err;
    }
  }

  async renameEvent(ownerId: string, eventId: string, rawName: string) {
    await this.requireEvent(ownerId, eventId);
    const name = cleanLabel(rawName, 60, 'Event name');
    await this.assertEventNameFree(ownerId, name, eventId);
    try {
      const event = await this.prisma.featherEvent.update({
        where: { id: eventId },
        data: { name },
      });
      return { id: event.id, name: event.name };
    } catch (err) {
      if (isUniqueError(err)) {
        throw new BadRequestException('That event name is already used');
      }
      throw err;
    }
  }

  async removeEvent(ownerId: string, eventId: string) {
    await this.requireEvent(ownerId, eventId);
    await this.prisma.featherEvent.delete({ where: { id: eventId } });
    return { ok: true };
  }

  async dashboard(ownerId: string, eventId: string) {
    await this.requireEvent(ownerId, eventId);
    const players = await this.prisma.featherPlayer.findMany({
      where: { eventId },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        deposits: { select: { amount: true, currency: true } },
        sessions: {
          select: {
            session: { select: { perPerson: true, currency: true } },
          },
        },
      },
    });

    const rows = players.map((player) => {
      const money = emptyBag();
      const costing = emptyBag();
      for (const deposit of player.deposits) {
        addMoney(money, deposit.currency, asMoney(deposit.amount));
      }
      for (const link of player.sessions) {
        addMoney(costing, link.session.currency, asMoney(link.session.perPerson));
      }
      return {
        id: player.id,
        name: player.name,
        money,
        costing,
        balance: {
          BDT: roundMoney(money.BDT - costing.BDT),
          USD: roundMoney(money.USD - costing.USD),
        },
      };
    });

    const usd = rows.some((row) => row.money.USD !== 0 || row.costing.USD !== 0);
    const bdt = rows.some((row) => row.money.BDT !== 0 || row.costing.BDT !== 0);
    const currencies: FeatherCurrency[] =
      !bdt && usd ? ['USD'] : usd ? ['BDT', 'USD'] : ['BDT'];

    return { rows, currencies };
  }

  async listPlayers(ownerId: string, eventId: string) {
    await this.requireEvent(ownerId, eventId);
    return this.prisma.featherPlayer.findMany({
      where: { eventId },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: playerSelect,
    });
  }

  async createPlayer(ownerId: string, eventId: string, rawName: string) {
    await this.requireEvent(ownerId, eventId);
    const name = cleanLabel(rawName, 40, 'Name');
    await this.assertPlayerNameFree(eventId, name);
    const last = await this.prisma.featherPlayer.findFirst({
      where: { eventId },
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    });
    try {
      return await this.prisma.featherPlayer.create({
        data: { eventId, name, sortOrder: (last?.sortOrder ?? -1) + 1 },
        select: playerSelect,
      });
    } catch (err) {
      if (isUniqueError(err)) {
        throw new BadRequestException('That player is already in the list');
      }
      throw err;
    }
  }

  async renamePlayer(ownerId: string, id: string, rawName: string) {
    const player = await this.requirePlayer(ownerId, id);
    const name = cleanLabel(rawName, 40, 'Name');
    if (player.name === name) return this.prisma.featherPlayer.findFirstOrThrow({ where: { id }, select: playerSelect });
    await this.assertPlayerNameFree(player.eventId, name, id);
    const event = await this.prisma.featherEvent.findFirst({
      where: { id: player.eventId, ownerId },
      select: { boardEventId: true },
    });
    if (event?.boardEventId) {
      const clash = await this.prisma.badmintonRosterPlayer.findFirst({
        where: { eventId: event.boardEventId, name },
      });
      if (clash) throw new BadRequestException('That name is already on this event');
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const updated = await tx.featherPlayer.update({
          where: { id },
          data: { name },
          select: playerSelect,
        });
        if (event?.boardEventId) {
          await tx.badmintonRosterPlayer.updateMany({
            where: { eventId: event.boardEventId, name: player.name },
            data: { name },
          });
          await tx.badmintonPoint.updateMany({
            where: { playerName: player.name, match: { eventId: event.boardEventId } },
            data: { playerName: name },
          });
        }
        return updated;
      });
    } catch (err) {
      if (isUniqueError(err)) {
        throw new BadRequestException('That player is already in the list');
      }
      throw err;
    }
  }

  async removePlayer(ownerId: string, id: string) {
    const player = await this.requirePlayer(ownerId, id);
    await this.prisma.$transaction((tx) => dropFeatherPlayer(tx, id, player.eventId));
    return { ok: true };
  }

  async getPlayer(ownerId: string, id: string) {
    const player = await this.prisma.featherPlayer.findFirst({
      where: { id, event: { ownerId } },
      include: {
        deposits: { orderBy: [{ date: 'desc' }, { createdAt: 'desc' }] },
      },
    });
    if (!player) throw new NotFoundException('Player not found');
    const totals = emptyBag();
    const deposits = player.deposits.map((deposit) => {
      const amount = asMoney(deposit.amount);
      addMoney(totals, deposit.currency, amount);
      return {
        id: deposit.id,
        date: dayString(deposit.date),
        amount,
        currency: deposit.currency,
      };
    });
    return {
      id: player.id,
      eventId: player.eventId,
      name: player.name,
      totals,
      deposits,
    };
  }

  async addDeposit(ownerId: string, playerId: string, input: DepositInput) {
    await this.requirePlayer(ownerId, playerId);
    const date = parseDay(input.date);
    const deposit = await this.prisma.featherDeposit.create({
      data: {
        playerId,
        date,
        amount: new Prisma.Decimal(input.amount.toFixed(2)),
        currency: input.currency,
      },
    });
    return {
      id: deposit.id,
      date: dayString(deposit.date),
      amount: asMoney(deposit.amount),
      currency: deposit.currency,
    };
  }

  async updateDeposit(ownerId: string, id: string, input: DepositInput) {
    const deposit = await this.requireDeposit(ownerId, id);
    const date = parseDay(input.date);
    const updated = await this.prisma.featherDeposit.update({
      where: { id: deposit.id },
      data: {
        date,
        amount: new Prisma.Decimal(input.amount.toFixed(2)),
        currency: input.currency,
      },
    });
    return {
      id: updated.id,
      date: dayString(updated.date),
      amount: asMoney(updated.amount),
      currency: updated.currency,
    };
  }

  async removeDeposit(ownerId: string, id: string) {
    const deposit = await this.requireDeposit(ownerId, id);
    await this.prisma.featherDeposit.delete({ where: { id: deposit.id } });
    return { ok: true };
  }

  async listSessions(ownerId: string, eventId: string) {
    await this.requireEvent(ownerId, eventId);
    const sessions = await this.prisma.featherSession.findMany({
      where: { eventId },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      include: {
        players: {
          include: { player: { select: playerSelect } },
        },
      },
    });
    return sessions.map((session) => this.presentSession(session));
  }

  async createSession(ownerId: string, eventId: string, input: SessionInput) {
    await this.requireEvent(ownerId, eventId);
    await this.assertFeatherPriced(eventId, input.featherNumber);
    const playerIds = await this.assertPlayersInEvent(eventId, input.playerIds);
    const date = parseDay(input.date);
    const session = await this.prisma.featherSession.create({
      data: {
        eventId,
        date,
        featherNumber: input.featherNumber,
        perPerson: new Prisma.Decimal(input.perPerson.toFixed(2)),
        currency: input.currency,
        players: { create: playerIds.map((playerId) => ({ playerId })) },
      },
      include: {
        players: { include: { player: { select: playerSelect } } },
      },
    });
    return this.presentSession(session);
  }

  async updateSession(ownerId: string, id: string, input: SessionInput) {
    const existing = await this.requireSession(ownerId, id);
    await this.assertFeatherPriced(existing.eventId, input.featherNumber);
    const playerIds = await this.assertPlayersInEvent(existing.eventId, input.playerIds);
    const date = parseDay(input.date);
    const session = await this.prisma.$transaction(async (tx) => {
      await tx.featherSessionPlayer.deleteMany({ where: { sessionId: id } });
      return tx.featherSession.update({
        where: { id },
        data: {
          date,
          featherNumber: input.featherNumber,
          perPerson: new Prisma.Decimal(input.perPerson.toFixed(2)),
          currency: input.currency,
          players: { create: playerIds.map((playerId) => ({ playerId })) },
        },
        include: {
          players: { include: { player: { select: playerSelect } } },
        },
      });
    });
    return this.presentSession(session);
  }

  async removeSession(ownerId: string, id: string) {
    await this.requireSession(ownerId, id);
    await this.prisma.featherSession.delete({ where: { id } });
    return { ok: true };
  }

  async listCosts(ownerId: string, eventId: string) {
    await this.requireEvent(ownerId, eventId);
    const costs = await this.prisma.featherCost.findMany({
      where: { eventId },
      orderBy: [{ featherNumber: 'asc' }, { createdAt: 'asc' }],
    });
    return costs.map((cost) => this.presentCost(cost));
  }

  async createCost(ownerId: string, eventId: string, input: FeatherCostInput) {
    await this.requireEvent(ownerId, eventId);
    await this.assertFeatherNumberFree(eventId, input.featherNumber);
    try {
      const cost = await this.prisma.featherCost.create({
        data: {
          eventId,
          featherNumber: input.featherNumber,
          amount: new Prisma.Decimal(input.amount.toFixed(2)),
          currency: input.currency,
        },
      });
      return this.presentCost(cost);
    } catch (err) {
      if (isUniqueError(err)) {
        throw new BadRequestException('That feather number is already added');
      }
      throw err;
    }
  }

  async updateCost(ownerId: string, id: string, input: FeatherCostInput) {
    const existing = await this.requireCost(ownerId, id);
    if (input.featherNumber !== existing.featherNumber) {
      const used = await this.prisma.featherSession.count({
        where: { eventId: existing.eventId, featherNumber: existing.featherNumber },
      });
      if (used > 0) {
        throw new BadRequestException('This feather is used in Add Costing. Remove those days before changing the number.');
      }
      await this.assertFeatherNumberFree(existing.eventId, input.featherNumber, id);
    }
    try {
      const cost = await this.prisma.featherCost.update({
        where: { id },
        data: {
          featherNumber: input.featherNumber,
          amount: new Prisma.Decimal(input.amount.toFixed(2)),
          currency: input.currency,
        },
      });
      return this.presentCost(cost);
    } catch (err) {
      if (isUniqueError(err)) {
        throw new BadRequestException('That feather number is already added');
      }
      throw err;
    }
  }

  async removeCost(ownerId: string, id: string) {
    const existing = await this.requireCost(ownerId, id);
    const used = await this.prisma.featherSession.count({
      where: { eventId: existing.eventId, featherNumber: existing.featherNumber },
    });
    if (used > 0) {
      throw new BadRequestException('This feather is used in Add Costing. Remove those days first.');
    }
    await this.prisma.featherCost.delete({ where: { id } });
    return { ok: true };
  }

  private presentCost(cost: {
    id: string;
    featherNumber: number;
    amount: Prisma.Decimal;
    currency: FeatherCurrency;
  }) {
    return {
      id: cost.id,
      featherNumber: cost.featherNumber,
      amount: asMoney(cost.amount),
      currency: cost.currency,
    };
  }

  private presentSession(session: {
    id: string;
    date: Date;
    featherNumber: number;
    perPerson: Prisma.Decimal;
    currency: FeatherCurrency;
    players: { player: { id: string; name: string; sortOrder: number } }[];
  }) {
    const players = [...session.players]
      .map((link) => link.player)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
    return {
      id: session.id,
      date: dayString(session.date),
      featherNumber: session.featherNumber,
      perPerson: asMoney(session.perPerson),
      currency: session.currency,
      players: players.map((player) => ({ id: player.id, name: player.name })),
    };
  }

  private async requireEvent(ownerId: string, eventId: string) {
    const event = await this.prisma.featherEvent.findFirst({
      where: { id: eventId, ownerId },
    });
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }

  private async assertEventNameFree(ownerId: string, name: string, exceptId?: string) {
    const taken = await this.prisma.featherEvent.findFirst({
      where: {
        ownerId,
        name: { equals: name, mode: 'insensitive' },
        ...(exceptId ? { NOT: { id: exceptId } } : {}),
      },
      select: { id: true },
    });
    if (taken) throw new BadRequestException('That event name is already used');
  }

  private async assertPlayerNameFree(eventId: string, name: string, exceptId?: string) {
    const taken = await this.prisma.featherPlayer.findFirst({
      where: {
        eventId,
        name: { equals: name, mode: 'insensitive' },
        ...(exceptId ? { NOT: { id: exceptId } } : {}),
      },
      select: { id: true },
    });
    if (taken) throw new BadRequestException('That player is already in the list');
  }

  private async requirePlayer(ownerId: string, id: string) {
    const player = await this.prisma.featherPlayer.findFirst({
      where: { id, event: { ownerId } },
    });
    if (!player) throw new NotFoundException('Player not found');
    return player;
  }

  private async requireDeposit(ownerId: string, id: string) {
    const deposit = await this.prisma.featherDeposit.findFirst({
      where: { id, player: { event: { ownerId } } },
    });
    if (!deposit) throw new NotFoundException('Entry not found');
    return deposit;
  }

  private async requireSession(ownerId: string, id: string) {
    const session = await this.prisma.featherSession.findFirst({
      where: { id, event: { ownerId } },
    });
    if (!session) throw new NotFoundException('Costing not found');
    return session;
  }

  private async requireCost(ownerId: string, id: string) {
    const cost = await this.prisma.featherCost.findFirst({
      where: { id, event: { ownerId } },
    });
    if (!cost) throw new NotFoundException('Feather cost not found');
    return cost;
  }

  private async assertFeatherPriced(eventId: string, featherNumber: number) {
    const cost = await this.prisma.featherCost.findFirst({
      where: { eventId, featherNumber },
      select: { id: true },
    });
    if (!cost) {
      throw new BadRequestException('Add this feather number on Feather Cost first');
    }
  }

  private async assertFeatherNumberFree(eventId: string, featherNumber: number, exceptId?: string) {
    const taken = await this.prisma.featherCost.findFirst({
      where: {
        eventId,
        featherNumber,
        ...(exceptId ? { NOT: { id: exceptId } } : {}),
      },
      select: { id: true },
    });
    if (taken) throw new BadRequestException('That feather number is already added');
  }

  private async assertPlayersInEvent(eventId: string, playerIds: string[]) {
    const unique = [...new Set(playerIds)];
    const found = await this.prisma.featherPlayer.findMany({
      where: { eventId, id: { in: unique } },
      select: { id: true },
    });
    if (found.length !== unique.length) {
      throw new BadRequestException('Choose players from this event');
    }
    return unique;
  }
}
