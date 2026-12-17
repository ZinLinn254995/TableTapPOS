import { BLUEPRINT_LIMITS } from '../types';

export interface CompressedImageResult {
  label: string;
  mimeType: 'image/webp' | 'image/jpeg';
  dataUrl: string;
  width: number;
  height: number;
}

const MAX_INPUT_FILE_BYTES = 15 * 1024 * 1024;
const TARGET_DATA_URL_LENGTH = 210_000;

function deriveImageLabel(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '').trim();
  const clean = withoutExt.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return (clean || 'Menu Photo').slice(0, BLUEPRINT_LIMITS.GALLERY_LABEL_MAX);
}

function loadHtmlImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read the selected image file.'));
    };
    img.src = objectUrl;
  });
}

function encodeCanvas(
  canvas: HTMLCanvasElement,
  mimeType: 'image/webp' | 'image/jpeg',
  quality: number
): string {
  return canvas.toDataURL(mimeType, quality);
}

function supportsWebpEncode(): boolean {
  try {
    const probe = document.createElement('canvas');
    probe.width = 2;
    probe.height = 2;
    return probe.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    return false;
  }
}

async function compressImageWithOptions(
  file: File,
  options: {
    maxDimensions: number[];
    qualities: number[];
    targetDataUrlLength: number;
    defaultLabel: string;
  }
): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }
  if (file.size > MAX_INPUT_FILE_BYTES) {
    throw new Error('Image file is too large (max 15 MB).');
  }

  let bitmap: ImageBitmap | null = null;
  let htmlImg: HTMLImageElement | null = null;
  let srcWidth = 0;
  let srcHeight = 0;

  if (typeof createImageBitmap === 'function') {
    try {
      bitmap = await createImageBitmap(file);
      srcWidth = bitmap.width;
      srcHeight = bitmap.height;
    } catch {
      bitmap = null;
    }
  }

  if (!bitmap) {
    htmlImg = await loadHtmlImage(file);
    srcWidth = htmlImg.naturalWidth || htmlImg.width;
    srcHeight = htmlImg.naturalHeight || htmlImg.height;
  }

  if (srcWidth <= 0 || srcHeight <= 0) {
    bitmap?.close();
    throw new Error('Could not determine image dimensions.');
  }

  const preferWebp = supportsWebpEncode();
  const mimeType: 'image/webp' | 'image/jpeg' = preferWebp ? 'image/webp' : 'image/jpeg';

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap?.close();
    throw new Error('Browser canvas is unavailable for image processing.');
  }

  let finalDataUrl = '';
  let finalWidth = srcWidth;
  let finalHeight = srcHeight;
  const label = file.name ? deriveImageLabel(file.name) : options.defaultLabel;

  try {
    for (const maxDim of options.maxDimensions) {
      const scale = Math.min(1, maxDim / Math.max(srcWidth, srcHeight));
      finalWidth = Math.max(1, Math.min(BLUEPRINT_LIMITS.GALLERY_DIMENSION_MAX, Math.round(srcWidth * scale)));
      finalHeight = Math.max(1, Math.min(BLUEPRINT_LIMITS.GALLERY_DIMENSION_MAX, Math.round(srcHeight * scale)));

      canvas.width = finalWidth;
      canvas.height = finalHeight;

      if (mimeType === 'image/jpeg') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, finalWidth, finalHeight);
      } else {
        ctx.clearRect(0, 0, finalWidth, finalHeight);
      }

      if (bitmap) {
        ctx.drawImage(bitmap, 0, 0, finalWidth, finalHeight);
      } else if (htmlImg) {
        ctx.drawImage(htmlImg, 0, 0, finalWidth, finalHeight);
      }

      for (const quality of options.qualities) {
        const candidate = encodeCanvas(canvas, mimeType, quality);
        finalDataUrl = candidate;
        if (candidate.length <= options.targetDataUrlLength) {
          return {
            label,
            mimeType,
            dataUrl: candidate,
            width: finalWidth,
            height: finalHeight,
          };
        }
      }
    }
  } finally {
    bitmap?.close();
  }

  if (!finalDataUrl || finalDataUrl.length > BLUEPRINT_LIMITS.GALLERY_DATA_URL_MAX) {
    throw new Error('Image could not be compressed small enough. Please choose a smaller photo.');
  }

  return {
    label,
    mimeType,
    dataUrl: finalDataUrl,
    width: finalWidth,
    height: finalHeight,
  };
}

export async function compressImageFile(file: File): Promise<CompressedImageResult> {
  return compressImageWithOptions(file, {
    maxDimensions: [760, 600, 480],
    qualities: [0.82, 0.72, 0.6, 0.5],
    targetDataUrlLength: TARGET_DATA_URL_LENGTH,
    defaultLabel: 'Menu Photo',
  });
}

export async function compressChatImageFile(file: File): Promise<CompressedImageResult> {
  return compressImageWithOptions(file, {
    maxDimensions: [1080, 840, 640, 480],
    qualities: [0.82, 0.72, 0.6, 0.5],
    targetDataUrlLength: 200_000,
    defaultLabel: 'Screenshot',
  });
}
