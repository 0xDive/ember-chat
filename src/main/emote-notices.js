export default function mainEmoteNotices(CPX) {
  CPX.emoteNotices = (() => {
    CPX.i18n.add({
      ru: {
        "stvn.add": "добавил смайлик:",
        "stvn.addN": "добавил смайлики:",
        "stvn.del": "удалил смайлик:",
        "stvn.delN": "удалил смайлики:",
        "stvn.ren": "переименовал смайлик:",
        "stvn.rep": "заменил смайлик:",
        "stvn.set": "сменил набор смайликов:",
        "stvn.anon.add": "Добавлен смайлик:",
        "stvn.anon.addN": "Добавлены смайлики:",
        "stvn.anon.del": "Удалён смайлик:",
        "stvn.anon.delN": "Удалены смайлики:",
        "stvn.anon.ren": "Переименован смайлик:",
        "stvn.anon.rep": "Заменён смайлик:",
        "stvn.anon.set": "Сменён набор смайликов:",
        "stvn.more": "и ещё {n}",
      },
      en: {
        "stvn.add": "added the emote:",
        "stvn.addN": "added the emotes:",
        "stvn.del": "removed the emote:",
        "stvn.delN": "removed the emotes:",
        "stvn.ren": "renamed the emote:",
        "stvn.rep": "replaced the emote:",
        "stvn.set": "switched the emote set:",
        "stvn.anon.add": "Added the emote:",
        "stvn.anon.addN": "Added the emotes:",
        "stvn.anon.del": "Removed the emote:",
        "stvn.anon.delN": "Removed the emotes:",
        "stvn.anon.ren": "Renamed the emote:",
        "stvn.anon.rep": "Replaced the emote:",
        "stvn.anon.set": "Switched the emote set:",
        "stvn.more": "and {n} more",
      },
    });

    const MERGE_MS = 5000;
    const SHOW_MAX = 15;
    const KINDS = new Set(["add", "del", "ren", "rep", "set"]);
    const stats = { got: 0, shown: 0, merged: 0, dropped: 0 };
    let last = null;
    let seq = 0;

    function pic(e) {
      if (!e || !e.i || !CPX.emotes || !CPX.emoteRender) return null;

      return (
        CPX.safely("stvn:pic", () =>
          CPX.emoteRender.render(Object.assign({}, CPX.emotes.token(e, "channel"), { noScale: true }), null),
        ) || null
      );
    }
    const name = (text, cls) => CPX.el("span", { class: cls || "cpx-stvn__name", text });

    function item(kind, x) {
      const e = x.e || {};
      const box = CPX.el("span", { class: "cpx-stvn__item" + (kind === "del" ? " cpx-stvn__item--gone" : "") });
      const p = pic(e);
      if (p) box.appendChild(p);
      if ((kind === "ren" || kind === "rep") && x.from && x.from !== e.n)
        box.append(name(x.from, "cpx-stvn__old"), " → ");
      box.appendChild(name(e.n || ""));
      return box;
    }

    function build(g) {
      const K = CPX.listKit;
      const text = document.createDocumentFragment();
      const many = g.items.length > 1 ? "N" : "";
      const verb = (pre) => CPX.t(pre + g.kind + (g.kind === "add" || g.kind === "del" ? many : ""));
      if (g.actor.name) {
        const nick = g.actor.login
          ? K.evNick({ login: g.actor.login, name: g.actor.name })
          : K.span("cpx-evn", g.actor.name);
        text.append(nick, " " + verb("stvn.") + " ");
      } else text.append(verb("stvn.anon.") + " ");
      if (g.kind === "set") text.appendChild(name(g.items[0].n || ""));
      else {
        g.items.slice(0, SHOW_MAX).forEach((x, i) => {
          if (i) text.append(", ");
          text.appendChild(item(g.kind, x));
        });
        if (g.items.length > SHOW_MAX) text.append(" " + CPX.t("stvn.more", { n: g.items.length - SHOW_MAX }));
      }
      return K.ev({ cat: "stv", icon: CPX.ui.icon("logo7tv", 14), text, cls: "cpx-stvn" }).el;
    }

    function put(g) {
      const ok =
        CPX.list &&
        typeof CPX.list.insertCustom === "function" &&
        CPX.list.insertCustom({ key: g.key, node: build(g), channelId: g.channel });
      if (!ok) stats.dropped++;
      return ok;
    }

    function onNotice(d) {
      if (!d || !Array.isArray(d.ev)) return;
      const channel = String(d.id || "");
      const st = CPX.chat.state;
      if (!st || st.channelId !== channel) return;
      stats.got++;
      const a = d.actor || {};
      const actor = {
        name: String(a.name || "").slice(0, 40),
        login: /^[a-z0-9_]{1,25}$/.test(a.login || "") ? a.login : "",
      };

      const groups = [];
      for (const x of d.ev) {
        if (!x || !KINDS.has(x.t)) continue;
        const g = groups[groups.length - 1];
        if (g && g.kind === x.t && (x.t === "add" || x.t === "del")) g.items.push(x);
        else groups.push({ kind: x.t, items: [x.t === "set" ? { n: String(x.n || "") } : x] });
      }
      const now = Date.now();
      for (const g of groups) {
        const l = last;
        if (
          l &&
          l.channel === channel &&
          l.kind === g.kind &&
          (g.kind === "add" || g.kind === "del") &&
          l.actor.name === actor.name &&
          now - l.at < MERGE_MS
        ) {
          l.items = l.items.concat(g.items);
          l.at = now;
          stats.merged++;
          if (put(l)) stats.shown++;
          continue;
        }
        const ng = { channel, kind: g.kind, actor, at: now, key: "cpx-stvn-" + ++seq, items: g.items };
        last = ng;
        if (put(ng)) stats.shown++;
      }
    }

    CPX.bg.on("emotes.stvNotice", CPX.guard("emotes:stvNotice", onNotice));
    CPX.chat.on("change", () => (last = null));
    CPX.diag.add("emoteNotices", () => Object.assign({}, stats));

    return { _onNotice: onNotice };
  })();
}
