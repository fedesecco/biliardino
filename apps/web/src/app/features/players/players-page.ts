import {
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  output,
  signal,
  type OnChanges,
  type SimpleChanges,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AppStore } from '../../core/app-store.service';
import { AVATAR_SETS } from '../../core/avatar-assets/avatar-assets';
import type { AvatarType, Player } from '../../core/models';
import { SupabaseService } from '../../core/supabase.service';

@Component({
  selector: 'app-player-form',
  imports: [ReactiveFormsModule],
  templateUrl: './players-page.html',
  styleUrl: './players-page.scss',
})
export class PlayerForm implements OnChanges {
  readonly player = input.required<Player | null>();
  readonly dismissed = output<void>();

  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(FormBuilder);
  private readonly store = inject(AppStore);
  protected readonly busy = signal(false);
  protected readonly localError = signal<string | null>(null);
  protected readonly colors = [
    '#a8e6cf',
    '#ffd3a5',
    '#c7ceea',
    '#ffb7ce',
    '#b5ead7',
    '#e2f0cb',
    '#ffdac1',
    '#d5aaff',
    '#bde0fe',
    '#fde2e4',
    '#fff1a8',
    '#cde7be',
    '#f1c0e8',
    '#a9def9',
    '#e4c1f9',
    '#fbc4ab',
    '#b9fbc0',
    '#cfbaf0',
    '#f6d6ad',
    '#b8e0d2',
  ] as const;

  protected readonly avatarTypes = Object.entries(AVATAR_SETS).map(
    ([value, avatarSet]) => ({ value, label: avatarSet.label }),
  );
  protected readonly playerForm = this.formBuilder.nonNullable.group({
    name: [
      '',
      [Validators.required, Validators.minLength(2), Validators.maxLength(40)],
    ],
    avatarColor: [
      '#a8e6cf',
      [Validators.required, Validators.pattern(/^#[0-9a-fA-F]{6}$/)],
    ],
    type: ['male' as AvatarType, Validators.required],
    active: true,
  });

  ngOnChanges({ player: change }: SimpleChanges<PlayerForm>): void {
    if (
      !change ||
      (!change.firstChange &&
        change.previousValue?.id === change.currentValue?.id)
    ) {
      return;
    }

    const player = change.currentValue;
    this.localError.set(null);
    this.playerForm.reset({
      name: player?.name ?? '',
      avatarColor:
        player?.avatar_color ??
        this.colors.find((color) => !this.colorUsedByAnother(color)) ??
        this.colors[0],
      type: player?.type ?? 'male',
      active: player?.active ?? true,
    });
  }

  dismiss(): void {
    if (!this.busy()) {
      this.dismissed.emit();
    }
  }

  protected chooseColor(color: string): void {
    if (!this.colorUsedByAnother(color)) {
      this.playerForm.controls.avatarColor.setValue(color);
    }
  }

  protected colorUsedByAnother(color: string): boolean {
    const editingId = this.player()?.id;
    const normalizedColor = color.toLowerCase();
    return this.store
      .players()
      .some(
        (player) =>
          player.id !== editingId &&
          player.avatar_color.toLowerCase() === normalizedColor,
      );
  }

  protected async savePlayer(): Promise<void> {
    if (this.playerForm.invalid || this.busy()) {
      this.playerForm.markAllAsTouched();
      return;
    }
    if (this.colorUsedByAnother(this.playerForm.controls.avatarColor.value)) {
      this.localError.set(
        'Questo colore è già assegnato a un altro giocatore.',
      );
      return;
    }

    const editingId = this.player()?.id;
    this.busy.set(true);
    this.localError.set(null);
    try {
      const value = this.playerForm.getRawValue();
      if (editingId) {
        await this.store.updatePlayer(editingId, {
          name: value.name,
          avatar_color: value.avatarColor,
          type: value.type,
          active: value.active,
        });
      } else {
        await this.store.createPlayer(value.name, value.avatarColor, value.type);
      }
      if (!this.destroyRef.destroyed && this.player()?.id === editingId) {
        this.dismissed.emit();
      }
    } catch (error: unknown) {
      if (this.player()?.id === editingId) {
        this.localError.set(
          error instanceof Error ? error.message : 'Salvataggio non riuscito.',
        );
      }
    } finally {
      this.busy.set(false);
    }
  }
}

@Component({
  selector: 'app-player-edit-page',
  imports: [PlayerForm],
  template: `
    <section aria-labelledby="player-edit-title">
      <header class="page-heading">
        <h1 id="player-edit-title">Modifica giocatore</h1>
      </header>
      @if (!auth.companyUser()) {
        <p class="empty-state">Accedi con l'account condiviso per modificare il giocatore.</p>
      } @else if (player(); as currentPlayer) {
        <app-player-form
          [player]="currentPlayer"
          (dismissed)="returnToProfile(currentPlayer.id)"
        />
      } @else if (store.loading()) {
        <p class="empty-state" role="status">Caricamento del giocatore…</p>
      } @else if (store.error(); as error) {
        <p class="error-banner" role="alert">{{ error }}</p>
      } @else {
        <p class="empty-state">Giocatore non trovato.</p>
      }
    </section>
  `,
})
export class PlayerEditPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly store = inject(AppStore);
  protected readonly auth = inject(SupabaseService);
  private readonly routeParamMap = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });
  protected readonly player = computed(() => {
    const id = this.routeParamMap().get('id');
    return this.store.players().find((player) => player.id === id);
  });

  protected returnToProfile(id: string): void {
    void this.router.navigate(['/giocatore', id]);
  }
}
