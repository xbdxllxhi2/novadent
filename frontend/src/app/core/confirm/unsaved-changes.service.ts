import { DestroyRef, Injectable, inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { ConfirmSave } from './confirm-save.service';

/**
 * Pages that edit text register here, so leaving (another page, signing out, closing the tab) asks
 * first. Routes use `unsavedChangesGuard`.
 */
@Injectable({ providedIn: 'root' })
export class UnsavedChanges {
  private readonly confirmSave = inject(ConfirmSave);
  private readonly tracked = new Set<() => boolean>();
  private alreadyAsked = false;

  constructor() {
    window.addEventListener('beforeunload', (event) => {
      if (this.pending()) event.preventDefault();
    });
  }

  /** Call from a component's constructor; stops with the component. */
  track(isDirty: () => boolean, destroyRef: DestroyRef): void {
    this.tracked.add(isDirty);
    destroyRef.onDestroy(() => this.tracked.delete(isDirty));
  }

  /** True when nothing is pending or the user accepts to lose it. */
  confirmLeave(): Promise<boolean> {
    if (this.alreadyAsked || !this.pending()) {
      this.alreadyAsked = false;
      return Promise.resolve(true);
    }
    return new Promise((resolve) =>
      this.confirmSave.discard(
        () => resolve(true),
        () => resolve(false),
      ),
    );
  }

  /** For an action that asks itself and then navigates: the guard must not ask again. */
  async confirmBeforeNavigating(): Promise<boolean> {
    const pending = this.pending();
    const leave = await this.confirmLeave();
    this.alreadyAsked = leave && pending;
    return leave;
  }

  private pending(): boolean {
    return [...this.tracked].some((isDirty) => isDirty());
  }
}

export const unsavedChangesGuard: CanDeactivateFn<unknown> = () =>
  inject(UnsavedChanges).confirmLeave();
