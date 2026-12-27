import { localize } from "./i18n";
import { getChatPreviewUrl } from "./shared";

export const chunkSize = 2 * 1024 * 1024;
type Media = Pick<File, "size" | "type">;
const formats = new Map(
  Object.entries({
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "video/mp4": "mp4",
    "video/webm": "webm",
    "video/quicktime": "mov",
    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
    "audio/ogg": "ogg",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/flac": "flac",
    "audio/x-flac": "flac",
    "audio/mp4": "m4a",
    "audio/x-m4a": "m4a",
    "audio/aac": "aac",
  }),
);
export function validateMedia(files: Media[]) {
  if (
    !Array.isArray(files) ||
    !files.length ||
    files.length > 10 ||
    files.filter((f) => f.type.startsWith("video/")).length > 1
  )
    throw new Error(
      localize("Ruina allows up to 10 files including one video.", "Ruina принимает до 10 файлов, включая одно видео."),
    );
  return files.map(({ type, size }, index) => {
    const ext = formats.get(type);
    if (!ext)
      throw new Error(localize("Unsupported Ruina format", "Ruina не поддерживает этот формат") + " (" + type + ")");
    const kind = type.split("/")[0];
    const limit = kind === "video" ? 250 : kind === "audio" ? 50 : 20;
    if (!Number.isSafeInteger(size) || size <= 0 || size > limit * 1024 * 1024)
      throw new Error(
        localize(
          `File ${index + 1} must be nonempty and at most ${limit} MiB.`,
          `Файл №${index + 1} пуст или превышает ${limit} МиБ.`,
        ),
      );
    return { kind, bytes: size, filename: `media-${index + 1}.${ext}` };
  });
}

export async function publishMedia(
  files: Media[],
  read: (index: number) => Promise<Blob>,
  authorization: string,
  signal: AbortSignal,
  fetcher = fetch,
) {
  const entries = validateMedia(files);
  const origin = "https://i.ruina.team";
  async function api(path: string, method = "GET", data?: object, token?: string, cleanup = false) {
    const binary = data instanceof Blob;
    const response = await fetcher(origin + "/api/v1/" + path, {
      method,
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      headers: {
        Authorization: authorization,
        ...(token ? { "x-upload-token": token } : {}),
        ...(data && !binary ? { "Content-Type": "application/json" } : {}),
      },
      body: binary ? data : JSON.stringify(data),
      signal: cleanup ? AbortSignal.timeout(5000) : signal,
    });
    if (!response.ok) {
      if ([401, 403].includes(response.status))
        throw new Error(
          localize(
            "Check Ruina key permissions: upload, posts:read, posts:write, assets:read.",
            "Проверьте права ключа Ruina: upload, posts:read, posts:write, assets:read.",
          ),
        );
      throw new Error("Ruina HTTP " + response.status);
    }
    if (method !== "PUT" && method !== "DELETE" && response.status !== 204) return response.json();
  }
  function id(value: unknown) {
    if (typeof value !== "string" || !/^[-_a-zA-Z0-9]+$/.test(value)) throw new Error("Invalid Ruina ID");
    return value;
  }
  const postId = id((await api("posts", "POST", { visibility: "unlisted", preview: true })).id);
  const path = "posts/" + postId;
  const pending = new Map<string, string | undefined>();
  try {
    // Reserve every slot before sending bytes so auto-publish sees the whole gallery.
    for (const entry of entries) {
      const slot = await api("uploads", "POST", { ...entry, postId, preview: true, autoPublish: true });
      pending.set("uploads/" + id(slot.id), slot.uploadToken);
    }
    let index = 0;
    for (const [slot, token] of pending) {
      const blob = await read(index++);
      await api(slot + "/content", "PUT", blob, token);
      for (let wait = 500; ; wait = Math.min(wait * 1.5, 3000)) {
        signal.throwIfAborted();
        const state = await api(slot, "GET", undefined, token);
        if (state.status === "ready") break;
        if (["failed", "aborted", "expired", "purged"].includes(state.status))
          throw new Error(state.error || "Ruina: " + state.status);
        await new Promise((resolve) => setTimeout(resolve, wait));
      }
      pending.delete(slot);
    }
    let post = await api(path);
    if (post.state !== "published") {
      await api(path + "/publish", "POST", { version: post.version });
      post = await api(path);
    }
    if (post.state !== "published" || post.items?.length !== files.length) throw new Error("Incomplete Ruina post");
    const link = files.length === 1 ? post.items[0].rawUrl || post.items[0].url : post.url;
    const url = typeof link === "string" && link.length > 0 && getChatPreviewUrl(new URL(link, origin).href);
    if (!url || new URL(url).origin !== origin) throw new Error("Invalid Ruina URL");
    return url;
  } catch (error) {
    await Promise.allSettled([
      api(path, "DELETE", undefined, undefined, true),
      ...Array.from(pending, ([slot, token]) => api(slot, "DELETE", undefined, token, true)),
    ]);
    throw error;
  }
}
