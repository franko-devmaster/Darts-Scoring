import { TestBed } from '@angular/core/testing';
import { SwUpdate } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { AppUpdateService } from './app-update.service';

function setup({ isEnabled = true, check = async () => false } = {}) {
  const versionUpdates = new Subject<{ type: string }>();
  const checkForUpdate = vi.fn(check);
  TestBed.configureTestingModule({
    providers: [{ provide: SwUpdate, useValue: { isEnabled, versionUpdates, checkForUpdate } }],
  });
  return { versionUpdates, checkForUpdate, sut: TestBed.inject(AppUpdateService) };
}

const offline = () => Promise.reject(new Error('hors ligne'));

describe('AppUpdateService', () => {
  it('watch when a version is ready should expose it', () => {
    const { sut, versionUpdates } = setup();
    sut.watch();
    versionUpdates.next({ type: 'VERSION_DETECTED' });
    expect(sut.ready()).toBe(false);
    versionUpdates.next({ type: 'VERSION_READY' });
    expect(sut.ready()).toBe(true);
  });

  it('watch when the app comes back to the foreground should check silently', () => {
    const { sut, checkForUpdate } = setup({ check: offline });
    sut.watch();
    document.dispatchEvent(new Event('visibilitychange'));
    expect(checkForUpdate).toHaveBeenCalledOnce();
    expect(sut.state()).toBe('idle');
  });

  it('watch when the service worker is disabled should do nothing', () => {
    const { sut, checkForUpdate, versionUpdates } = setup({ isEnabled: false });
    sut.watch();
    document.dispatchEvent(new Event('visibilitychange'));
    expect(checkForUpdate).not.toHaveBeenCalled();
    expect(versionUpdates.observed).toBe(false);
  });

  it('check should be checking, then report that the app is current', async () => {
    const { sut, versionUpdates } = setup();
    sut.watch();
    const checking = sut.check();
    expect(sut.state()).toBe('checking');
    versionUpdates.next({ type: 'NO_NEW_VERSION_DETECTED' });
    await checking;
    expect(sut.state()).toBe('current');
  });

  it('check when a version is found should be ready', async () => {
    const { sut } = setup({ check: async () => true });
    await sut.check();
    expect(sut.state()).toBe('ready');
  });

  it('check when nothing confirms that the app is current should report a failure', async () => {
    const { sut } = setup({ check: async () => false });
    sut.watch();
    await sut.check();
    expect(sut.state()).toBe('failed');
  });

  it('check when it throws should report the failure', async () => {
    const { sut } = setup({ check: offline });
    await sut.check();
    expect(sut.state()).toBe('failed');
  });

  it('check when the service worker is disabled should report it', async () => {
    const { sut } = setup({ isEnabled: false });
    await sut.check();
    expect(sut.state()).toBe('unavailable');
  });

  it('check when a version is already waiting should keep it', async () => {
    const { sut, versionUpdates, checkForUpdate } = setup();
    sut.watch();
    versionUpdates.next({ type: 'VERSION_READY' });
    await sut.check();
    expect(sut.state()).toBe('ready');
    expect(checkForUpdate).not.toHaveBeenCalled();
  });

  it('check when a version becomes ready meanwhile should not hide it', async () => {
    let finish: (found: boolean) => void = () => undefined;
    const { sut, versionUpdates } = setup({
      check: () => new Promise((resolve) => (finish = resolve)),
    });
    sut.watch();
    const checking = sut.check();
    versionUpdates.next({ type: 'VERSION_READY' });
    finish(false);
    await checking;
    expect(sut.state()).toBe('ready');
  });
});
