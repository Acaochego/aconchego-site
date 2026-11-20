import { MAX_PHOTO_BYTES } from '../../domain/types';

// Preparação da foto antes de subir (registration.md › Upload): lado maior até 1600 px,
// JPEG com qualidade 0,8. O resultado tem que caber em 5 MB (file_too_large).

export const MAX_SIDE = 1600;
export const JPEG_QUALITY = 0.8;

export type PreparedPhoto = { blob: Blob; mimeType: 'image/jpeg' | 'image/heic' };

export class PhotoProblem extends Error {
  constructor(readonly code: 'not_an_image' | 'unreadable' | 'heic_unreadable' | 'file_too_large', message: string) {
    super(message);
  }
}

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

/** HEIC às vezes chega sem tipo (Windows, alguns Androids): olha a extensão também. */
export function isHeic(file: File): boolean {
  return /image\/hei[cf]/.test(file.type) || /\.(heic|heif)$/i.test(file.name);
}

function isAccepted(file: File): boolean {
  return ACCEPTED.includes(file.type) || isHeic(file);
}

/** Tamanho final mantendo a proporção, com o lado maior até `max`. */
export function fitWithin(width: number, height: number, max = MAX_SIDE): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** O que depende do navegador, separado para os testes (o jsdom não decodifica imagem). */
export type ImageTools = {
  /** Decodifica a imagem; lança se o navegador não sabe ler o formato (HEIC no Chrome, por exemplo). */
  decode(file: Blob): Promise<{ width: number; height: number; source: CanvasImageSource; close?: () => void }>;
  /** Desenha no tamanho dado e devolve um JPEG. */
  toJpeg(source: CanvasImageSource, width: number, height: number, quality: number): Promise<Blob>;
};

type Decoded = Awaited<ReturnType<ImageTools['decode']>>;

const fromBitmap = (bitmap: ImageBitmap): Decoded =>
  ({ width: bitmap.width, height: bitmap.height, source: bitmap, close: () => bitmap.close() });

/** Pelo `<img>`: os navegadores atuais já aplicam a orientação da câmera (EXIF). */
async function decodeWithImage(file: Blob): Promise<Decoded> {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
  return { width: image.naturalWidth, height: image.naturalHeight, source: image, close: () => URL.revokeObjectURL(url) };
}

/**
 * Três tentativas, da melhor para a mais compatível: `createImageBitmap` com a orientação
 * da câmera; sem opções (navegadores que recusam o objeto de opções, como Safari antigo);
 * e pelo `<img>`. Só se as três falharem a imagem é tratada como ilegível.
 */
export async function decodeImage(
  file: Blob,
  bitmap: ((file: Blob, options?: ImageBitmapOptions) => Promise<ImageBitmap>) | undefined = globalThis.createImageBitmap,
  image: (file: Blob) => Promise<Decoded> = decodeWithImage,
): Promise<Decoded> {
  if (bitmap) {
    try { return fromBitmap(await bitmap(file, { imageOrientation: 'from-image' })); } catch { /* tenta o próximo */ }
    try { return fromBitmap(await bitmap(file)); } catch { /* tenta o próximo */ }
  }
  return image(file);
}

export const browserTools: ImageTools = {
  decode: (file) => decodeImage(file),
  async toJpeg(source, width, height, quality) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('sem canvas');
    // Fundo branco: PNG transparente não vira fundo preto no JPEG.
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.drawImage(source, 0, 0, width, height);
    return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('toBlob'))), 'image/jpeg', quality));
  },
};

const TOO_LARGE = 'A foto passa de 5 MB. Escolha outra ou tire uma nova.';

/**
 * Prepara a foto: reduz e converte para JPEG. HEIC que o navegador não lê vai como está
 * (o contrato aceita image/heic), se couber em 5 MB; senão, o tutor recebe a orientação.
 */
export async function preparePhoto(file: File, tools: ImageTools = browserTools): Promise<PreparedPhoto> {
  if (!isAccepted(file)) throw new PhotoProblem('not_an_image', 'Formato de imagem não aceito. Use JPG, PNG, WEBP ou HEIC.');

  let decoded: Awaited<ReturnType<ImageTools['decode']>>;
  try {
    decoded = await tools.decode(file);
  } catch {
    if (isHeic(file)) {
      if (file.size > MAX_PHOTO_BYTES) {
        throw new PhotoProblem('heic_unreadable', 'Não conseguimos preparar esta foto (formato HEIC) e ela passa de 5 MB. No iPhone, use Ajustes › Câmera › Formatos › "Mais compatível", ou escolha outra foto.');
      }
      return { blob: file, mimeType: 'image/heic' };
    }
    throw new PhotoProblem('unreadable', 'Não conseguimos abrir esta imagem. Escolha outra.');
  }

  try {
    const size = fitWithin(decoded.width, decoded.height);
    const blob = await tools.toJpeg(decoded.source, size.width, size.height, JPEG_QUALITY);
    if (blob.size > MAX_PHOTO_BYTES) throw new PhotoProblem('file_too_large', TOO_LARGE);
    return { blob, mimeType: 'image/jpeg' };
  } finally {
    decoded.close?.();
  }
}
