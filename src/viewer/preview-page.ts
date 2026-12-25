import { Parser } from "htmlparser2";
import { getChatPreviewUrl } from "./shared";

export const PREVIEW_PAGE_TIMEOUT_MS = 8000;
export const MAX_PREVIEW_PAGE_SIZE = 512 * 1024;
export interface PreviewPage {
  html: string;
  url: string;
}
export type ResolvePreviewPage = (url: string) => Promise<string | null>;

// Metadata can be supplied by any public HTTPS page; keep query parameters and reject credentials.
export function getPreviewPageUrl(value: unknown): string | null {
  if (typeof value !== "string" || !getChatPreviewUrl(value)) return null;
  const url = new URL(value);
  url.hash = "";
  return url.href;
}

export async function loadPreviewPage(
  value: unknown,
  fetcher: (url: string, init: RequestInit) => Promise<Response> = fetch,
): Promise<PreviewPage | null> {
  const url = getPreviewPageUrl(value);
  if (!url) return null;
  try {
    const response = await fetcher(url, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      signal: AbortSignal.timeout(PREVIEW_PAGE_TIMEOUT_MS),
    });
    const finalUrl = getPreviewPageUrl(response.url || url);
    if (!finalUrl || !response.ok || !/^text\/html(?:;|$)/i.test(response.headers.get("content-type") ?? "")) {
      await response.body?.cancel();
      return null;
    }
    const reader = response.body?.getReader();
    if (!reader) return null;
    const decoder = new TextDecoder();
    let size = 0;
    let html = "";
    try {
      while (true) {
        const { done, value: chunk } = await reader.read();
        if (done) return { html: html + decoder.decode(), url: finalUrl };
        const part = chunk.subarray(0, MAX_PREVIEW_PAGE_SIZE - size);
        size += part.byteLength;
        html += decoder.decode(part, { stream: true });
        if (size === MAX_PREVIEW_PAGE_SIZE || /<\/head\s*>/i.test(html)) {
          return { html, url: finalUrl };
        }
      }
    } finally {
      await reader.cancel();
    }
  } catch {
    return null;
  }
}

export function extractPreviewImage(html: string, pageUrl: string): string | null {
  if (html.length > MAX_PREVIEW_PAGE_SIZE) return null;
  // Only collect metadata. Never construct DOM from remote HTML.
  let baseUrl = pageUrl;
  let base: string | undefined;
  const metadata: Record<string, string>[] = [];
  new Parser({
    onopentag(name, attrs) {
      if (name === "base") base ??= attrs.href;
      if (name === "meta") metadata.push(attrs);
    },
  }).end(html);
  if (base) {
    try {
      baseUrl = getChatPreviewUrl(new URL(base, pageUrl).href) ?? pageUrl;
    } catch {
      // Ignore invalid base URLs.
    }
  }

  for (const name of ["og:image:secure_url", "og:image", "og:image:url", "twitter:image", "twitter:image:src"]) {
    for (const meta of metadata) {
      if ((meta.property ?? meta.name)?.toLowerCase() !== name) continue;
      const content = meta.content?.trim();
      if (!content) continue;
      try {
        const url = getChatPreviewUrl(new URL(content, baseUrl).href);
        if (url) return url;
      } catch {
        // Try the next metadata candidate.
      }
    }
  }
  return null;
}

export async function resolvePreviewPage(url: string): Promise<string | null> {
  const page = await loadPreviewPage(url);
  return page && extractPreviewImage(page.html, page.url);
}

export function createPreviewPageResolver(load: ResolvePreviewPage): ResolvePreviewPage {
  const cache = new Map<string, Promise<string | null>>();
  return (value) => {
    const url = getPreviewPageUrl(value);
    if (!url) return Promise.resolve(null);
    const previous = cache.get(url);
    if (previous) return previous;
    const pending = Promise.resolve()
      .then(() => load(url))
      .catch(() => null)
      .then((image) => {
        if (!image && cache.get(url) === pending) cache.delete(url);
        return image;
      });
    cache.set(url, pending);
    if (cache.size > 128) cache.delete(cache.keys().next().value!);
    return pending;
  };
}
