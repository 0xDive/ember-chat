import { localize, setViewerLanguage } from "./i18n";
import { getPreviewPageUrl, resolvePreviewPage } from "./preview-page";
import { createPreviewFilter, normalizeDomainList } from "./preview-filters";
import { ruinaTab, publicRuinaLink } from "./ruina";
import { defaults, ruinaMode } from "./uploaders";
import { errorMessage, isAllowedPage, type ImagePayload, type UploadReply } from "./shared";
import { decodeImage, uploadFile, UploadHttpError } from "./upload";
const browser = globalThis.browser ?? chrome;
import { isAccountAction, type AccountReply } from "./accounts";
import { createTwirAuth } from "./twir-auth";
import { createAuthStore } from "./twir-auth-store";

declare const __TWIR_CLIENT_ID__: string;
const clientId = typeof __TWIR_CLIENT_ID__ === "string" ? __TWIR_CLIENT_ID__ : "";
const activeTabs = new Set<number>();
const auth = createTwirAuth({
  clientId,
  store: createAuthStore(browser.storage.session),
  redirectUri: () => browser.identity.getRedirectURL(),
  launch: (url) => browser.identity.launchWebAuthFlow({ url, interactive: true }),
});

export function registerBackground() {
  browser.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
    if (message && typeof message === "object" && "type" in message && message.type === "preview-image") {
      const url = getPreviewPageUrl("url" in message && message.url);
      if (!url || sender.id !== browser.runtime.id || !sender.tab || !sender.url || !isAllowedPage(sender.url))
        return false;
      void browser.storage.local
        .get("settings")
        .then(({ settings }) => {
          if (settings?.["chat.previews"] !== true || settings["chat.previewMetadata"] !== true) return null;
          const filter = createPreviewFilter({
            blockedDomains: normalizeDomainList(settings["chat.previewDomains"]),
            blockedUsers: [],
            hideBots: false,
          });
          return filter.blocksUrl(url) ? null : resolvePreviewPage(url);
        })
        .then(sendResponse, () => sendResponse(null));
      return true;
    }
    if (message && typeof message === "object" && "type" in message && isAccountAction(message.type)) {
      if (
        sender.id !== browser.runtime.id ||
        sender.url?.split(/[?#]/)[0] !== browser.runtime.getURL("pages/options.html")
      )
        return false;
      const action = message.type;
      void (async (): Promise<AccountReply> => {
        try {
          if (action === "twir-connect") await auth.connect();
          const result = action === "twir-disconnect" ? await auth.disconnect() : undefined;
          return { ok: true, configured: Boolean(clientId), status: await auth.status(), ...result };
        } catch (error) {
          return { ok: false, error: errorMessage(error) };
        }
      })().then(sendResponse);
      return true;
    }
    if (!message || typeof message !== "object" || !("type" in message) || message.type !== "upload-image") {
      return undefined;
    }
    // Callback responses also work when Chrome's Promise-listener rollout is disabled.
    void handleUpload(message, sender).then(sendResponse, (error) => {
      sendResponse({ ok: false, error: errorMessage(error) } satisfies UploadReply);
    });
    return true;
  });
}

async function handleUpload(
  message: object,
  sender: { id?: string; tab?: { id?: number }; url?: string },
): Promise<UploadReply> {
  const tabId = sender.tab?.id;
  if (sender.id !== browser.runtime.id || typeof tabId !== "number" || !sender.url || !isAllowedPage(sender.url)) {
    return { ok: false, error: "Uploads are only allowed on Twitch and Kick." };
  }
  if (activeTabs.has(tabId)) return { ok: false, error: "An image is already being uploaded in this tab." };
  activeTabs.add(tabId);
  try {
    const { settings, uploaders = defaults } = await browser.storage.local.get(["settings", "uploaders"]);
    setViewerLanguage(settings?.["general.lang"]);
    if (settings?.["chat.twir"] !== true) throw new Error("Image uploads disabled");
    const permissions = await browser.permissions.getAll();
    if (permissions.data_collection && !permissions.data_collection.includes("websiteContent"))
      throw new Error("Enable website content sharing in Ember settings.");
    const image = "image" in message ? message.image : undefined;
    const file = decodeImage(image); // Validate before reading credentials or refreshing a token.
    if (uploaders.active === "ruina") {
      const mode = ruinaMode(uploaders);
      const max = mode === "anonymous" ? 10 : 20;
      if (file.size > max * 1024 * 1024)
        throw new Error(
          localize(`Ruina allows up to ${max} MiB in this mode.`, `В этом режиме Ruina принимает до ${max} МиБ.`),
        );
      if (mode === "anonymous") {
        const payload = { name: file.name, mimeType: file.type, base64: (image as ImagePayload).base64 };
        const result = await ruinaTab("upload", null, payload);
        return { ok: true, url: publicRuinaLink(result.url) };
      }
    }
    const access = uploaders.active === "twir" ? await auth.accessToken() : undefined;
    try {
      const url = await uploadFile(file, undefined, undefined, access?.token, uploaders);
      return { ok: true, url };
    } catch (error) {
      if (access && error instanceof UploadHttpError && error.status === 401) await auth.rejectAccess(access);
      throw error;
    }
  } catch (error) {
    console.error("[Ember] Upload failed", error);
    return { ok: false, error: errorMessage(error) };
  } finally {
    activeTabs.delete(tabId);
  }
}
