import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppStore } from '../../core/app-store.service';
import { PlayerAvatar } from '../../core/player-avatar/player-avatar';

@Component({
  selector: 'app-ranking-page',
  imports: [DecimalPipe, PlayerAvatar, RouterLink],
  host: { '[class.embedded]': 'embedded()' },
  templateUrl: './ranking-page.html',
  styleUrl: './ranking-page.scss',
})
export class RankingPage {
  readonly embedded = input(false);
  readonly hideUnqualified = input(false);
  protected readonly store = inject(AppStore);
  protected readonly rankingRows = computed(() => {
    const rows = this.store.globalRanking();
    return this.hideUnqualified() ? rows.filter((row) => row.rank !== null) : rows;
  });
}
