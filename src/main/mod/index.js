import mainModCore from "./core.js";
import mainModButtons from "./buttons.js";
import mainModFlyout from "./flyout.js";
import mainModPin from "./pin.js";
import mainModShield from "./shield.js";

export default function installMod(CPX) {
  mainModCore(CPX);
  mainModButtons(CPX);
  mainModFlyout(CPX);
  mainModPin(CPX);
  mainModShield(CPX);
}
