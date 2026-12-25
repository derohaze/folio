// Shared helpers that turn an uploaded image file into a small data URL that
// can be stored in project data and exported to PDF, Word and Excel.
export type PickedImage = { src: string; width: number; height: number; mime: 'png' | 'jpeg' };

const MAX_FILE_BYTES = 5_000_000;

export async function readImageFile(file: File | undefined | null, maxSize = 1000): Promise<PickedImage> {
  if (!file) throw Error('No file');
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > MAX_FILE_BYTES) throw Error('Unsupported image');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error('Canvas unavailable');
    ctx.drawImage(image, 0, 0, width, height);
    let src = '';
    let mime: PickedImage['mime'] = 'png';
    if (file.type === 'image/png') {
      src = canvas.toDataURL('image/png');
      if (src.length > 1_400_000) src = '';
    }
    if (!src) {
      // Fill a white backdrop behind the image before JPEG encoding.
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'source-over';
      src = canvas.toDataURL('image/jpeg', 0.84);
      mime = 'jpeg';
    }
    if (src.length > 7_000_000) throw Error('Image too large');
    return { src, width, height, mime };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function dataUrlBytes(src: string): number[] | null {
  const match = /^data:image\/(?:png|jpe?g|webp);base64,([\s\S]+)$/i.exec(src || '');
  if (!match) return null;
  try {
    const binary = atob(match[1].replace(/\s+/g, ''));
    const bytes = new Array<number>(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

export function dataUrlMime(src: string): 'png' | 'jpg' | 'jpeg' | 'webp' | null {
  const match = /^data:image\/(png|jpe?g|webp);base64,/i.exec(src || '');
  if (!match) return null;
  const value = match[1].toLowerCase();
  return value === 'jpg' || value === 'jpeg' ? 'jpg' : value as 'png' | 'webp';
}

export function isImageFile(file: File | null | undefined): file is File {
  return !!file && file.type.startsWith('image/');
}
