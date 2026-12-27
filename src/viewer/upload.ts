import { localize } from "./i18n";
import { defaults, selectedUploader, type Uploaders } from "./uploaders";
import { MAX_IMAGE_SIZE, getChatPreviewUrl, errorMessage, getUploaderImageUrl, validateImage } from "./shared";
import { UPLOAD_TIMEOUT_MS } from "./config";

export function decodeImage(payload: unknown): File {
  if (!payload || typeof payload !== "object") throw new Error("Invalid image data.");
  const { name, mimeType, base64 } = payload as Record<string, unknown>;
  if (typeof name !== "string" || name.length > 255 || typeof mimeType !== "string" || typeof base64 !== "string") {
    throw new Error("Invalid image data.");
  }
  if (base64.length > 4 * Math.ceil(MAX_IMAGE_SIZE / 3)) throw new Error("The image exceeds the 25 MiB size limit.");
  if (base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(base64)) {
    throw new Error("The image is corrupted.");
  }
  let binary: string;
  try {
    binary = atob(base64);
  } catch {
    throw new Error("The image is corrupted.");
  }
  validateImage(mimeType, binary.length);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new File([bytes], name, { type: mimeType });
}

export function parseUploadUrl(body: unknown): string {
  const link = (body as { data?: { link?: unknown } } | null)?.data?.link;
  if (typeof link !== "string") throw new Error("Twir did not return an image link.");
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    throw new Error("Twir returned an invalid link.");
  }
  const imageUrl = getUploaderImageUrl(url.href);
  if (!imageUrl) throw new Error("Twir returned an unexpected link.");
  // The public API examples currently use http; never insert an insecure URL.
  return imageUrl;
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export class UploadHttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

// Background can decode once before refreshing credentials and reuse the File.
export async function uploadFile(
  file: File,
  fetcher: Fetch = fetch,
  timeoutMs = UPLOAD_TIMEOUT_MS,
  accessToken?: string,
  config: Uploaders = defaults,
): Promise<string> {
  const profile = selectedUploader(config, accessToken);
  validateImage(file.type, file.size);
  const form = new FormData();
  form.append(profile.field, file);
  let response: Response;
  try {
    response = await fetcher(profile.endpoint, {
      method: "POST",
      ...(profile.value ? { headers: { [profile.header]: profile.value } } : {}),
      body: form,
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name)) {
      throw new Error(`${profile.name} did not respond within ${timeoutMs / 1_000} seconds. Please try again.`);
    }
    if (profile.id === "ruina")
      throw new Error(
        localize(
          "Could not reach i.ruina.team. Check site permissions and network filters.",
          "Не удалось связаться с i.ruina.team. Проверьте доступ расширения к сайту и сетевые фильтры.",
        ),
      );
    throw new Error(
      `Could not connect to ${profile.name}. Check network and site permissions.\n${errorMessage(error)}`,
    );
  }
  if (!response.ok) {
    if (profile.id === "ruina" && [401, 403].includes(response.status))
      throw new UploadHttpError(
        response.status,
        localize(
          "Ruina rejected the Chatterino key. Check upload access.",
          "Ruina отклонила ключ Chatterino. Проверьте ключ и право загрузки.",
        ),
      );
    if (profile.id !== "twir") {
      const hint = [401, 403].includes(response.status) ? " Check API token and permissions." : "";
      throw new UploadHttpError(response.status, `${profile.name}: HTTP ${response.status}.${hint}`);
    }
    const messages: Record<number, string> = {
      401: accessToken
        ? "Your Twir connection has expired. Reconnect Twir in Settings → Chat → Media uploads."
        : "Twir requires authentication. Anonymous uploads are currently unavailable.",
      403: accessToken
        ? "Twir denied this upload. Check your account permissions in Twir."
        : "Twir rejected the anonymous upload.",
      413: "Twir rejected the file: the image exceeds the size limit.",
      415: "Twir does not support this image format.",
      429: "Too many uploads. Please wait and try again.",
    };
    throw new UploadHttpError(response.status, messages[response.status] ?? `Twir error: HTTP ${response.status}.`);
  }
  let body: unknown;
  try {
    body = profile.path ? await response.json() : (await response.text()).trim();
  } catch {
    throw new Error(`${profile.name} returned invalid JSON.`);
  }
  if (profile.id === "twir") return parseUploadUrl(body);
  const path = profile.id === "ruina" && (body as { rawUrl?: string })?.rawUrl ? "rawUrl" : profile.path;
  for (const key of path ? path.split(".") : []) {
    if (!body || typeof body !== "object" || !Object.hasOwn(body, key))
      throw new Error(`Missing response field: ${path}`);
    body = (body as Record<string, unknown>)[key];
  }
  const url = typeof body === "string" && getChatPreviewUrl(body);
  if (!url || (profile.id === "ruina" && new URL(url).origin !== "https://i.ruina.team"))
    throw new Error(`${profile.name} returned an invalid image link.`);
  return url;
}
