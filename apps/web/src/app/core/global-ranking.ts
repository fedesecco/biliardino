import type { PlayerStatistic } from './models';

const MINIMUM_GAMES_FOR_RANKING = 10;

interface GlobalRankingRow {
  stat: PlayerStatistic;
  rank: number | null;
  gamesToRank: number | null;
}

export function globalRankingRows(
  statistics: readonly PlayerStatistic[],
): GlobalRankingRow[] {
  const rows = statistics.map<GlobalRankingRow>((stat) => ({
    stat,
    rank: null,
    gamesToRank:
      stat.games < MINIMUM_GAMES_FOR_RANKING
        ? MINIMUM_GAMES_FOR_RANKING - stat.games
        : null,
  }));
  rows.sort(
    ({ stat: first }, { stat: second }) =>
      second.current_elo - first.current_elo ||
      (first.id < second.id ? -1 : first.id > second.id ? 1 : 0),
  );

  let qualified = 0;
  let rank = 0;
  let previousElo: number | undefined;
  for (const row of rows) {
    if (row.gamesToRank !== null) continue;
    qualified++;
    if (row.stat.current_elo !== previousElo) {
      previousElo = row.stat.current_elo;
      rank = qualified;
    }
    row.rank = rank;
  }
  return rows;
}
