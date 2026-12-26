import { DOCUMENT, inject, Injectable, signal } from '@angular/core';

export type WakeLockState = 'off' | 'on' | 'refused' | 'unsupported';

/** Garde l'écran allumé. Le système lève le verrou en arrière-plan : on le redemande au retour. */
@Injectable({ providedIn: 'root' })
export class WakeLockService {
  private readonly document = inject(DOCUMENT);
  private readonly _wanted = signal(false);
  private readonly _state = signal<WakeLockState>('off');
  private sentinel: WakeLockSentinel | null = null;

  readonly wanted = this._wanted.asReadonly();
  readonly state = this._state.asReadonly();

  constructor() {
    this.document.addEventListener('visibilitychange', () => {
      if (this._wanted() && !this.sentinel) void this.request();
    });
  }

  async enable(): Promise<void> {
    this._wanted.set(true);
    if (!this.sentinel) await this.request();
  }

  async disable(): Promise<void> {
    this._wanted.set(false);
    this._state.set('off');
    await this.sentinel?.release();
  }

  private async request(): Promise<void> {
    const wakeLock = this.document.defaultView?.navigator.wakeLock;
    if (!wakeLock) {
      this._state.set('unsupported');
      return;
    }
    if (this.document.visibilityState !== 'visible') return;
    try {
      const sentinel = await wakeLock.request('screen');
      if (!this._wanted()) {
        await sentinel.release();
        return;
      }
      this.sentinel = sentinel;
      this._state.set('on');
      sentinel.addEventListener('release', () => {
        if (this.sentinel === sentinel) this.sentinel = null;
        this._state.set('off');
      });
    } catch {
      this._state.set('refused');
    }
  }
}
