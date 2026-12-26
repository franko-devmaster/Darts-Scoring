import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { WakeLockService } from './wake-lock.service';

class FakeSentinel extends EventTarget {
  async release(): Promise<void> {
    this.dispatchEvent(new Event('release'));
  }
}

function setup(wakeLock?: { request: () => Promise<FakeSentinel> }) {
  const document = Object.assign(new EventTarget(), {
    visibilityState: 'visible',
    defaultView: { navigator: { wakeLock } },
    querySelectorAll: () => [],
  });
  TestBed.configureTestingModule({ providers: [{ provide: DOCUMENT, useValue: document }] });
  return { document, sut: TestBed.inject(WakeLockService) };
}

describe('WakeLockService', () => {
  it('enable when the device has no wake lock should report unsupported', async () => {
    const { sut } = setup();
    await sut.enable();
    expect(sut.state()).toBe('unsupported');
  });

  it('enable when accepted should be on, then off after disable', async () => {
    const { sut } = setup({ request: async () => new FakeSentinel() });
    await sut.enable();
    expect(sut.state()).toBe('on');
    await sut.disable();
    expect(sut.state()).toBe('off');
    expect(sut.wanted()).toBe(false);
  });

  it('enable when refused should report refused without throwing', async () => {
    const { sut } = setup({ request: () => Promise.reject(new Error('NotAllowedError')) });
    await sut.enable();
    expect(sut.state()).toBe('refused');
  });

  it('visibilitychange when the system released the lock should request it again', async () => {
    const sentinels: FakeSentinel[] = [];
    const request = vi.fn(async () => {
      sentinels.push(new FakeSentinel());
      return sentinels[sentinels.length - 1];
    });
    const { sut, document } = setup({ request });
    await sut.enable();
    await sentinels[0].release();
    expect(sut.state()).toBe('off');

    document.dispatchEvent(new Event('visibilitychange'));
    await vi.waitFor(() => expect(sut.state()).toBe('on'));
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('disable while the request is pending should release the late lock', async () => {
    const late = new FakeSentinel();
    const release = vi.spyOn(late, 'release');
    let accept: (sentinel: FakeSentinel) => void = () => undefined;
    const { sut } = setup({ request: () => new Promise((resolve) => (accept = resolve)) });
    const enabling = sut.enable();
    await sut.disable();
    accept(late);
    await enabling;
    expect(release).toHaveBeenCalled();
    expect(sut.state()).toBe('off');
  });
});
