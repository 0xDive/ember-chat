import { localize } from "./i18n";
import { openImageEditor } from "./image-editor";

export function reviewMedia(files: File[]) {
  const host = document.createElement("div");
  host.className = "ember-media-review";
  const root = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = `
 dialog{background:#18181b;color:#fafafa;border:1px solid #625399;border-radius:12px;padding:20px;width:min(460px,85vw);font:14px/1.5 system-ui}
 dialog::backdrop{background:#0009} strong{font-size:17px}
 section{max-height:55vh;overflow:auto;margin:14px 0}
 article,footer{display:flex;align-items:center;gap:12px;margin:8px 0}
 img,video{width:128px;height:85px;object-fit:contain;background:#101014;border-radius:6px}
 audio{width:220px;max-width:60%}span{flex:1;overflow-wrap:anywhere}
 footer{justify-content:flex-end;margin-bottom:0}
 button{background:#36363d;color:white;border:0;border-radius:6px;padding:8px 12px;cursor:pointer;font:inherit}
 footer button:last-child{background:#6940cc}`;
  const dialog = document.createElement("dialog");
  const title = document.createElement("strong");
  title.textContent = localize("Upload to Ruina", "Загрузка в Ruina") + " · " + files.length;
  const list = document.createElement("section");
  const footer = document.createElement("footer");
  const sources = new Set<string>();
  function button(label: string, click: () => void) {
    const node = document.createElement("button");
    node.textContent = label;
    node.onclick = click;
    return node;
  }
  let finish: (upload: boolean) => void;
  for (const [index, file] of files.entries()) {
    const row = document.createElement("article");
    const image = file.type.startsWith("image/");
    const preview = document.createElement(image ? "img" : file.type.startsWith("audio/") ? "audio" : "video");
    if (preview instanceof HTMLMediaElement) {
      preview.controls = true;
      preview.preload = "metadata";
    }
    const name = document.createElement("span");
    function show(next: File) {
      const url = URL.createObjectURL(next);
      sources.add(url);
      preview.src = url;
      name.textContent = next.name + " · " + (next.size / 1048576).toFixed(2) + " MiB";
    }
    show(file);
    row.append(preview, name);
    if (image) {
      const edit = button(localize("Edit", "Изменить"), () => {
        dialog.close();
        openImageEditor(
          files[index],
          edit,
          async (next) => {
            files[index] = next;
            show(next);
          },
          () => dialog.showModal(),
          localize("Apply", "Применить"),
        );
      });
      row.append(edit);
    }
    list.append(row);
  }
  footer.append(
    button(localize("Cancel", "Отмена"), () => finish(false)),
    button(localize("Upload", "Загрузить"), () => finish(true)),
  );
  dialog.append(
    title,
    list,
    localize("Anyone with the link can access these files.", "Файлы будут доступны всем, у кого есть ссылка."),
    footer,
  );
  root.append(style, dialog);
  document.body.append(host);
  return new Promise<boolean>((resolve) => {
    const escape = (event: KeyboardEvent) => {
      if (dialog.open && event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        finish(false);
      }
    };
    finish = (upload) => {
      window.removeEventListener("keydown", escape, true);
      dialog.close();
      host.remove();
      sources.forEach((url) => URL.revokeObjectURL(url));
      resolve(upload);
    };
    dialog.addEventListener("cancel", () => finish(false));
    window.addEventListener("keydown", escape, true);
    dialog.showModal();
  });
}
