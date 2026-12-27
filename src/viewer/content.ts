import { uploadMedia } from "./media-client";
import { reviewMedia } from "./media-review";
import { validateMedia } from "./ruina";
import { localize, setViewerLanguage } from "./i18n";
import { getPastedImages, serializeImage } from "./clipboard";
import { captureInsertionPoint, findEditor, replaceText } from "./editor";
import { openImageEditor } from "./image-editor";
import { createNotice } from "./notice";
import { findChatInput } from "./notice-placement";
import { errorMessage, isAllowedPage, validateImage, type ImagePayload } from "./shared";
import { registerChatPreviews } from "./chat-previews";
import { normalizeSettings } from "./settings";
import { createPreviewPageResolver } from "./preview-page";

export default function installViewer() {
  let current = normalizeSettings({});
  let uploads = false;
  const resolve = createPreviewPageResolver((url) => chrome.runtime.sendMessage({ type: "preview-image", url }));
  const resolvePage = (url: string) => (current.metadata ? resolve(url) : Promise.resolve(null));
  async function upload(image: ImagePayload) {
    if (!uploads) throw new Error(localize("Uploads disabled", "Загрузка выключена"));
    const result = await chrome.runtime.sendMessage({ type: "upload-image", image });
    if (!result?.ok) throw new Error(result?.error || localize("Uploader unavailable", "Загрузчик недоступен"));
    return result.url;
  }
  let ruina = false;
  let busy = false;
  let confirmUpload = true;

  if (isAllowedPage(location.href)) {
    const previews = registerChatPreviews(
      resolvePage,
      () => current.previewClick,
      () => current,
      false, // Read saved exclusions before making any chat preview requests.
    );
    function sync(values: Record<string, unknown> = {}) {
      ruina = values.ruina === true;
      setViewerLanguage(values["general.lang"]);
      confirmUpload = values["chat.confirmUpload"] !== false;
      uploads = values["chat.twir"] === true;
      const next = normalizeSettings({
        chatPreviews: values["chat.previews"] === true,
        autoInsert: values["chat.twirInsert"],
        previewClick: values["chat.previewClick"],
        blockedUsers: values["chat.previewUsers"],
        blockedDomains: values["chat.previewDomains"],
        hideBots: values["chat.previewBots"],
        metadata: values["chat.previewMetadata"],
      });
      if (JSON.stringify(next) === JSON.stringify(current)) return;
      if (current.metadata !== next.metadata) previews.setEnabled(false);
      current = next;
      previews.setEnabled(current.chatPreviews);
      previews.refreshFilters();
    }
    const chatSelector = '.chat-input, [data-a-target="chat-input"], #chatroom-footer, #chat-input-wrapper';
    const chatArea = ".stream-chat, .chat-room__content, .chat-shell, #channel-chatroom";
    let highlight: HTMLElement | undefined;
    let highlightTimer: number;
    function clearDrop() {
      highlight?.remove();
      highlight = undefined;
      clearTimeout(highlightTimer);
    }
    function showDrop(container: Element) {
      if (!highlight) {
        const rect = container.getBoundingClientRect();
        highlight = document.createElement("div");
        highlight.style.cssText =
          "all:initial;position:fixed;pointer-events:none;z-index:2147483647;display:grid;place-items:center;box-sizing:border-box;border:2px dashed #b698ff;border-radius:8px;background:#231b38ed;color:#fff;text-align:center;font:600 14px system-ui";
        Object.assign(highlight.style, {
          left: rect.left + "px",
          top: rect.top + "px",
          width: rect.width + "px",
          height: rect.height + "px",
        });
        highlight.textContent = confirmUpload
          ? localize("Drop to review", "Отпустите для просмотра")
          : localize("Drop to upload publicly", "Отпустите для публичной загрузки");
        document.body.append(highlight);
      }
      clearTimeout(highlightTimer);
      highlightTimer = window.setTimeout(clearDrop, 500);
    }
    function receive(event: ClipboardEvent | DragEvent) {
      if (!uploads || !event.isTrusted || event.defaultPrevented) return;
      const target = event.composedPath()[0] ?? event.target;
      if (!(target instanceof Element)) return;
      const container = target.closest(chatSelector) || (event.type !== "paste" && target.closest(chatArea));
      if (!container) return;
      const data = "clipboardData" in event ? event.clipboardData : event.dataTransfer;
      const composer = container.matches(chatSelector) ? container : container.querySelector(chatSelector);
      if (!composer) return;
      const editor =
        event.type === "paste" || "clipboardData" in event
          ? findEditor(target)
          : findEditor(composer) || findEditor(composer.querySelector('textarea,[contenteditable="true"]'));
      if (!editor) return;
      if (event.type === "dragover") {
        if (
          data &&
          Array.from(data.items).some((item) => item.kind === "file" && (ruina || item.type.startsWith("image/")))
        ) {
          event.preventDefault();
          data.dropEffect = "copy";
          showDrop(composer);
        }
        return;
      }
      clearDrop();
      const files = ruina && data?.files.length ? Array.from(data.files) : getPastedImages(data);
      const media = ruina && (files.length > 1 || !files[0]?.type.startsWith("image/"));
      if (!files.length) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      // Keep this synchronous: the browser's normal paste must already be cancelled.
      if (busy) return;
      // Capture the draft before mounting the notice: the site may re-render the editor.
      const insertion = current.autoInsert ? captureInsertionPoint(editor) : undefined;
      const originals = new Map<string, File>();
      const notify = createNotice(undefined, findChatInput(editor), {
        files: originals,
        upload: async (file) => upload(await serializeImage(file)),
        replace: (from, to) => replaceText(editor, from, to),
      });
      busy = true;
      void (async () => {
        const urls: string[] = [];
        let stage = localize("Checking files", "Проверка файлов");
        try {
          if (ruina) validateMedia(files);
          if (media) {
            if (confirmUpload && !(await reviewMedia(files))) return;
            validateMedia(files);
            stage = localize("Uploading to Ruina", "Загрузка в Ruina");
            notify(stage + "…", [], true);
            urls.push(
              await uploadMedia(files, (index) => notify(stage + " · " + (index + 1) + "/" + files.length, [], true)),
            );
          } else {
            for (const file of files) validateImage(file.type, file.size);
            const review = confirmUpload;
            for (const [index, file] of files.entries()) {
              stage = localize("Uploading image", "Загрузка изображения") + " " + (index + 1) + "/" + files.length;
              async function send(ready: File) {
                const url = await upload(await serializeImage(ready));
                originals.set(url, ready);
                urls.push(url);
              }
              if (review) {
                const count = urls.length;
                await new Promise<void>((resolve) => {
                  openImageEditor(file, editor, send, resolve);
                });
                if (urls.length === count) break;
              } else {
                notify(
                  stage +
                    localize(
                      "… Anyone with the link can view this image.",
                      "… Изображение будет доступно по публичной ссылке.",
                    ),
                  [],
                  true,
                );
                await send(file);
              }
            }
          }
          if (!urls.length) return;
          const inserted = current.autoInsert && Boolean(insertion?.insert(urls.join(" ")));
          notify(
            inserted
              ? localize(
                  "Uploaded and inserted into chat. Copy the link:",
                  "Ссылка добавлена в черновик. Её можно скопировать",
                )
              : localize("Uploaded. Copy the link:", "Готово. Скопируйте ссылку"),
            urls,
            true,
            inserted ? { dismissOnSend: editor } : undefined,
          );
        } catch (error) {
          console.error(`[Ember] ${stage}`, error);
          notify(
            `${stage}: ${errorMessage(error)}${urls.length ? localize("\nImages already uploaded:", "\nУже загружены") : ""}`,
            urls,
            true,
          );
        } finally {
          insertion?.dispose();
          busy = false;
        }
      })();
    }
    document.addEventListener("paste", receive, true);
    document.addEventListener("dragover", receive, true);
    document.addEventListener("drop", receive, true);
    return sync;
  }
}
