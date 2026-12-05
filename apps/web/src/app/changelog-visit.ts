import { DOCUMENT } from '@angular/common';
import { computed, inject, Injectable, signal } from '@angular/core';
import { APP_VERSION } from './app-version';

const STORAGE_KEY = 'lastOpenedVersion';
const RELEASE_VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const currentRelease = APP_VERSION.split('.').map(Number);

@Injectable({ providedIn: 'root' })
export class ChangelogVisit {
  private readonly window = inject(DOCUMENT).defaultView;
  private readonly lastOpenedVersion = signal(this.loadVersion());

  readonly hasNewVersion = computed(() => {
    const opened = this.lastOpenedVersion()?.match(RELEASE_VERSION);
    if (!opened) return true;

    for (const [index, current] of currentRelease.entries()) {
      const previous = Number(opened[index + 1]);
      if (current !== previous) return current > previous;
    }
    return false;
  });

  markOpened(): void {
    this.lastOpenedVersion.set(APP_VERSION);
    try {
      this.window?.localStorage.setItem(STORAGE_KEY, APP_VERSION);
    } catch {
      // Some browser settings deny storage; keep the visit for the current page session.
    }
  }

  syncStorage(event: StorageEvent): void {
    if (event.key === STORAGE_KEY || event.key === null) {
      this.lastOpenedVersion.set(this.loadVersion());
    }
  }

  private loadVersion(): string | null {
    try {
      return this.window?.localStorage.getItem(STORAGE_KEY) ?? null;
    } catch {
      return null;
    }
  }
}
