import type { DesktopSettings, DesktopSettingsStore } from "./desktop-settings.js";

export interface DesktopCommandContext {
  senderWebContentsId?: number;
}

export type DesktopCommandHandler = (
  args?: Record<string, unknown>,
  context?: DesktopCommandContext,
) => unknown;

export function createDesktopSettingsCommandHandlers({
  settingsStore,
  onSettingsChanged,
}: {
  settingsStore: DesktopSettingsStore;
  onSettingsChanged?: (settings: DesktopSettings) => void;
}): Record<string, DesktopCommandHandler> {
  const notifySettingsChanged = (settings: DesktopSettings): DesktopSettings => {
    onSettingsChanged?.(settings);
    return settings;
  };
  return {
    get_desktop_settings: () => settingsStore.get(),
    patch_desktop_settings: async (args) => notifySettingsChanged(await settingsStore.patch(args)),
    migrate_legacy_desktop_settings: async (args) =>
      notifySettingsChanged(await settingsStore.migrateLegacyRendererSettings(args)),
  };
}
