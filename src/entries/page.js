import pagesExt from "../pages/ext.js";
import installPages from "../pages/pages.js";
import pagesModEditor from "../pages/mod-editor.js";
import pagesMentions from "../pages/mentions.js";
import pagesBackup from "../pages/backup.js";

import createRuntime from "./runtime.js";
export const CPX = createRuntime("page");

pagesExt(CPX);
installPages(CPX);
pagesModEditor(CPX);
pagesMentions(CPX);
pagesBackup(CPX);
