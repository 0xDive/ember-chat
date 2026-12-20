import createBase from "./base.js";
import commonEmitter from "../common/emitter.js";
import commonClock from "../common/clock.js";
import commonGlyphs from "../common/glyphs.js";
import commonMz from "../common/mz.js";
import commonSafe from "../common/safe.js";
import commonOffPage from "../common/off-page.js";
import commonSound from "../common/sound.js";
import commonI18n from "../common/i18n.js";
import commonColor from "../common/color.js";
import commonModSlider from "../common/mod-slider.js";
import installSettings from "../common/settings/index.js";

export default function createRuntime(world) {
  const CPX = createBase(world);
  commonEmitter(CPX);
  commonClock(CPX);
  commonGlyphs(CPX);
  commonMz(CPX);
  commonSafe(CPX);
  commonOffPage(CPX);
  commonSound(CPX);
  commonI18n(CPX);
  commonColor(CPX);
  commonModSlider(CPX);
  installSettings(CPX);

  return CPX;
}
