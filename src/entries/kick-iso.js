import installViewer from "../viewer/content.ts";
import isoBridge from "../iso/bridge.js";

import createBase from "./base.js";
export const CPX = createBase("kick-iso");

isoBridge(CPX, installViewer());
