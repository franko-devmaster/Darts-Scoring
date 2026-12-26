import { TestBed } from '@angular/core/testing';
import { SwUpdate } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { AppUpdateService } from './app-update.service';

function setup(isEnabled = true) {
  const versionUpdates = new Subject<{ type: string }>();
  const checkForUpdate = vi.fn(() => Promise.reject(new Error('hors ligne')));
  TestBed.configureTestingModule({
    providers: [{ provide: SwUpdate, useValue: { isEnabled, versionUpdates, checkForUpdate } }],
  });
  return { versionUpdates, checkForUpdate, sut: TestBed.inject(AppUpdateService) };
}

describe('AppUpdateService', () => {
  it('watch when a version is ready should expose it', () => {
    const { sut, versionUpdates } = setup();
    sut.watch();
    versionUpdates.next({ type: 'VERSION_DETECTED' });
    expect(sut.ready()).toBe(false);
    versionUpdates.next({ type: 'VERSION_READY' });
    expect(sut.ready()).toBe(true);
  });

  it('watch when the app comes back to the foreground should check for updates', () => {
    const { sut, checkForUpdate } = setup();
    sut.watch();
    document.dispatchEvent(new Event('visibilitychange'));
    expect(checkForUpdate).toHaveBeenCalledOnce();
  });

  it('watch when the service worker is disabled should do nothing', () => {
    const { sut, checkForUpdate, versionUpdates } = setup(false);
    sut.watch();
    document.dispatchEvent(new Event('visibilitychange'));
    expect(checkForUpdate).not.toHaveBeenCalled();
    expect(versionUpdates.observed).toBe(false);
  });
});
