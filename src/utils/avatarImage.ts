export const MAX_AVATAR_DATA_URL_LENGTH = 64_000;

export function sanitizePhotoUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length > MAX_AVATAR_DATA_URL_LENGTH) return '';

  if (
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)
  ) {
    return trimmed;
  }

  if (/^https:\/\/[^\s"'<>]+$/i.test(trimmed) && trimmed.length <= 500) {
    return trimmed;
  }

  return '';
}

export function getInitials(name: string): string {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'TR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export async function compressAvatarFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Seleziona un file immagine valido (JPG, PNG o WebP).');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('Immagine troppo grande (massimo 8 MB prima della compressione).');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Impossibile leggere il file immagine.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Formato immagine non supportato.'));
    el.src = dataUrl;
  });

  const targetSize = 160;
  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas non disponibile per elaborare la foto.');
  }

  // Center-crop square
  const srcMin = Math.min(img.width, img.height);
  const sx = Math.max(0, (img.width - srcMin) / 2);
  const sy = Math.max(0, (img.height - srcMin) / 2);
  ctx.fillStyle = '#07080B';
  ctx.fillRect(0, 0, targetSize, targetSize);
  ctx.drawImage(img, sx, sy, srcMin, srcMin, 0, 0, targetSize, targetSize);

  const qualities = [0.8, 0.65, 0.48];
  for (const q of qualities) {
    const compressed = canvas.toDataURL('image/jpeg', q);
    if (compressed.length <= MAX_AVATAR_DATA_URL_LENGTH) {
      return compressed;
    }
  }

  throw new Error('Foto ancora troppo pesante dopo la compressione. Usa un’immagine più leggera.');
}
