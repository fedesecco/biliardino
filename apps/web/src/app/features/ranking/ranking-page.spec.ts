import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppStore } from '../../core/app-store.service';
import { AVATAR_SETS } from '../../core/avatar-assets/avatar-assets';
import { globalRankingRows } from '../../core/global-ranking';
import type { PlayerStatistic } from '../../core/models';
import { RankingPage } from './ranking-page';

const statistic: PlayerStatistic = {
  id: 'leader-id',
  name: 'Mario Rossi',
  avatar_color: '#a8e6cf',
  type: 'male',
  current_elo: 1120,
  current_win_streak: 0,
  games: 12,
  wins: 8,
  losses: 4,
  goals_for: 60,
  goals_against: 42,
  goal_diff: 18,
  win_rate: 66.7,
};

const statistics: PlayerStatistic[] = [
  { ...statistic, id: 'tied-id', name: 'Bruno Neri', games: 10 },
  statistic,
  {
    ...statistic,
    id: 'newcomer-id',
    name: 'Luigi Bianchi',
    current_elo: 1100,
    games: 9,
  },
  {
    ...statistic,
    id: 'qualified-id',
    name: 'Anna Verdi',
    current_elo: 1080,
    games: 10,
  },
];

const globalMedalFor = vi.fn((playerId: string) => {
  if (playerId === 'leader-id' || playerId === 'tied-id') {
    return 'gold';
  }
  if (playerId === 'qualified-id') {
    return 'bronze';
  }
  return null;
});

describe('RankingPage', () => {
  it('RANK-002, RANK-003: shares positions and medals without counting unqualified players', async () => {
    await TestBed.configureTestingModule({
      imports: [RankingPage],
      providers: [
        provideRouter([]),
        {
          provide: AppStore,
          useValue: {
            error: signal<string | null>(null),
            loading: signal(false),
            globalRanking: signal(globalRankingRows(statistics)),
            badgesFor: vi.fn().mockReturnValue([]),
            globalMedalFor,
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(RankingPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const rows = element.querySelectorAll('.ranking-row');

    expect(
      [...rows].map((row) =>
        row.querySelector('.player-name strong')?.textContent?.trim(),
      ),
    ).toEqual(['Mario Rossi', 'Bruno Neri', 'Luigi Bianchi', 'Anna Verdi']);
    expect([...rows].map((row) => row.querySelector('.rank')?.textContent?.trim()))
      .toEqual(['1', '1', '—', '3']);
    expect(rows[2].classList).toContain('unranked');
    expect(
      rows[2].querySelector('.classification-progress')?.textContent,
    ).toMatch(/Manca\s+1\s+partita/);
    expect(
      rows[0].querySelector('app-player-avatar')?.classList,
    ).toContain('avatar-medal-gold');
    expect(
      rows[1].querySelector('app-player-avatar')?.classList,
    ).toContain('avatar-medal-gold');
    expect(
      rows[3].querySelector('app-player-avatar')?.classList,
    ).toContain('avatar-medal-bronze');
    expect(
      rows[0]
        .querySelector<HTMLImageElement>('.avatar-layer-head')
        ?.getAttribute('src'),
    ).toBe(AVATAR_SETS.male.head.gold.imageUrl);
    expect(
      rows[3]
        .querySelector<HTMLImageElement>('.avatar-layer-head')
        ?.getAttribute('src'),
    ).toBe(AVATAR_SETS.male.head.bronze.imageUrl);
    expect(
      rows[0].querySelector('.player-name strong')?.classList,
    ).toContain('medal-name-gold');
    expect(
      rows[1].querySelector('.player-name strong')?.classList,
    ).toContain('medal-name-gold');
    expect(
      rows[3].querySelector('.player-name strong')?.classList,
    ).toContain('medal-name-bronze');
  });

  it('links every ranking row to the player detail', async () => {
    await TestBed.configureTestingModule({
      imports: [RankingPage],
      providers: [
        provideRouter([]),
        {
          provide: AppStore,
          useValue: {
            error: signal<string | null>(null),
            loading: signal(false),
            globalRanking: signal(globalRankingRows([statistic])),
            badgesFor: vi.fn().mockReturnValue([]),
            globalMedalFor,
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(RankingPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const playerLink = element.querySelector(
      '.ranking-row',
    ) as HTMLAnchorElement;

    expect(playerLink.textContent).toContain(statistic.name);
    expect(playerLink.getAttribute('href')).toBe('/giocatore/leader-id');
    expect(element.querySelector('.monthly-cup')).toBeNull();
  });
});
