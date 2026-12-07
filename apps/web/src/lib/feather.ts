export type FeatherCurrency = 'BDT' | 'USD';

export type MoneyBag = { BDT: number; USD: number };

export type FeatherEvent = {
  id: string;
  name: string;
  playerCount?: number;
};

export type FeatherPlayer = {
  id: string;
  name: string;
  sortOrder: number;
};

export type FeatherDeposit = {
  id: string;
  date: string;
  amount: number;
  currency: FeatherCurrency;
};

export type PlayerDetail = {
  id: string;
  name: string;
  totals: MoneyBag;
  deposits: FeatherDeposit[];
};

export type FeatherCost = {
  id: string;
  featherNumber: number;
  amount: number;
  currency: FeatherCurrency;
};

export type FeatherSession = {
  id: string;
  date: string;
  featherNumber: number;
  perPerson: number;
  currency: FeatherCurrency;
  players: { id: string; name: string }[];
};

export type DashboardRow = {
  id: string;
  name: string;
  money: MoneyBag;
  costing: MoneyBag;
  balance: MoneyBag;
};

export type FeatherDashboard = {
  rows: DashboardRow[];
  currencies: FeatherCurrency[];
};

export function todayInputValue() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function formatDay(iso: string) {
  const [year, month, day] = iso.split('-').map(Number);
  if (!year || !month || !day) return iso;
  return new Date(year, month - 1, day).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatMoney(amount: number, currency: FeatherCurrency) {
  const text = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: Number.isInteger(Math.abs(amount)) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return `${text} ${currency}`;
}

export function currenciesWithValue(bag: MoneyBag): FeatherCurrency[] {
  const list: FeatherCurrency[] = [];
  if (bag.BDT !== 0 || bag.USD === 0) list.push('BDT');
  if (bag.USD !== 0) list.push('USD');
  return list;
}
