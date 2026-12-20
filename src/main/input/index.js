import mainInputCore from "./core.js";
import mainInputCaret from "./caret.js";
import mainInputEmotes from "./emotes.js";
import mainInputTab from "./tab.js";
import mainInputUnglue from "./unglue.js";
import mainInputHistory from "./history.js";
import mainInputSend from "./send.js";

export default function installInput(CPX) {
  mainInputCore(CPX);
  mainInputCaret(CPX);
  mainInputEmotes(CPX);
  mainInputTab(CPX);
  mainInputUnglue(CPX);
  mainInputHistory(CPX);
  mainInputSend(CPX);
}
