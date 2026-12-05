import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppStore } from '../../core/app-store.service';
import { PermanentTrophyArt } from '../../core/permanent-trophy-art';
import { ANNUAL_TROPHY_YEAR } from '../../core/permanent-trophy';
import { italianMonthLabel } from '../../core/rome-calendar/rome-calendar';

@Component({
  selector: 'app-trophies-page',
  imports: [PermanentTrophyArt, RouterLink],
  templateUrl: './trophies-page.html',
  styleUrl: './trophies-page.scss',
})
export class TrophiesPage {
  protected readonly store = inject(AppStore);
  protected readonly annualYear = ANNUAL_TROPHY_YEAR;
  protected readonly monthLabel = italianMonthLabel;
  protected readonly winners = computed(
    () => new Map(this.store.players().map(({ id, name }) => [id, name])),
  );
}
