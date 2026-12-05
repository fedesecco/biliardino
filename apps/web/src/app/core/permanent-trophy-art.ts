import { NgOptimizedImage } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { annualTrophyImage, type PermanentTrophy } from './permanent-trophy';
import { TrophyArtwork, type TrophyArtworkSize } from './trophy-artwork';

@Component({
  selector: 'app-permanent-trophy-art',
  imports: [NgOptimizedImage, TrophyArtwork],
  styles: `
    :host { display: block; width: 3.7rem; }
    :host(.hero) { width: min(15rem, 56vw); }
    img { display: block; width: 100%; height: auto; }
  `,
  template: `
    @let award = trophy();
    @if (award.kind === 'podium') {
      <img
        [ngSrc]="annualTrophyImage(award.position, dimension())"
        [width]="dimension()"
        [height]="dimension()"
        alt=""
      />
    } @else {
      <app-trophy-artwork
        [monthStart]="award.month_start"
        [size]="size()"
        [onShelf]="onShelf()"
      />
    }
  `,
  host: { '[class.hero]': 'size() === "hero"' },
})
export class PermanentTrophyArt {
  readonly trophy = input.required<PermanentTrophy>();
  readonly size = input<TrophyArtworkSize>('thumbnail');
  readonly onShelf = input(false);
  protected readonly annualTrophyImage = annualTrophyImage;
  protected readonly dimension = computed(() => this.size() === 'hero' ? 1024 : 256);
}
