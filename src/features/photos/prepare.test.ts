import { MAX_PHOTO_BYTES } from '../../domain/types';
import { decodeImage, fitWithin, PhotoProblem, preparePhoto, type ImageTools } from './prepare';

const file = (name: string, type: string, size = 1000) => new File([new Uint8Array(size)], name, { type });

/** Ferramentas falsas: "decodificam" com o tamanho dado e devolvem um JPEG do tamanho pedido. */
function tools({ width = 4032, height = 3024, decodes = true, jpegBytes = 300_000 } = {}) {
  const toJpeg = vi.fn<ImageTools['toJpeg']>(async () => new Blob([new Uint8Array(jpegBytes)], { type: 'image/jpeg' }));
  const fake: ImageTools = {
    decode: async () => {
      if (!decodes) throw new Error('formato não suportado');
      return { width, height, source: {} as CanvasImageSource };
    },
    toJpeg,
  };
  return { fake, toJpeg };
}

async function problemOf(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(PhotoProblem);
    return (error as PhotoProblem).code;
  }
  throw new Error('devia ter falhado');
}

describe('preparação da foto (WEB06)', () => {
  it('lado maior até 1600 px, mantendo a proporção; foto pequena não cresce', () => {
    expect(fitWithin(4032, 3024)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3024, 4032)).toEqual({ width: 1200, height: 1600 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it('reduz e converte para JPEG com qualidade 0,8', async () => {
    const { fake, toJpeg } = tools();
    const prepared = await preparePhoto(file('IMG_1.png', 'image/png'), fake);
    expect(prepared.mimeType).toBe('image/jpeg');
    expect(toJpeg).toHaveBeenCalledWith(expect.anything(), 1600, 1200, 0.8);
  });

  it('o que não é imagem é recusado antes de qualquer envio', async () => {
    expect(await problemOf(preparePhoto(file('nota.pdf', 'application/pdf'), tools().fake))).toBe('not_an_image');
  });

  it('HEIC que o navegador não lê vai como HEIC, se couber em 5 MB', async () => {
    const heic = file('IMG_2041.HEIC', '', 2_000_000);
    const prepared = await preparePhoto(heic, tools({ decodes: false }).fake);
    expect(prepared).toEqual({ blob: heic, mimeType: 'image/heic' });
  });

  it('HEIC ilegível e grande recebe orientação explícita', async () => {
    const heic = file('IMG_2041.heic', 'image/heic', MAX_PHOTO_BYTES + 1);
    expect(await problemOf(preparePhoto(heic, tools({ decodes: false }).fake))).toBe('heic_unreadable');
  });

  it('imagem comum que não abre é recusada', async () => {
    expect(await problemOf(preparePhoto(file('x.jpg', 'image/jpeg'), tools({ decodes: false }).fake))).toBe('unreadable');
  });

  it('acima de 5 MB depois da preparação: file_too_large', async () => {
    expect(await problemOf(preparePhoto(file('x.jpg', 'image/jpeg'), tools({ jpegBytes: MAX_PHOTO_BYTES + 1 }).fake))).toBe('file_too_large');
  });

  it('navegador que recusa a opção de orientação ainda lê a foto', async () => {
    const fakeBitmap = { width: 800, height: 600, close: vi.fn() } as unknown as ImageBitmap;
    const bitmap = vi.fn(async (_file: Blob, options?: ImageBitmapOptions) => {
      if (options) throw new TypeError('opção não suportada');
      return fakeBitmap;
    });
    const image = vi.fn();
    const decoded = await decodeImage(new Blob(), bitmap, image);
    expect(decoded.width).toBe(800);
    expect(bitmap).toHaveBeenCalledTimes(2);
    expect(image).not.toHaveBeenCalled();
  });

  it('sem createImageBitmap, lê pelo <img>', async () => {
    const image = vi.fn(async () => ({ width: 10, height: 20, source: {} as CanvasImageSource }));
    expect((await decodeImage(new Blob(), undefined, image)).height).toBe(20);
    const failing = vi.fn(async () => { throw new TypeError('não suportado'); });
    expect((await decodeImage(new Blob(), failing, image)).width).toBe(10);
    expect(failing).toHaveBeenCalledTimes(2);
  });
});
