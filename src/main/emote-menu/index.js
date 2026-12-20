import mainEmoteMenuData from "./data.js";
import mainEmoteMenuFx from "./fx.js";
import mainEmoteMenuGrid from "./grid.js";
import mainEmoteMenuUi from "./ui.js";

export default function installEmoteMenu(CPX) {
  mainEmoteMenuData(CPX);
  mainEmoteMenuFx(CPX);
  mainEmoteMenuGrid(CPX);
  mainEmoteMenuUi(CPX);
}
