import { AppError } from './i18n/text';
/** Reads an image file, centre-crops it square and returns a small JPEG data URL. */
export async function readPhoto(file: File, size = 360): Promise<string> {
  if (!file.type.startsWith('image/')) throw new AppError('toast.photo.type', 'Choose an image file (JPEG, PNG or WebP).');
  if (file.size > 15 * 1024 * 1024) throw new AppError('toast.photo.size', 'That image is over 15 MB.');

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new AppError('toast.photo.read', 'Could not read that image.'));
      el.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new AppError('toast.photo.read', 'Could not process that image.');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}
