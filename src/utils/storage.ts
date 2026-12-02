import { createSeedDatabase } from '../data/seedData';
import type { PosDatabase } from '../types/pos';
import { parseBackupJson } from './posLogic';

const STORAGE_KEY = 'atelier_caisse_pos_db_v1';

export function loadDatabase(): PosDatabase {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedDatabase();
      saveDatabase(seed);
      return seed;
    }
    const { data } = parseBackupJson(raw);
    if (!data) {
      const seed = createSeedDatabase();
      saveDatabase(seed);
      return seed;
    }
    return data;
  } catch {
    return createSeedDatabase();
  }
}

export function saveDatabase(db: PosDatabase): { ok: boolean; savedAt: string; error?: string } {
  const savedAt = new Date().toISOString();
  const payload: PosDatabase = {
    ...db,
    lastSavedAt: savedAt,
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { ok: true, savedAt };
  } catch {
    return {
      ok: false,
      savedAt,
      error: 'Espace de stockage local saturé. Exportez une sauvegarde JSON ou réduisez la taille des images.',
    };
  }
}

export function estimateStorageUsageKb(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) ?? '';
    return Math.round((raw.length * 2) / 1024);
  } catch {
    return 0;
  }
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

/**
 * Resizes an uploaded clothing photo into a crisp 600x600 JPEG data URL
 * so shopkeepers can add dozens of custom product photos without exhausting localStorage.
 */
export function compressImageFileToDataUrl(file: File, maxDimension = 600): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Impossible de lire le fichier image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format d’image non reconnu.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
