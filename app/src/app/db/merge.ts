import { Backup } from './backup-format';
import { Player, Result } from './flechettes-db';

/** Données d'un appareil, hors réglages, qui ne se fusionnent pas. */
export type Dataset = Pick<Backup, 'players' | 'results' | 'deletedPlayers'>;

export interface Merge extends Dataset {
  addedPlayers: number;
  addedResults: number;
  /** Prénoms de cet appareil, supprimés sur l'autre. */
  removed: string[];
}

/** Une même personne, sous toutes les identités qu'elle a reçues. */
interface Person {
  local: Player[];
  incoming: Player[];
}

const NAME_MAX = 16;

export const sameName = (a: string, b: string): boolean =>
  a.localeCompare(b, 'fr', { sensitivity: 'base' }) === 0;

/** La date de création identifie un joueur sur tous les appareils ; `id` ne vaut que sur un seul. */
const identities = ({ createdAt, aliases }: Player) => [createdAt, ...(aliases ?? [])];

const byCreation = (a: Player, b: Player) => (a.createdAt < b.createdAt ? -1 : 1);

/** Le dernier renommage l'emporte ; sans renommage, le plus ancien joueur. Même choix sur chaque appareil. */
function nameOwner(a: Player, b: Player): Player {
  const [renamedA, renamedB] = [a.renamedAt ?? '', b.renamedAt ?? ''];
  if (renamedA !== renamedB) return renamedA > renamedB ? a : b;
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? a : b;
  return a.name <= b.name ? a : b;
}

/** Réunit les joueurs par identité, puis par prénom pour ceux créés séparément sur chaque appareil. */
function gather(local: Player[], incoming: Player[]): Person[] {
  let people: Person[] = local.map((player) => ({ local: [player], incoming: [] }));
  const unknown: Player[] = [];
  for (const player of incoming) {
    const ids = new Set(identities(player));
    const isSame = (person: Person) =>
      [...person.local, ...person.incoming].some((other) =>
        identities(other).some((id) => ids.has(id)),
      );
    const same = people.filter(isSame);
    if (!same.length) {
      unknown.push(player);
      continue;
    }
    people = [
      ...people.filter((person) => !same.includes(person)),
      {
        local: same.flatMap((person) => person.local),
        incoming: [...same.flatMap((person) => person.incoming), player],
      },
    ];
  }
  for (const player of unknown) {
    // Un joueur déjà reconnu dans l'autre sauvegarde y est distinct de celui-ci.
    const namesake = people.find(
      (person) =>
        !person.incoming.length && person.local.some((p) => sameName(p.name, player.name)),
    );
    if (namesake) namesake.incoming.push(player);
    else people.push({ local: [], incoming: [player] });
  }
  return people;
}

function unite({ local, incoming }: Person, newId: () => number): Player {
  const all = [...local, ...incoming];
  const { name, renamedAt } = all.reduce(nameOwner);
  const [createdAt, ...aliases] = [...new Set(all.flatMap(identities))].sort();
  // Chaque appareil garde ses propres photos.
  const photo = local.find((player) => player.photo)?.photo;
  return {
    id: local[0]?.id ?? newId(),
    name,
    createdAt,
    ...(aliases.length && { aliases }),
    ...(renamedAt && { renamedAt }),
    ...(photo && { photo }),
  };
}

/** Deux personnes distinctes ne portent jamais le même prénom : la plus récente reçoit un numéro. */
function distinguish(players: Player[]): Player[] {
  const done: Player[] = [];
  for (const player of [...players].sort(byCreation)) {
    let name = player.name;
    for (let n = 2; done.some((other) => sameName(other.name, name)); n++)
      name = `${player.name.slice(0, NAME_MAX - 1 - `${n}`.length)} ${n}`;
    done.push({ ...player, name });
  }
  return done;
}

/**
 * Ajoute à cet appareil ce que l'autre a en plus, sans doublon ni perte. Une partie est reconnue
 * à son joueur et à sa date. Une suppression faite d'un côté s'applique aussi de l'autre.
 */
export function merge(local: Dataset, incoming: Dataset): Merge {
  const deleted = new Set([...local.deletedPlayers, ...incoming.deletedPlayers]);
  const alive = ({ createdAt }: Player) => !deleted.has(createdAt);
  let lastId = Math.max(0, ...local.players.map(({ id }) => id));
  const people = gather(local.players.filter(alive), incoming.players.filter(alive));

  const localIds = new Map<number, number>();
  const incomingIds = new Map<number, number>();
  const players = people.map((person) => {
    const player = unite(person, () => ++lastId);
    for (const { id } of person.local) localIds.set(id, player.id);
    for (const { id } of person.incoming) incomingIds.set(id, player.id);
    return player;
  });

  const seen = new Set<string>();
  const collect = (results: Result[], ids: Map<number, number>) =>
    results.flatMap((result) => {
      const playerId = ids.get(result.playerId);
      const key = `${playerId} ${result.date}`;
      if (playerId === undefined || seen.has(key)) return [];
      seen.add(key);
      return [{ ...result, playerId }];
    });
  const own = collect(local.results, localIds);
  const added = collect(incoming.results, incomingIds).map((result) => {
    // Le numéro de ligne de l'autre appareil peut déjà servir ici.
    const copy = { ...result };
    delete copy.id;
    return copy;
  });

  return {
    players: distinguish(players),
    results: [...own, ...added],
    deletedPlayers: [...deleted].sort(),
    addedPlayers: people.filter((person) => !person.local.length).length,
    addedResults: added.length,
    removed: local.players.filter((player) => !alive(player)).map(({ name }) => name),
  };
}
