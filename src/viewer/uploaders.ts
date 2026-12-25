import type { RuinaAccount } from "./ruina";
import { localize } from "./i18n";
import { getChatPreviewUrl, UPLOAD_ENDPOINT } from "./shared";

export interface CustomUploader {
  id: string;
  name: string;
  endpoint: string;
  field: string;
  path: string;
  header: string;
  value: string;
}

export interface Uploaders {
  active: string;
  ruinaToken: string;
  ruinaMode?: "anonymous" | "twitch" | "token";
  ruinaAccount?: RuinaAccount | null;
  custom: CustomUploader[];
}

export const defaults: Uploaders = { active: "ruina", ruinaToken: "", custom: [] };
export function ruinaMode(config: Uploaders) {
  return config.ruinaMode ?? (config.ruinaToken ? "token" : "anonymous");
}

export const ruinaEndpoint = "https://i.ruina.team/api/v1/compat/upload";

export function validCustom(profile: CustomUploader) {
  return (
    profile.name &&
    getChatPreviewUrl(profile.endpoint) &&
    !profile.endpoint.includes("#") &&
    profile.field &&
    !/[\r\n]/.test(profile.field) &&
    (!profile.path || /^[\w-]+(?:\.[\w-]+)*$/.test(profile.path)) &&
    (!profile.value || (/^[\w-]+$/.test(profile.header) && !/[\r\n]/.test(profile.value)))
  );
}

export function selectedUploader(config: Uploaders, twirToken?: string) {
  if (config.active === "twir")
    return {
      id: "twir",
      name: "Twir",
      endpoint: UPLOAD_ENDPOINT,
      field: "file",
      path: "data.link",
      header: "Authorization",
      value: twirToken ? "Bearer " + twirToken : "",
    };
  if (config.active === "ruina") {
    const mode = ruinaMode(config);
    if (mode === "twitch" && !config.ruinaAccount?.token?.startsWith("pat_"))
      throw new Error(localize("Sign in to Ruina through Twitch again.", "Повторите вход в Ruina через Twitch."));
    const token = mode === "twitch" ? config.ruinaAccount?.token : config.ruinaToken;
    if (mode === "anonymous" || !token?.startsWith("pat_"))
      throw new Error(
        localize(
          "Set your Ruina token (pat_…) in Chat → Image uploads.",
          "Укажите токен Ruina (pat_…) в разделе «Чат → Загрузка изображений».",
        ),
      );
    return {
      id: "ruina",
      name: "Ruina",
      endpoint: ruinaEndpoint,
      field: "file",
      path: "url",
      header: "Authorization",
      value: "Bearer " + token,
    };
  }
  const profile = config.custom.find((item) => item.id === config.active);
  if (!profile || !validCustom(profile)) throw new Error("Invalid uploader settings.");
  return profile;
}
