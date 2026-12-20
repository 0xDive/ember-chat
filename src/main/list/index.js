import mainListKit from "./kit.js";
import mainListLine from "./line.js";
import mainListEvKit from "./ev-kit.js";
import mainListNotices from "./notices.js";
import mainListFallback from "./fallback.js";
import mainListEngine from "./engine.js";
import mainListActions from "./actions.js";
import mainListHeld from "./held.js";
import mainListLowtrust from "./lowtrust.js";
import mainListThread from "./thread.js";
import mainListMentions from "./mentions.js";
import mainListSpam from "./spam.js";
import mainListBanners from "./banners.js";
import mainListCards from "./cards.js";
import mainListStart from "./start.js";
import mainListVod from "./vod.js";

export default function installList(CPX) {
  mainListKit(CPX);
  mainListLine(CPX);
  mainListEvKit(CPX);
  mainListNotices(CPX);
  mainListFallback(CPX);
  mainListEngine(CPX);
  mainListActions(CPX);
  mainListHeld(CPX);
  mainListLowtrust(CPX);
  mainListThread(CPX);
  mainListMentions(CPX);
  mainListSpam(CPX);
  mainListBanners(CPX);
  mainListCards(CPX);
  mainListStart(CPX);
  mainListVod(CPX);
}
