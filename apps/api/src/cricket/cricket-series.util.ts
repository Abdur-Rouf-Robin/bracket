import { computeNetRunRate, type CricketScoreboard } from '@bracket/shared';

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

function teamKey(name: string) {
  return name.trim().toLowerCase();
}

function playerKey(team: string, name: string) {
  return `${teamKey(team)}|${name.trim().toLowerCase()}`;
}

function sideInnings(board: CricketScoreboard, side: 'home' | 'away') {
  return board.innings.filter(
    (inn) =>
      !inn.isSuperOver &&
      inn.battingTeamId === side &&
      inn.status !== 'NOT_STARTED',
  );
}

function scoreText(board: CricketScoreboard, side: 'home' | 'away') {
  const inns = sideInnings(board, side);
  if (inns.length === 0) return null;
  return inns.map((inn) => `${inn.runs}/${inn.wickets} (${inn.oversDisplay})`).join(' & ');
}

function countsForTable(board: CricketScoreboard) {
  const { homePoints, awayPoints, result } = board.matchSummary;
  if (homePoints == null || awayPoints == null) return false;
  if (result && /need \d+ run|in progress/i.test(result)) return false;
  return true;
}

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

function matchRates(board: CricketScoreboard) {
  if (!countsForTable(board)) return null;
  const regular = board.innings
    .filter((inn) => !inn.isSuperOver && inn.status === 'COMPLETED')
    .sort((a, b) => a.inningsNumber - b.inningsNumber);
  if (regular.length < 2) return null;
  const chase =
    [...regular].reverse().find((inn) => inn.targetRuns != null) ?? regular[regular.length - 1];
  const ballsPerOver = Math.max(1, board.ballsPerOver || 6);
  const oversFor = (teamId: string) =>
    regular
      .filter((inn) => inn.battingTeamId === teamId)
      .reduce((sum, inn) => sum + inn.legalBalls, 0) / ballsPerOver;
  const runsFor = (teamId: string) =>
    regular.filter((inn) => inn.battingTeamId === teamId).reduce((sum, inn) => sum + inn.runs, 0);
  const chaseRuns = runsFor(chase.battingTeamId);
  const defendRuns = runsFor(chase.bowlingTeamId);
  if (chaseRuns === defendRuns) return null;
  const chaseOvers = oversFor(chase.battingTeamId);
  const defendOvers = oversFor(chase.bowlingTeamId);
  const allot = chase.revisedMaxOvers ?? (board.maxOvers > 0 ? board.maxOvers : chaseOvers);
  const chaseRrr =
    chase.targetRuns != null && allot > 0
      ? round2(chase.targetRuns / allot)
      : chaseOvers > 0
        ? round2(chaseRuns / chaseOvers)
        : null;
  const defendRrr = defendOvers > 0 ? round2(defendRuns / defendOvers) : null;
  const chaseWon = chaseRuns > defendRuns;
  return chaseWon
    ? {
        winnerName: chase.battingTeamName,
        winnerRrr: chaseRrr,
        loserName: chase.bowlingTeamName,
        loserRrr: defendRrr,
      }
    : {
        winnerName: chase.bowlingTeamName,
        winnerRrr: defendRrr,
        loserName: chase.battingTeamName,
        loserRrr: chaseRrr,
      };
}

export function seriesMvp(boards: CricketScoreboard[]): SeriesMvp | null {
  const totals = new Map<string, SeriesMvp>();
  for (const board of boards) {
    for (const inn of board.innings) {
      if (inn.isSuperOver || inn.status === 'NOT_STARTED') continue;
      for (const batter of inn.batting) {
        const key = playerKey(inn.battingTeamName, batter.playerName);
        const row = totals.get(key) ?? {
          playerName: batter.playerName,
          team: inn.battingTeamName,
          points: 0,
        };
        row.points += batter.points;
        totals.set(key, row);
      }
      for (const bowler of inn.bowling) {
        const key = playerKey(inn.bowlingTeamName, bowler.playerName);
        const row = totals.get(key) ?? {
          playerName: bowler.playerName,
          team: inn.bowlingTeamName,
          points: 0,
        };
        row.points += bowler.points;
        totals.set(key, row);
      }
    }
  }
  let best: SeriesMvp | null = null;
  for (const row of totals.values()) {
    if (row.points <= 0) continue;
    if (!best || row.points > best.points) best = row;
  }
  return best;
}

function formatOvers(legalBalls: number, ballsPerOver: number) {
  const size = Math.max(1, ballsPerOver);
  const overs = Math.floor(legalBalls / size);
  const rem = legalBalls % size;
  return rem === 0 ? String(overs) : `${overs}.${rem}`;
}

export function summarizeSeries(
  items: Array<{ slug: string; createdAt: Date; board: CricketScoreboard }>,
) {
  const matches: SeriesMatchRow[] = items.map((item) => {
    const rates = matchRates(item.board);
    return {
      slug: item.slug,
      title: item.board.title,
      createdAt: item.createdAt.toISOString(),
      homeTeamName: item.board.homeTeamName,
      awayTeamName: item.board.awayTeamName,
      homeScore: scoreText(item.board, 'home'),
      awayScore: scoreText(item.board, 'away'),
      result: item.board.matchSummary.result,
      live: item.board.innings.some((inn) => inn.status === 'IN_PROGRESS'),
      winnerRrr: rates?.winnerRrr ?? null,
      loserRrr: rates?.loserRrr ?? null,
    };
  });

  type TeamAcc = SeriesTeamRow & {
    runsFor: number;
    oversFor: number;
    runsAgainst: number;
    oversAgainst: number;
    winRrrSum: number;
    winRrrCount: number;
    lossRrrSum: number;
    lossRrrCount: number;
  };
  const teams = new Map<string, TeamAcc>();
  const ensureTeam = (name: string) => {
    const key = teamKey(name);
    const existing = teams.get(key);
    if (existing) return existing;
    const row: TeamAcc = {
      team: name.trim(),
      played: 0,
      won: 0,
      lost: 0,
      tied: 0,
      points: 0,
      nrr: null,
      winRrr: null,
      lossRrr: null,
      runsFor: 0,
      oversFor: 0,
      runsAgainst: 0,
      oversAgainst: 0,
      winRrrSum: 0,
      winRrrCount: 0,
      lossRrrSum: 0,
      lossRrrCount: 0,
    };
    teams.set(key, row);
    return row;
  };

  const batters = new Map<string, SeriesBattingRow>();
  const bowlers = new Map<
    string,
    Omit<SeriesBowlingRow, 'overs' | 'economy'> & { oversBowled: number }
  >();

  for (const item of items) {
    const board = item.board;
    if (countsForTable(board)) {
      const homeName = board.homeTeamName?.trim();
      const awayName = board.awayTeamName?.trim();
      const homePoints = board.matchSummary.homePoints ?? 0;
      const awayPoints = board.matchSummary.awayPoints ?? 0;
      if (homeName && awayName) {
        const home = ensureTeam(homeName);
        const away = ensureTeam(awayName);
        home.played += 1;
        away.played += 1;
        home.points += homePoints;
        away.points += awayPoints;
        if (homePoints > awayPoints) {
          home.won += 1;
          away.lost += 1;
        } else if (awayPoints > homePoints) {
          away.won += 1;
          home.lost += 1;
        } else {
          home.tied += 1;
          away.tied += 1;
        }
        const rates = matchRates(board);
        const addRate = (name: string, kind: 'win' | 'loss', value: number | null) => {
          if (value == null || !name.trim()) return;
          const row = ensureTeam(name);
          if (kind === 'win') {
            row.winRrrSum += value;
            row.winRrrCount += 1;
          } else {
            row.lossRrrSum += value;
            row.lossRrrCount += 1;
          }
        };
        if (rates) {
          addRate(rates.winnerName, 'win', rates.winnerRrr);
          addRate(rates.loserName, 'loss', rates.loserRrr);
        }
      }
    }

    const completedSides = new Set(
      board.innings
        .filter((inn) => !inn.isSuperOver && inn.status === 'COMPLETED')
        .map((inn) => inn.battingTeamId),
    );
    const bothBatted = completedSides.has('home') && completedSides.has('away');

    for (const inn of board.innings) {
      if (inn.isSuperOver || inn.status === 'NOT_STARTED') continue;
      const ballsPerOver = Math.max(1, board.ballsPerOver || 6);
      const overs = inn.legalBalls / ballsPerOver;
      if (countsForTable(board) && bothBatted && inn.status === 'COMPLETED') {
        const batting = inn.battingTeamName?.trim();
        const bowling = inn.bowlingTeamName?.trim();
        if (batting) {
          const row = ensureTeam(batting);
          row.runsFor += inn.runs;
          row.oversFor += overs;
        }
        if (bowling) {
          const row = ensureTeam(bowling);
          row.runsAgainst += inn.runs;
          row.oversAgainst += overs;
        }
      }

      for (const batter of inn.batting) {
        const faced = batter.balls > 0 || batter.runs > 0 || batter.isOut;
        if (!faced) continue;
        const key = playerKey(inn.battingTeamName, batter.playerName);
        const row = batters.get(key) ?? {
          playerName: batter.playerName,
          team: inn.battingTeamName,
          inns: 0,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          outs: 0,
          ducks: 0,
          highScore: 0,
          highScoreNotOut: false,
          average: null,
          strikeRate: 0,
        };
        row.inns += 1;
        row.runs += batter.runs;
        row.balls += batter.balls;
        row.fours += batter.fours;
        row.sixes += batter.sixes;
        if (batter.isOut) row.outs += 1;
        if (batter.isDuck) row.ducks += 1;
        if (
          batter.runs > row.highScore ||
          (batter.runs === row.highScore && !batter.isOut && !row.highScoreNotOut)
        ) {
          row.highScore = batter.runs;
          row.highScoreNotOut = !batter.isOut;
        }
        batters.set(key, row);
      }

      for (const bowler of inn.bowling) {
        if (bowler.legalBalls <= 0 && bowler.wickets <= 0) continue;
        const key = playerKey(inn.bowlingTeamName, bowler.playerName);
        const row = bowlers.get(key) ?? {
          playerName: bowler.playerName,
          team: inn.bowlingTeamName,
          legalBalls: 0,
          ballsPerOver,
          mixedBalls: false,
          runs: 0,
          wickets: 0,
          oversBowled: 0,
        };
        if (row.ballsPerOver !== ballsPerOver) row.mixedBalls = true;
        row.legalBalls += bowler.legalBalls;
        row.runs += bowler.runs;
        row.wickets += bowler.wickets;
        row.oversBowled += bowler.legalBalls / ballsPerOver;
        bowlers.set(key, row);
      }
    }
  }

  const table: SeriesTeamRow[] = [...teams.values()]
    .map((row) => ({
      team: row.team,
      played: row.played,
      won: row.won,
      lost: row.lost,
      tied: row.tied,
      points: row.points,
      nrr:
        row.oversFor > 0 && row.oversAgainst > 0
          ? computeNetRunRate(row.runsFor, row.oversFor, row.runsAgainst, row.oversAgainst)
          : null,
      winRrr: row.winRrrCount > 0 ? round2(row.winRrrSum / row.winRrrCount) : null,
      lossRrr: row.lossRrrCount > 0 ? round2(row.lossRrrSum / row.lossRrrCount) : null,
    }))
    .sort(
      (a, b) =>
        b.points - a.points ||
        (b.nrr ?? -999) - (a.nrr ?? -999) ||
        a.team.localeCompare(b.team),
    );

  const batting: SeriesBattingRow[] = [...batters.values()]
    .map((row) => ({
      ...row,
      average: row.outs > 0 ? Math.round((row.runs / row.outs) * 100) / 100 : null,
      strikeRate: row.balls > 0 ? Math.round((row.runs / row.balls) * 10000) / 100 : 0,
    }))
    .sort((a, b) => b.runs - a.runs || b.highScore - a.highScore || a.playerName.localeCompare(b.playerName));

  const bowling: SeriesBowlingRow[] = [...bowlers.values()]
    .map((row) => ({
      playerName: row.playerName,
      team: row.team,
      legalBalls: row.legalBalls,
      ballsPerOver: row.ballsPerOver,
      mixedBalls: row.mixedBalls,
      overs: row.mixedBalls
        ? `${row.legalBalls}b`
        : formatOvers(row.legalBalls, row.ballsPerOver),
      runs: row.runs,
      wickets: row.wickets,
      economy: row.oversBowled > 0 ? Math.round((row.runs / row.oversBowled) * 100) / 100 : 0,
    }))
    .sort((a, b) => b.wickets - a.wickets || a.economy - b.economy || a.playerName.localeCompare(b.playerName));

  return {
    matches,
    table,
    batting,
    bowling,
    mvp: seriesMvp(items.map((item) => item.board)),
  };
}
