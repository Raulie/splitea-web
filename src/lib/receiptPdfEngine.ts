import { getDocument, GlobalWorkerOptions, version } from "pdfjs-dist/legacy/build/pdf.mjs";
import workerSrc from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = new URL(workerSrc, import.meta.url).href;

const resources = `${new URL(import.meta.url).origin}/pdfjs/${version}/`;

const COVER_SIDE = 1600;
const MIN_PAGE_WIDTH = 1200;
const MAX_PAGE_WIDTH = 1600;
const MIN_SCALE = 1.5;
const MAX_SCALE = 4;
const TILE_PIXELS = 4_000_000;
const MAX_PAGE_PIXELS = 48_000_000;

type PdfTask = ReturnType<typeof getDocument>;
type PdfDocument = Awaited<PdfTask["promise"]>;
type PdfPage = Awaited<ReturnType<PdfDocument["getPage"]>>;
type PdfViewport = ReturnType<PdfPage["getViewport"]>;

export interface OpenedPdf {
  pageCount: number;
  renderCover(): Promise<Blob>;
  renderPage(number: number, onTile: (tile: Blob, pointWidth: number) => void): Promise<void>;
  close(): void;
}

export async function openPdf(data: Uint8Array): Promise<OpenedPdf> {
  const task = getDocument({
    data,
    cMapUrl: `${resources}cmaps/`,
    standardFontDataUrl: `${resources}standard_fonts/`,
    wasmUrl: `${resources}wasm/`,
    iccUrl: `${resources}iccs/`,
    disableWorkerRendering: true,
  });
  const pdf = await task.promise;
  return {
    pageCount: pdf.numPages,
    async renderCover() {
      const page = await pdf.getPage(1);
      try {
        const base = page.getViewport({ scale: 1 });
        const scale = Math.min(MAX_SCALE, COVER_SIDE / Math.max(base.width, base.height));
        const viewport = page.getViewport({ scale });
        return await draw(page, viewport, pixels(viewport.width), 0, pixels(viewport.height));
      } finally {
        page.cleanup();
      }
    },
    async renderPage(number, onTile) {
      const page = await pdf.getPage(number);
      try {
        const base = page.getViewport({ scale: 1 });
        const wanted = Math.min(MAX_SCALE, Math.max(MIN_SCALE, pageWidthTarget() / base.width));
        const scale = Math.min(wanted, Math.sqrt(MAX_PAGE_PIXELS / (base.width * base.height)));
        const viewport = page.getViewport({ scale });
        const width = pixels(viewport.width);
        const height = pixels(viewport.height);
        const tileHeight = Math.max(256, Math.floor(TILE_PIXELS / width));
        for (let top = 0; top < height; top += tileHeight) {
          onTile(
            await draw(page, viewport, width, top, Math.min(tileHeight, height - top)),
            base.width,
          );
        }
      } finally {
        page.cleanup();
      }
    },
    close() {
      void task.destroy();
    },
  };
}

function pixels(length: number): number {
  return Math.max(1, Math.floor(length));
}

function pageWidthTarget(): number {
  const shown = Math.min(window.innerWidth, 920) * (window.devicePixelRatio || 1);
  return Math.min(MAX_PAGE_WIDTH, Math.max(MIN_PAGE_WIDTH, Math.round(shown)));
}

async function draw(
  page: PdfPage,
  viewport: PdfViewport,
  width: number,
  top: number,
  height: number,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  try {
    await page.render({
      canvas,
      viewport,
      transform: top > 0 ? [1, 0, 0, 1, 0, -top] : undefined,
    }).promise;
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (encoded) => (encoded ? resolve(encoded) : reject(new Error("page encode failed"))),
        "image/jpeg",
        0.92,
      );
    });
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
