export type SeriesSquadPlayer = {
  id: string;
  name: string;
  captain?: boolean;
  locked?: boolean;
};

export type SeriesSquad = {
  homeTeamName: string | null;
  awayTeamName: string | null;
  homePlayers: SeriesSquadPlayer[];
  awayPlayers: SeriesSquadPlayer[];
  format: 'T20' | 'ODI' | 'TEST' | 'HUNDRED' | 'CUSTOM' | null;
  maxOvers: number;
  ballsPerOver: number;
  maxOversPerBowler: number;
  maxBowlersAtLimit: number;
  strikeRotationMode: 'AUTO' | 'MANUAL';
};

export type SeriesMatchRow = {
  slug: string;
  title: string | null;
  createdAt: string;
  homeTeamName: string | null;
  awayTeamName: string | null;
  homeScore: string | null;
  awayScore: string | null;
  result: string | null;
  live: boolean;
  winnerRrr: number | null;
  loserRrr: number | null;
};

export type SeriesTeamRow = {
  team: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  points: number;
  nrr: number | null;
  winRrr: number | null;
  lossRrr: number | null;
};

export type SeriesMvp = {
  playerName: string;
  team: string;
  points: number;
};

export type SeriesBattingRow = {
  playerName: string;
  team: string;
  inns: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  outs: number;
  ducks: number;
  highScore: number;
  highScoreNotOut: boolean;
  average: number | null;
  strikeRate: number;
};

export type SeriesBowlingRow = {
  playerName: string;
  team: string;
  legalBalls: number;
  ballsPerOver: number;
  mixedBalls: boolean;
  overs: string;
  runs: number;
  wickets: number;
  economy: number;
};
