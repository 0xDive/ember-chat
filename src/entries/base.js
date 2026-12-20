import installCore from "../common/core.js";
import installBoot from "../common/boot.js";

export default function createBase(world) {
  const CPX = Object.create(null);
  CPX.version = __VERSION__;
  CPX.world = world;
  installCore(CPX);
  installBoot(CPX);
  return CPX;
}
