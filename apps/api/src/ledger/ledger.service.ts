import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { FeatherCurrency, LedgerSport, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type MoneyBag = { BDT: number; USD: number };

export type LedgerSportKey = 'cricket' | 'football';

function sportOf(raw: string): LedgerSport {
  if (raw === 'cricket') return LedgerSport.CRICKET;
  if (raw === 'football') return LedgerSport.FOOTBALL;
  throw new NotFoundException('Costing not found');
}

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

function splitAmount(amount: number, count: number): number[] {
  const cents = Math.round(amount * 100);
  const base = Math.floor(cents / count);
  const extra = cents - base * count;
  return Array.from({ length: count }, (_, index) => (base + (index < extra ? 1 : 0)) / 100);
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
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new BadRequestException('Use a real date');
  }
  if (iso > dhakaToday()) throw new BadRequestException('Date cannot be in the future');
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

export async function dropLedgerPlayer(tx: Prisma.TransactionClient, playerId: string) {
  const costs = await tx.ledgerCost.findMany({
    where: { shares: { some: { playerId } } },
    include: { shares: { select: { playerId: true } } },
  });
  for (const cost of costs) {
    const remaining = cost.shares.map((share) => share.playerId).filter((id) => id !== playerId);
    if (remaining.length === 0) {
      await tx.ledgerCost.delete({ where: { id: cost.id } });
      continue;
    }
    const parts = splitAmount(asMoney(cost.amount), remaining.length);
    await tx.ledgerCostShare.deleteMany({ where: { costId: cost.id } });
    await tx.ledgerCostShare.createMany({
      data: remaining.map((id, index) => ({
        costId: cost.id,
        playerId: id,
        share: new Prisma.Decimal(parts[index]!.toFixed(2)),
      })),
    });
  }
  await tx.ledgerPlayer.delete({ where: { id: playerId } });
}

function isUniqueError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

function renameRosterName(raw: Prisma.JsonValue, from: string, to: string) {
  if (!Array.isArray(raw)) return { value: raw ?? [], changed: false };
  let changed = false;
  const value = raw.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
    if (item.name === from) {
      changed = true;
      return { ...item, name: to };
    }
    return item;
  });
  return { value: value as Prisma.InputJsonValue, changed };
}

@Injectable()
export class LedgerService {
  constructor(private readonly prisma: PrismaService) {}

  private async requireEvent(ownerId: string, sport: LedgerSport, eventId: string) {
    const event = await this.prisma.ledgerEvent.findFirst({ where: { id: eventId, ownerId, sport } });
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }

  async listEvents(ownerId: string, sportKey: string) {
    const sport = sportOf(sportKey);
    const events = await this.prisma.ledgerEvent.findMany({
      where: { ownerId, sport },
      orderBy: { updatedAt: 'desc' },
      include: { _count: { select: { players: true, costs: true } } },
    });
    return events.map((event) => ({
      id: event.id,
      name: event.name,
      playerCount: event._count.players,
      costCount: event._count.costs,
    }));
  }

  async createEvent(ownerId: string, sportKey: string, name: string) {
    const sport = sportOf(sportKey);
    const cleaned = cleanLabel(name, 60, 'Name');
    try {
      const event = await this.prisma.ledgerEvent.create({
        data: { ownerId, sport, name: cleaned },
        select: { id: true, name: true },
      });
      return event;
    } catch (err) {
      if (isUniqueError(err)) throw new BadRequestException('That event name is already used');
      throw err;
    }
  }

  async openForBoard(ownerId: string, sportKey: string, boardEventId: string, name: string, names: string[] = []) {
    const sport = sportOf(sportKey);
    const cleaned = cleanLabel(name, 60, 'Name');
    let event = await this.prisma.ledgerEvent.findFirst({ where: { ownerId, sport, boardEventId } });
    if (!event) {
      const byName = await this.prisma.ledgerEvent.findFirst({ where: { ownerId, sport, name: cleaned } });
      if (byName && !byName.boardEventId) {
        event = await this.prisma.ledgerEvent.update({ where: { id: byName.id }, data: { boardEventId } });
      } else if (byName) {
        event = byName;
      } else {
        try {
          event = await this.prisma.ledgerEvent.create({
            data: { ownerId, sport, name: cleaned, boardEventId },
          });
        } catch (err) {
          if (!isUniqueError(err)) throw err;
          event = await this.prisma.ledgerEvent.findFirst({ where: { ownerId, sport, boardEventId } });
          if (!event) throw new BadRequestException('That event name is already used');
        }
      }
    }
    const added = await this.copyNames(event.id, names);
    return { id: event.id, name: event.name, boardEventId: event.boardEventId, added };
  }

  async getEvent(ownerId: string, sportKey: string, eventId: string) {
    const event = await this.requireEvent(ownerId, sportOf(sportKey), eventId);
    return { id: event.id, name: event.name, boardEventId: event.boardEventId };
  }

  async removeEvent(ownerId: string, sportKey: string, eventId: string) {
    await this.requireEvent(ownerId, sportOf(sportKey), eventId);
    await this.prisma.ledgerEvent.delete({ where: { id: eventId } });
    return { ok: true };
  }

  async dashboard(ownerId: string, sportKey: string, eventId: string) {
    await this.requireEvent(ownerId, sportOf(sportKey), eventId);
    const players = await this.prisma.ledgerPlayer.findMany({
      where: { eventId },
      orderBy: { name: 'asc' },
      include: {
        deposits: { select: { amount: true, currency: true } },
        shares: { select: { share: true, cost: { select: { currency: true } } } },
      },
    });
    const rows = players.map((player) => {
      const money = emptyBag();
      const costing = emptyBag();
      for (const deposit of player.deposits) addMoney(money, deposit.currency, asMoney(deposit.amount));
      for (const share of player.shares) addMoney(costing, share.cost.currency, asMoney(share.share));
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
    const usd = rows.some((row) => row.money.USD || row.costing.USD || row.balance.USD);
    const bdt = rows.some((row) => row.money.BDT || row.costing.BDT || row.balance.BDT);
    const currencies = !bdt && usd ? ['USD'] : usd ? ['BDT', 'USD'] : ['BDT'];
    return { rows, currencies };
  }

  async listPlayers(ownerId: string, sportKey: string, eventId: string) {
    await this.requireEvent(ownerId, sportOf(sportKey), eventId);
    const players = await this.prisma.ledgerPlayer.findMany({
      where: { eventId },
      orderBy: { name: 'asc' },
      include: { deposits: { select: { amount: true, currency: true } } },
    });
    return players.map((player) => {
      const totals = emptyBag();
      for (const deposit of player.deposits) addMoney(totals, deposit.currency, asMoney(deposit.amount));
      return { id: player.id, name: player.name, totals };
    });
  }

  async addPlayer(ownerId: string, sportKey: string, eventId: string, name: string) {
    await this.requireEvent(ownerId, sportOf(sportKey), eventId);
    const cleaned = cleanLabel(name, 40, 'Name');
    try {
      return await this.prisma.ledgerPlayer.create({
        data: { eventId, name: cleaned },
        select: { id: true, name: true },
      });
    } catch (err) {
      if (isUniqueError(err)) throw new BadRequestException('That name is already on this event');
      throw err;
    }
  }

  private async copyNames(eventId: string, names: string[]) {
    const existing = await this.prisma.ledgerPlayer.findMany({ where: { eventId }, select: { name: true } });
    const have = new Set(existing.map((row) => row.name.toLowerCase()));
    let added = 0;
    for (const raw of names) {
      const cleaned = raw.trim().replace(/\s+/g, ' ');
      if (cleaned.length < 1 || cleaned.length > 40 || have.has(cleaned.toLowerCase())) continue;
      try {
        await this.prisma.ledgerPlayer.create({ data: { eventId, name: cleaned } });
        have.add(cleaned.toLowerCase());
        added += 1;
      } catch (err) {
        if (!isUniqueError(err)) throw err;
      }
    }
    return added;
  }

  async importPlayers(ownerId: string, sportKey: string, eventId: string, sourceEventId?: string, names?: string[]) {
    const sport = sportOf(sportKey);
    await this.requireEvent(ownerId, sport, eventId);
    let picked: string[];
    if (sourceEventId) {
      if (sourceEventId === eventId) throw new BadRequestException('Choose a different event');
      await this.requireEvent(ownerId, sport, sourceEventId);
      const rows = await this.prisma.ledgerPlayer.findMany({
        where: { eventId: sourceEventId },
        select: { name: true },
        orderBy: { name: 'asc' },
      });
      const wanted = names?.map((name) => name.trim().toLowerCase());
      picked = (wanted?.length ? rows.filter((row) => wanted.includes(row.name.toLowerCase())) : rows).map((row) => row.name);
    } else {
      picked = (names ?? []).map((name) => name.trim()).filter(Boolean);
    }
    const added = await this.copyNames(eventId, picked);
    return { added };
  }

  async renamePlayer(ownerId: string, sportKey: string, playerId: string, name: string) {
    const sport = sportOf(sportKey);
    const player = await this.prisma.ledgerPlayer.findFirst({
      where: { id: playerId, event: { ownerId, sport } },
      select: {
        id: true,
        name: true,
        event: { select: { boardEventId: true, ownerId: true, sport: true } },
      },
    });
    if (!player) throw new NotFoundException('Player not found');
    const cleaned = cleanLabel(name, 40, 'Name');
    if (player.name === cleaned) return { id: player.id, name: cleaned };
    if (player.event.boardEventId) await this.assertBoardNameFree(player.event, cleaned);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const updated = await tx.ledgerPlayer.update({
          where: { id: playerId },
          data: { name: cleaned },
          select: { id: true, name: true },
        });
        if (player.event.boardEventId) await this.applyBoardRename(tx, player.event, player.name, cleaned);
        return updated;
      });
    } catch (err) {
      if (isUniqueError(err)) throw new BadRequestException('That name is already on this event');
      throw err;
    }
  }

  private async assertBoardNameFree(
    event: { sport: LedgerSport; boardEventId: string | null },
    name: string,
  ) {
    if (!event.boardEventId) return;
    if (event.sport === 'FOOTBALL') {
      const clash = await this.prisma.footballRosterPlayer.findFirst({
        where: { eventId: event.boardEventId, name },
      });
      if (clash) throw new BadRequestException('That name is already on this event');
    }
  }

  private async applyBoardRename(
    tx: Prisma.TransactionClient,
    event: { sport: LedgerSport; boardEventId: string | null; ownerId: string },
    from: string,
    to: string,
  ) {
    if (!event.boardEventId) return;
    if (event.sport === 'FOOTBALL') {
      await tx.footballRosterPlayer.updateMany({
        where: { eventId: event.boardEventId, name: from },
        data: { name: to },
      });
      await tx.footballAction.updateMany({
        where: { playerName: from, match: { eventId: event.boardEventId } },
        data: { playerName: to },
      });
      return;
    }
    const matches = await tx.cricketMatch.findMany({
      where: { eventId: event.boardEventId, ownerId: event.ownerId },
      select: { id: true, homeRoster: true, awayRoster: true },
    });
    for (const match of matches) {
      const home = renameRosterName(match.homeRoster, from, to);
      const away = renameRosterName(match.awayRoster, from, to);
      if (!home.changed && !away.changed) continue;
      await tx.cricketMatch.update({
        where: { id: match.id },
        data: {
          ...(home.changed ? { homeRoster: home.value } : {}),
          ...(away.changed ? { awayRoster: away.value } : {}),
        },
      });
    }
  }

  async removePlayer(ownerId: string, sportKey: string, playerId: string) {
    const sport = sportOf(sportKey);
    const player = await this.prisma.ledgerPlayer.findFirst({
      where: { id: playerId, event: { ownerId, sport } },
      select: { id: true },
    });
    if (!player) throw new NotFoundException('Player not found');
    await this.prisma.$transaction((tx) => dropLedgerPlayer(tx, playerId));
    return { ok: true };
  }

  async listDeposits(ownerId: string, sportKey: string, eventId: string) {
    await this.requireEvent(ownerId, sportOf(sportKey), eventId);
    const deposits = await this.prisma.ledgerDeposit.findMany({
      where: { player: { eventId } },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      include: { player: { select: { id: true, name: true } } },
    });
    return deposits.map((deposit) => ({
      id: deposit.id,
      playerId: deposit.player.id,
      playerName: deposit.player.name,
      date: dayString(deposit.date),
      amount: asMoney(deposit.amount),
      currency: deposit.currency,
    }));
  }

  async addDeposit(
    ownerId: string,
    sportKey: string,
    playerId: string,
    input: { date: string; amount: number; currency: FeatherCurrency },
  ) {
    const sport = sportOf(sportKey);
    const player = await this.prisma.ledgerPlayer.findFirst({
      where: { id: playerId, event: { ownerId, sport } },
      select: { id: true },
    });
    if (!player) throw new NotFoundException('Player not found');
    if (!(input.amount > 0) || input.amount > 1_000_000) {
      throw new BadRequestException('Amount must be greater than 0');
    }
    const deposit = await this.prisma.ledgerDeposit.create({
      data: {
        playerId,
        date: parseDay(input.date),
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

  async removeDeposit(ownerId: string, sportKey: string, depositId: string) {
    const sport = sportOf(sportKey);
    const deposit = await this.prisma.ledgerDeposit.findFirst({
      where: { id: depositId, player: { event: { ownerId, sport } } },
      select: { id: true },
    });
    if (!deposit) throw new NotFoundException('Entry not found');
    await this.prisma.ledgerDeposit.delete({ where: { id: depositId } });
    return { ok: true };
  }

  async listCosts(ownerId: string, sportKey: string, eventId: string) {
    await this.requireEvent(ownerId, sportOf(sportKey), eventId);
    const costs = await this.prisma.ledgerCost.findMany({
      where: { eventId },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      include: { shares: { include: { player: { select: { id: true, name: true } } } } },
    });
    return costs.map((cost) => ({
      id: cost.id,
      date: dayString(cost.date),
      label: cost.label,
      amount: asMoney(cost.amount),
      currency: cost.currency,
      players: cost.shares
        .map((share) => ({ id: share.player.id, name: share.player.name, share: asMoney(share.share) }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    }));
  }

  async addCost(
    ownerId: string,
    sportKey: string,
    eventId: string,
    input: { date: string; label: string; amount: number; currency: FeatherCurrency; playerIds: string[] },
  ) {
    await this.requireEvent(ownerId, sportOf(sportKey), eventId);
    const ids = [...new Set(input.playerIds)];
    if (ids.length < 1) throw new BadRequestException('Choose who shares this cost');
    if (!(input.amount > 0) || input.amount > 1_000_000) {
      throw new BadRequestException('Amount must be greater than 0');
    }
    const players = await this.prisma.ledgerPlayer.findMany({
      where: { eventId, id: { in: ids } },
      select: { id: true },
    });
    if (players.length !== ids.length) throw new BadRequestException('Choose people on this event');
    const shares = splitAmount(input.amount, ids.length);
    const cost = await this.prisma.ledgerCost.create({
      data: {
        eventId,
        date: parseDay(input.date),
        label: cleanLabel(input.label, 80, 'Cost'),
        amount: new Prisma.Decimal(input.amount.toFixed(2)),
        currency: input.currency,
        shares: {
          create: ids.map((playerId, index) => ({
            playerId,
            share: new Prisma.Decimal(shares[index]!.toFixed(2)),
          })),
        },
      },
      select: { id: true },
    });
    return { id: cost.id };
  }

  async removeCost(ownerId: string, sportKey: string, costId: string) {
    const sport = sportOf(sportKey);
    const cost = await this.prisma.ledgerCost.findFirst({
      where: { id: costId, event: { ownerId, sport } },
      select: { id: true },
    });
    if (!cost) throw new NotFoundException('Cost not found');
    await this.prisma.ledgerCost.delete({ where: { id: costId } });
    return { ok: true };
  }
}
