export default function mainListCards(CPX) {
  const K = CPX.listKit;
  const log = CPX.log("list:cards");
  const entries = new Map();
  let tw = null;
  let host = null;
  let hooked = null;
  let seq = 0;
  let queued = false;
  let timer = 0;

  const src = (f) => {
    try {
      return Function.prototype.toString.call(f);
    } catch (_) {
      return "";
    }
  };

  function twitch() {
    if (tw) return tw;
    const R = K.findModule(
      "react",
      ["useLayoutEffect", "createElement"],
      (x) =>
        typeof x.createElement === "function" && typeof x.Component === "function" && typeof x.useState === "function",
    );
    const RD = R && K.findModule("react-dom", "createPortal", (x) => typeof x.createPortal === "function");
    const parts =
      RD &&
      K.find(
        "chatParts",
        ["ChatLineUtils", "disableChatCard"],
        (v) => typeof v === "function" && src(v).includes("disableChatCard"),
      );
    if (!parts) return null;
    class Boundary extends R.Component {
      constructor(p) {
        super(p);
        this.state = { failed: false };
      }
      static getDerivedStateFromError() {
        return { failed: true };
      }
      componentDidCatch(e) {
        log.warn("карточка Twitch упала:", e && e.message);
      }
      render() {
        return this.state.failed ? null : this.props.children;
      }
    }
    class Host extends R.Component {
      componentDidMount() {
        host = this;
      }
      componentWillUnmount() {
        if (host === this) host = null;
      }
      render() {
        const out = [];
        for (const [slot, e] of entries)
          out.push(R.createElement(Boundary, { key: e.key }, RD.createPortal(e.el, slot)));
        return out;
      }
    }
    tw = { R, RD, parts, Host };
    return tw;
  }

  function ensureHost() {
    const t = twitch();
    const inst = t && CPX.chat.list();
    if (!inst || typeof inst.render !== "function" || typeof inst.forceUpdate !== "function") return false;
    if (inst !== hooked) {
      hooked = inst;
      CPX.react.hook(inst, "render", function (orig, ...a) {
        return [orig.apply(this, a), t.R.createElement(t.Host, { key: "cpx-twcards" })];
      });
      inst.forceUpdate();
    }
    return true;
  }

  function update() {
    if (queued) return;
    queued = true;
    Promise.resolve().then(() => {
      queued = false;
      CPX.safely("list:cards", () => {
        if (ensureHost() && host) host.forceUpdate();
      });
    });
  }

  function sweep() {
    let gone = false;
    for (const [slot, e] of entries) {
      if (slot.isConnected) e.miss = 0;
      else if (++e.miss >= 2) {
        entries.delete(slot);
        gone = true;
      }
    }
    if (gone || (entries.size && hooked !== CPX.chat.list())) update();
    if (!entries.size) {
      clearInterval(timer);
      timer = 0;
    }
  }

  function add(slot, el) {
    entries.set(slot, { el, key: "c" + ++seq, miss: 0 });
    update();
    if (!timer) timer = setInterval(() => CPX.safely("list:cards", sweep), 3000);
  }
  function drop(slot) {
    if (entries.delete(slot)) update();
  }

  function cardPart(ctx) {
    if (ctx._noCards || ctx.flags.deleted || (ctx._hidden && !ctx._reveal) || K.refHidden(ctx)) return null;
    const P = K.P();
    for (const p of Array.isArray(ctx.msg.messageParts) ? ctx.msg.messageParts : []) {
      if (p && p.content && (p.type === P.ClipLink || p.type === P.VideoLink)) return p;
    }
    return null;
  }

  function build(part, ctx) {
    const t = twitch();
    if (!t) return null;
    const me = K.me() || {};
    const arr = t.parts(
      [part],
      {
        chatChannelID: ctx.channelId,
        chatChannelLogin: ctx.channelLogin,
        currentUserID: me.id,
        currentUserLogin: me.login,
        messageAuthorID: ctx.user ? ctx.user.id : "",
        messageSourceID: ctx.id,
        isHighlighted: ctx.flags.highlighted,
        isHistorical: ctx.flags.historical,
      },
      false,
    );
    return Array.isArray(arr) && arr.length > 1 ? arr[arr.length - 1] : null;
  }

  CPX.line.addDecorator({
    name: "twcard",
    order: 99,
    fn(ctx) {
      const body = ctx.el && ctx.el.body;
      if (!body || !ctx.msg) return;
      const part = cardPart(ctx);
      const cur = ctx.data.twCard;
      if (!part) {
        if (cur) {
          drop(cur.slot);
          cur.slot.remove();
          ctx.data.twCard = null;
        }
        return;
      }

      if (cur) {
        if (body.lastChild !== cur.slot) body.appendChild(cur.slot);
        return;
      }
      const el = build(part, ctx);
      if (!el) return;
      const slot = K.div("cpx-twcard");
      body.appendChild(slot);
      ctx.data.twCard = { slot };
      add(slot, el);
    },
  });

  let assetsFixed = false;
  function fixClipAssets() {
    if (assetsFixed) return true;
    const client = CPX.twitch.apollo();
    const pol = client && client.cache && client.cache.policies;
    if (!pol || typeof pol.addTypePolicies !== "function") return false;
    pol.addTypePolicies({ ClipAsset: { keyFields: false } });
    assetsFixed = true;
    return true;
  }
  CPX.boot.add(
    "list:clipAssets",
    () => {
      if (CPX.safely("list:clipAssets", fixClipAssets)) return;
      let n = 0;
      const t = setInterval(() => {
        if (CPX.safely("list:clipAssets", fixClipAssets) || ++n > 60) clearInterval(t);
      }, 1000);
    },
    48,
  );

  CPX.list.on("attach", () => CPX.safely("list:cards", twitch));
  CPX.list.on("detach", () => {
    if (!entries.size) return;
    entries.clear();
    update();
  });
}
