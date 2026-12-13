import type { DashboardRow, FeatherCurrency } from '@/lib/feather';

export type Transfer = {
  from: string;
  to: string;
  amount: number;
  currency: FeatherCurrency;
};

export function settle(rows: DashboardRow[], currency: FeatherCurrency): Transfer[] {
  const creditors = rows
    .map((row) => ({ name: row.name, left: row.balance[currency] }))
    .filter((row) => row.left > 0.009)
    .sort((a, b) => b.left - a.left);
  const debtors = rows
    .map((row) => ({ name: row.name, left: -row.balance[currency] }))
    .filter((row) => row.left > 0.009)
    .sort((a, b) => b.left - a.left);
  const transfers: Transfer[] = [];
  let debtor = 0;
  let creditor = 0;
  while (debtor < debtors.length && creditor < creditors.length) {
    const amount = Math.round(Math.min(debtors[debtor]!.left, creditors[creditor]!.left) * 100) / 100;
    if (amount > 0) {
      transfers.push({
        from: debtors[debtor]!.name,
        to: creditors[creditor]!.name,
        amount,
        currency,
      });
    }
    debtors[debtor]!.left = Math.round((debtors[debtor]!.left - amount) * 100) / 100;
    creditors[creditor]!.left = Math.round((creditors[creditor]!.left - amount) * 100) / 100;
    if (debtors[debtor]!.left <= 0.009) debtor += 1;
    if (creditors[creditor]!.left <= 0.009) creditor += 1;
  }
  return transfers;
}

export function balanceSum(rows: DashboardRow[], currency: FeatherCurrency) {
  return Math.round(rows.reduce((sum, row) => sum + row.balance[currency], 0) * 100) / 100;
}
