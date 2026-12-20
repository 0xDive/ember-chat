export default function mainPipeline(CPX) {
  CPX.tokens = (() => {
    const WS = /(\s+)/;
    const IS_WS = /^\s+$/;
    const SITE_RE = /^([(«"'[]*)((?:https?:\/\/)?(?:www\.)?папка\.дети(?:[/?#]\S*?)?)([.,!?;:)»"'\]…]*)$/i;
    const resolvers = [];
    const transforms = [];
    const renderers = new Map();

    const EMOJI =
      /(?:\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:[\u{E0020}-\u{E007E}]+\u{E007F})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*)/gu;
    const PRES = /^\p{Emoji_Presentation}$/u;
    const MAYBE = /[\u203C-\u3299\uD83C-\uDBFF]/;
    const textish = (m) => [...m].length === 1 && !PRES.test(m);
    const sort = (a) => a.sort((x, y) => x.order - y.order);
    function resolveWord(word, ctx) {
      for (const r of resolvers) {
        const t = r.fn(word, ctx);
        if (t) return t;
      }
      return null;
    }

    function hasEmoji(text) {
      text = String(text || "");
      if (!MAYBE.test(text)) return false;
      EMOJI.lastIndex = 0;
      for (let m; (m = EMOJI.exec(text));) if (!textish(m[0])) return true;
      return false;
    }
    return {
      hasEmoji,
      addResolver(order, fn) {
        resolvers.push({ order, fn: CPX.guard("resolver", fn) });
        sort(resolvers);
      },
      addTransform(order, fn) {
        transforms.push({ order, fn: CPX.guard("transform", fn) });
        sort(transforms);
      },
      addRenderer(kind, fn) {
        renderers.set(kind, CPX.guard("render:" + kind, fn));
      },

      resolve: resolveWord,
      transform(tokens, ctx) {
        for (const t of transforms) {
          const out = t.fn(tokens, ctx);
          if (Array.isArray(out)) tokens = out;
        }
        return tokens;
      },
      renderer: (kind) => renderers.get(kind) || null,
      words,
      render,
    };

    function words(text, ctx, out) {
      for (const b of String(text).split(WS)) {
        if (!b) continue;
        if (IS_WS.test(b)) {
          out.push({ kind: "text", text: b, space: true });
          continue;
        }
        const site = SITE_RE.exec(b);
        if (site) {
          if (site[1]) out.push({ kind: "text", text: site[1] });
          out.push({
            kind: "link",
            url: /^https?:\/\//i.test(site[2]) ? site[2] : "https://" + site[2],
            text: site[2],
          });
          if (site[3]) out.push({ kind: "text", text: site[3] });
        } else out.push(resolveWord(b, ctx) || { kind: "text", text: b });
      }
      return out;
    }

    function textNodes(frag, text) {
      if (!MAYBE.test(text)) return frag.appendChild(document.createTextNode(text));
      let at = 0;
      EMOJI.lastIndex = 0;
      for (let m; (m = EMOJI.exec(text));) {
        if (textish(m[0])) continue;
        if (m.index > at) frag.appendChild(document.createTextNode(text.slice(at, m.index)));
        const e = document.createElement("span");
        e.className = "cpx-emoji";
        e.textContent = m[0];
        frag.appendChild(e);
        at = m.index + m[0].length;
      }
      if (at < text.length) frag.appendChild(document.createTextNode(text.slice(at)));
    }

    function render(toks, ctx, builtin) {
      const frag = document.createDocumentFragment();
      const textR = renderers.get("text") || null;
      let text = "";
      const flush = () => {
        if (text) textNodes(frag, text);
        text = "";
      };
      for (const tk of toks || []) {
        if (!tk || tk.hidden) continue;
        if (tk.kind === "text" && !textR && !tk.moderated && !tk.censored) {
          text += tk.text;
          continue;
        }
        const r = renderers.get(tk.kind);
        let node = r ? r(tk, ctx) : null;
        const b = builtin && builtin[tk.kind];
        if (!node && b) node = CPX.safely("tokens:render:" + tk.kind, () => b(tk, ctx));
        if (node && tk.giant) {
          const g = document.createElement("span");
          g.className = "cpx-giant";
          g.appendChild(node);
          node = g;
        }
        if (node) {
          flush();
          frag.appendChild(node);
        } else if (tk.text) {
          text += tk.text;
        }
      }
      flush();
      return frag;
    }
  })();

  CPX.line = (() => {
    const decorators = [];
    let refresher = null;
    return {
      addDecorator(d) {
        decorators.push({
          name: d.name,
          order: d.order == null ? 50 : d.order,
          fn: CPX.guard("decorator:" + d.name, d.fn),
        });
        decorators.sort((a, b) => a.order - b.order);
      },

      decorate(ctx) {
        for (const d of decorators) d.fn(ctx);
      },

      refresh(filter) {
        if (refresher) CPX.safely("line:refresh", () => refresher(filter || {}));
      },

      setRefresher(fn) {
        refresher = fn;
      },
    };
  })();
}
