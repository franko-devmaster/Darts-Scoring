import { Injectable } from '@angular/core';

const SIDE = 256;
const QUALITY = 0.8;

/** Plus grand carré centré dans une image. */
export function centeredSquare(width: number, height: number) {
  const side = Math.min(width, height);
  return { x: (width - side) / 2, y: (height - side) / 2, side };
}

/** Réduit une photo de l'iPad à une petite image carrée, assez légère pour la sauvegarde. */
@Injectable({ providedIn: 'root' })
export class PhotoService {
  /** L'image en `data:`, null si le fichier n'est pas une image lisible. */
  async reduce(file: Blob): Promise<string | null> {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const { x, y, side } = centeredSquare(image.naturalWidth, image.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = SIDE;
      const context = canvas.getContext('2d');
      if (!context || !side) return null;
      context.fillStyle = '#fff';
      context.fillRect(0, 0, SIDE, SIDE);
      context.drawImage(image, x, y, side, side, 0, 0, SIDE, SIDE);
      return canvas.toDataURL('image/jpeg', QUALITY);
    } catch {
      return null;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}
