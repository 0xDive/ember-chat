import { detectLanguage } from "../common/i18n.js";

let language = detectLanguage("auto");
export function setViewerLanguage(preference: unknown) {
  language = detectLanguage(preference);
}
export function localize(en: string, ru: string) {
  return language === "ru" ? ru : en;
}
