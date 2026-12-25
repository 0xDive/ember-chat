import { localize } from "./i18n";
import type { ImagePayload } from "./shared";

const origin = "https://i.ruina.team";
export interface RuinaAccount {
  id: string;
  login: string;
  keyId?: string;
  token?: string;
  // Older Ember versions did not store expiry for their 30-day keys.
  expiresAt?: string | null;
}

// Only the dedicated Ruina tab receives this function. Site cookies and the
// Turnstile response stay on Ruina, including during authenticated uploads.
export async function runOnRuina(
  destination: string,
  action: "connect" | "logout" | "upload",
  account: Pick<RuinaAccount, "id" | "keyId"> | null,
  image?: ImagePayload | null,
) {
  if (location.origin !== "https://i.ruina.team" || location.href !== destination) return { error: "navigation" };
  const response = await fetch("/api/v1/me", { credentials: "include", cache: "no-store", redirect: "error" });
  if (!response.ok && response.status !== 401) return { error: "unavailable" };
  const user = response.ok ? await response.json() : null;
  if (action !== "upload") {
    if (!user && action === "connect") return { error: "login" };
    if (!user) return { disconnected: true, revokePending: !!account?.keyId };
    const csrf = document.cookie.match(/(?:^|;\s*)csrf=([^;]+)/)?.[1];
    if (!csrf) return { error: "login" };
    const headers = { "X-CSRF-Token": decodeURIComponent(csrf), "Content-Type": "application/json" };
    const request = (path: string, method: string, body?: string) =>
      fetch(path, { method, credentials: "include", redirect: "error", headers, body });
    async function revoke() {
      if (!account?.keyId) return true;
      if (account.id !== user.id) return false;
      const result = await request("/api/v1/me/keys/" + encodeURIComponent(account.keyId), "DELETE").catch(() => null);
      return result?.ok || result?.status === 404;
    }
    if (action === "logout") {
      const revokePending = !(await revoke());
      if (!(await request("/auth/logout", "POST", "{}")).ok) return { error: "logout" };
      return { disconnected: true, revokePending };
    }
    if (!user.id || !user.login) return { error: "login" };
    const result = await request(
      "/api/v1/me/keys",
      "POST",
      JSON.stringify({
        name: "Ember",
        scopes: ["upload"],
        expiresInDays: null,
      }),
    );
    if (!result.ok) return { error: "key" };
    const { key, secret } = await result.json();
    if (!key?.id || !secret?.startsWith("pat_")) return { error: "key" };
    return {
      account: { id: user.id, login: user.login, keyId: key.id, token: secret, expiresAt: key.expiresAt ?? null },
      revokePending: !(await revoke()),
    };
  }
  if (!image) return { error: "image" };
  if (user) return { error: "signed-in" };

  // Let the site's own form handle verification, reservation, transfer and
  // publication. Never submit while the native verification gate is disabled.
  const until = Date.now() + 180_000;
  const wait = () => new Promise((resolve) => setTimeout(resolve, 250));
  let input: HTMLInputElement | null = null;
  const readyBy = Date.now() + 15_000;
  while (!input && Date.now() < readyBy) {
    input = document.querySelector('main form input#files[type="file"]');
    if (!input) await wait();
  }
  const form = input?.form;
  if (!input || !form || input.multiple || location.href !== destination) return { error: "form" };
  const data = new DataTransfer();
  const bytes = Uint8Array.from(atob(image.base64), (char) => char.charCodeAt(0));
  data.items.add(new File([bytes], image.name, { type: image.mimeType }));
  input.files = data.files;
  let submitted = false;
  form.addEventListener(
    "submit",
    () => {
      submitted = true;
    },
    { once: true },
  );
  input.dispatchEvent(new Event("change", { bubbles: true }));
  while (Date.now() < until && location.href === destination) {
    const direct = document.querySelector<HTMLInputElement>("main details li input[readonly]");
    const share = document.querySelector<HTMLInputElement>("main #share-url");
    if (submitted && share?.value) return { url: direct?.value || share.value };
    const error = form.querySelector("#feedback.error")?.textContent?.trim();
    if (error) return { error: "upload", detail: error.slice(0, 250) };
    const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (!submitted && submit && !submit.disabled) {
      form.requestSubmit(submit);
    }
    await wait();
  }
  return { error: "timeout" };
}

export async function ruinaTab(
  action: "connect" | "logout" | "upload",
  account: Pick<RuinaAccount, "id" | "keyId"> | null = null,
  image?: ImagePayload,
) {
  const path = "/?ember=" + crypto.randomUUID();
  const destination = origin + path;
  const login = action === "connect";
  const url = login ? origin + "/auth/twitch?return_to=" + encodeURIComponent(path) : destination;
  const tabId =
    action === "upload"
      ? (await chrome.windows.create({ url, type: "popup", width: 520, height: 680, focused: true })).tabs?.[0]?.id
      : (await chrome.tabs.create({ url, active: login })).id;
  if (tabId == null) throw new Error(localize("Cannot open Ruina.", "Не удалось открыть Ruina."));
  const deadline = Date.now() + (login ? 240_000 : 25_000);
  // Keep the extension worker alive while the user completes the site challenge.
  const keepAlive = setInterval(() => chrome.tabs.get(tabId).catch(() => {}), 20_000);
  try {
    while (Date.now() < deadline) {
      const current = await chrome.tabs.get(tabId).catch(() => null);
      if (!current) throw new Error(localize("Ruina window closed.", "Окно Ruina закрыто."));
      if (current.status === "complete" && current.url === destination) {
        const [injection] = await chrome.scripting.executeScript({
          target: { tabId },
          func: runOnRuina,
          args: [destination, action, account, image ?? null],
        });
        const result = injection?.result;
        if (result?.error === "signed-in")
          throw new Error(
            localize(
              "Sign out of Ruina in Chat settings before uploading anonymously.",
              "Для анонимной загрузки выйдите из Ruina в настройках чата.",
            ),
          );
        if (result?.error === "key")
          throw new Error(
            localize(
              "Ruina could not issue an upload key. Check your account settings.",
              "Ruina не выдала ключ загрузки. Проверьте настройки аккаунта.",
            ),
          );
        if (result?.error === "login")
          throw new Error(localize("Sign in to Ruina through Twitch again.", "Повторите вход в Ruina через Twitch."));
        if (result?.error === "upload") throw new Error("Ruina · " + result.detail);
        if (result?.error === "timeout") throw new Error(localize("Ruina timed out.", "Время ожидания Ruina истекло."));
        if (result?.error === "form")
          throw new Error(
            localize(
              "Ruina upload form unavailable. Check your session.",
              "Форма загрузки Ruina недоступна. Проверьте вход на сайт.",
            ),
          );
        if (!result || result.error)
          throw new Error(
            localize(
              "Ruina could not complete the request. Please try again.",
              "Ruina не удалось завершить операцию. Попробуйте ещё раз.",
            ),
          );
        return result;
      }
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
    throw new Error(localize("Ruina timed out.", "Время ожидания Ruina истекло."));
  } finally {
    clearInterval(keepAlive);
    const current = await chrome.tabs.get(tabId).catch(() => null);
    if (current?.url === destination) await chrome.tabs.remove(tabId).catch(() => {});
  }
}

export function publicRuinaLink(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) throw new Error("Invalid Ruina link.");
  const url = new URL(value, origin);
  if (url.origin !== origin || url.username || url.password || !/^\/[\w-]+(?:\.[\w]+)?$/.test(url.pathname))
    throw new Error("Invalid Ruina link.");
  return url.origin + url.pathname;
}
