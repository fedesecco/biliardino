import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  signal,
  type Signal,
  type TemplateRef,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { APP_VERSION } from './app-version';
import { AppStore } from './core/app-store.service';
import { ChangelogVisit } from './changelog-visit';
import { recognitionDialogTitle } from './core/recognitions/recognitions';
import { SupabaseService } from './core/supabase.service';

@Component({
  imports: [NgTemplateOutlet, RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrl: './app.scss',
  host: { '(window:storage)': 'changelogVisit.syncStorage($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly auth = inject(SupabaseService);
  protected readonly store = inject(AppStore);
  protected readonly appVersion = APP_VERSION;
  protected readonly changelogVisit = inject(ChangelogVisit);
  protected readonly recognitionDialogTitle = recognitionDialogTitle;
  protected readonly pageActions =
    signal<Signal<TemplateRef<unknown> | undefined> | null>(null);
  protected readonly bottomActions = computed(
    () => this.pageActions()?.() ?? null,
  );
  private readonly recognitionDialog =
    viewChild<ElementRef<HTMLDialogElement>>('recognitionDialog');
  constructor() {
    effect(() => {
      const dialog = this.recognitionDialog()?.nativeElement;
      const recognition = this.store.currentRecognition();
      if (!dialog) {
        return;
      }

      if (recognition && !dialog.open) {
        dialog.showModal?.();
      } else if (!recognition && dialog.open) {
        dialog.close();
      }
    });
    effect((onCleanup) => {
      const notice = this.store.notice();

      untracked(() => {
        if (!notice) {
          return;
        }

        const timeout = setTimeout(
          () => this.store.dismissNotice(),
          2000,
        );

        onCleanup(() => clearTimeout(timeout));
      });
    });
  }

  protected signOut(): void {
    void this.auth.signOut();
  }
}
