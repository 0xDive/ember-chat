// Group adjacent ordinary messages. Keep the original rows and moderation targets intact.
export function copyKey(ctx) {
  if (!ctx?.user || ctx._hidden || ctx.action || ctx.msg._cpxHeld) return "";
  const f = ctx.flags;
  if (f.deleted || f.mention || f.self || f.firstMsg || f.reply || f.highlighted) return "";
  const body = ctx.msg.messageBody;
  if (typeof body !== "string" || !body.trim()) return "";
  return ctx.channelId + "|" + body.trim();
}
export function createCopies(CPX) {
  const groups = new WeakMap();
  function add(row) {
    const rec = row._cpxRec;
    if (rec?.kind !== "msg" || rec.giant || rec.outer || !rec.ctx?.el.body) return;
    const key = copyKey(rec.ctx);
    if (!key || row.classList.contains("cpx-gone")) return;
    const prev = groups.get(row.previousElementSibling);
    if (!prev || prev.key !== key) {
      groups.set(row, { key, head: row, rows: [row], open: !!row._cpxExpanded });
      return;
    }
    if (!prev.button) {
      const button = (prev.button = CPX.el("button", { type: "button", class: "cpx-copy-count" }));
      button.title = CPX.i18n.lang === "ru" ? "Показать или скрыть повторы" : "Show or hide repeats";
      button.setAttribute("aria-expanded", String(prev.open));
      button.onclick = (e) => {
        e.stopPropagation();
        prev.head._cpxExpanded = prev.open = !prev.open;
        button.setAttribute("aria-expanded", String(prev.open));
        for (const item of prev.rows.slice(1)) item.classList.toggle("cpx-copy-hidden", !prev.open);
      };
      prev.head._cpxRec.ctx.el.body.after(button);
    }
    groups.set(row, prev);
    prev.rows.push(row);
    prev.button.textContent = "×" + prev.rows.length;
    row.classList.toggle("cpx-copy-hidden", !prev.open);
  }
  function rebuild(box) {
    if (!box) return;
    const on = CPX.settings.get("chat.foldCopies");
    for (const row of box.children) {
      const group = groups.get(row);
      if (group) {
        if (group.head === row) group.button?.remove();
        groups.delete(row);
        row.classList.remove("cpx-copy-hidden");
      }
      if (on) add(row);
    }
  }
  return { add, rebuild };
}
