import { describe, expect, it } from "vitest";

import {
  hideMinimizedWindowToTray,
  shouldCreateTray,
  shouldHideWindowToTray,
  shouldQuitWhenAllWindowsClosed,
  shouldRestoreWindowsAfterTraySettingChange,
} from "./tray-policy.js";

const base = {
  platform: "win32" as NodeJS.Platform,
  closeToTray: true,
  isQuitting: false,
  hasTray: true,
};

describe("tray window policy", () => {
  it("intercepts close and minimize only while a non-darwin tray is active", () => {
    expect(shouldHideWindowToTray(base)).toBe(true);
    expect(shouldHideWindowToTray({ ...base, platform: "linux" })).toBe(true);
    expect(shouldHideWindowToTray({ ...base, platform: "darwin" })).toBe(false);
    expect(shouldHideWindowToTray({ ...base, isQuitting: true })).toBe(false);
    expect(shouldHideWindowToTray({ ...base, closeToTray: false })).toBe(false);
    expect(shouldHideWindowToTray({ ...base, hasTray: false })).toBe(false);
  });

  it("keeps the process alive only while close-to-tray has a tray", () => {
    expect(shouldQuitWhenAllWindowsClosed(base)).toBe(false);
    expect(shouldQuitWhenAllWindowsClosed({ ...base, closeToTray: false })).toBe(true);
    expect(shouldQuitWhenAllWindowsClosed({ ...base, hasTray: false })).toBe(true);
    expect(shouldQuitWhenAllWindowsClosed({ ...base, platform: "darwin" })).toBe(false);
  });

  it("hides a minimized window when the tray policy matches", () => {
    let hideCount = 0;
    const hide = () => {
      hideCount++;
    };

    hideMinimizedWindowToTray({ ...base, hide });
    expect(hideCount).toBe(1);
    hideMinimizedWindowToTray({ ...base, isQuitting: true, hide });
    hideMinimizedWindowToTray({ ...base, platform: "darwin", hide });
    expect(hideCount).toBe(1);
  });

  it("restores windows only on a true-to-false setting transition", () => {
    expect(shouldRestoreWindowsAfterTraySettingChange({ previous: true, next: false })).toBe(true);
    expect(shouldRestoreWindowsAfterTraySettingChange({ previous: false, next: false })).toBe(
      false,
    );
    expect(shouldRestoreWindowsAfterTraySettingChange({ previous: false, next: true })).toBe(false);
    expect(shouldRestoreWindowsAfterTraySettingChange({ previous: true, next: true })).toBe(false);
  });

  it("never creates a tray on macOS or while the setting is off", () => {
    expect(shouldCreateTray(base)).toBe(true);
    expect(shouldCreateTray({ ...base, closeToTray: false })).toBe(false);
    expect(shouldCreateTray({ ...base, platform: "darwin" })).toBe(false);
  });
});
