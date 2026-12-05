import { registerLocaleData } from '@angular/common';
import localeIt from '@angular/common/locales/it';
import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AppStore } from '../../core/app-store.service';
import { globalRankingRows } from '../../core/global-ranking';
import type { MonthlyEloRanking, PlayerStatistic } from '../../core/models';
import type { PermanentTrophy } from '../../core/permanent-trophy';
import { AnalyticsPage } from './analytics-page';

registerLocaleData(localeIt);

const monthlyRankingsSignal = signal<MonthlyEloRanking[]>([]);
const statisticsSignal = signal<PlayerStatistic[]>([]);
const awardsSignal = signal<PermanentTrophy[]>([]);

describe('AnalyticsPage', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-22T00:00:00Z'));
    monthlyRankingsSignal.set(monthlyRankings);
    statisticsSignal.set(statistics);
    awardsSignal.set([]);
    await TestBed.configureTestingModule({
      imports: [AnalyticsPage],
      providers: [
        provideRouter([]),
        {
          provide: AppStore,
          useValue: {
            error: signal<string | null>(null),
            loading: signal(false),
            statistics: statisticsSignal,
            globalRanking: computed(() => globalRankingRows(statisticsSignal())),
            monthlyRankings: monthlyRankingsSignal,
            permanentTrophies: awardsSignal,
            badgesFor: vi.fn().mockReturnValue([]),
            globalMedalFor: vi.fn().mockReturnValue(null),
          },
        },
      ],
    }).compileComponents();
  });

  afterEach(() => vi.useRealTimers());

  it('shows both ranking cards collapsed initially', () => {
    const fixture = TestBed.createComponent(AnalyticsPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h1')).toBeNull();
    expect(element.querySelectorAll('.awards-grid > *')).toHaveLength(2);
    expect(element.querySelector('.global-card .award-trigger')?.getAttribute('aria-expanded')).toBe('false');
    expect(element.querySelector('.monthly-award .award-trigger')?.getAttribute('aria-expanded')).toBe('false');
    expect(element.querySelector('#global-ranking')?.closest('.ranking-collapse')?.getAttribute('aria-hidden')).toBe('true');
    expect(element.querySelector('#monthly-ranking')?.closest('.ranking-collapse')?.getAttribute('aria-hidden')).toBe('true');
  });

  it.each([
    ['2026-07-14T10:00:00Z', 'Miglior giocatore di luglio 2026', true],
    ['2026-12-29T10:00:00Z', 'Trofeo mensile · Dicembre 2026', true],
    ['2027-01-01T10:00:00Z', 'Trofeo mensile · Gennaio 2027', false],
    ['2027-12-29T10:00:00Z', 'Trofeo mensile · Dicembre 2027', false],
    ['2028-02-20T10:00:00Z', 'Trofeo mensile · Febbraio 2028', false],
  ] as const)('RANK-004: shows only shortcuts for the available trophies at %s', (instant, monthlyTrophy, hasAnnual) => {
    vi.setSystemTime(new Date(instant));
    const fixture = TestBed.createComponent(AnalyticsPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(!!element.querySelector('.global-card .trophy-shortcut')).toBe(hasAnnual);
    expect(element.querySelector('.monthly-award .trophy-shortcut')?.getAttribute('aria-label'))
      .toBe(`Apri ${monthlyTrophy}`);
    expect(element.querySelector('.awards-grid app-trophy-artwork, .awards-grid img[src*="/trophies/"]')).toBeNull();
  });

  it('RANK-004: removes the previous annual set at Rome midnight without a reload', () => {
    vi.useRealTimers();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-31T22:59:59Z'));
    const fixture = TestBed.createComponent(AnalyticsPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.global-card .trophy-shortcut')).not.toBeNull();

    vi.advanceTimersByTime(1000);
    fixture.detectChanges();

    expect(element.querySelector('.global-card .trophy-shortcut')).toBeNull();
    expect(element.querySelector('.monthly-award .trophy-shortcut')?.getAttribute('aria-label'))
      .toBe('Apri Trofeo mensile · Gennaio 2027');
  });

  it('previews the first three monthly standings rather than the global ELO order', () => {
    TestBed.inject(AppStore).statistics.set([
      statistic('player-four', 'Paolo Neri', '#7b61ff', 1800),
      statistic('player-three', 'Anna Verdi', '#d98d1d', 1500),
      ...statistics,
    ]);
    monthlyRankingsSignal.set([
      { month_start: '2026-08-01', player_id: 'player-two', elo_gained: -24, rank: 3 },
      { month_start: '2026-08-01', player_id: 'player-four', elo_gained: -30, rank: 4 },
      { month_start: '2026-08-01', player_id: 'player-one', elo_gained: 24, rank: 1 },
      { month_start: '2026-08-01', player_id: 'player-three', elo_gained: 12.4, rank: 2 },
      { month_start: '2026-07-01', player_id: 'player-one', elo_gained: 99, rank: 1 },
    ]);
    const fixture = TestBed.createComponent(AnalyticsPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const rows = [...element.querySelectorAll('.monthly-award .ranking-preview-row')];
    expect(rows.map((row) => [
      row.querySelector('.ranking-preview-rank')?.textContent?.trim(),
      row.querySelector('strong')?.textContent?.trim(),
      row.querySelector('b')?.textContent?.trim(),
    ])).toEqual([
      ['1', 'Mario Rossi', '+24'],
      ['2', 'Anna Verdi', '+12'],
      ['3', 'Luigi Bianchi', '-24'],
    ]);
  });

  it('RANK-004: previews only three qualified players with their official ranks', () => {
    const [mario, luigi] = statistics;
    statisticsSignal.set([
      { ...luigi, id: 'd', name: 'Daniele' },
      { ...mario, id: 'b', name: 'Bruno' },
      { ...mario, id: 'rookie', name: 'Esordiente', current_elo: 1500, games: 9 },
      { ...luigi, id: 'c', name: 'Carlo' },
      { ...mario, id: 'a', name: 'Andrea' },
    ]);
    const fixture = TestBed.createComponent(AnalyticsPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const rows = [...element.querySelectorAll('.global-card .ranking-preview-row')];

    expect(rows.map((row) => [
      row.querySelector('.ranking-preview-rank')?.textContent?.trim(),
      row.querySelector('strong')?.textContent?.trim(),
    ])).toEqual([
      ['1', 'Andrea'],
      ['1', 'Bruno'],
      ['3', 'Carlo'],
    ]);
  });

  it('RANK-006: starts filtered at ten games without expanding either card and resets on re-entry', () => {
    const [mario, luigi] = statistics;
    statisticsSignal.set([{ ...mario, games: 9 }, { ...luigi, games: 10 }]);
    const fixture = TestBed.createComponent(AnalyticsPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const filter = element.querySelector<HTMLButtonElement>('.global-ranking-filter');
    const global = element.querySelector<HTMLButtonElement>('.global-card .award-trigger');
    const monthly = element.querySelector<HTMLButtonElement>('.monthly-award .award-trigger');
    const completeRows = () => [...element.querySelectorAll('#global-ranking .ranking-row')]
      .map((row) => row.getAttribute('href'));
    const monthlyPreview = element.querySelector('.monthly-award .ranking-preview')?.textContent;
    const globalPreview = element.querySelector('.global-card .ranking-preview')?.textContent;

    expect(filter?.getAttribute('aria-pressed')).toBe('true');
    expect(completeRows()).toEqual(['/giocatore/player-two']);
    filter?.click();
    fixture.detectChanges();
    expect(filter?.getAttribute('aria-pressed')).toBe('false');
    expect(global?.getAttribute('aria-expanded')).toBe('false');
    expect(monthly?.getAttribute('aria-expanded')).toBe('false');
    expect(completeRows()).toEqual(['/giocatore/player-one', '/giocatore/player-two']);
    expect(element.querySelector('.monthly-award .ranking-preview')?.textContent).toBe(monthlyPreview);
    expect(element.querySelector('.global-card .ranking-preview')?.textContent).toBe(globalPreview);

    statisticsSignal.set([{ ...mario, games: 9 }, { ...luigi, games: 9 }]);
    fixture.detectChanges();
    expect(completeRows()).toEqual(['/giocatore/player-one', '/giocatore/player-two']);
    filter?.click();
    fixture.detectChanges();
    expect(filter?.getAttribute('aria-pressed')).toBe('true');
    expect(completeRows()).toEqual([]);
    expect(element.querySelector('#global-ranking .empty-state')?.textContent)
      .toContain('Nessun giocatore');
    statisticsSignal.set([{ ...mario, games: 9 }, { ...luigi, games: 10 }]);
    fixture.detectChanges();
    expect(completeRows()).toEqual(['/giocatore/player-two']);

    filter?.click();
    fixture.detectChanges();
    expect(filter?.getAttribute('aria-pressed')).toBe('false');
    expect(completeRows()).toEqual(['/giocatore/player-one', '/giocatore/player-two']);
    expect(global?.getAttribute('aria-expanded')).toBe('false');

    fixture.destroy();
    const reopened = TestBed.createComponent(AnalyticsPage);
    reopened.detectChanges();
    const reopenedElement = reopened.nativeElement as HTMLElement;
    expect(reopenedElement.querySelector('.global-ranking-filter')?.getAttribute('aria-pressed')).toBe('true');
    expect(reopenedElement.querySelectorAll('#global-ranking .ranking-row')).toHaveLength(1);
  });

  it('opens and closes the complete global ranking without navigating', () => {
    const fixture = TestBed.createComponent(AnalyticsPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const trigger = element.querySelector<HTMLButtonElement>('.global-card .award-trigger');
    const initialUrl = TestBed.inject(Router).url;
    expect(element.querySelector('.global-card .ranking-preview')).not.toBeNull();
    trigger?.click();
    fixture.detectChanges();
    expect(trigger?.getAttribute('aria-expanded')).toBe('true');
    expect(element.querySelector('#global-ranking')?.closest('.ranking-collapse')?.getAttribute('aria-hidden')).toBe('false');
    expect(element.querySelector('#global-ranking .ranking-row')?.getAttribute('href')).toBe('/giocatore/player-one');
    expect(TestBed.inject(Router).url).toBe(initialUrl);
    expect(element.querySelector('.global-card .ranking-preview')).toBeNull();
    expect(element.querySelector('.monthly-award .ranking-preview')).not.toBeNull();
    trigger?.click();
    fixture.detectChanges();
    expect(trigger?.getAttribute('aria-expanded')).toBe('false');
    expect(element.querySelector('#global-ranking')?.closest('.ranking-collapse')?.getAttribute('aria-hidden')).toBe('true');
    expect(element.querySelector('.global-card .ranking-preview')).not.toBeNull();
  });

  it('opens and closes the monthly ranking without navigating', () => {
    const fixture = TestBed.createComponent(AnalyticsPage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const trigger = element.querySelector<HTMLButtonElement>('.monthly-award .award-trigger');
    const initialUrl = TestBed.inject(Router).url;
    expect(element.querySelector('.monthly-award .ranking-preview')).not.toBeNull();

    trigger?.click();
    fixture.detectChanges();

    expect(element.querySelectorAll('#monthly-ranking a')).toHaveLength(2);
    expect(
      element
        .querySelector<HTMLAnchorElement>('#monthly-ranking a')
        ?.getAttribute('href'),
    ).toBe('/giocatore/player-one');
    expect(trigger?.getAttribute('aria-expanded')).toBe('true');
    expect(TestBed.inject(Router).url).toBe(initialUrl);
    expect(element.querySelector('.monthly-award .ranking-preview')).toBeNull();
    expect(element.querySelector('.global-card .ranking-preview')).not.toBeNull();
    trigger?.click();
    fixture.detectChanges();
    expect(trigger?.getAttribute('aria-expanded')).toBe('false');
    expect(element.querySelector('#monthly-ranking')?.closest('.ranking-collapse')?.getAttribute('aria-hidden')).toBe('true');
    expect(element.querySelector('.monthly-award .ranking-preview')).not.toBeNull();
  });
});

const statistics: PlayerStatistic[] = [
  statistic('player-one', 'Mario Rossi', '#1f9d70', 1032),
  statistic('player-two', 'Luigi Bianchi', '#3279f6', 968),
];

const monthlyRankings: MonthlyEloRanking[] = [
  {
    month_start: '2026-08-01',
    player_id: 'player-one',
    elo_gained: 24,
    rank: 1,
  },
  {
    month_start: '2026-08-01',
    player_id: 'player-two',
    elo_gained: -24,
    rank: 2,
  },
  {
    month_start: '2026-07-01',
    player_id: 'player-one',
    elo_gained: 99,
    rank: 1,
  },
];

function statistic(
  id: string,
  name: string,
  avatarColor: string,
  currentElo: number,
): PlayerStatistic {
  return {
    id,
    name,
    avatar_color: avatarColor,
    type: 'male',
    current_elo: currentElo,
    current_win_streak: 0,
    games: 10,
    wins: 1,
    losses: 1,
    goals_for: 10,
    goals_against: 10,
    goal_diff: 0,
    win_rate: 50,
  };
}
