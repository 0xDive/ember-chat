import { getPastedImages, serializeImage } from "./clipboard";
import { captureInsertionPoint, findEditor, replaceText } from "./editor";
import { createNotice } from "./notice";
import { findChatInput } from "./notice-placement";
import { errorMessage, isAllowedPage, validateImage, type ImagePayload } from "./shared";
import { registerChatPreviews } from "./chat-previews";
import { normalizeSettings } from "./settings";
import { createPreviewPageResolver, loadPreviewPage } from "./preview-page";

export default function installViewer() {
  let current = normalizeSettings({});
  let uploads = false;
  const resolve = createPreviewPageResolver(loadPreviewPage);
  const resolvePage = (url: string) => (current.metadata ? resolve(url) : Promise.resolve(null));
  async function upload(image: ImagePayload) {
    if (!uploads) throw new Error("Twir uploads disabled");
    const result = await chrome.runtime.sendMessage({ type: "upload-image", image });
    if (!result?.ok) throw new Error(result?.error || "Twir unavailable");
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
          let stage = "Validating images";
          try {
            for (const file of files) validateImage(file.type, file.size);
            for (const [index, file] of files.entries()) {
              notify(
                `Uploading ${index + 1}/${files.length}… The image will be accessible via a public link.`,
                [],
                true,
              );
              stage = `Reading image ${index + 1}/${files.length}`;
              const image = await serializeImage(file);
              stage = `Uploading image ${index + 1}/${files.length}`;
              const url = await upload(image);
              originals.set(url, file);
              urls.push(url);
            }
            const inserted =
              urls.length > 0 && Boolean(insertion) && current.autoInsert && Boolean(insertion?.insert(urls.join(" ")));
            notify(
              inserted ? "Uploaded and inserted into chat. Copy the link:" : "Uploaded. Copy the link:",
              urls,
              true,
              inserted ? { dismissOnSend: editor } : undefined,
            );
          } catch (error) {
            console.error(`[Ember] ${stage}`, error);
            notify(`${stage}: ${errorMessage(error)}${urls.length ? "\nImages already uploaded:" : ""}`, urls, true);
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
