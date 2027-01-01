import { parseBackup } from './backup-format';
import { Dataset } from './merge';
import { nextShared } from './shared-file';

const result = { start: 501, out: 'double', solo: false, won: true, sets: 1, legs: [] } as const;
const device = (id: number, date: string, photo?: string): Dataset => ({
  players: [{ id, name: 'Anna', createdAt: '2026-12-01T10:00:00.000Z', ...(photo && { photo }) }],
  results: [{ ...result, legs: [], id: 7, playerId: id, date }],
  deletedPlayers: [],
});
const [monday, tuesday] = ['2026-12-07T10:00:00.000Z', '2026-12-08T10:00:00.000Z'];

describe('nextShared', () => {
  it('should be a readable backup without photo', () => {
    const sut = nextShared(null, device(4, monday, 'data:image/jpeg;base64,AAAA'));
    expect(JSON.stringify(sut)).not.toContain('image');
    expect(parseBackup(JSON.stringify(sut))).toEqual(sut);
  });

  it('when the file already holds everything should write nothing', () => {
    const shared = nextShared(null, device(4, monday));
    expect(nextShared(shared, device(9, monday, 'photo'))).toBeNull();
  });

  it('when a device has one more game should add it to the others', () => {
    const shared = nextShared(null, device(4, monday));
    const next = nextShared(shared, device(1, tuesday));
    expect(next?.results.map(({ date }) => date)).toEqual([monday, tuesday]);
  });

  it('when the same game differs should leave the file as it is', () => {
    const shared = nextShared(null, device(4, monday));
    const local = device(4, monday);
    local.results[0] = { ...local.results[0], won: false };
    expect(nextShared(shared, local)).toBeNull();
  });
});
