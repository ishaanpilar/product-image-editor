// Uses pica (WASM/JS Lanczos) for sharp downscaling. pica is loaded lazily.
// For up-sampling we fall back to native bilinear (your DSLR shots are always >= target).

interface PicaInstance {
  resize(
    src: HTMLCanvasElement | HTMLImageElement,
    dst: HTMLCanvasElement,
    opts?: { filter?: string; unsharpAmount?: number }
  ): Promise<HTMLCanvasElement>;
}

let _pica: PicaInstance | null = null;

async function getPica(): Promise<PicaInstance> {
  if (_pica) return _pica;
  const mod = await import("pica");
  const factory = (mod as unknown as { default: () => PicaInstance }).default;
  _pica = factory();
  return _pica;
}

export async function resampleSquare(
  src: OffscreenCanvas,
  size: number
): Promise<OffscreenCanvas> {
  if (src.width === size && src.height === size) return src;

  const dst = new OffscreenCanvas(size, size);

  // pica's typings expect HTMLCanvasElement; OffscreenCanvas works at runtime in modern Chromium.
  // For broader support, copy into a temporary HTMLCanvasElement.
  const srcEl = offscreenToHTML(src);
  const dstEl = document.createElement("canvas");
  dstEl.width = size;
  dstEl.height = size;

  if (size <= src.width) {
    const pica = await getPica();
    await pica.resize(srcEl, dstEl, {
      filter: "lanczos3",
      unsharpAmount: 0,
    });
  } else {
    const ctx = dstEl.getContext("2d")!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(srcEl, 0, 0, size, size);
  }

  // Copy back to OffscreenCanvas.
  const dctx = dst.getContext("2d")!;
  dctx.drawImage(dstEl, 0, 0);
  return dst;
}

function offscreenToHTML(src: OffscreenCanvas): HTMLCanvasElement {
  const el = document.createElement("canvas");
  el.width = src.width;
  el.height = src.height;
  el.getContext("2d")!.drawImage(src, 0, 0);
  return el;
}
