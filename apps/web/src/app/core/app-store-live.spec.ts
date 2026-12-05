import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AppStore } from './app-store.service';
import type { Database } from './database.types';
import { SupabaseService } from './supabase.service';

type Play = Database['public']['Tables']['active_play']['Row'];
type Snapshot = { data: Play; error: null };

const players = ['a', 'b', 'c', 'd', 'e'].map((id) => ({
  id,
  name: id,
  avatar_color: '#123456',
  type: 'male' as const,
  current_elo: 1000,
  current_win_streak: 0,
  active: true,
  created_at: '2026-11-05T10:00:00Z',
  updated_at: '2026-11-05T10:00:00Z',
}));

function state(revision: number, changes: Partial<Play> = {}): Play {
  return {
    id: true,
    round_id: 'round-one',
    revision,
    phase: 'playing',
    candidates: players.map((player) => player.id),
    red_preferences: ['a'],
    blue_preferences: ['c'],
    balance_by_elo: true,
    red_players: ['a', 'b'],
    blue_players: ['c', 'd'],
    red_score: 0,
    blue_score: 0,
    updated_at: '2026-11-05T10:00:00Z',
    ...changes,
  };
}

function setup(authorized = true) {
  let onState: (payload: { new: Play }) => void = () => undefined;
  let onStatus: (status: string) => void = () => undefined;
  let onSystem: (payload: { extension: string; status: string }) => void = () => undefined;
  const readSnapshot = vi.fn<() => Promise<Snapshot>>().mockResolvedValue({
    data: state(1), error: null,
  });
  const rpc = vi.fn();
  const rosterRead = vi.fn<(table: string) => void>();
  const companyUser = signal(authorized);
  const playSubscriptions = vi.fn();
  const client = {
    channel(name: string) {
      const channel = {
        state: 'joined',
        on(event: string, filter: { table?: string }, callback: unknown) {
          if (filter.table === 'active_play') onState = callback as typeof onState;
          if (event === 'system') onSystem = callback as typeof onSystem;
          return channel;
        },
        subscribe(callback?: typeof onStatus) {
          if (callback) onStatus = callback;
          if (name === 'active-play-live') playSubscriptions();
          return channel;
        },
      };
      return channel;
    },
    removeChannel: vi.fn().mockResolvedValue('ok'),
    rpc,
    from(table: string) {
      const roster = table === 'players' || table === 'players_with_draw_priority';
      if (roster) rosterRead(table);
      const data = table === 'players_with_draw_priority'
        ? players.map((player, excluded_count) => ({
            ...player, excluded_count, daily_bonus: 1, draw_priority: excluded_count + 1,
          }))
        : roster ? players : [];
      const result = { data, error: null };
      const query = {
        select: () => query,
        eq: () => query,
        order: () => Promise.resolve(result),
        single: async () => {
          const snapshot = await readSnapshot();
          if (table !== 'active_play_with_draw_priorities') return snapshot;
          return {
            ...snapshot,
            data: {
              ...snapshot.data,
              draw_priorities: [
                { id: 'a', excluded_count: 0, daily_bonus: 1, draw_priority: 1 },
                { id: 'e', excluded_count: 2, daily_bonus: 1, draw_priority: 3 },
              ],
            },
          };
        },
      };
      return query;
    },
  };
  TestBed.configureTestingModule({
    providers: [{
      provide: SupabaseService,
      useValue: { configured: signal(true), companyUser, client },
    }],
  });
  const store = TestBed.inject(AppStore);
  TestBed.tick();
  return {
    store, readSnapshot, rpc, companyUser, playSubscriptions, rosterRead,
    receive: (value: Play) => onState({ new: value }),
    status(value: string, databaseReady = true) {
      onStatus(value);
      if (value === 'SUBSCRIBED' && databaseReady) {
        onSystem({ extension: 'postgres_changes', status: 'ok' });
      }
    },
    system: (status: string) => onSystem({ extension: 'postgres_changes', status }),
  };
}

describe('AppStore shared game synchronization', () => {
  it('RANK-003: awards the same skin medal to equal ELOs, excluding players below ten games', async () => {
    const { store } = setup(false);
    await vi.waitFor(() => expect(store.loading()).toBe(false));
    const numbers = { wins: 5, losses: 5, goals_for: 30, goals_against: 30, goal_diff: 0, win_rate: 50 };
    store.statistics.set([
      { ...players[0], ...numbers, current_elo: 1300, games: 9 },
      { ...players[1], ...numbers, current_elo: 1200, games: 10 },
      { ...players[2], ...numbers, current_elo: 1200, games: 30 },
      { ...players[3], ...numbers, current_elo: 1199, games: 10 },
      { ...players[4], ...numbers, current_elo: 1198, games: 10 },
    ]);

    expect(players.map(({ id }) => store.globalMedalFor(id))).toEqual([
      null, 'gold', 'gold', 'bronze', null,
    ]);
  });

  it('does not read or subscribe to a game while logged out, including reconnect events', async () => {
    const { store, companyUser, playSubscriptions, readSnapshot, status } = setup(false);
    await store.retryPlaySync();
    window.dispatchEvent(new Event('online'));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(readSnapshot).not.toHaveBeenCalled();
    expect(playSubscriptions).not.toHaveBeenCalled();
    expect(store.playDraft()).toBeNull();
    companyUser.set(true);
    TestBed.tick();
    status('SUBSCRIBED');
    await vi.waitFor(() => expect(store.playConnected()).toBe(true));
    expect(store.playDraft()?.red.map((player) => player.id)).toEqual(['a', 'b']);
  });

  it('PICK-007: reads exclusions without the daily bonus or an extra roster request at sign-in', async () => {
    const { store, companyUser, rosterRead, status } = setup(false);
    await vi.waitFor(() => expect(store.loading()).toBe(false));
    expect(store.drawExclusions().size).toBe(0);
    expect(rosterRead).toHaveBeenCalledExactlyOnceWith('players');

    companyUser.set(true);
    TestBed.tick();
    status('SUBSCRIBED');
    await vi.waitFor(() => expect(store.playConnected()).toBe(true));
    expect(store.drawExclusions().get('a')).toBe(0);
    expect(store.drawExclusions().get('e')).toBe(2);
    expect(rosterRead).toHaveBeenCalledExactlyOnceWith('players');

    await store.refresh();
    expect(store.drawExclusions().get('a')).toBe(0);
    expect(store.drawExclusions().get('e')).toBe(4);
    expect(rosterRead.mock.calls).toEqual([['players'], ['players_with_draw_priority']]);

    companyUser.set(false);
    TestBed.tick();
    expect(store.drawExclusions().size).toBe(0);
  });

  it('clears the game on logout and ignores late events and pending snapshots', async () => {
    const { store, companyUser, readSnapshot, status, receive } = setup();
    let resolve!: (snapshot: Snapshot) => void;
    readSnapshot.mockReturnValueOnce(new Promise((done) => { resolve = done; }));
    status('SUBSCRIBED');
    companyUser.set(false);
    TestBed.tick();
    receive(state(9, { red_score: 5 }));
    resolve({ data: state(8, { red_score: 4 }), error: null });
    await Promise.resolve();
    expect(store.playDraft()).toBeNull();
    expect(store.playScore()).toEqual({ red: 0, blue: 0 });
    expect(store.playReady()).toBe(false);
    expect(store.playConnected()).toBe(false);
    companyUser.set(true);
    TestBed.tick();
    status('SUBSCRIBED');
    await vi.waitFor(() => expect(store.playConnected()).toBe(true));
    expect(store.playScore()).toEqual({ red: 0, blue: 0 });
  });

  it('loads an already running game including the shared bench and preferences', async () => {
    const { store, status } = setup();
    status('SUBSCRIBED');
    await vi.waitFor(() => expect(store.playConnected()).toBe(true));
    expect(store.playDraft()?.red.map((player) => player.id)).toEqual(['a', 'b']);
    expect(store.playDraft()?.benched.map((player) => player.id)).toEqual(['e']);
    expect(store.playSelection().get('a')).toBe('red');
    expect(store.playSelection().get('c')).toBe('blue');
  });

  it('PLAY-007: returns to the same selection after confirmation without starting a round', async () => {
    const { store, readSnapshot, status, rpc } = setup();
    readSnapshot.mockResolvedValueOnce({
      data: state(1, { phase: 'confirming', red_score: 6, blue_score: 4 }),
      error: null,
    });
    status('SUBSCRIBED');
    await vi.waitFor(() => expect(store.playConnected()).toBe(true));
    expect(store.playConfirming()).toBe(true);

    rpc.mockResolvedValueOnce({
      data: state(2, {
        phase: 'selection', round_id: null, red_players: [], blue_players: [],
      }),
      error: null,
    });
    await store.changePlay('finish');

    expect(store.playDraft()).toBeNull();
    expect(store.playScore()).toEqual({ red: 0, blue: 0 });
    expect([...store.playSelection()]).toEqual([
      ['a', 'red'], ['b', 'any'], ['c', 'blue'], ['d', 'any'], ['e', 'any'],
    ]);
    expect(store.teamPickingMode()).toBe('elo-balanced');
    expect(rpc).toHaveBeenCalledExactlyOnceWith('mutate_play', {
      p_round_id: 'round-one', p_expected_revision: 1, p_action: 'finish',
    });
  });

  it('does not replace a newer realtime score with a delayed initial snapshot', async () => {
    const { store, readSnapshot, receive, status } = setup();
    let resolve!: (snapshot: Snapshot) => void;
    readSnapshot.mockReturnValueOnce(new Promise((done) => { resolve = done; }));
    status('SUBSCRIBED');
    receive(state(4, { red_score: 3 }));
    resolve({ data: state(2, { red_score: 1 }), error: null });
    await vi.waitFor(() => expect(store.playConnected()).toBe(true));
    expect(store.playScore()).toEqual({ red: 3, blue: 0 });
    receive(state(3, { red_score: 2 }));
    expect(store.playScore()).toEqual({ red: 3, blue: 0 });
  });

  it('blocks offline edits and recovers missed scores on a new subscription', async () => {
    const { store, readSnapshot, status } = setup();
    status('SUBSCRIBED');
    await vi.waitFor(() => expect(store.playConnected()).toBe(true));
    status('CHANNEL_ERROR');
    await expect(store.changePlay('goal', 'red')).rejects.toThrow('sincronizzazione');
    expect(store.playScore()).toEqual({ red: 0, blue: 0 });
    readSnapshot.mockResolvedValueOnce({ data: state(7, { blue_score: 4 }), error: null });
    status('SUBSCRIBED');
    await vi.waitFor(() => expect(store.playConnected()).toBe(true));
    expect(store.playScore()).toEqual({ red: 0, blue: 4 });
    expect(store.playSyncError()).toBeNull();
  });

  it('rejects a stale command and displays the authoritative score instead of optimistic data', async () => {
    const { store, readSnapshot, status, rpc } = setup();
    status('SUBSCRIBED');
    await vi.waitFor(() => expect(store.playConnected()).toBe(true));
    rpc.mockResolvedValueOnce({ data: null, error: new Error('Partita aggiornata da un altro dispositivo') });
    readSnapshot.mockResolvedValueOnce({ data: state(2, { red_score: 1 }), error: null });
    await expect(store.changePlay('goal', 'red')).rejects.toThrow('altro dispositivo');
    expect(store.playScore()).toEqual({ red: 1, blue: 0 });
    expect(store.playConnected()).toBe(true);
  });

  it('waits for a fresh subscription before enabling edits after manual recovery', async () => {
    const { store, readSnapshot, status, receive } = setup();
    status('SUBSCRIBED');
    await vi.waitFor(() => expect(store.playConnected()).toBe(true));
    await store.retryPlaySync();
    expect(store.playConnected()).toBe(false);
    await expect(store.changePlay('goal', 'red')).rejects.toThrow('sincronizzazione');
    readSnapshot.mockResolvedValueOnce({ data: state(2, { red_score: 1 }), error: null });
    status('SUBSCRIBED');
    await vi.waitFor(() => expect(store.playConnected()).toBe(true));
    receive(state(3, { red_score: 2 }));
    expect(store.playScore()).toEqual({ red: 2, blue: 0 });
  });

  it('does not confuse a joined socket with an active database subscription', async () => {
    const { store, status, system } = setup();
    status('SUBSCRIBED', false);
    expect(store.playConnected()).toBe(false);
    system('error');
    expect(store.playSyncError()).toContain('Impossibile attivare');
    await expect(store.startPlay(['a', 'b', 'c', 'd'], [], [], 'random')).rejects.toThrow('sincronizzazione');
    system('ok');
    await vi.waitFor(() => expect(store.playConnected()).toBe(true));
    expect(store.playDraft()?.red.map((player) => player.id)).toEqual(['a', 'b']);
  });

  it('does not unlock editing when a snapshot completes after the connection was lost', async () => {
    const { store, readSnapshot, status } = setup();
    let resolve!: (snapshot: Snapshot) => void;
    readSnapshot.mockReturnValueOnce(new Promise((done) => { resolve = done; }));
    status('SUBSCRIBED');
    status('CHANNEL_ERROR');
    resolve({ data: state(1), error: null });
    await Promise.resolve();
    expect(store.playConnected()).toBe(false);
    await expect(store.startPlay(['a', 'b', 'c', 'd'], [], [], 'random')).rejects.toThrow('sincronizzazione');
  });
});
