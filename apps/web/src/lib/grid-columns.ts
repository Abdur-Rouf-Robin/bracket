export function compactPinnedWidth(labels: string[], min = 76, max = 124) {
  const longest = labels.reduce((maxLen, label) => Math.max(maxLen, label.trim().length), 4);
  return Math.min(max, Math.max(min, Math.ceil(longest * 7.2) + 20));
}

export function isClashOfClans(gameName?: string | null) {
  const name = gameName?.toLowerCase() ?? '';
  return name.includes('clash of clans') || name === 'coc';
}

export function formatPercent(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) return '—';
  return `${Math.round(value * 100) / 100}%`;
}

export function signedNumber(value: number) {
  return value > 0 ? `+${value}` : String(value);
}
