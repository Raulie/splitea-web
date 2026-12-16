import { createSignal, type Accessor } from "solid-js";
import type { OpenedPdf } from "./receiptPdfEngine";

export interface ReceiptPage {
  tiles: string[];
  pointWidth: number | null;
}

export type ReceiptCoverStatus = "loading" | "ready" | "failed";

export interface ReceiptPages {
  isPdf: boolean;
  cover: Accessor<string | null>;
  coverStatus: Accessor<ReceiptCoverStatus>;
  pages: Accessor<ReceiptPage[]>;
  pagesDone: Accessor<boolean>;
  loadPages(): void;
}

const IMAGE_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);
const PDF_MIME = "application/pdf";
const MAX_PDF_PAGES = 30;

interface Entry {
  base64: string;
  mime: string;
  value: ReceiptPages | null;
  dispose(): void;
}

let current: Entry | null = null;

export function receiptMime(mimeType: string): string {
  return mimeType.split(";")[0]!.trim().toLowerCase();
}

export function receiptPages(base64: string, mimeType: string): ReceiptPages | null {
  const mime = receiptMime(mimeType);
  if (current && current.mime === mime && current.base64 === base64) return current.value;
  current?.dispose();
  current =
    mime === PDF_MIME
      ? pdfEntry(base64)
      : { base64, mime, value: IMAGE_MIME.has(mime) ? imagePages(base64, mime) : null, dispose() {} };
  return current.value;
}

function imagePages(base64: string, mime: string): ReceiptPages {
  const src = `data:${mime};base64,${base64}`;
  const pages = [{ tiles: [src], pointWidth: null }];
  return {
    isPdf: false,
    cover: () => src,
    coverStatus: () => "ready",
    pages: () => pages,
    pagesDone: () => true,
    loadPages() {},
  };
}

function pdfEntry(base64: string): Entry {
  const [cover, setCover] = createSignal<string | null>(null);
  const [coverStatus, setCoverStatus] = createSignal<ReceiptCoverStatus>("loading");
  const [pages, setPages] = createSignal<ReceiptPage[]>([]);
  const [pagesDone, setPagesDone] = createSignal(false);
  let opening: Promise<OpenedPdf> | null = null;
  let queue: Promise<void> = Promise.resolve();
  let pagesRequested = false;
  let disposed = false;

  const open = () =>
    (opening ??= import("./receiptPdfEngine").then((engine) => engine.openPdf(decodeBase64(base64))));

  const enqueue = (task: () => Promise<void>) => {
    queue = queue.then(task);
  };

  const drawCover = async () => {
    try {
      const pdf = await open();
      if (disposed) return;
      const blob = await pdf.renderCover();
      if (disposed) return;
      setCover(URL.createObjectURL(blob));
      setCoverStatus("ready");
    } catch {
      setCoverStatus("failed");
    }
  };

  const drawPages = async () => {
    try {
      const pdf = await open();
      const count = Math.min(pdf.pageCount, MAX_PDF_PAGES);
      for (let number = 1; number <= count && !disposed; number += 1) {
        const index = number - 1;
        await pdf.renderPage(number, (tile, pointWidth) => {
          if (disposed) return;
          const next = pages().slice();
          const page = next[index] ?? { tiles: [], pointWidth };
          next[index] = { ...page, tiles: [...page.tiles, URL.createObjectURL(tile)] };
          setPages(next);
        });
      }
    } catch {
      return;
    } finally {
      setPagesDone(true);
    }
  };

  whenIdle(() => enqueue(drawCover));

  return {
    base64,
    mime: PDF_MIME,
    value: {
      isPdf: true,
      cover,
      coverStatus,
      pages,
      pagesDone,
      loadPages() {
        if (pagesRequested) return;
        pagesRequested = true;
        enqueue(drawPages);
      },
    },
    dispose() {
      disposed = true;
      opening?.then(
        (pdf) => pdf.close(),
        () => {},
      );
      const urls = [cover(), ...pages().flatMap((page) => page.tiles)];
      setTimeout(() => urls.forEach((url) => url && URL.revokeObjectURL(url)), 1000);
    },
  };
}

function whenIdle(run: () => void) {
  if (typeof requestIdleCallback === "function") requestIdleCallback(run, { timeout: 1500 });
  else setTimeout(run, 200);
}

function decodeBase64(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}
