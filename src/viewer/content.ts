import { localize, setViewerLanguage } from "./i18n";
import { getPastedImages, serializeImage } from "./clipboard";
import { captureInsertionPoint, findEditor, replaceText } from "./editor";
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
  let busy = false;

  if (isAllowedPage(location.href)) {
    const previews = registerChatPreviews(
      resolvePage,
      () => current.previewClick,
      () => current,
      false, // Read saved exclusions before making any chat preview requests.
    );
    function sync(values: Record<string, unknown> = {}) {
      setViewerLanguage(values["general.lang"]);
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
    document.addEventListener(
      "paste",
      (event) => {
        if (!uploads || !event.isTrusted || event.defaultPrevented) return;
        const editor = findEditor(event.composedPath()[0] ?? event.target);
        if (!editor?.closest('.chat-input, [data-a-target="chat-input"], #chatroom-footer, #chat-input-wrapper'))
          return;
        const files = getPastedImages(event.clipboardData);
        if (!files.length) return; // Never interfere with normal text pastes.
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
          let stage = localize("Validating images", "Проверка изображений");
          try {
            for (const file of files) validateImage(file.type, file.size);
            for (const [index, file] of files.entries()) {
              notify(
                `${localize("Uploading", "Загрузка")} ${index + 1}/${files.length}… ${localize("The image will be accessible via a public link.", "Изображение станет доступно по публичной ссылке.")}`,
                [],
                true,
              );
              stage = `${localize("Reading image", "Чтение изображения")} ${index + 1}/${files.length}`;
              const image = await serializeImage(file);
              stage = `${localize("Uploading image", "Загрузка изображения")} ${index + 1}/${files.length}`;
              const url = await upload(image);
              originals.set(url, file);
              urls.push(url);
            }
            const inserted =
              urls.length > 0 && Boolean(insertion) && current.autoInsert && Boolean(insertion?.insert(urls.join(" ")));
            notify(
              inserted ? localize("Uploaded and inserted into chat. Copy the link:", "Ссылка добавлена в черновик. Её можно скопировать") : localize("Uploaded. Copy the link:", "Готово. Скопируйте ссылку"),
              urls,
              true,
              inserted ? { dismissOnSend: editor } : undefined,
            );
          } catch (error) {
            console.error(`[Ember] ${stage}`, error);
            notify(`${stage}: ${errorMessage(error)}${urls.length ? localize("\nImages already uploaded:", "\nУже загружены") : ""}`, urls, true);
          } finally {
            insertion?.dispose();
            busy = false;
          }
        })();
      },
      true,
    );
    return sync;
  }
}
