import mainClipChat from "./chat.js";
import mainClipGrid from "./grid.js";
import mainClipView from "./view.js";

export default function installClip(CPX) {
  mainClipChat(CPX);
  mainClipGrid(CPX);
  mainClipView(CPX);
}
