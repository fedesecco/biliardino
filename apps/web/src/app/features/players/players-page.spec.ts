import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { assert } from 'vitest';
import { AppStore } from '../../core/app-store.service';
import type { Player } from '../../core/models';
import { SupabaseService } from '../../core/supabase.service';
import { PlayerEditPage, PlayerForm } from './players-page';

const initialPlayers = [
  {
    ...player('player-one', 'Player One', '#A8E6CF'),
    type: 'female',
    active: false,
  } satisfies Player,
  player('player-two', 'Player Two', '#ffd3a5'),
];
const players = signal<Player[]>([]);
const companyUser = signal(true);

const store = {
  players,
  loading: signal(false),
  error: signal<string | null>(null),
  createPlayer: vi.fn<AppStore['createPlayer']>(),
  updatePlayer: vi.fn<AppStore['updatePlayer']>(),
};

@Component({ template: '<h1>Profilo</h1>' })
class ProfilePage {}

beforeEach(async () => {
  players.set(initialPlayers);
  companyUser.set(true);
  store.loading.set(false);
  store.createPlayer.mockReset().mockResolvedValue(undefined);
  store.updatePlayer.mockReset().mockResolvedValue(undefined);
  await TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'giocatore/:id/modifica', component: PlayerEditPage },
        { path: 'giocatore/:id', component: ProfilePage },
      ]),
      { provide: AppStore, useValue: store },
      { provide: SupabaseService, useValue: { companyUser } },
    ],
  }).compileComponents();
});

describe('PlayerForm', () => {
  it('PLAYER-003: offers twenty pastel colors and selects the first unused one, reserving inactive colors', () => {
    const fixture = TestBed.createComponent(PlayerForm);
    fixture.componentRef.setInput('player', null);
    fixture.detectChanges();

    const colorButtons = fixture.nativeElement.querySelectorAll(
      '.color-choice',
    ) as NodeListOf<HTMLButtonElement>;
    const activeColor = fixture.nativeElement.querySelector(
      '.color-choice.active',
    ) as HTMLButtonElement;

    expect(colorButtons).toHaveLength(20);
    expect([...colorButtons].filter((button) => button.disabled)).toHaveLength(
      2,
    );
    expect(activeColor.getAttribute('aria-label')).toBe(
      'Scegli colore #c7ceea',
    );
  });

  it('PLAYER-004: saves the selected avatar type when creating a player', async () => {
    const fixture = TestBed.createComponent(PlayerForm);
    fixture.componentRef.setInput('player', null);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    const options = fixture.nativeElement.querySelectorAll(
      '.type-choice',
    ) as NodeListOf<HTMLLabelElement>;
    const femaleOption = fixture.nativeElement.querySelectorAll(
      'input[formControlName="type"]',
    )[1] as HTMLInputElement;

    expect(options).toHaveLength(2);
    expect([...options].map((option) => option.textContent?.trim())).toEqual([
      'Maschio',
      'Femmina',
    ]);
    expect(root.querySelector('input[type="checkbox"]')).toBeNull();
    const name = root.querySelector<HTMLInputElement>('#player-name');
    assert(name);
    name.value = 'Nuovo Giocatore';
    name.dispatchEvent(new Event('input'));
    femaleOption.click();
    fixture.detectChanges();

    root.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await fixture.whenStable();

    expect(store.createPlayer).toHaveBeenCalledExactlyOnceWith(
      'Nuovo Giocatore',
      '#c7ceea',
      'female',
    );
  });
});

describe('PlayerEditPage', () => {
  it('AUTH-003: closes the editor when the session loses authorization', async () => {
    const harness = await RouterTestingHarness.create('/giocatore/player-one/modifica');
    expect(harness.routeNativeElement?.querySelector('form')).not.toBeNull();

    companyUser.set(false);
    harness.detectChanges();

    expect(harness.routeNativeElement?.querySelector('form')).toBeNull();
    expect(harness.routeNativeElement?.textContent).toContain("Accedi con l'account condiviso");
  });

  it('PLAYER-006: returns to the matching profile on dismissal without saving', async () => {
    const harness = await RouterTestingHarness.create(
      '/giocatore/player-two/modifica',
    );
    harness.routeNativeElement
      ?.querySelector<HTMLButtonElement>('[aria-label="Chiudi modulo"]')?.click();
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/giocatore/player-two');
    expect(store.updatePlayer).not.toHaveBeenCalled();
  });

  it('PLAYER-005, PLAYER-006: lets an inactive player be reactivated after a failed save without losing the draft', async () => {
    players.set([]);
    store.loading.set(true);
    const editUrl = '/giocatore/player-one/modifica';
    const harness = await RouterTestingHarness.create(editUrl);
    const root = harness.routeNativeElement;
    assert(root);
    const router = TestBed.inject(Router);

    expect(root.querySelector('[role="status"]')).not.toBeNull();
    expect(root.querySelector('form')).toBeNull();

    players.set(initialPlayers);
    store.loading.set(false);
    harness.detectChanges();

    const name = root.querySelector<HTMLInputElement>('#player-name');
    const active = root.querySelector<HTMLInputElement>('input[type="checkbox"]');
    const submit = root.querySelector<HTMLButtonElement>('button[type="submit"]');
    const ownColor = root.querySelector<HTMLButtonElement>(
      '[aria-label="Scegli colore #a8e6cf"]',
    );
    assert(name && active && submit && ownColor);
    expect(name.value).toBe('Player One');
    expect(active.checked).toBe(false);
    expect(ownColor.disabled).toBe(false);
    expect(ownColor.getAttribute('aria-pressed')).toBe('true');

    name.value = 'Nuovo Nome';
    name.dispatchEvent(new Event('input'));
    active.click();
    players.set(initialPlayers.map((player) => ({ ...player })));
    harness.detectChanges();

    store.updatePlayer.mockRejectedValueOnce(new Error('Nome già utilizzato.'));
    submit.click();
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(router.url).toBe(editUrl);
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'Nome già utilizzato.',
    );
    expect(name.value).toBe('Nuovo Nome');
    expect(active.checked).toBe(true);

    submit.click();
    await harness.fixture.whenStable();

    expect(store.updatePlayer).toHaveBeenCalledTimes(2);
    expect(store.updatePlayer).toHaveBeenLastCalledWith('player-one', {
      name: 'Nuovo Nome',
      avatar_color: '#A8E6CF',
      type: 'female',
      active: true,
    });
    expect(router.url).toBe('/giocatore/player-one');
  });
});

function player(id: string, name: string, avatarColor: string): Player {
  return {
    id,
    name,
    avatar_color: avatarColor,
    type: 'male',
    current_elo: 1000,
    current_win_streak: 0,
    active: true,
    created_at: '2026-07-29T00:00:00.000Z',
    updated_at: '2026-07-29T00:00:00.000Z',
  };
}