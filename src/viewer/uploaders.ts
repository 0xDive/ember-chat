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
  custom: CustomUploader[];
}

export const defaults: Uploaders = { active: "ruina", ruinaToken: "", custom: [] };
export const ruinaEndpoint = "https://i.ruina.team/api/v1/compat/upload?preview=1";
export const ruinaAccess = { origins: [new URL(ruinaEndpoint).origin + "/*"] };

export function normalizeRuinaKey(value: string) {
  return value
    .trim()
    .replace(/^(?:Authorization:\s*)?Bearer\s+/i, "")
    .trim();
}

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
    const token = normalizeRuinaKey(config.ruinaToken || "");
    if (!/^pat_\S+$/.test(token))
      throw new Error(
        localize(
          "Set your Ruina Chatterino key (pat_…) in Chat → Image uploads.",
          "Укажите ключ Chatterino для Ruina (pat_…) в разделе «Чат → Загрузка изображений».",
        ),
      );
    return {
      id: "ruina",
      name: "Ruina",
      endpoint: ruinaEndpoint,
      field: "file",
      path: "postUrl",
      header: "Authorization",
      value: "Bearer " + token,
    };
  }
  const profile = config.custom.find((item) => item.id === config.active);
  if (!profile || !validCustom(profile)) throw new Error("Invalid uploader settings.");
  return profile;
}
