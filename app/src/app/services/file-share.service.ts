import { Injectable } from '@angular/core';

/** Certains navigateurs lisent l'adresse du fichier après coup : on la garde une minute. */
const DOWNLOAD_URL_LIFETIME_MS = 60_000;

@Injectable({ providedIn: 'root' })
export class FileShareService {
  /** Feuille de partage si possible, sinon téléchargement. */
  async deliver(file: File): Promise<'shared' | 'downloaded' | 'cancelled'> {
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return 'shared';
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
      }
    }
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_URL_LIFETIME_MS);
    return 'downloaded';
  }
}
