import type { Route } from '@angular/router';
import { companyUserGuard } from './core/auth/company-user.guard';

export const appRoutes: Route[] = [
  {
    path: '',
    title: 'Nuova partita · Coppa Telenia',
    loadComponent: () =>
      import('./features/play/play-page').then((module) => module.PlayPage),
  },
  {
    path: 'changelog',
    title: 'Changelog · Coppa Telenia',
    loadComponent: () =>
      import('./features/changelog/changelog-page').then(
        (module) => module.ChangelogPage,
      ),
  },
  {
    path: 'classifiche',
    title: 'Classifiche · Coppa Telenia',
    loadComponent: () =>
      import('./features/analytics/analytics-page').then(
        (module) => module.AnalyticsPage,
      ),
  },
  {
    path: 'storico',
    title: 'Storico · Coppa Telenia',
    loadComponent: () =>
      import('./features/history/history-page').then(
        (module) => module.HistoryPage,
      ),
  },
  {
    path: 'giocatore/:id',
    title: 'Profilo giocatore · Coppa Telenia',
    loadComponent: () =>
      import('./features/player-detail/player-detail-page').then(
        (module) => module.PlayerDetailPage,
      ),
  },
  {
    path: 'giocatore/:id/modifica',
    title: 'Modifica giocatore · Coppa Telenia',
    canActivate: [companyUserGuard],
    loadComponent: () =>
      import('./features/players/players-page').then(
        (module) => module.PlayerEditPage,
      ),
  },
  {
    path: 'trofei',
    title: 'Trofei · Coppa Telenia',
    loadComponent: () =>
      import('./features/trophies/trophies-page').then(
        (module) => module.TrophiesPage,
      ),
  },
  {
    path: 'accedi',
    title: 'Accedi · Coppa Telenia',
    loadComponent: () =>
      import('./features/auth/login-page').then((module) => module.LoginPage),
  },
  {
    path: 'avatar-lab',
    title: 'Avatar Lab · Coppa Telenia',
    loadComponent: () =>
      import('./features/avatar-lab/avatar-lab-page').then(
        (module) => module.AvatarLabPage,
      ),
  },
  { path: '**', redirectTo: '' },
];
