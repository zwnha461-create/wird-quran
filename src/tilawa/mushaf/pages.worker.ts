/**
 * Sets and draws mushaf pages off the main thread, so a riffle doesn't stutter while its pages are drawn. Replies with
 * the page's layout and bitmaps of the printed page (and, when asked, the bare page). Replies `unsupported` where a
 * worker can't draw text (no OffscreenCanvas or no fonts in workers); the main thread draws pages itself then.
 */

import { FONT, inkPage, layoutPage, type Ayah, type Printed } from "./page";

export type PageRequest = { id: number; page: number; ayahs: Ayah[] | null; head: [string, string]; printed: Printed | null; next: string; scale: number; bare: boolean; fontUrl?: string };

let readyPromise: Promise<void> | null = null;
function ensureFont(customUrl?: string): Promise<void> {
  if (!readyPromise) {
    readyPromise = (async () => {
      const fonts = (self as unknown as { fonts?: FontFaceSet }).fonts;
      if (typeof OffscreenCanvas === "undefined" || !fonts) throw new Error("unsupported");
      const url = customUrl ?? new URL("../tilawa-data/amiri-quran.woff2", self.location.href).href;
      fonts.add(await new FontFace(FONT.replace(/"/g, ""), `url(${url})`).load());
    })();
  }
  return readyPromise;
}

self.onmessage = async (e: MessageEvent<PageRequest>) => {
  const { id, page, ayahs, head, printed, next, scale, bare, fontUrl } = e.data;
  const ready = ensureFont(fontUrl);
  try {
    await ready;
  } catch {
    return postMessage({ id, unsupported: true });
  }
  const lay = layoutPage(page, ayahs, head, printed, next);
  const { base, inked } = inkPage(lay, scale);
  const out = { id, lay, inked: (inked as OffscreenCanvas).transferToImageBitmap(), base: bare ? (base as OffscreenCanvas).transferToImageBitmap() : null };
  postMessage(out, { transfer: out.base ? [out.inked, out.base] : [out.inked] });
};
