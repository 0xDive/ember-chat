export default function bgSound(CPX) {
  const KEY = "cpx.mentionSound";
  const MAX = 512 * 1024;
  const B64 = /^[A-Za-z0-9+/]+={0,2}$/;

  CPX.router.handle("sound.get", async () => (await chrome.storage.local.get(KEY))[KEY] || null, { page: true });

  CPX.router.handle("sound.set", async (p) => {
    const b64 = typeof p.b64 === "string" ? p.b64 : "";
    if (b64.length > Math.ceil(MAX / 3) * 4) return { ok: false, reason: "big" };
    if (!b64 || !B64.test(b64)) return { ok: false, reason: "bad" };
    const name =
      String(p.name || "")
        .replace(/[\u0000-\u001f\u007f/\\]/g, "")
        .trim()
        .slice(0, 120) || "sound";
    const mime = /^audio\/[\w.+-]{1,60}$/i.test(String(p.mime || "")) ? String(p.mime) : "";
    await chrome.storage.local.set({ [KEY]: { name, mime, b64 } });
    const key = Date.now().toString(36) + "/" + name;
    await CPX.settings.set({ "chat.mentionSoundFile": key });
    return { ok: true, key };
  });

  CPX.router.handle("sound.clear", async () => {
    await CPX.settings.set({ "chat.mentionSoundFile": "" });
    await chrome.storage.local.remove(KEY);
    return { ok: true };
  });

  CPX.settings.on((ch) => {
    if (ch && ch["chat.mentionSoundFile"] === "") chrome.storage.local.remove(KEY).catch(() => {});
  });
}
