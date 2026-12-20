export default function mainEmoteTransform(CPX) {
  const effectsOn = () => CPX.settings.get("emotes.effects") !== false;
  const chId = (ctx) => (ctx && ctx.channelId) || (CPX.chat.state && CPX.chat.state.channelId) || "";

  CPX.tokens.addResolver(5, (word, ctx) => {
    if (!effectsOn() || !word) return null;
    let e = CPX.fx.bttv(word);
    if (e)
      return CPX.settings.get("emotes.bttv") !== false
        ? { kind: "text", text: word, cpxFx: { src: "bttv", effect: e } }
        : null;
    const mod = CPX.emotes.ffzMod(word, chId(ctx));
    if (mod) {
      e = CPX.fx.ffz(mod);
      if (e) return { kind: "text", text: word, cpxFx: { src: "ffz", effect: e, paid: CPX.fx.isPaidFfz(e) } };
    }
    return null;
  });

  const isWs = (t) => t && t.kind === "text" && !t.cpxFx && /^\s*$/.test(t.text || "");
  const asText = (t) => ({ kind: "text", text: t.text });

  function transform(tokens, ctx) {
    if (!Array.isArray(tokens)) return tokens;
    let need = false;
    for (const t of tokens) {
      if (t && (t.cpxFx || (t.kind === "emote" && t.zeroWidth))) {
        need = true;
        break;
      }
    }
    if (!need) return tokens;

    const effects = effectsOn();
    const user = ctx && ctx.user;
    const ffzPaidAuthor = !!(user && CPX.emotes.ffzPaid(user.login));
    const out = [];
    let held = [];

    function codeOut(t) {
      if (t.cpxFx.src === "bttv") {
        const rec = CPX.emotes.bttvCode(t.text);
        if (rec) return CPX.emotes.token(rec, "global");
      }
      return asText(t);
    }
    function flush() {
      for (const t of held) out.push(t.cpxFx ? codeOut(t) : t);
      held = [];
    }

    function lastEmote() {
      for (let i = out.length - 1; i >= 0; i--) {
        if (out[i].kind === "emote") return i;
        if (!isWs(out[i])) return -1;
      }
      return -1;
    }
    function trimWs() {
      while (out.length && isWs(out[out.length - 1])) out.pop();
    }

    function addFx(tok, list, after) {
      tok.fx = (tok.fx || []).concat(list.map((c) => c.cpxFx.effect));
      tok.fxWords = (tok.fxWords || []).concat(list.map((c) => ({ w: c.text, after: !!after })));
    }

    for (const t of tokens) {
      if (!t) continue;
      if (isWs(t)) {
        if (held.length) held.push(t);
        else out.push(t);
        continue;
      }
      const fx = t.cpxFx;
      if (fx) {
        if (!effects) {
          flush();
          out.push(codeOut(t));
          continue;
        }
        if (fx.src === "ffz") {
          const i = lastEmote();
          const target = i >= 0 ? out[i] : null;
          if (target && (!fx.paid || ffzPaidAuthor)) {
            if (!held.length) out.length = i + 1;
            addFx(target, [t], true);
            continue;
          }
          flush();
          out.push(asText(t));
          continue;
        }
        held.push(t);
        continue;
      }
      if (t.kind === "emote") {
        const codes = held.filter((x) => x.cpxFx);
        if (codes.length) {
          if (t.provider === "twitch") {
            flush();
            out.push(t);
            continue;
          }
          held = [];
          addFx(t, codes, false);
          if (CPX.fx.noSpace(t.fx)) trimWs();
          out.push(t);
          continue;
        }
        flush();
        if (t.zeroWidth) {
          const i = lastEmote();
          if (i >= 0) {
            out.length = i + 1;
            const base = out[i];
            (base.zw = base.zw || []).push(t);
            continue;
          }
        }
        out.push(t);
        continue;
      }

      flush();
      out.push(t);
    }

    flush();
    return out;
  }

  CPX.tokens.addTransform(10, transform);

  CPX.emoteTransform = transform;
}
