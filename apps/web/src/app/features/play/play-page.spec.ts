import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { assert } from 'vitest';
import { AppStore } from '../../core/app-store.service';
import { AVATAR_SETS } from '../../core/avatar-assets/avatar-assets';
import type {
  Player,
  SelectionMode,
  TeamDraft,
  TeamPickingMode,
} from '../../core/models';
import { SupabaseService } from '../../core/supabase.service';
import { PlayPage } from './play-page';

@Component({
  imports: [NgTemplateOutlet, PlayPage],
  template: `
    <app-play-page #page />
    <ng-container [ngTemplateOutlet]="page.bottomActions() ?? null" />
  `,
})
class PlayPageHost {}

const players: Player[] = [
  player('p1', 'Player 1', 1100),
  player('p2', 'Player 2', 1050),
  player('p3', 'Player 3', 1000),
  player('p4', 'Player 4', 950),
  player('p5', 'Player 5', 900),
];
const roster = signal(players);
const playSelection = signal(new Map<string, SelectionMode>());
const teamPickingMode = signal<TeamPickingMode>('elo-balanced');
const playDraft = signal<TeamDraft | null>(null);
const playScore = signal({ red: 0, blue: 0 });
const playConfirming = signal(false);
const playReady = signal(true);
const playConnected = signal(true);
const playSyncError = signal<string | null>(null);
const companyUser = signal(true);
const drawExclusions = signal<ReadonlyMap<string, number>>(new Map());

const store = {
  players: roster,
  activePlayers: computed(() => roster().filter((player) => player.active)),
  drawExclusions,
  loading: signal(false),
  error: signal<string | null>(null),
  badgesFor: vi.fn().mockReturnValue([]),
  globalMedalFor: vi.fn().mockReturnValue(null),
  playSelection,
  teamPickingMode,
  playDraft: playDraft.asReadonly(),
  playScore: playScore.asReadonly(),
  playConfirming: playConfirming.asReadonly(),
  playReady: playReady.asReadonly(),
  playConnected: playConnected.asReadonly(),
  playSyncError: playSyncError.asReadonly(),
  startPlay: vi.fn<() => Promise<void>>(),
  changePlay: vi.fn<() => Promise<void>>(),
  retryPlaySync: vi.fn<() => Promise<void>>(),
  createPlayer: vi.fn<AppStore['createPlayer']>(),
};

function setGame(): void {
  playDraft.set({
    red: [players[0], players[3]],
    blue: [players[1], players[2]],
    benched: [players[4]],
  });
}

describe('PlayPage', () => {
  beforeEach(async () => {
    roster.set(players);
    playSelection.set(new Map());
    teamPickingMode.set('elo-balanced');
    playDraft.set(null);
    playScore.set({ red: 0, blue: 0 });
    playConfirming.set(false);
    playReady.set(true);
    playConnected.set(true);
    playSyncError.set(null);
    companyUser.set(true);
    drawExclusions.set(new Map());
    store.loading.set(false);
    store.error.set(null);
    store.badgesFor.mockReset().mockReturnValue([]);
    store.startPlay.mockReset().mockResolvedValue(undefined);
    store.changePlay.mockReset().mockResolvedValue(undefined);

    store.retryPlaySync.mockReset().mockResolvedValue(undefined);
    store.createPlayer.mockReset().mockResolvedValue(undefined);
    await TestBed.configureTestingModule({
      imports: [PlayPageHost],
      providers: [
        provideRouter([]),
        { provide: AppStore, useValue: store },
        { provide: SupabaseService, useValue: { companyUser } },
      ],
    }).compileComponents();
  });

  it('PLAYER-006: offers the add card to authorized users even when there are no active players', () => {
    roster.set([{ ...players[0], active: false }]);
    const fixture = createPlayFixture();
    const root = fixture.nativeElement as HTMLElement;
    const grid = root.querySelector<HTMLElement>('.players-grid');
    const add = grid?.querySelector<HTMLButtonElement>('.add-player-card');
    assert(grid && add);

    expect([...grid.children]).toEqual([add]);
    expect(add.disabled).toBe(false);
    expect(root.querySelector('.counter strong')?.textContent).toBe('0');
    expect(root.querySelector('.team-pickers')).toBeNull();

    companyUser.set(false);
    fixture.detectChanges();

    expect(root.querySelector('.add-player-card')).toBeNull();
    expect(root.querySelector('.empty-state a')).toBeNull();
  });

  it('PLAYER-006: creates a player without selecting the add card or losing existing team preferences', async () => {
    store.createPlayer.mockImplementation(async (name, avatar_color, type) => {
      roster.update((current) => [
        ...current,
        { ...player('p6', name, 1000), avatar_color, type },
      ]);
    });
    const fixture = createPlayFixture();
    const root = fixture.nativeElement as HTMLElement;
    const grid = root.querySelector<HTMLElement>('.players-grid');
    const add = grid?.querySelector<HTMLButtonElement>('.add-player-card');
    const dialog = root.querySelector<HTMLDialogElement>('dialog');
    assert(grid && add && dialog);
    // jsdom does not implement these native dialog methods.
    dialog.showModal = () => {
      dialog.open = true;
    };
    dialog.close = () => {
      dialog.open = false;
    };

    root.querySelector<HTMLButtonElement>('[aria-label="Assegna Player 1 ai rossi"]')?.click();
    root.querySelector<HTMLButtonElement>('[aria-label="Assegna Player 2 ai blu"]')?.click();
    root.querySelector<HTMLButtonElement>('[aria-label="Seleziona Player 3"]')?.click();
    expect(grid.lastElementChild).toBe(add);
    expect(add.hasAttribute('aria-pressed')).toBe(false);

    add.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(dialog.open).toBe(true);
    const name = dialog.querySelector<HTMLInputElement>('#player-name');
    assert(name);
    name.focus();
    name.value = 'Nuovo Giocatore';
    name.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(
      root.querySelector<HTMLButtonElement>('.team-create-actions button')?.disabled,
    ).toBe(true);

    dialog.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(add);
    expect(grid.lastElementChild).toBe(add);
    expect(root.querySelector('.counter strong')?.textContent).toBe('3');
    expect(root.querySelector('.selected-red [aria-label="Seleziona Player 1"]')).not.toBeNull();
    expect(root.querySelector('.selected-blue [aria-label="Seleziona Player 2"]')).not.toBeNull();
    expect(root.querySelector('[aria-label="Seleziona Nuovo Giocatore"]')?.getAttribute('aria-pressed')).toBe('false');

    add.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(dialog.querySelector<HTMLInputElement>('#player-name')?.value).toBe('');
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    fixture.detectChanges();
    expect(dialog.open).toBe(false);
    expect(store.createPlayer).toHaveBeenCalledTimes(1);
  });

  it('renders winstreak hair without clipping the player card', () => {
    store.badgesFor.mockImplementation((playerId: string) =>
      playerId === 'p1'
        ? [
            {
              kind: 'win-streak-5',
              label: 'Winstreak: 5',
              description: '5 vittorie consecutive',
              elo: null,
              imageUrl: AVATAR_SETS.male.hair['winstreak-5'].imageUrl,
            },
          ]
        : [],
    );

    const fixture = createPlayFixture();
    fixture.detectChanges();

    const card = fixture.nativeElement.querySelector(
      '.player-card',
    ) as HTMLElement;
    expect(card.querySelector('.avatar-layer-hair')).not.toBeNull();
    expect(getComputedStyle(card).overflow).toBe('visible');
  });

  it('shows editable player selection while the shared snapshot loads, then opens an active game', () => {
    playReady.set(false);
    playConnected.set(false);
    const fixture = createPlayFixture();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.selection-view')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.sync-banner')).toBeNull();
    const select = fixture.nativeElement.querySelector('[aria-label="Seleziona Player 1"]') as HTMLButtonElement;
    expect(select.disabled).toBe(false);
    select.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.counter strong').textContent).toBe('1');
    expect(fixture.nativeElement.querySelector('.team-create-actions button').disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('.match-view')).toBeNull();

    playSyncError.set('Impossibile sincronizzare la partita.');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'Impossibile sincronizzare la partita.',
    );
    expect(fixture.nativeElement.querySelector('.selection-view')).not.toBeNull();

    setGame();
    playReady.set(true);
    playConnected.set(true);
    playSyncError.set(null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.match-view')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.add-player-card')).toBeNull();
  });

  it('renders shared game, score, correction and cancellation state from the store', () => {
    const fixture = createPlayFixture();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.selection-view')).not.toBeNull();

    setGame();
    playScore.set({ red: 6, blue: 4 });
    playConfirming.set(true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.red-team .lineup').textContent).toContain(
      'Player 1',
    );
    expect(fixture.nativeElement.querySelector('.bench').textContent).toContain('Player 5');
    expect(fixture.nativeElement.querySelector('.red-team .score-tap span').textContent).toBe('6');
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).not.toBeNull();

    playConfirming.set(false);
    playScore.set({ red: 5, blue: 4 });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('.red-team .score-tap span').textContent).toBe('5');

    playDraft.set(null);
    playScore.set({ red: 0, blue: 0 });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.match-view')).toBeNull();
    expect(fixture.nativeElement.querySelector('.selection-view')).not.toBeNull();
  });

  it.each([false, true])('keeps an ongoing game read-only while disconnected (confirming=%s)', (confirming) => {
    setGame();
    playScore.set({ red: confirming ? 6 : 3, blue: 2 });
    playConfirming.set(confirming);
    playConnected.set(false);
    const fixture = createPlayFixture();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.match-view')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.blue-team .score-tap span').textContent).toBe('2');
    const buttons = [...fixture.nativeElement.querySelectorAll('button')] as HTMLButtonElement[];
    expect(buttons.every((button) => button.disabled)).toBe(true);
    expect(fixture.nativeElement.querySelector('.sync-banner')).not.toBeNull();
  });

  it('keeps local selection editable offline but disables team creation until reconnected', () => {
    playSelection.set(new Map(players.map((entry) => [entry.id, 'any' as const])));
    playConnected.set(false);
    const fixture = createPlayFixture();
    fixture.detectChanges();

    const select = fixture.nativeElement.querySelector('[aria-label="Seleziona Player 1"]') as HTMLButtonElement;
    expect(select.disabled).toBe(false);
    select.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.counter strong').textContent).toBe('4');
    expect(fixture.nativeElement.querySelector('.team-create-actions button').disabled).toBe(true);

    playConnected.set(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.team-create-actions button').disabled).toBe(false);
    expect(fixture.nativeElement.querySelector('.sync-banner')).toBeNull();
  });

  it('keeps pre-start selections local across navigation', () => {
    let fixture = createPlayFixture();
    fixture.detectChanges();
    for (const entry of players.slice(0, 3)) {
      (fixture.nativeElement.querySelector(
        `[aria-label="Assegna ${entry.name} ai rossi"]`,
      ) as HTMLButtonElement).click();
    }
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.counter strong').textContent).toBe('3');
    expect(fixture.nativeElement.querySelector('.team-create-actions button').disabled).toBe(true);
    fixture.destroy();

    fixture = createPlayFixture();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.selected-red')).toHaveLength(3);
    (fixture.nativeElement.querySelector('[aria-label="Seleziona Player 4"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.counter strong').textContent).toBe('4');
    expect(fixture.nativeElement.querySelector('.team-create-actions button').disabled).toBe(false);
  });

  it('does not change the score optimistically while a command is pending', async () => {
    setGame();
    playScore.set({ red: 2, blue: 1 });
    const fixture = createPlayFixture();
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('[aria-label="Aggiungi goal alla squadra rossa"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.red-team .score-tap span').textContent).toBe('2');
    expect(([...fixture.nativeElement.querySelectorAll('button')] as HTMLButtonElement[]).every(
      (button) => button.disabled,
    )).toBe(true);

    playScore.set({ red: 3, blue: 1 });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.red-team .score-tap span').textContent).toBe('3');
    expect(fixture.nativeElement.querySelector('.match-toolbar button').disabled).toBe(false);
  });

  it.each([
    { action: 'swap', label: 'Scambia squadre', score: { red: 1, blue: 0 } },
    { action: 'redraw', label: 'Ri-estrai', score: { red: 0, blue: 1 } },
  ])('PLAY-008: sends $action at 0–0 without changing the shared lineups optimistically', async ({ action, label, score }) => {
    setGame();
    playConnected.set(false);
    const fixture = createPlayFixture();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const button = root.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!;
    const lineups = () => [...root.querySelectorAll('.lineup strong')].map((name) => name.textContent);
    const initialLineups = lineups();

    expect(button.disabled).toBe(true);
    button.click();
    expect(store.changePlay).not.toHaveBeenCalled();

    playConnected.set(true);
    fixture.detectChanges();
    expect(button.disabled).toBe(false);
    button.click();
    fixture.detectChanges();
    expect(store.changePlay).toHaveBeenCalledExactlyOnceWith(action, undefined);
    expect([...root.querySelectorAll<HTMLButtonElement>('.match-icon')].map((control) => control.disabled))
      .toEqual([true, true]);
    expect(lineups()).toEqual(initialLineups);

    await fixture.whenStable();
    playScore.set(score);
    fixture.detectChanges();
    expect(root.querySelectorAll('.match-icon')).toHaveLength(0);
  });

  it('PLAY-007: shows the restored selection after a confirmed shared result without starting another game', async () => {
    setGame();
    playScore.set({ red: 6, blue: 3 });
    playConfirming.set(true);
    store.changePlay.mockImplementation(async () => {
      playSelection.set(new Map([['p1', 'red'], ['p2', 'blue'], ['p3', 'any'], ['p4', 'any'], ['p5', 'any']]));
      playDraft.set(null);
      playScore.set({ red: 0, blue: 0 });
      playConfirming.set(false);
    });
    const fixture = createPlayFixture();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    root.querySelector<HTMLButtonElement>('.confirm-card .primary-button')!.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(store.changePlay).toHaveBeenCalledExactlyOnceWith('finish', undefined);
    expect(store.startPlay).not.toHaveBeenCalled();
    expect(root.querySelector('.match-view')).toBeNull();
    expect(root.querySelectorAll('.selected-red')).toHaveLength(1);
    expect(root.querySelectorAll('.selected-blue')).toHaveLength(1);
    expect(root.querySelectorAll('.selected-any')).toHaveLength(3);
  });

  it('PICK-007: shows a bench badge only for positive exclusions and authorized users', () => {
    drawExclusions.set(new Map([[players[0].id, 0], [players[1].id, 12]]));
    const fixture = createPlayFixture();
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    const badges = [...root.querySelectorAll<HTMLElement>('.draw-exclusions')];
    expect(badges.map((badge) => badge.textContent.trim())).toEqual(['12']);
    expect(badges[0].getAttribute('aria-label')).toBe('Esclusioni dall’estrazione: 12');
    expect(root.querySelector('[aria-label="Seleziona Player 1"]')?.hasAttribute('aria-describedby'))
      .toBe(false);
    expect(root.querySelector('[aria-label="Seleziona Player 2"]')?.getAttribute('aria-describedby'))
      .toBe(badges[0].id);

    companyUser.set(false);
    fixture.detectChanges();
    expect(root.querySelectorAll('.draw-exclusions')).toHaveLength(0);
    expect(root.querySelector('[aria-label="Seleziona Player 2"]')?.hasAttribute('aria-describedby'))
      .toBe(false);
  });

  it('lets signed-in players retry a failed snapshot without hiding player selection', async () => {
    playReady.set(false);
    playConnected.set(false);
    playSyncError.set('Sincronizzazione non riuscita.');
    const fixture = createPlayFixture();
    fixture.detectChanges();

    const retry = fixture.nativeElement.querySelector('.sync-retry button') as HTMLButtonElement;
    expect(retry.disabled).toBe(false);
    retry.click();
    fixture.detectChanges();
    expect(retry.disabled).toBe(true);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(retry.disabled).toBe(false);
    expect(fixture.nativeElement.querySelector('.selection-view')).not.toBeNull();

    setGame();
    playReady.set(true);
    playConnected.set(true);
    playSyncError.set(null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.match-view')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.sync-retry')).toBeNull();
  });

  it.each([false, true])('shows only player selection after logout (confirming=%s)', (confirming) => {
    setGame();
    playConfirming.set(confirming);
    companyUser.set(false);
    const fixture = createPlayFixture();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.selection-view')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.match-view')).toBeNull();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('.sync-retry')).toBeNull();
    expect(fixture.nativeElement.querySelector('.sync-banner')).toBeNull();
    expect(fixture.nativeElement.querySelector('[aria-label="Seleziona Player 1"]').disabled).toBe(true);
  });

  it('keeps the final shared score visible when confirmation fails', async () => {
    setGame();
    playScore.set({ red: 6, blue: 4 });
    playConfirming.set(true);
    store.changePlay.mockRejectedValue({ message: 'La partita è stata aggiornata.' });
    const fixture = createPlayFixture();
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.confirm-card .primary-button') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.querySelector('[role="alert"]')?.textContent).toContain('La partita è stata aggiornata.');
    expect(dialog.querySelector('h2')?.textContent).toContain('6');
    expect(fixture.nativeElement.querySelector('.blue-team .score-tap span').textContent).toBe('4');
    expect(dialog.querySelector('button')?.disabled).toBe(false);
  });

  it('keeps the shared game visible when cancellation fails', async () => {
    setGame();
    playScore.set({ red: 3, blue: 2 });
    store.changePlay.mockRejectedValue(new Error('Connessione non disponibile.'));
    const fixture = createPlayFixture();
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.match-toolbar button') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.selection-view')).toBeNull();
    expect(fixture.nativeElement.querySelector('.red-team .score-tap span').textContent).toBe('3');
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('Connessione non disponibile.');
  });

  it('shows start errors without discarding the local selection', async () => {
    playSelection.set(new Map(players.map((entry) => [entry.id, 'any' as const])));
    store.startPlay.mockRejectedValue(new Error('La partita è già iniziata.'));
    const fixture = createPlayFixture();
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.team-create-actions button') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.counter strong').textContent).toBe('5');
    expect(fixture.nativeElement.querySelectorAll('.selected-any')).toHaveLength(5);
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('La partita è già iniziata.');
    expect(fixture.nativeElement.querySelector('.team-create-actions button').disabled).toBe(false);
  });

  it.each([
    { red: [0, 3], blue: [1, 2], expected: ['+15/18', '-15/18', '+15/18', '-15/18'] },
    { red: [0, 1], blue: [2, 3], expected: ['+11/13', '-20/23', '+20/23', '-11/13'] },
  ])('rounds ELO preview bounds to whole numbers for $red versus $blue', ({ red, blue, expected }) => {
    playDraft.set({
      red: red.map((index) => players[index]),
      blue: blue.map((index) => players[index]),
      benched: [],
    });

    const fixture = createPlayFixture();
    fixture.detectChanges();

    expect(
      [...fixture.nativeElement.querySelectorAll('.elo-preview strong')].map(
        (value) => value.textContent?.trim(),
      ),
    ).toEqual(expected);
  });

  it('keeps the server score across navigation without resetting it', () => {
    setGame();
    playScore.set({ red: 3, blue: 2 });
    let fixture = createPlayFixture();
    fixture.detectChanges();
    fixture.destroy();

    playScore.set({ red: 4, blue: 2 });
    fixture = createPlayFixture();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.red-team .score-tap span').textContent).toBe('4');
    expect(fixture.nativeElement.querySelector('.blue-team .score-tap span').textContent).toBe('2');
  });
});

function createPlayFixture() {
  const fixture = TestBed.createComponent(PlayPageHost);
  fixture.detectChanges(false);
  return fixture;
}

function player(id: string, name: string, currentElo: number): Player {
  return {
    id,
    name,
    avatar_color: '#123456',
    type: 'male',
    current_elo: currentElo,
    current_win_streak: 0,
    active: true,
    created_at: '2026-07-29T00:00:00.000Z',
    updated_at: '2026-07-29T00:00:00.000Z',
  };
}
