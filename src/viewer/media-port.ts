import { chunkSize, publishMedia } from "./ruina";
import { errorMessage, isAllowedPage } from "./shared";
import { defaults, selectedUploader, ruinaAccess } from "./uploaders";
import { setViewerLanguage, localize } from "./i18n";

export function registerMedia(active: Set<number>) {
  chrome.runtime.onConnect.addListener((port) => {
    if (port.name !== "ember-media") return;
    const sender = port.sender;
    const tab = sender?.tab?.id;
    if (
      sender?.id !== chrome.runtime.id ||
      typeof tab !== "number" ||
      !sender.url ||
      !isAllowedPage(sender.url) ||
      active.has(tab)
    )
      return port.disconnect();
    active.add(tab);
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(3600000)]);
    let receive: ((data: string) => void) | undefined;
    let started = false;
    port.onDisconnect.addListener(() => {
      controller.abort();
      active.delete(tab);
    });
    async function run(files: { type: string; size: number }[]) {
      const { settings, uploaders = defaults } = await chrome.storage.local.get(["settings", "uploaders"]);
      setViewerLanguage(settings?.["general.lang"]);
      const permissions = await chrome.permissions.getAll();
      if (
        settings?.["chat.twir"] !== true ||
        uploaders.active !== "ruina" ||
        !(await chrome.permissions.contains(ruinaAccess)) ||
        (permissions.data_collection && !permissions.data_collection.includes("websiteContent"))
      )
        throw new Error(localize("Check Ruina upload permissions.", "Проверьте разрешения на загрузку в Ruina."));
      const profile = selectedUploader(uploaders);
      return publishMedia(
        files,
        async (index) => {
          const parts: Uint8Array[] = [];
          const { size, type } = files[index];
          for (let offset = 0; offset < size; offset += chunkSize) {
            signal.throwIfAborted();
            const data = await new Promise<string>((resolve, reject) => {
              const abort = () => reject(signal.reason);
              signal.addEventListener("abort", abort, { once: true });
              receive = (value) => {
                signal.removeEventListener("abort", abort);
                resolve(value);
              };
              port.postMessage({ index, offset });
            });
            const binary = atob(data);
            if (binary.length !== Math.min(chunkSize, size - offset)) throw new Error("Incomplete media chunk");
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
            parts.push(bytes);
          }
          return new Blob(parts, { type });
        },
        profile.value!,
        signal,
      );
    }
    port.onMessage.addListener((message) => {
      if (message.keepAlive) return;
      if (!started) {
        started = true;
        void run(message.files)
          .then(
            (url) => ({ url }),
            (error) => ({ error: errorMessage(error) }),
          )
          .then((reply) => {
            if (!controller.signal.aborted) port.postMessage(reply);
          });
      } else if (receive) {
        const done = receive;
        receive = undefined;
        done(message.data);
      }
    });
  });
}
