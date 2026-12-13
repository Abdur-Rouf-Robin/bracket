'use client';

import { useLocale } from '@/lib/locale';

const EN = {
  loading: 'Loading…',
  loadingBoard: 'Loading scoreboard…',
  loadingCard: 'Loading card…',
  boardMissing: 'Scoreboard not found',
  matchMissing: 'Match not found',
  live: 'Live',
  copyWatch: 'Copy watch link',
  watchCopied: 'Watch link copied',
  watchFailed: 'Could not copy the watch link',
  undo: 'Undo',
  finish: 'Finish',
  reopen: 'Reopen',
  finishConfirm: 'Finish this match?',
  playerOptional: 'Player name (optional)',
  playerName: 'Player name',
  goal: 'Goal',
  ownGoal: 'Own goal',
  yellow: 'Yellow',
  red: 'Red',
  resultCard: 'Result card',
  card: 'Card',
  score: 'Score',
  watch: 'Watch',
  watching: 'Watching',
  backWatch: '← Watch',
  backEvents: '← Events',
  copyLink: 'Copy link',
  cardCopied: 'Card link copied',
  cardFailed: 'Could not copy the link',
  saveImage: 'Save image',
  copyDay: 'Copy link',
  dayCopied: 'Link copied',
  dayFailed: 'Could not copy the link',
  viewOnly: 'View only',
  noGoals: 'No goals',
  noGoalsYet: 'No goals or cards yet.',
  cardsWord: 'Cards',
  goals: 'Goals',
  games: 'Games',
  game: 'Game',
  firstTo21: 'first to 21',
  point: 'point',
  matchInProgress: 'Match in progress',
  events: 'Events',
  eventName: 'Event name',
  noEvents: 'No events yet. Type a name and add it.',
  loadingEvents: 'Loading events…',
  couldNotLoad: 'Could not load events',
  noMatches: 'No matches yet',
  startMatch: 'Start match',
  starting: 'Starting…',
  sideA: 'Side A',
  sideB: 'Side B',
  home: 'Home',
  away: 'Away',
  matchDay: 'Match day',
  session: 'Session',
  dashboard: 'Dashboard',
  addMoney: 'Add Money',
  addCost: 'Add Cost',
  settlement: 'Settlement',
  download: 'Download',
  everyoneSettled: 'Everyone is settled.',
  addPeopleFirst: 'Add people before settling.',
  settleHelp: 'Who should pay whom, from each person’s money minus their share of the costs.',
  dashHelp: 'Money in, each person’s share of the costs, and who is ahead or behind.',
  name: 'Name',
  money: 'Money',
  share: 'Share',
  balance: 'Balance',
  addPeopleHint: 'Add people on Add Money, then add a cost.',
  person: 'Person',
  date: 'Date',
  amount: 'Amount',
  add: 'Add',
  cost: 'Cost',
  addCostBtn: 'Add cost',
  splitHelp: 'The amount is split equally across the people you tick.',
  addPeopleOnMoney: 'Add people on Add Money first.',
  cricketBlurb: 'Name the event, then track who put money in and what the day cost.',
  footballBlurb: 'Ground hire, balls, and the referee.',
  cricketCost: 'Ground, balls, fees',
  footballCost: 'Ground hire, balls, referee',
  freeBoard: 'Free scoreboard',
  rallyTitle: 'Rally scoreboard',
  scoreboardEvents: 'Scoreboard events',
  couldNotOpen: 'Could not open the match',
  footballEvents: 'Football events',
  badmintonEvents: 'Badminton events',
  footballList: 'Name the match day, then score goals and cards on one screen.',
  badmintonList: 'Name the session, then score rally by rally.',
  addEvent: 'Add event',
  eventCreated: 'Event created',
  eventRemoved: 'Event removed',
  costing: 'Costing',
  players: 'Players',
  addPlayer: 'Add player',
  playerAdded: 'Player added',
  playerUpdated: 'Player updated',
  playerRemoved: 'Player removed',
  search: 'Search',
  featherCost: 'Feather Cost',
  featherNumber: 'Feather number',
  addCosting: 'Add Costing',
  perPerson: 'Per person',
  whoPlayed: 'Who played',
  importPlayers: 'Import players',
  importFrom: 'From another event',
  importBtn: 'Import',
  noOtherEvents: 'No other events yet.',
  noNamedPlayers: 'This event has no named players yet.',
  chooseSource: 'Choose an event or tournament',
  eventsGroup: 'Events',
  tournamentsGroup: 'Tournaments',
  choosePlayers: 'Choose players',
  fromProfile: 'Profile',
  nothingToImport: 'No other events or tournaments yet.',
  edit: 'Edit',
  resultWord: 'Result',
  unit: 'Unit',
  previous: 'Previous',
  actualCost: 'Actual cost',
  previousDays: 'Previous days',
  total: 'Total',
  loadingPlayers: 'Loading players…',
  featherDashHelp: 'What each shuttlecock cost, what players paid, and who is ahead or behind.',
  removePlayerMoney: 'Remove this player and their money?',
  savedNames: 'Saved names',
  points: 'Points',
  removeLine: 'Remove this line?',
  featherWord: 'Feather',
  namesWord: 'Names',
  totalCost: 'Total cost',
  noCostingDays: 'No costing days yet.',
  collected: 'Collected from players',
  perTimesPlayers: 'Per person × players',
  gainLoss: 'Gain / loss',
  gain: 'Gain',
  loss: 'Loss',
  collectedMatches: 'Collected matches the feather cost',
  collectedMinusActual: 'Collected minus actual cost',
  actualMinusCollected: 'Actual cost minus collected',
  days: 'Days',
  player: 'Player',
  totalMoney: 'Total money',
  totalCosting: 'Total costing',
  noPlayersYet: 'No players yet. Add one under Add Money.',
  noCostingYet: 'No costing yet. The days you save show up here.',
  noCostingUnit: 'No costing yet for this unit. Add days on Add Costing.',
  collectedTotal: 'Collected total',
  even: 'Even',
  scoreboard: 'Scoreboard',
  scorers: 'Scorers',
  mvp: 'MVP',
  kindWord: 'Kind',
  sideWord: 'Side',
};

const BN: typeof EN = {
  loading: 'লোড হচ্ছে…',
  loadingBoard: 'স্কোরবোর্ড লোড হচ্ছে…',
  loadingCard: 'কার্ড লোড হচ্ছে…',
  boardMissing: 'স্কোরবোর্ড পাওয়া যায়নি',
  matchMissing: 'ম্যাচ পাওয়া যায়নি',
  live: 'লাইভ',
  copyWatch: 'দেখার লিংক কপি',
  watchCopied: 'দেখার লিংক কপি হয়েছে',
  watchFailed: 'দেখার লিংক কপি হয়নি',
  undo: 'আগেরটা',
  finish: 'শেষ',
  reopen: 'আবার খুলুন',
  finishConfirm: 'ম্যাচ শেষ করবেন?',
  playerOptional: 'খেলোয়াড়ের নাম (ঐচ্ছিক)',
  playerName: 'খেলোয়াড়ের নাম',
  goal: 'গোল',
  ownGoal: 'নিজের গোল',
  yellow: 'হলুদ',
  red: 'লাল',
  resultCard: 'ফলের কার্ড',
  card: 'কার্ড',
  score: 'স্কোর',
  watch: 'দেখুন',
  watching: 'দেখছেন',
  backWatch: '← দেখুন',
  backEvents: '← ইভেন্ট',
  copyLink: 'লিংক কপি',
  cardCopied: 'কার্ডের লিংক কপি হয়েছে',
  cardFailed: 'লিংক কপি হয়নি',
  saveImage: 'ছবি সেভ',
  copyDay: 'লিংক কপি',
  dayCopied: 'লিংক কপি হয়েছে',
  dayFailed: 'লিংক কপি হয়নি',
  viewOnly: 'শুধু দেখা',
  noGoals: 'গোল নেই',
  noGoalsYet: 'এখনো গোল বা কার্ড নেই।',
  cardsWord: 'কার্ড',
  goals: 'গোল',
  games: 'গেম',
  game: 'গেম',
  firstTo21: 'আগে ২১',
  point: 'পয়েন্ট',
  matchInProgress: 'ম্যাচ চলছে',
  events: 'ইভেন্ট',
  eventName: 'ইভেন্টের নাম',
  noEvents: 'এখনো ইভেন্ট নেই। নাম লিখে যোগ করুন।',
  loadingEvents: 'ইভেন্ট লোড হচ্ছে…',
  couldNotLoad: 'ইভেন্ট লোড হয়নি',
  noMatches: 'এখনো ম্যাচ নেই',
  startMatch: 'ম্যাচ শুরু',
  starting: 'শুরু হচ্ছে…',
  sideA: 'পাশ এ',
  sideB: 'পাশ বি',
  home: 'হোম',
  away: 'অ্যাওয়ে',
  matchDay: 'ম্যাচের দিন',
  session: 'সেশন',
  dashboard: 'ড্যাশবোর্ড',
  addMoney: 'টাকা যোগ',
  addCost: 'খরচ যোগ',
  settlement: 'হিসাব',
  download: 'ডাউনলোড',
  everyoneSettled: 'সবাই মিটে গেছে।',
  addPeopleFirst: 'হিসাবের আগে মানুষ যোগ করুন।',
  settleHelp: 'কে কাকে দেবে, দেওয়া টাকা থেকে খরচের ভাগ বাদ দিয়ে।',
  dashHelp: 'কে টাকা দিয়েছে, কার ভাগ কত, কে এগিয়ে বা পিছিয়ে।',
  name: 'নাম',
  money: 'টাকা',
  share: 'ভাগ',
  balance: 'ব্যালেন্স',
  addPeopleHint: 'আগে টাকা যোগে মানুষ দিন, তারপর খরচ।',
  person: 'মানুষ',
  date: 'তারিখ',
  amount: 'পরিমাণ',
  add: 'যোগ',
  cost: 'খরচ',
  addCostBtn: 'খরচ যোগ',
  splitHelp: 'টাকা যাদের টিক দেবেন তাদের মধ্যে সমান ভাগ হবে।',
  addPeopleOnMoney: 'আগে টাকা যোগে মানুষ দিন।',
  cricketBlurb: 'ইভেন্টের নাম দিন, কে টাকা দিয়েছে আর কী খরচ হয়েছে।',
  footballBlurb: 'মাঠ ভাড়া, বল, আর রেফারি।',
  cricketCost: 'মাঠ, বল, ফি',
  footballCost: 'মাঠ ভাড়া, বল, রেফারি',
  freeBoard: 'ফ্রি স্কোরবোর্ড',
  rallyTitle: 'র‍্যালি স্কোরবোর্ড',
  scoreboardEvents: 'স্কোরবোর্ড ইভেন্ট',
  couldNotOpen: 'ম্যাচ খোলা যায়নি',
  footballEvents: 'ফুটবল ইভেন্ট',
  badmintonEvents: 'ব্যাডমিন্টন ইভেন্ট',
  footballList: 'ম্যাচের দিনের নাম দিন, তারপর এক স্ক্রিনে গোল আর কার্ড।',
  badmintonList: 'সেশনের নাম দিন, তারপর র‍্যালি র‍্যালি স্কোর।',
  addEvent: 'ইভেন্ট যোগ',
  eventCreated: 'ইভেন্ট হয়েছে',
  eventRemoved: 'ইভেন্ট মুছেছে',
  costing: 'খরচ',
  players: 'খেলোয়াড়',
  addPlayer: 'খেলোয়াড় যোগ',
  playerAdded: 'খেলোয়াড় যোগ হয়েছে',
  playerUpdated: 'খেলোয়াড় বদলেছে',
  playerRemoved: 'খেলোয়াড় মুছেছে',
  search: 'খুঁজুন',
  featherCost: 'শাটল খরচ',
  featherNumber: 'শাটল নম্বর',
  addCosting: 'খরচ যোগ',
  perPerson: 'জনপ্রতি',
  whoPlayed: 'কে খেলেছে',
  importPlayers: 'খেলোয়াড় আনুন',
  importFrom: 'অন্য ইভেন্ট থেকে',
  importBtn: 'আনুন',
  noOtherEvents: 'এখনো অন্য ইভেন্ট নেই।',
  noNamedPlayers: 'এই ইভেন্টে এখনো নামযুক্ত খেলোয়াড় নেই।',
  chooseSource: 'ইভেন্ট বা টুর্নামেন্ট বেছে নিন',
  eventsGroup: 'ইভেন্ট',
  tournamentsGroup: 'টুর্নামেন্ট',
  choosePlayers: 'খেলোয়াড় বেছে নিন',
  fromProfile: 'প্রোফাইল',
  nothingToImport: 'এখনো অন্য ইভেন্ট বা টুর্নামেন্ট নেই।',
  edit: 'বদলান',
  resultWord: 'ফল',
  unit: 'একক',
  previous: 'আগের',
  actualCost: 'আসল খরচ',
  previousDays: 'আগের দিন',
  total: 'মোট',
  loadingPlayers: 'খেলোয়াড় লোড হচ্ছে…',
  featherDashHelp: 'শাটলের খরচ, কে টাকা দিয়েছে, কে এগিয়ে বা পিছিয়ে।',
  removePlayerMoney: 'এই খেলোয়াড় আর তার টাকা মুছবেন?',
  savedNames: 'সেভ করা নাম',
  points: 'পয়েন্ট',
  removeLine: 'এই লাইন সরিয়ে দেবেন?',
  featherWord: 'শাটল',
  namesWord: 'নাম',
  totalCost: 'মোট খরচ',
  noCostingDays: 'এখনো কোনো খরচের দিন নেই।',
  collected: 'খেলোয়াড়দের কাছ থেকে',
  perTimesPlayers: 'জনপ্রতি × খেলোয়াড়',
  gainLoss: 'লাভ / ক্ষতি',
  gain: 'লাভ',
  loss: 'ক্ষতি',
  collectedMatches: 'আদায় শাটল খরচের সমান',
  collectedMinusActual: 'আদায় থেকে আসল খরচ বাদ',
  actualMinusCollected: 'আসল খরচ থেকে আদায় বাদ',
  days: 'দিন',
  player: 'খেলোয়াড়',
  totalMoney: 'মোট টাকা',
  totalCosting: 'মোট খরচ',
  noPlayersYet: 'এখনো খেলোয়াড় নেই। টাকা যোগ থেকে যোগ করুন।',
  noCostingYet: 'এখনো খরচ নেই। যে দিন সেভ করবেন সেগুলো এখানে আসবে।',
  noCostingUnit: 'এই এককে এখনো খরচ নেই। খরচ যোগ থেকে দিন যোগ করুন।',
  collectedTotal: 'মোট আদায়',
  even: 'সমান',
  scoreboard: 'স্কোরবোর্ড',
  scorers: 'গোলদাতা',
  mvp: 'এমভিপি',
  kindWord: 'ধরন',
  sideWord: 'পক্ষ',
};

export type BoardCopy = typeof EN;

export function selectedPlayersLabel(copy: BoardCopy, names: string[]) {
  if (names.length === 0) return copy.choosePlayers;
  if (names.length <= 2) return names.join(', ');
  return copy === BN ? `${names.length} জন খেলোয়াড়` : `${names.length} players`;
}

export function useBoardCopy(): BoardCopy {
  const { locale } = useLocale();
  return locale === 'bn' ? BN : EN;
}

export function scorerLine(
  copy: BoardCopy,
  name: string,
  counts: { goals: number; ownGoals: number; yellow: number; red: number },
) {
  const parts: string[] = [];
  const bn = copy === BN;
  if (counts.goals) parts.push(bn ? `${counts.goals} গোল` : `${counts.goals} goal${counts.goals === 1 ? '' : 's'}`);
  if (counts.ownGoals) {
    parts.push(bn ? `${counts.ownGoals} আত্মঘাতী` : `${counts.ownGoals} own goal${counts.ownGoals === 1 ? '' : 's'}`);
  }
  if (counts.yellow) parts.push(bn ? `${counts.yellow} হলুদ` : `${counts.yellow} yellow`);
  if (counts.red) parts.push(bn ? `${counts.red} লাল` : `${counts.red} red`);
  return `${name} · ${parts.join(' · ')}`;
}

export function scorerRows(
  matches: Array<{
    goals: Array<{ kind: string; playerName: string | null }>;
    cards?: Array<{ kind: string; playerName: string | null }>;
  }>,
) {
  const totals = new Map<string, { goals: number; ownGoals: number; yellow: number; red: number }>();
  function add(name: string | null, key: 'goals' | 'ownGoals' | 'yellow' | 'red') {
    const cleaned = name?.trim();
    if (!cleaned) return;
    const row = totals.get(cleaned) ?? { goals: 0, ownGoals: 0, yellow: 0, red: 0 };
    row[key] += 1;
    totals.set(cleaned, row);
  }
  for (const match of matches) {
    for (const goal of match.goals) add(goal.playerName, goal.kind === 'OWN_GOAL' ? 'ownGoals' : 'goals');
    for (const card of match.cards ?? []) add(card.playerName, card.kind === 'RED' ? 'red' : 'yellow');
  }
  return [...totals.entries()].sort((a, b) => b[1].goals - a[1].goals || a[0].localeCompare(b[0]));
}

export function pointCountLine(copy: BoardCopy, name: string, count: number) {
  if (copy === BN) return `${name} · ${count} পয়েন্ট`;
  return `${name} · ${count} point${count === 1 ? '' : 's'}`;
}

export function featherCountLine(copy: BoardCopy, count: number) {
  if (copy === BN) return `${count} শাটল`;
  return `${count} feather${count === 1 ? '' : 's'}`;
}

export function isBangla(copy: BoardCopy) {
  return copy === BN;
}

export function cardBits(copy: BoardCopy, yellow: number, red: number) {
  const parts: string[] = [];
  if (yellow) parts.push(isBangla(copy) ? `${yellow} হলুদ` : `${yellow} yellow`);
  if (red) parts.push(isBangla(copy) ? `${red} লাল` : `${red} red`);
  return parts.join(' · ');
}

export function localizeBoardResult(copy: BoardCopy, result: string | null | undefined) {
  if (!result) return null;
  if (!isBangla(copy)) return result;
  let match = result.match(/^Draw (\d+)–(\d+)$/);
  if (match) return `ড্র ${match[1]}–${match[2]}`;
  match = result.match(/^Finished (\d+)–(\d+)$/);
  if (match) return `শেষ ${match[1]}–${match[2]}`;
  match = result.match(/^(.+) won (\d+)–(\d+)$/);
  if (match) return `${match[1]} ${match[2]}–${match[3]}-এ জিতেছে`;
  return result;
}

export function paysLine(copy: BoardCopy, from: string, to: string, money: string) {
  if (isBangla(copy)) return `${from} ${to}-কে ${money} দেবে`;
  return `${from} pays ${to} ${money}`;
}

export function matchCountLine(copy: BoardCopy, count: number) {
  if (count === 0) return copy.noMatches;
  if (isBangla(copy)) return `${count} ম্যাচ`;
  return `${count} match${count === 1 ? '' : 'es'}`;
}

export function removeEventAsk(copy: BoardCopy, name: string) {
  if (isBangla(copy)) return `${name} মুছবেন? এর সব ম্যাচ মুছে যাবে।`;
  return `Remove ${name}? Every match in it is deleted.`;
}

export function unmatchedLine(copy: BoardCopy, money: string) {
  if (isBangla(copy)) return `${money} এখনো মেলেনি, তাই তালিকায় যে জোড়া মিলেছে সেগুলো আছে।`;
  return `${money} is still unmatched, so the list covers the payments that pair up.`;
}
