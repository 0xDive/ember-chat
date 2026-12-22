import installViewer from "../viewer/content.ts";
import installOffPage from "../common/off-page.js";
import isoBridge from "../iso/bridge.js";
import isoTheme from "../iso/theme.js";

import createBase from "./base.js";
export const CPX = createBase("iso");
function start() {
  installOffPage(CPX);
  if (CPX.offPage(location)) return;
  isoBridge(CPX, installViewer());
  isoTheme(CPX);
}
start();
