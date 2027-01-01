import { Player, Result } from './flechettes-db';
import { Dataset, merge } from './merge';

const at = (day: number) => `2026-12-${String(day).padStart(2, '0')}T10:00:00.000Z`;
const player = (id: number, name: string, day: number, more: Partial<Player> = {}): Player => ({
  id,
  name,
  createdAt: at(day),
  ...more,
});
const result = (playerId: number, day: number, id?: number): Result => ({
  ...(id && { id }),
  playerId,
  date: at(day),
  start: 501,
  out: 'double',
  solo: false,
  won: true,
  sets: 1,
  legs: [],
});
const data = (
  players: Player[],
  results: Result[] = [],
  deletedPlayers: string[] = [],
): Dataset => ({
  players,
  results,
  deletedPlayers,
});

/** Contenu sans ce qui est propre à un appareil : numéros et photos. */
const content = ({ players, results, deletedPlayers }: Dataset) => ({
  players: players
    .map(({ name, createdAt, aliases }) => `${createdAt} ${name} ${aliases ?? ''}`)
    .sort(),
  results: results
    .map(({ playerId, date }) => `${players.find(({ id }) => id === playerId)?.createdAt} ${date}`)
    .sort(),
  deletedPlayers,
});

describe('merge', () => {
  it('when both devices played should keep every game once', () => {
    const ipad = data([player(1, 'Anna', 1)], [result(1, 10, 1), result(1, 11, 2)]);
    const iphone = data([player(7, 'Anna', 1)], [result(7, 10, 1), result(7, 12, 2)]);
    const sut = merge(ipad, iphone);
    expect(sut.results.map(({ playerId, date }) => [playerId, date])).toEqual([
      [1, at(10)],
      [1, at(11)],
      [1, at(12)],
    ]);
    expect(sut).toMatchObject({ addedPlayers: 0, addedResults: 1, removed: [] });
    expect(sut.results[2].id).toBeUndefined();
  });

  it('when repeated should change nothing', () => {
    const iphone = data(
      [player(1, 'Anna', 3), player(2, 'Zoé', 4)],
      [result(1, 12), result(2, 12)],
    );
    const once = merge(data([player(1, 'Anna', 1)], [result(1, 10)]), iphone);
    const twice = merge(once, iphone);
    expect(content(twice)).toEqual(content(once));
    expect(twice).toMatchObject({ addedPlayers: 0, addedResults: 0 });
  });

  it('when a player was created on each device should recognise the name', () => {
    const sut = merge(
      data([player(1, 'Zoé', 2)], [result(1, 10)]),
      data([player(1, 'Anna', 1), player(2, 'zoe', 3)], [result(1, 11), result(2, 12)]),
    );
    expect(sut.players).toEqual([player(2, 'Anna', 1), player(1, 'Zoé', 2, { aliases: [at(3)] })]);
    expect(sut.results.map(({ playerId }) => playerId)).toEqual([1, 2, 1]);
  });

  it('when a player recognised by name is then renamed should still recognise both', () => {
    const iphone = data([player(1, 'Anna', 3)], [result(1, 12)]);
    const ipad = merge(data([player(1, 'Anna', 1)]), iphone);
    const renamed = data([{ ...ipad.players[0], name: 'Annie', renamedAt: at(20) }], ipad.results);
    expect(merge(iphone, renamed).players).toMatchObject([{ id: 1, name: 'Annie' }]);
    expect(merge(renamed, iphone).players).toMatchObject([{ id: 1, name: 'Annie' }]);
  });

  it('when both renamed the same player should keep the last name', () => {
    const before = data([player(1, 'Anne', 1, { renamedAt: at(5) })]);
    const after = data([player(1, 'Annie', 1, { renamedAt: at(6) })]);
    expect(merge(before, after).players[0].name).toBe('Annie');
    expect(merge(after, before).players[0].name).toBe('Annie');
  });

  it('when one player takes the former name of another should not mix them up', () => {
    const ipad = data([player(1, 'Anna', 1)], [result(1, 10)]);
    const iphone = data(
      [player(1, 'Annie', 1, { renamedAt: at(5) }), player(2, 'Anna', 6)],
      [result(1, 11), result(2, 12)],
    );
    const sut = merge(ipad, iphone);
    expect(sut.players.map(({ id, name }) => [id, name])).toEqual([
      [1, 'Annie'],
      [2, 'Anna'],
    ]);
    expect(sut.results.map(({ playerId }) => playerId)).toEqual([1, 1, 2]);
  });

  it('when two different players end up with the same name should number the newest', () => {
    const name = 'Maximilien-Louis';
    const ipad = data([player(1, name, 1), player(2, 'Marc', 2)]);
    const iphone = data([player(2, name, 2, { renamedAt: at(5) })]);
    expect(merge(ipad, iphone).players.map((p) => p.name)).toEqual([name, 'Maximilien-Lou 2']);
  });

  it('when a player was deleted on one side should delete it and its games everywhere', () => {
    const kept = data([player(1, 'Anna', 1), player(2, 'Marc', 2)], [result(1, 10), result(2, 10)]);
    const removed = data([player(2, 'Marc', 2)], [result(2, 10)], [at(1)]);
    for (const sut of [merge(kept, removed), merge(removed, kept)]) {
      expect(sut.players.map(({ name }) => name)).toEqual(['Marc']);
      expect(sut.results).toHaveLength(1);
      expect(sut.deletedPlayers).toEqual([at(1)]);
    }
    expect(merge(kept, removed).removed).toEqual(['Anna']);
  });

  it('when a deleted player was created again should keep the new one', () => {
    const old = data([player(1, 'Anna', 1)], [result(1, 10)]);
    const recreated = data([player(3, 'Anna', 15)], [result(3, 16)], [at(1)]);
    const sut = merge(old, recreated);
    expect(sut.players).toMatchObject([{ name: 'Anna', createdAt: at(15) }]);
    expect(sut.results.map(({ date }) => date)).toEqual([at(16)]);
  });

  it('should keep the photos of this device and never take those of the other', () => {
    const sut = merge(
      data([player(1, 'Anna', 1, { photo: 'ici' }), player(2, 'Marc', 2)]),
      data([
        player(1, 'Anna', 1, { photo: 'ailleurs' }),
        player(2, 'Marc', 2, { photo: 'ailleurs' }),
        player(3, 'Zoé', 3, { photo: 'ailleurs' }),
      ]),
    );
    expect(sut.players.map(({ photo }) => photo)).toEqual(['ici', undefined, undefined]);
  });

  it('when three devices merge in any order should end up with the same content', () => {
    const devices = [
      data([player(1, 'Anna', 2), player(2, 'Marc', 3)], [result(1, 10), result(2, 10)]),
      data([player(1, 'anna', 1), player(2, 'Léo', 4)], [result(1, 11), result(2, 11)], [at(3)]),
      data([player(5, 'Anna', 5), player(6, 'Léo', 6)], [result(5, 12), result(6, 10)]),
    ];
    const orders = [
      [0, 1, 2],
      [0, 2, 1],
      [1, 0, 2],
      [1, 2, 0],
      [2, 0, 1],
      [2, 1, 0],
    ];
    const outcomes = orders.map(([a, b, c]) =>
      content(merge(merge(devices[a], devices[b]), devices[c])),
    );
    for (const outcome of outcomes) expect(outcome).toEqual(outcomes[0]);
    expect(outcomes[0].players).toHaveLength(2);
    expect(outcomes[0].results).toHaveLength(5);
  });
});
