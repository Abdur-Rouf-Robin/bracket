import { notFound } from 'next/navigation';

export type LedgerSport = 'cricket' | 'football';

export const LEDGER_COPY: Record<LedgerSport, { title: string; blurb: string; costPlaceholder: string }> = {
  cricket: {
    title: 'Cricket',
    blurb: 'Name the event, then track who put money in and what the day cost.',
    costPlaceholder: 'Ground, balls, fees',
  },
  football: {
    title: 'Football',
    blurb: 'Ground hire, balls, and the referee.',
    costPlaceholder: 'Ground hire, balls, referee',
  },
};

export function asLedgerSport(raw: string | undefined): LedgerSport {
  if (raw === 'cricket' || raw === 'football') return raw;
  notFound();
}

export type LedgerEvent = { id: string; name: string; playerCount?: number; costCount?: number };
export type LedgerPlayer = { id: string; name: string; totals: { BDT: number; USD: number } };
export type LedgerDeposit = {
  id: string;
  playerId: string;
  playerName: string;
  date: string;
  amount: number;
  currency: 'BDT' | 'USD';
};
export type LedgerCost = {
  id: string;
  date: string;
  label: string;
  amount: number;
  currency: 'BDT' | 'USD';
  players: Array<{ id: string; name: string; share: number }>;
};
