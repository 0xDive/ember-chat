import mainUiForms from "./forms.js";
import mainUiWindows from "./windows.js";
import mainUiInput from "./input.js";

export default function installUi(CPX) {
  mainUiForms(CPX);
  mainUiWindows(CPX);
  mainUiInput(CPX);
}
