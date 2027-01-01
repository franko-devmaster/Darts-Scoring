import { Injectable } from '@angular/core';

/** Dépôt privé qui reçoit les données, et clé limitée à ce dépôt. */
export interface SyncAccess {
  /** `propriétaire/nom`. */
  repo: string;
  token: string;
}

export type SyncError = 'offline' | 'denied' | 'public' | 'unreadable' | 'failed';

export class SyncFailure extends Error {
  constructor(readonly reason: SyncError) {
    super(reason);
  }
}

export interface RemoteFile {
  text: string;
  /** Version lue : l'écriture est refusée si le fichier a changé depuis. */
  sha: string;
}

const PATH = 'flechettes.json';
const TIMEOUT_MS = 20_000;

function encode(text: string): string {
  return btoa(Array.from(new TextEncoder().encode(text), (b) => String.fromCharCode(b)).join(''));
}
function decode(base64: string): string {
  const binary = atob(base64.replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
}

/** Lit et écrit le fichier partagé par l'API de GitHub. Chaque écriture y laisse une version. */
@Injectable({ providedIn: 'root' })
export class GithubFileService {
  /** Refuse un dépôt inaccessible ou public : les prénoms et les parties y seraient visibles. */
  async check(access: SyncAccess): Promise<void> {
    const response = await this.request(access, '');
    if (!response.ok) throw this.failure(response);
    const { private: isPrivate } = (await response.json()) as { private?: unknown };
    if (isPrivate !== true) throw new SyncFailure('public');
  }

  /** Null tant qu'aucun appareil n'a rien envoyé. */
  async read(access: SyncAccess): Promise<RemoteFile | null> {
    const path = `/contents/${PATH}`;
    const response = await this.request(access, path, {
      headers: { Accept: 'application/vnd.github.object+json' },
    });
    if (response.status === 404) return null;
    if (!response.ok) throw this.failure(response);
    const file = (await response.json()) as { content?: string; encoding?: string; sha: string };
    if (file.encoding === 'base64') return { text: decode(file.content ?? ''), sha: file.sha };
    // Au-delà de 1 Mo, GitHub ne donne le contenu que sous sa forme brute.
    const raw = await this.request(access, path, {
      headers: { Accept: 'application/vnd.github.raw+json' },
    });
    if (!raw.ok) throw this.failure(raw);
    return { text: await raw.text(), sha: file.sha };
  }

  /** `conflict` si un autre appareil a écrit depuis la lecture. */
  async write(
    access: SyncAccess,
    text: string,
    sha: string | undefined,
  ): Promise<'saved' | 'conflict'> {
    const response = await this.request(access, `/contents/${PATH}`, {
      method: 'PUT',
      headers: { Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Synchronisation', content: encode(text), sha }),
    });
    if (response.status === 409 || response.status === 422) return 'conflict';
    if (!response.ok) throw this.failure(response);
    return 'saved';
  }

  private async request(
    { repo, token }: SyncAccess,
    path: string,
    init: RequestInit = {},
  ): Promise<Response> {
    try {
      // `ngsw-bypass` : le service worker ne transforme pas une coupure en réponse 504.
      return await fetch(`https://api.github.com/repos/${repo}${path}?ngsw-bypass=true`, {
        ...init,
        headers: { ...init.headers, Authorization: `Bearer ${token}` },
        // Sans quoi le navigateur resservirait une lecture vieille d'une minute.
        cache: 'no-store',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new SyncFailure('offline');
    }
  }

  private failure({ status }: Response): SyncFailure {
    return new SyncFailure([401, 403, 404].includes(status) ? 'denied' : 'failed');
  }
}
