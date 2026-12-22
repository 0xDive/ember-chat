import { normalizeDomainList, normalizeUserList } from "./preview-filters";

export type PreviewClick = "viewer" | "site";

export interface Settings {
  metadata: boolean;
  chatPreviews: boolean;
  autoInsert: boolean;
  previewClick: PreviewClick;
  blockedUsers: string[];
  blockedDomains: string[];
  hideBots: boolean;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  metadata: false,
  chatPreviews: false,
  autoInsert: false,
  previewClick: "viewer",
  blockedUsers: [],
  blockedDomains: [],
  hideBots: true,
});

export function normalizeSettings(value: unknown): Settings {
  const stored = value && typeof value === "object" ? (value as Record<string, unknown>) : ({} as const);
  return {
    metadata: stored.metadata === true,
    chatPreviews: typeof stored.chatPreviews === "boolean" ? stored.chatPreviews : DEFAULT_SETTINGS.chatPreviews,
    autoInsert: typeof stored.autoInsert === "boolean" ? stored.autoInsert : DEFAULT_SETTINGS.autoInsert,
    previewClick: stored.previewClick === "site" ? "site" : "viewer",
    blockedUsers: normalizeUserList(stored.blockedUsers),
    blockedDomains: normalizeDomainList(stored.blockedDomains),
    hideBots: typeof stored.hideBots === "boolean" ? stored.hideBots : DEFAULT_SETTINGS.hideBots,
  };
}
