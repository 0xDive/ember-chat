import mainPlayerAmbient from "./ambient.js";
import mainPlayerAudio from "./audio.js";
import mainPlayerAuto from "./auto.js";
import mainPlayerCatchup from "./catchup.js";
import mainPlayerComp from "./comp.js";
import mainPlayerLatency from "./latency.js";
import mainPlayerPip from "./pip.js";
import mainPlayerRaid from "./raid.js";
import mainPlayerReset from "./reset.js";
import mainPlayerShot from "./shot.js";
import mainPlayerVod from "./vod.js";

export default function installPlayer(CPX) {
  mainPlayerAmbient(CPX);
  mainPlayerAudio(CPX);
  mainPlayerAuto(CPX);
  mainPlayerCatchup(CPX);
  mainPlayerComp(CPX);
  mainPlayerLatency(CPX);
  mainPlayerPip(CPX);
  mainPlayerRaid(CPX);
  mainPlayerReset(CPX);
  mainPlayerShot(CPX);
  mainPlayerVod(CPX);
}
