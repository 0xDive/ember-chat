import mainCardCore from "./core.js";
import mainCardRoles from "./roles.js";
import mainCardView from "./view.js";
import mainCardWarn from "./warn.js";
import mainCardFeed from "./feed.js";

export default function installCard(CPX) {
  mainCardCore(CPX);
  mainCardRoles(CPX);
  mainCardView(CPX);
  mainCardWarn(CPX);
  mainCardFeed(CPX);
}
