import commonSettingsDefs from "./defs.js";
import commonSettingsChat from "./chat.js";
import commonSettingsEmotes from "./emotes.js";
import commonSettingsInput from "./input.js";
import commonSettingsMod from "./mod.js";
import commonSettingsSpam from "./spam.js";
import commonSettingsCard from "./card.js";
import commonSettingsSharedbans from "./sharedbans.js";
import commonSettingsChannel from "./channel.js";
import commonSettingsEmotemenu from "./emotemenu.js";
import commonSettingsGif from "./gif.js";
import commonSettingsInterface from "./interface.js";
import commonSettingsPlayer from "./player.js";
import commonSettingsPoints from "./points.js";
import commonSettingsPolls from "./polls.js";
import commonSettingsSidenav from "./sidenav.js";

export default function installSettings(CPX) {
  commonSettingsDefs(CPX);
  commonSettingsChat(CPX);
  commonSettingsEmotes(CPX);
  commonSettingsInput(CPX);
  commonSettingsMod(CPX);
  commonSettingsSpam(CPX);
  commonSettingsCard(CPX);
  commonSettingsSharedbans(CPX);
  commonSettingsChannel(CPX);
  commonSettingsEmotemenu(CPX);
  commonSettingsGif(CPX);
  commonSettingsInterface(CPX);
  commonSettingsPlayer(CPX);
  commonSettingsPoints(CPX);
  commonSettingsPolls(CPX);
  commonSettingsSidenav(CPX);
}
