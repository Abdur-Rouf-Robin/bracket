import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const KINDS = ['TOURNAMENT', 'EVENT', 'CRICKET', 'FOOTBALL', 'BADMINTON'] as const;
export type LiveKind = (typeof KINDS)[number];

export type LiveCard = {
  kind: LiveKind;
  id: string;
  name: string;
  href: string;
  label: string;
};

@Injectable()
export class LiveService {
  constructor(private readonly prisma: PrismaService) {}

  async set(kind: string, targetId: string, live: boolean) {
    if (!KINDS.includes(kind as LiveKind)) {
      throw new BadRequestException('Unknown listing');
    }
    const card = await this.card(kind as LiveKind, targetId);
    if (!card) throw new BadRequestException('That event was not found');
    if (live) {
      await this.prisma.liveListing.upsert({
        where: { kind_targetId: { kind, targetId } },
        create: { kind, targetId },
        update: {},
      });
    } else {
      await this.prisma.liveListing.deleteMany({ where: { kind, targetId } });
    }
    return { live, card };
  }

  async listPublic(): Promise<LiveCard[]> {
    const rows = await this.prisma.liveListing.findMany({
      orderBy: { createdAt: 'desc' },
    });
    const cards = await Promise.all(
      rows.map((row) => this.card(row.kind as LiveKind, row.targetId)),
    );
    return cards.filter((card): card is LiveCard => !!card);
  }

  private async card(kind: LiveKind, id: string): Promise<LiveCard | null> {
    if (kind === 'TOURNAMENT') {
      const row = await this.prisma.tournament.findUnique({
        where: { id },
        select: { id: true, name: true, slug: true },
      });
      if (!row) return null;
      return { kind, id: row.id, name: row.name, href: `/t/${row.slug}`, label: 'Tournament' };
    }
    if (kind === 'EVENT') {
      const row = await this.prisma.event.findUnique({
        where: { id },
        select: { id: true, name: true, slug: true },
      });
      if (!row) return null;
      return { kind, id: row.id, name: row.name, href: `/e/${row.slug}`, label: 'Event' };
    }
    if (kind === 'CRICKET') {
      const row = await this.prisma.cricketEvent.findUnique({
        where: { id },
        select: { id: true, name: true, shareSlug: true },
      });
      if (!row) return null;
      return {
        kind,
        id: row.id,
        name: row.name,
        href: row.shareSlug
          ? `/sports/cricket/series/${row.shareSlug}`
          : `/sports/cricket/events/${row.id}`,
        label: 'Cricket',
      };
    }
    if (kind === 'FOOTBALL') {
      const row = await this.prisma.footballEvent.findUnique({
        where: { id },
        select: { id: true, name: true, shareSlug: true },
      });
      if (!row) return null;
      return {
        kind,
        id: row.id,
        name: row.name,
        href: row.shareSlug
          ? `/sports/football/day/${row.shareSlug}`
          : `/sports/football/events/${row.id}`,
        label: 'Football',
      };
    }
    const row = await this.prisma.badmintonEvent.findUnique({
      where: { id },
      select: { id: true, name: true, shareSlug: true },
    });
    if (!row) return null;
    return {
      kind,
      id: row.id,
      name: row.name,
      href: row.shareSlug
        ? `/sports/badminton/day/${row.shareSlug}`
        : `/sports/badminton/events/${row.id}`,
      label: 'Badminton',
    };
  }
}
