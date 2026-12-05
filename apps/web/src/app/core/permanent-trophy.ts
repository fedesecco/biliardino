import type { MonthlyChampion } from './models';
import { italianMonthLabel } from './rome-calendar/rome-calendar';

export interface PodiumAward {
  player_id: string;
  position: number;
}

export type PermanentTrophy = { key: string; title: string } & (
  | ({ kind: 'monthly' } & MonthlyChampion)
  | ({ kind: 'podium' } & PodiumAward)
);

export const ANNUAL_TROPHY_YEAR = 2026;

export function annualTrophyImage(position: number, dimension: 256 | 1024): string {
  return `/trophies/podium-${ANNUAL_TROPHY_YEAR}-${position}-${dimension}.webp`;
}

export function isRetroactiveMonthlyTrophy(monthStart: string): boolean {
  return monthStart < '2026-08-01';
}

export function monthlyTrophyTitle(monthStart: string): string {
  const month = italianMonthLabel(monthStart);
  return isRetroactiveMonthlyTrophy(monthStart)
    ? `Miglior giocatore di ${month}`
    : `Trofeo mensile · ${month.charAt(0).toUpperCase()}${month.slice(1)}`;
}

export function permanentTrophies(
  monthly: readonly MonthlyChampion[],
  podium: readonly PodiumAward[],
): PermanentTrophy[] {
  const trophies = monthly.map((award): PermanentTrophy => ({
    ...award,
    kind: 'monthly',
    key: `${award.month_start}-${award.player_id}`,
    title: monthlyTrophyTitle(award.month_start),
  }));
  if (podium.length) {
    // The 2026 podium closed after December and before the January award.
    const decemberOrEarlier = monthly.findIndex(({ month_start }) => month_start < '2027-01-01');
    trophies.splice(
      decemberOrEarlier === -1 ? trophies.length : decemberOrEarlier,
      0,
      ...podium.map((award): PermanentTrophy => ({
        ...award,
        kind: 'podium',
        key: `${ANNUAL_TROPHY_YEAR}-podium-${award.player_id}`,
        title: `Trofeo annuale ${ANNUAL_TROPHY_YEAR} · ${award.position}° posto`,
      })),
    );
  }
  return trophies;
}
