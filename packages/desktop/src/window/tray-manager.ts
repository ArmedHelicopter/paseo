import { Menu, Tray, nativeImage } from "electron";

import {
  hideMinimizedWindowToTray,
  shouldCreateTray,
  shouldHideWindowToTray,
} from "./tray-policy.js";

let isQuitting = false;
let closeToTrayEnabled = false;
let tray: Tray | null = null;

export function isDesktopQuitting(): boolean {
  return isQuitting;
}

export function markDesktopQuitting(): void {
  isQuitting = true;
}

export function isCloseToTrayEnabled(): boolean {
  return closeToTrayEnabled;
}

export function hasDesktopTray(): boolean {
  return tray !== null;
}

export function minimizeDesktopWindow(win: Electron.BrowserWindow): void {
  if (
    shouldHideWindowToTray({
      platform: process.platform,
      closeToTray: closeToTrayEnabled,
      isQuitting,
      hasTray: tray !== null,
    })
  ) {
    win.hide();
    return;
  }
  win.minimize();
}

export function registerWindowTrayBehavior(win: Electron.BrowserWindow): void {
  win.on("close", (event) => {
    if (
      shouldHideWindowToTray({
        platform: process.platform,
        closeToTray: closeToTrayEnabled,
        isQuitting,
        hasTray: tray !== null,
      })
    ) {
      event.preventDefault();
      win.hide();
    }
  });
  win.on("minimize", () => {
    hideMinimizedWindowToTray({
      platform: process.platform,
      closeToTray: closeToTrayEnabled,
      isQuitting,
      hasTray: tray !== null,
      hide: () => win.hide(),
    });
  });
}

export function createDesktopTrayManager({
  platform = process.platform,
  iconPath,
  show,
  quit,
}: {
  platform?: NodeJS.Platform;
  iconPath: string;
  show(): void;
  quit(): void;
}): { sync(closeToTray: boolean): void; destroy(): void } {
  function destroy(): void {
    if (!tray) return;
    tray.destroy();
    tray = null;
  }

  return {
    sync(enabled) {
      closeToTrayEnabled = enabled;
      if (!shouldCreateTray({ platform, closeToTray: enabled })) {
        destroy();
        return;
      }
      if (tray) return;

      const icon = nativeImage.createFromPath(iconPath);
      if (platform === "darwin") icon.setTemplateImage(true);
      tray = new Tray(icon);
      console.info("[tray] created", { platform, iconEmpty: icon.isEmpty(), iconPath });
      tray.setToolTip("Paseo");
      tray.on("click", show);
      tray.setContextMenu(
        Menu.buildFromTemplate([
          { label: "Show Paseo", click: show },
          { label: "Quit Paseo", click: quit },
        ]),
      );
    },
    destroy,
  };
}
