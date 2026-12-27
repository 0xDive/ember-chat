import { chunkSize } from "./ruina";
import { localize } from "./i18n";

export function uploadMedia(files: File[], progress: (index: number) => void) {
  const port = chrome.runtime.connect({ name: "ember-media" });
  const heartbeat = setInterval(() => port.postMessage({ keepAlive: true }), 20000);
  return new Promise<string>((resolve, reject) => {
    port.onDisconnect.addListener(() =>
      reject(new Error(chrome.runtime.lastError?.message || localize("Upload interrupted.", "Загрузка прервана."))),
    );
    port.onMessage.addListener(({ url, error, index, offset }) => {
      if (url) return resolve(url);
      if (error) return reject(new Error(error));
      if (offset === 0) progress(index);
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error);
      reader.onload = () => {
        try {
          port.postMessage({ data: String(reader.result).split(",")[1] });
        } catch (err) {
          reject(err);
        }
      };
      reader.readAsDataURL(files[index].slice(offset, offset + chunkSize));
    });
    port.postMessage({ files: files.map(({ type, size }) => ({ type, size })) });
  }).finally(() => {
    clearInterval(heartbeat);
    port.disconnect();
  });
}
