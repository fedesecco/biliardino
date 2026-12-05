import { DecimalPipe, NgOptimizedImage, NgTemplateOutlet } from '@angular/common';
import { afterNextRender, Component, computed, effect, ElementRef, inject, Injector, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppStore } from '../../core/app-store.service';
import type { MonthlyEloRanking, PlayerStatistic } from '../../core/models';
import { PlayerAvatar } from '../../core/player-avatar/player-avatar';
import {
  ANNUAL_TROPHY_YEAR,
  annualTrophyImage,
  monthlyTrophyTitle,
} from '../../core/permanent-trophy';
import { nextRomeMidnight, romeCalendarDay } from '../../core/rome-calendar/rome-calendar';
import { TrophyArtwork } from '../../core/trophy-artwork';
import { RankingPage } from '../ranking/ranking-page';

interface AwardStanding {
  elo: number;
  player: PlayerStatistic;
  playerId: string;
  rank: number;
}

type TrophyPreview = { title: string; deadline: number } & (
  | { kind: 'annual' }
  | { kind: 'monthly'; monthStart: string }
);

// The monthly job runs at 03:05 GMT on the first; the annual cutoff is midnight in Rome.
function monthlyDeadline(monthStart: string): number {
  const date = new Date(`${monthStart}T03:05:00Z`);
  return date.setUTCMonth(date.getUTCMonth() + 1);
}

const ANNUAL_DEADLINE = Date.parse(`${ANNUAL_TROPHY_YEAR + 1}-01-01T00:00:00+01:00`);

@Component({
  selector: 'app-analytics-page',
  imports: [DecimalPipe, NgOptimizedImage, NgTemplateOutlet, PlayerAvatar, RankingPage, RouterLink, TrophyArtwork],
  templateUrl: './analytics-page.html',
  styleUrl: './analytics-page.scss',
})
export class AnalyticsPage {
  protected readonly store = inject(AppStore);
  protected readonly globalLeaders = computed(() => {
    const leaders = [];
    for (const row of this.store.globalRanking()) {
      if (row.rank === null) continue;
      leaders.push(row);
      if (leaders.length === 3) break;
    }
    return leaders;
  });
  protected readonly globalRankingOpen = signal(false);
  protected readonly hideUnqualified = signal(true);
  protected readonly monthlyRankingOpen = signal(false);
  protected readonly annualTrophyPositions = [1, 2, 3] as const;
  protected readonly annualTrophyYear = ANNUAL_TROPHY_YEAR;
  private readonly today = signal(romeCalendarDay(new Date()));
  protected readonly hasAnnualTrophies = computed(() => this.today().year === ANNUAL_TROPHY_YEAR);
  protected readonly annualTrophyImage = annualTrophyImage;
  protected readonly selectedTrophy = signal<TrophyPreview | null>(null);
  protected readonly trophyDialog = viewChild.required<ElementRef<HTMLDialogElement>>('trophyDialog');
  private readonly injector = inject(Injector);
  private readonly now = signal(0);
  private trophyTrigger: HTMLElement | null = null;
  protected readonly trophyAssigned = computed(() => {
    const preview = this.selectedTrophy();
    return !!preview && this.store.permanentTrophies().some((trophy) =>
      preview.kind === 'annual'
        ? trophy.kind === 'podium'
        : trophy.kind === 'monthly' && trophy.month_start === preview.monthStart,
    );
  });
  protected readonly countdown = computed(() => {
    const preview = this.selectedTrophy();
    if (!preview) return null;
    const seconds = Math.ceil((preview.deadline - this.now()) / 1000);
    if (seconds <= 0) return null;
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor(seconds / 3600) % 24;
    const minutes = Math.floor(seconds / 60) % 60;
    return `${days}g ${hours}h ${minutes}m ${seconds % 60}s`;
  });
  protected readonly monthStart = computed(() => {
    const { year, month } = this.today();
    return `${year}-${String(month).padStart(2, '0')}-01`;
  });
  protected readonly monthlyTrophyTitle = computed(() =>
    monthlyTrophyTitle(this.monthStart()),
  );
  protected readonly monthlyStandings = computed<AwardStanding[]>(() => {
    const players = new Map(
      this.store.statistics().map((player) => [player.id, player]),
    );
    const rankingsMonth = this.store.monthlyRankings()[0]?.month_start;
    return this.store
      .monthlyRankings()
      .filter((standing) => standing.month_start === rankingsMonth)
      .map((standing) => this.toAwardStanding(standing, players))
      .filter((standing): standing is AwardStanding => standing !== null)
      .sort((first, second) => first.rank - second.rank);
  });
  protected readonly monthlyLeaders = computed(() =>
    this.monthlyStandings().slice(0, 3),
  );

  constructor() {
    effect((onCleanup) => {
      const midnight = nextRomeMidnight(this.today());
      const timer = setTimeout(
        () => this.today.set(romeCalendarDay(new Date())),
        Math.max(0, midnight - Date.now()),
      );
      onCleanup(() => clearTimeout(timer));
    });

    effect((onCleanup) => {
      const preview = this.selectedTrophy();
      if (!preview || this.trophyAssigned()) return;
      const start = Date.now();
      this.now.set(start);
      if (start >= preview.deadline) return;
      const timer = setInterval(() => {
        const now = Date.now();
        this.now.set(now);
        if (now >= preview.deadline) clearInterval(timer);
      }, 1000);
      onCleanup(() => clearInterval(timer));
    });
  }

  protected openAnnualTrophies(event: Event): void {
    this.now.set(Date.now());
    this.selectedTrophy.set({
      kind: 'annual', title: `Trofei annuali ${ANNUAL_TROPHY_YEAR}`, deadline: ANNUAL_DEADLINE,
    });
    this.openDialog(event);
  }

  protected openMonthlyTrophy(event: Event): void {
    const monthStart = this.monthStart();
    this.now.set(Date.now());
    this.selectedTrophy.set({
      kind: 'monthly', monthStart, title: this.monthlyTrophyTitle(), deadline: monthlyDeadline(monthStart),
    });
    this.openDialog(event);
  }

  protected onTrophyClose(): void {
    this.selectedTrophy.set(null);
    this.trophyTrigger?.focus();
    this.trophyTrigger = null;
  }
  protected onTrophyDialogClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.trophyDialog().nativeElement.close();
    }
  }

  protected onTrophyDialogKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.trophyDialog().nativeElement.close();
    }
  }

  private openDialog(event: Event): void {
    this.trophyTrigger = event.currentTarget as HTMLElement;
    afterNextRender({ write: () => this.trophyDialog().nativeElement.showModal() }, { injector: this.injector });
  }

  private toAwardStanding(
    standing: MonthlyEloRanking,
    players: Map<string, PlayerStatistic>,
  ): AwardStanding | null {
    const player = players.get(standing.player_id);
    return player
      ? {
          elo: standing.elo_gained,
          player,
          playerId: standing.player_id,
          rank: standing.rank,
        }
      : null;
  }
}
