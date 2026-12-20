'use client';

import { useLocale } from '@/lib/locale';

const EN = {
  watchLink: 'Copy watch link',
  shareResult: 'Share result',
  scoreCard: 'Score card',
  linkCopied: 'Watch link copied',
  linkFailed: 'Could not copy the watch link',
  cardCopied: 'Card link copied',
  cardFailed: 'Could not copy the link',
  seriesCopied: 'Series link copied',
  seriesFailed: 'Could not copy the series link',
  watching: 'Watching',
  resultCard: 'Result card',
  viewOnly: 'View only',
  copySeries: 'Copy series link',
  newMatch: 'New match',
  backToSeries: 'Back to series',
  points: 'Points',
  matches: 'Matches',
  batting: 'Batting',
  bowling: 'Bowling',
  team: 'Team',
  player: 'Player',
  played: 'P',
  won: 'W',
  lost: 'L',
  tied: 'T',
  pts: 'Pts',
  nrr: 'NRR',
  winRrr: 'Win RRR',
  lossRrr: 'Loss RRR',
  mvp: 'MVP',
  anotherInnings: 'Another innings',
  finalizeResult: 'Finalize result',
  inningsChoice: 'The innings are over. Play another innings, or finalize the result.',
  inns: 'Inns',
  runs: 'R',
  balls: 'B',
  highScore: 'HS',
  average: 'Avg',
  strikeRate: 'SR',
  fours: '4s',
  sixes: '6s',
  ducks: 'Ducks',
  overs: 'O',
  wickets: 'W',
  economy: 'Econ',
  score: 'Score',
  watch: 'Watch',
  card: 'Card',
  open: 'Open',
  opening: 'Opening…',
  live: 'Live',
  batsman: 'Batsman',
  bowler: 'Bowler',
  notOut: 'not out',
  notOutStar: 'not out *',
  duck: 'duck',
  goldenDuck: 'gd',
  fallOfWickets: 'Fall of wickets',
  recentBalls: 'Recent balls',
  startInnings: 'Start innings',
  recordTossFirst: 'Record toss first',
  striker: 'Striker',
  nonStriker: 'Non-striker',
  strikerPick: 'Striker…',
  incoming: 'Incoming batsman…',
  pickFacing: 'Pick who faces the next ball',
  pickIncoming: 'Pick the incoming batsman',
  overComplete: 'Over complete — pick the next bowler',
  nextBowler: 'Next bowler…',
  changeBowler: 'Change bowler…',
  set: 'Set',
  undo: 'Undo',
  undoLast: 'Undo last ball',
  endInnings: 'End innings',
  declare: 'Declare',
  noResult: 'No result',
  abandon: 'Abandon',
  noResultConfirm: 'Mark as no result? Both teams get 1 point (league).',
  abandonConfirm: 'Abandon match? Counts as no result in standings.',
  wide: 'Wd',
  noBall: 'Nb',
  bye: 'Bye',
  legBye: 'Lb',
  wicket: 'Wkt',
  dismissal: 'Dismissal',
  whoOut: 'Who is out…',
  innings: 'Inn',
  superOver: 'Super over',
  startSuperOver: 'Start Super Over',
  yetToBat: 'Yet to bat',
  didNotBat: 'Did not bat',
  yetToBowl: 'Yet to bowl',
  didNotBowl: 'Did not bowl',
  noBattingYet: 'No batting yet',
  noBowlingYet: 'No bowling yet',
  copyLink: 'Copy link',
  saveImage: 'Save image',
  loadingCard: 'Loading card…',
  loadingSeries: 'Loading series…',
  loadingBoard: 'Loading scoreboard…',
  seriesMissing: 'Series not found',
  pointsEmpty: 'The table fills in when a match is finished. Win 2, tie or no result 1, loss 0.',
  battingEmpty: 'Runs, ducks, and strike rates show after a ball is bowled.',
  bowlingEmpty: 'Wickets show after a bowler delivers a ball.',
  backWatch: '← Scoreboard',
  scoreboardTab: 'Scoreboard',
  backEvents: '← Events',
  startPlaying: 'Start playing',
  starting: 'Starting…',
  completeToss: 'Complete toss first',
  shuffle: 'Shuffle',
  homeTeam: 'Home team',
  awayTeam: 'Away team',
  matchInProgress: 'Match in progress',
  setupSeries: 'Set both captains, tick anyone who should stay, then shuffle the rest.',
  setupFresh: 'Set both captains, tick anyone who should stay, then shuffle the rest. Start when the sides look right.',
  format: 'Format',
  oversPerInnings: 'Overs per innings (0 = unlimited)',
  ballsPerOver: 'Balls per over',
  maxOversBowler: 'Max overs per bowler',
  bowlersAtMax: 'Bowlers allowed at that max',
  strikeRotation: 'Strike rotation',
  autoRules: 'Auto (rules)',
  manual: 'Manual',
  strikeHelp: 'Auto swaps striker on odd runs and at end of over. Manual lets you swap yourself.',
  additionalPlayers: 'Additional players',
  additionalHint: 'Not playing. Bring one in if a player is injured or replaced. Wickets still follow the main side.',
  fixSub: 'Exchange a player',
  fixSubHint: 'Each player keeps their own score.',
  fixPlaying: 'Playing',
  fixAdditional: 'Additional',
  completeMatch: 'Complete match',
  finishBoard: 'Finish scoreboard',
  inningsCard: 'Innings card',
  fixSetup: 'Setup',
  fixHint: 'Fix a wrong name, batsman, bowler, or the over limits. Balls already bowled stay.',
  fixGeneral: 'General',
  fixTotalOvers: 'Total overs',
  fixCrease: 'Batsmen at the crease',
  fixStriker: 'Striker',
  fixNonStriker: 'Non-striker',
  fixNames: 'Player names',
  fixExchange: 'Replace a player',
  fixExchangeHint: 'The new player takes all of that score.',
  fixOnCard: 'On the card',
  fixReplaceWith: 'Replace with',
  fixBall: 'A ball already bowled',
  fixPickBall: 'Choose the ball',
  fixBatsman: 'Batsman',
  fixBowler: 'Bowler',
  fixBowlerScope: 'Bowler change',
  fixScopeBall: 'This ball only',
  fixScopeOver: 'This over',
  fixScopeInnings: 'Every ball by this bowler',
  fixInnings: 'Innings',
  fixSave: 'Save',
  fixNoBalls: 'No balls yet',
  fixUnlimited: '0 means no over limit',
  toss: 'Toss',
  recordToss: 'Record toss on this match',
  tossLater: 'You can record the toss later on the live scoreboard with a coin flip.',
  captainHint: 'C is the captain. A tick stays put. Shuffle mixes everyone else.',
  dragHint: 'Drag a name up, down, or across to the other team.',
  dragPlayer: 'Drag player',
  captain: 'Captain',
  staysOnShuffle: 'Stays on shuffle',
  tickToKeep: 'Tick to keep',
  exampleOvers: 'e.g. 8',
  heads: 'HEADS',
  tails: 'TAILS',
  chooseCaller: 'Choose who calls, then flip the coin',
  flipping: 'Flipping…',
  whoCalls: 'Who calls?',
  calls: 'calls',
  flipCoin: 'Flip coin',
  wonToss: 'won the toss!',
  chooseBatBowl: 'won the toss — choose bat or bowl',
  batFirst: 'Bat first',
  bowlFirst: 'Bowl first',
  electedBat: 'Elected to bat first',
  electedBowl: 'Elected to bowl first',
  called: 'called',
  saving: 'Saving…',
  confirmToss: 'Confirm toss',
  brackets: 'Brackets',
  football: 'Football',
  badminton: 'Badminton',
  cricket: 'Cricket',
  events: 'Events',
};

const BN: typeof EN = {
  watchLink: 'দেখার লিংক কপি',
  shareResult: 'ফল শেয়ার',
  scoreCard: 'স্কোরকার্ড',
  linkCopied: 'দেখার লিংক কপি হয়েছে',
  linkFailed: 'দেখার লিংক কপি হয়নি',
  cardCopied: 'কার্ডের লিংক কপি হয়েছে',
  cardFailed: 'লিংক কপি হয়নি',
  seriesCopied: 'সিরিজের লিংক কপি হয়েছে',
  seriesFailed: 'সিরিজের লিংক কপি হয়নি',
  watching: 'দেখছেন',
  resultCard: 'ফলের কার্ড',
  viewOnly: 'শুধু দেখা',
  copySeries: 'সিরিজের লিংক কপি',
  newMatch: 'নতুন ম্যাচ',
  backToSeries: 'সিরিজে ফিরুন',
  points: 'পয়েন্ট',
  matches: 'ম্যাচ',
  batting: 'ব্যাটিং',
  bowling: 'বোলিং',
  team: 'দল',
  player: 'খেলোয়াড়',
  played: 'খে',
  won: 'জ',
  lost: 'হা',
  tied: 'টা',
  pts: 'পয়ে',
  nrr: 'এনআরআর',
  winRrr: 'জয়ের আরআরআর',
  lossRrr: 'হারের আরআরআর',
  mvp: 'এমভিপি',
  anotherInnings: 'আরেক ইনিংস',
  finalizeResult: 'ফলাফল চূড়ান্ত',
  inningsChoice: 'ইনিংস শেষ। আরেক ইনিংস খেলুন, না হলে ফলাফল চূড়ান্ত করুন।',
  inns: 'ইনি',
  runs: 'রান',
  balls: 'বল',
  highScore: 'সেরা',
  average: 'গড়',
  strikeRate: 'স্ট্রা',
  fours: '৪',
  sixes: '৬',
  ducks: 'ডাক',
  overs: 'ওভার',
  wickets: 'উই',
  economy: 'ইকন',
  score: 'স্কোর',
  watch: 'দেখুন',
  card: 'কার্ড',
  open: 'খুলুন',
  opening: 'খুলছে…',
  live: 'লাইভ',
  batsman: 'ব্যাটসম্যান',
  bowler: 'বোলার',
  notOut: 'নট আউট',
  notOutStar: 'নট আউট *',
  duck: 'ডাক',
  goldenDuck: 'গ.ডাক',
  fallOfWickets: 'উইকেট পতন',
  recentBalls: 'সাম্প্রতিক বল',
  startInnings: 'ইনিংস শুরু',
  recordTossFirst: 'আগে টস দিন',
  striker: 'স্ট্রাইকার',
  nonStriker: 'নন-স্ট্রাইকার',
  strikerPick: 'স্ট্রাইকার…',
  incoming: 'নতুন ব্যাটসম্যান…',
  pickFacing: 'পরের বল কে খেলবে',
  pickIncoming: 'নতুন ব্যাটসম্যান বেছে নিন',
  overComplete: 'ওভার শেষ — পরের বোলার বেছে নিন',
  nextBowler: 'পরের বোলার…',
  changeBowler: 'বোলার বদলান…',
  set: 'সেট',
  undo: 'আগের বল',
  undoLast: 'শেষ বল বাতিল',
  endInnings: 'ইনিংস শেষ',
  declare: 'ডিক্লেয়ার',
  noResult: 'ফল নেই',
  abandon: 'বাতিল',
  noResultConfirm: 'ফল নেই ধরবেন? দুই দলই ১ পয়েন্ট পাবে।',
  abandonConfirm: 'ম্যাচ বাতিল করবেন? স্ট্যান্ডিংসে ফল নেই ধরা হবে।',
  wide: 'ওয়া',
  noBall: 'নো',
  bye: 'বাই',
  legBye: 'লেগ',
  wicket: 'উই',
  dismissal: 'আউট',
  whoOut: 'কে আউট…',
  innings: 'ইনিংস',
  superOver: 'সুপার ওভার',
  startSuperOver: 'সুপার ওভার শুরু',
  yetToBat: 'এখনো ব্যাটিং হয়নি',
  didNotBat: 'ব্যাটিং করেনি',
  yetToBowl: 'এখনো বোলিং হয়নি',
  didNotBowl: 'বোলিং করেনি',
  noBattingYet: 'এখনো ব্যাটিং নেই',
  noBowlingYet: 'এখনো বোলিং নেই',
  copyLink: 'লিংক কপি',
  saveImage: 'ছবি সেভ',
  loadingCard: 'কার্ড লোড হচ্ছে…',
  loadingSeries: 'সিরিজ লোড হচ্ছে…',
  loadingBoard: 'স্কোরবোর্ড লোড হচ্ছে…',
  seriesMissing: 'সিরিজ পাওয়া যায়নি',
  pointsEmpty: 'ম্যাচ শেষ হলে টেবিল ভরবে। জয় ২, টাই বা ফল নেই ১, হার ০।',
  battingEmpty: 'বল হলে রান, ডাক আর স্ট্রাইক রেট দেখা যাবে।',
  bowlingEmpty: 'বোলার বল করলে উইকেট দেখা যাবে।',
  backWatch: '← স্কোরবোর্ড',
  scoreboardTab: 'স্কোরবোর্ড',
  backEvents: '← ইভেন্ট',
  startPlaying: 'খেলা শুরু',
  starting: 'শুরু হচ্ছে…',
  completeToss: 'আগে টস শেষ করুন',
  shuffle: 'শাফল',
  homeTeam: 'হোম দল',
  awayTeam: 'অ্যাওয়ে দল',
  matchInProgress: 'ম্যাচ চলছে',
  setupSeries: 'দুই দলের অধিনায়ক দিন, যারা থাকবে তাদের টিক দিন, বাকিদের শাফল করুন।',
  setupFresh: 'দুই দলের অধিনায়ক দিন, যারা থাকবে তাদের টিক দিন, বাকিদের শাফল করুন। ঠিক মনে হলে খেলা শুরু করুন।',
  format: 'ফরম্যাট',
  oversPerInnings: 'ইনিংসে ওভার (০ = সীমাহীন)',
  ballsPerOver: 'ওভারে বল',
  maxOversBowler: 'বোলারপ্রতি সর্বোচ্চ ওভার',
  bowlersAtMax: 'সর্বোচ্চে যত বোলার',
  strikeRotation: 'স্ট্রাইক ঘোরানো',
  autoRules: 'অটো (নিয়ম)',
  manual: 'ম্যানুয়াল',
  strikeHelp: 'অটো বিজোড় রানে আর ওভার শেষে স্ট্রাইকার বদলায়। ম্যানুয়ালে আপনি নিজে বদলান।',
  additionalPlayers: 'অতিরিক্ত খেলোয়াড়',
  additionalHint: 'খেলছে না। কেউ আহত বা বদলালে একে আনুন। উইকেট মূল দলের হিসাবেই থাকবে।',
  fixSub: 'খেলোয়াড় বদল',
  fixSubHint: 'প্রত্যেকের নিজের রান নিজের কাছেই থাকবে।',
  fixPlaying: 'খেলছে',
  fixAdditional: 'অতিরিক্ত',
  completeMatch: 'ম্যাচ শেষ',
  finishBoard: 'স্কোরবোর্ড শেষ',
  inningsCard: 'ইনিংস কার্ড',
  fixSetup: 'সেটআপ',
  fixHint: 'ভুল নাম, ব্যাটসম্যান, বোলার বা ওভার সীমা ঠিক করুন। করা বল থেকে যায়।',
  fixGeneral: 'সাধারণ',
  fixTotalOvers: 'মোট ওভার',
  fixCrease: 'ক্রিজে ব্যাটসম্যান',
  fixStriker: 'স্ট্রাইকার',
  fixNonStriker: 'নন-স্ট্রাইকার',
  fixNames: 'খেলোয়াড়ের নাম',
  fixExchange: 'খেলোয়াড় প্রতিস্থাপন',
  fixExchangeHint: 'নতুন খেলোয়াড় পুরো রান নেবে।',
  fixOnCard: 'কার্ডে',
  fixReplaceWith: 'যার জায়গায়',
  fixBall: 'ইতিমধ্যে করা বল',
  fixPickBall: 'বল বেছে নিন',
  fixBatsman: 'ব্যাটসম্যান',
  fixBowler: 'বোলার',
  fixBowlerScope: 'বোলার বদল',
  fixScopeBall: 'শুধু এই বল',
  fixScopeOver: 'এই ওভার',
  fixScopeInnings: 'এই বোলারের সব বল',
  fixInnings: 'ইনিংস',
  fixSave: 'সেভ',
  fixNoBalls: 'এখনো বল হয়নি',
  fixUnlimited: '০ মানে ওভারের সীমা নেই',
  toss: 'টস',
  recordToss: 'এই ম্যাচে টস রাখুন',
  tossLater: 'টস পরে লাইভ স্কোরবোর্ডে কয়েন ছুড়ে রাখা যাবে।',
  captainHint: 'C অধিনায়ক। টিক থাকলে শাফল হবে না। শাফল বাকি সবাইকে মেশায়।',
  dragHint: 'নাম উপরে, নিচে, বা অন্য দলে টেনে নিন।',
  dragPlayer: 'খেলোয়াড় টানুন',
  captain: 'অধিনায়ক',
  staysOnShuffle: 'শাফলে থাকবে',
  tickToKeep: 'টিক দিলে থাকবে',
  exampleOvers: 'যেমন ৮',
  heads: 'হেড',
  tails: 'টেইল',
  chooseCaller: 'কে ডাকবে বেছে নিন, তারপর কয়েন ছুড়ুন',
  flipping: 'ছুড়ছে…',
  whoCalls: 'কে ডাকবে?',
  calls: 'ডাকছে',
  flipCoin: 'কয়েন ছুড়ুন',
  wonToss: 'টস জিতেছে!',
  chooseBatBowl: 'টস জিতেছে — ব্যাট না বল বেছে নিন',
  batFirst: 'আগে ব্যাট',
  bowlFirst: 'আগে বল',
  electedBat: 'আগে ব্যাট করতে চেয়েছে',
  electedBowl: 'আগে বল করতে চেয়েছে',
  called: 'ডেকেছিল',
  saving: 'সেভ হচ্ছে…',
  confirmToss: 'টস নিশ্চিত',
  brackets: 'ব্র্যাকেট',
  football: 'ফুটবল',
  badminton: 'ব্যাডমিন্টন',
  cricket: 'ক্রিকেট',
  events: 'ইভেন্ট',
};

export type CricketCopy = typeof EN;

export function useCricketCopy(): CricketCopy {
  const { locale } = useLocale();
  return locale === 'bn' ? BN : EN;
}

export function seriesCount(copy: CricketCopy, count: number) {
  if (copy === BN) return `${count}টি ম্যাচ এই সিরিজে।`;
  return `${count} match${count === 1 ? '' : 'es'} in this series.`;
}

export function playersInSquad(copy: CricketCopy, team: string) {
  return copy === BN ? `${team} — স্কোয়াডে খেলোয়াড়` : `${team} — players in squad`;
}

export function squadHeading(copy: CricketCopy, team: string, count: number) {
  return copy === BN ? `${team} স্কোয়াড (${count})` : `${team} squad (${count})`;
}

export function bowlerLimitText(copy: CricketCopy, maxOvers: string, bowlers: string, capped: string) {
  if (copy === BN) {
    return `প্রত্যেক বোলার সর্বোচ্চ ${maxOvers} ওভার। ${bowlers} জন বোলার সেই সীমায় পৌঁছাতে পারবে — বাকিরা ${capped} ওভারেই সীমাবদ্ধ।`;
  }
  return `Each bowler can bowl up to ${maxOvers} overs. Only ${bowlers} bowler(s) may reach that limit — others are capped at ${capped} overs.`;
}

const FORMAT_BN: Record<string, string> = {
  T20: 'টি২০',
  ODI: 'ওডিআই',
  TEST: 'টেস্ট',
  HUNDRED: 'দ্য হান্ড্রেড',
  CUSTOM: 'কাস্টম',
};

export function formatName(copy: CricketCopy, format: string, english: string) {
  if (copy !== BN) return english;
  return FORMAT_BN[format] ?? english;
}

export function captainAria(copy: CricketCopy, name: string, isCaptain: boolean) {
  const who = name || (copy === BN ? 'খেলোয়াড়' : 'player');
  if (copy === BN) return isCaptain ? `${who} অধিনায়ক` : `${who}কে অধিনায়ক করুন`;
  return isCaptain ? `${who} is captain` : `Make ${who} captain`;
}

export function lockAria(copy: CricketCopy, name: string, stays: boolean) {
  const who = name || (copy === BN ? 'খেলোয়াড়' : 'player');
  if (copy === BN) return stays ? `${who} শাফলে থাকবে` : `${who}কে টিক দিলে থাকবে`;
  return stays ? `${who} stays on shuffle` : `Tick ${who} to keep them`;
}

const END_REASON_EN: Record<string, string> = {
  ALL_OUT: 'All out',
  OVERS_COMPLETE: 'Overs complete',
  DECLARED: 'Declared',
  RAIN_DLS: 'Rain / DLS',
  MANUAL: 'Ended',
  FORFEIT: 'Forfeit',
  NO_RESULT: 'No result',
  ABANDONED: 'Abandoned',
};

const END_REASON_BN: Record<string, string> = {
  ALL_OUT: 'অল আউট',
  OVERS_COMPLETE: 'ওভার শেষ',
  DECLARED: 'ডিক্লেয়ার',
  RAIN_DLS: 'বৃষ্টি / ডিএলএস',
  MANUAL: 'শেষ',
  FORFEIT: 'ফরফিট',
  NO_RESULT: 'ফল নেই',
  ABANDONED: 'বাতিল',
};

const WICKET_EN: Record<string, string> = {
  BOWLED: 'Bowled',
  CAUGHT: 'Caught',
  LBW: 'LBW',
  RUN_OUT: 'Run out',
  STUMPED: 'Stumped',
  HIT_WICKET: 'Hit wicket',
  RETIRED: 'Retired',
  RETIRED_HURT: 'Retired hurt',
  OBSTRUCTING: 'Obstructing the field',
  TIMED_OUT: 'Timed out',
  OTHER: 'Other',
};

const WICKET_BN: Record<string, string> = {
  BOWLED: 'বোল্ড',
  CAUGHT: 'কট',
  LBW: 'এলবিডব্লিউ',
  RUN_OUT: 'রান আউট',
  STUMPED: 'স্টাম্পড',
  HIT_WICKET: 'হিট উইকেট',
  RETIRED: 'রিটায়ার্ড',
  RETIRED_HURT: 'রিটায়ার্ড হার্ট',
  OBSTRUCTING: 'ফিল্ডে বাধা',
  TIMED_OUT: 'টাইমড আউট',
  OTHER: 'অন্যান্য',
};

export function wicketLabel(copy: CricketCopy, type: string) {
  const table = copy === BN ? WICKET_BN : WICKET_EN;
  return table[type] ?? type.replaceAll('_', ' ');
}

export function localizeDismissal(copy: CricketCopy, text: string | null | undefined) {
  if (!text || copy !== BN) return text ?? '';
  let match = text.match(/^c & b (.+)$/);
  if (match) return `কট ও বো ${match[1]}`;
  match = text.match(/^c (.+) b (.+)$/);
  if (match) return `কট ${match[1]} বো ${match[2]}`;
  match = text.match(/^st (.+) b (.+)$/);
  if (match) return `স্টাম্পড ${match[1]} বো ${match[2]}`;
  match = text.match(/^st b (.+)$/);
  if (match) return `স্টাম্পড বো ${match[1]}`;
  match = text.match(/^lbw b (.+)$/);
  if (match) return `এলবিডব্লিউ বো ${match[1]}`;
  match = text.match(/^hit wicket b (.+)$/);
  if (match) return `হিট উইকেট বো ${match[1]}`;
  match = text.match(/^b (.+)$/);
  if (match) return `বো ${match[1]}`;
  match = text.match(/^run out \((.+)\)$/);
  if (match) return `রান আউট (${match[1]})`;
  if (text === 'run out') return 'রান আউট';
  if (text === 'retired out') return 'রিটায়ার্ড আউট';
  if (text === 'retired hurt') return 'রিটায়ার্ড হার্ট';
  if (text === 'obstructing the field') return 'ফিল্ডে বাধা';
  if (text === 'timed out') return 'টাইমড আউট';
  return text;
}

export function endReasonLabel(copy: CricketCopy, reason: string | null | undefined) {
  if (!reason || reason === 'IN_PROGRESS') return '';
  const table = copy === BN ? END_REASON_BN : END_REASON_EN;
  return table[reason] ?? reason.replaceAll('_', ' ');
}

export function localizeCricketResult(copy: CricketCopy, result: string | null | undefined) {
  if (!result) return '';
  if (copy !== BN) return result;
  let match = result.match(/^(.+) won by (\d+) runs?$/);
  if (match) return `${match[1]} ${match[2]} রানে জয়ী`;
  match = result.match(/^(.+) won by (\d+) wickets?$/);
  if (match) return `${match[1]} ${match[2]} উইকেটে জয়ী`;
  match = result.match(/^(.+) won Super Over \((.+) vs (.+)\)$/);
  if (match) return `${match[1]} সুপার ওভার জিতেছে (${match[2]}–${match[3]})`;
  if (result.startsWith('Super Over tied')) return 'সুপার ওভার টাই — বাউন্ডারি বা বোল-আউটে ঠিক হবে';
  if (result === 'Super Over in progress') return 'সুপার ওভার চলছে';
  if (result === 'Match drawn') return 'ম্যাচ ড্র';
  if (result.startsWith('Match tied')) return 'ম্যাচ টাই — সুপার ওভার লাগবে';
  match = result.match(/^(.+) need (\d+) runs? \(RRR (.+)\)$/);
  if (match) return `${match[1]}-এর দরকার ${match[2]} রান (আরআরআর ${match[3]})`;
  return result;
}
