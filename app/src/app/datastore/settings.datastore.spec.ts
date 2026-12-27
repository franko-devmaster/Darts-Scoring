import { TestBed } from '@angular/core/testing';
import { FlechettesDb } from '../db/flechettes-db';
import { SettingsRepository } from '../db/settings.repository';
import { SettingsDatastore } from './settings.datastore';

async function reopen(): Promise<SettingsDatastore> {
  TestBed.resetTestingModule();
  const store = TestBed.inject(SettingsDatastore);
  await store.load();
  return store;
}

describe('SettingsDatastore', () => {
  beforeEach(() => TestBed.inject(FlechettesDb).delete());

  it('load when nothing is stored should propose 501, double out, 2 sets of 3 legs', async () => {
    const sut = await reopen();
    expect(sut.setsDefaults()).toEqual({ start: 501, out: 'double', legs: 3, sets: 2 });
  });

  it('setSetsDefaults should survive closing the app', async () => {
    const config = { start: 301, out: 'single', legs: 2, sets: 4 } as const;
    await (await reopen()).setSetsDefaults(config);
    expect((await reopen()).setsDefaults()).toEqual(config);
  });

  it('setInputMode should survive closing the app, the board being the default', async () => {
    const sut = await reopen();
    expect(sut.inputMode()).toBe('board');
    await sut.setInputMode('keypad');
    expect((await reopen()).inputMode()).toBe('keypad');
  });

  it('setSetsDefaults when storage fails should keep the choice and report it', async () => {
    const sut = await reopen();
    vi.spyOn(TestBed.inject(SettingsRepository), 'saveSetsDefaults').mockRejectedValue(new Error());
    await sut.setSetsDefaults({ start: 101, out: 'single', legs: 1, sets: 1 });
    expect(sut.setsDefaults().start).toBe(101);
    expect(sut.saveFailed()).toBe(true);
  });
});
