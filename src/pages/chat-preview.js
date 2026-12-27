export function sizePreview(example, values, look) {
  const size = look?.known ? look.fs : Number(values["chat.fontSize"]) || 14;
  example.style.width = (look?.known ? look.w : values["chat.width"] || 380) + "px";
  example.style.fontSize = size + "px";
  example.style.lineHeight = look?.known ? look.lh + "px" : "";
  example.style.setProperty("--cpx-lpad", (values["chat.lineGap"] ?? 4) + "px");
  return size;
}

export function previewLine(CPX, login, color, text, { timestamp, mod } = {}) {
  const body = CPX.el("span", { class: "cpx-body", text });
  const name = CPX.el("span", { class: "cpx-name", style: { color } }, [
    CPX.el("span", { class: "cpx-name__dn", text: login }),
  ]);
  const main = CPX.el("span", { class: "cpx-msg__main" }, [
    timestamp && CPX.el("span", { class: "cpx-ts", text: timestamp }),
    mod,
    CPX.el("span", { class: "cpx-user" }, [name]),
    CPX.el("span", { class: "cpx-colon", text: ": ", "aria-hidden": "true" }),
    body,
  ]);
  const line = CPX.el("div", { class: "cpx-msg" }, [CPX.el("div", { class: "cpx-msg__in" }, [main])]);
  return { line, mod, body };
}
