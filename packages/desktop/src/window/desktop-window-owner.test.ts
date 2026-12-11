import { describe, expect, it } from "vitest";
import {
  createDesktopWindowOwner,
  selectWindowForSecondInstance,
  shouldRestoreSecondInstanceWindow,
  type OwnedDesktopWindow,
} from "./desktop-window-owner.js";

interface Target {
  id: string;
}

function harness() {
  const windows: OwnedDesktopWindow<Target>[] = [];
  const launches: Array<{ initialRoute: string | null; restoreWindowState: boolean }> = [];
  const sent: Array<{ webContentsId: number; target: Target }> = [];
  const restored: number[] = [];
  const shown: number[] = [];
  const focusedWindows: number[] = [];
  let nextId = 1;
  let focused: OwnedDesktopWindow<Target> | null = null;
  let closeWindow = (_id: number) => {};
  const owner = createDesktopWindowOwner<Target>({
    async create(input) {
      launches.push({
        initialRoute: input.initialRoute,
        restoreWindowState: input.restoreWindowState,
      });
      const id = nextId++;
      closeWindow = input.onClosed;
      const window: OwnedDesktopWindow<Target> = {
        webContentsId: id,
        isDestroyed: () => false,
        isVisible: () => true,
        isMinimized: () => false,
        restore: () => restored.push(id),
        show: () => shown.push(id),
        focus: () => focusedWindows.push(id),
        sendNavigation: (target) => sent.push({ webContentsId: id, target }),
      };
      windows.push(window);
      input.onCreated(id);
      return window;
    },
    windows: () => windows,
    focusedWindow: () => focused,
    navigationRoute: (target) => `/agent/${target.id}`,
    deliverNavigation: (_id, target) => target,
  });
  return {
    owner,
    launches,
    sent,
    restored,
    shown,
    focusedWindows,
    windows,
    setFocused: (window: OwnedDesktopWindow<Target>) => {
      focused = window;
    },
    close: (id: number) => closeWindow(id),
  };
}

describe("desktop window owner", () => {
  it("selects a visible window first, then a hidden window, and ignores destroyed windows", () => {
    const destroyed = { isDestroyed: () => true, isVisible: () => true };
    const hidden = { isDestroyed: () => false, isVisible: () => false };
    const visible = { isDestroyed: () => false, isVisible: () => true };

    expect(selectWindowForSecondInstance([destroyed, hidden])).toBe(hidden);
    expect(selectWindowForSecondInstance([destroyed, hidden, visible])).toBe(visible);
    expect(selectWindowForSecondInstance([destroyed])).toBeNull();
    expect(selectWindowForSecondInstance([])).toBeNull();
  });

  it("restores a plain relaunch only when close-to-tray is enabled and a window exists", () => {
    expect(
      shouldRestoreSecondInstanceWindow({
        pendingProjectPath: "/project/a",
        closeToTray: true,
        hasWindows: true,
      }),
    ).toBe(false);
    expect(
      shouldRestoreSecondInstanceWindow({
        pendingProjectPath: null,
        closeToTray: false,
        hasWindows: true,
      }),
    ).toBe(false);
    expect(
      shouldRestoreSecondInstanceWindow({
        pendingProjectPath: null,
        closeToTray: true,
        hasWindows: true,
      }),
    ).toBe(true);
    expect(
      shouldRestoreSecondInstanceWindow({
        pendingProjectPath: null,
        closeToTray: true,
        hasWindows: false,
      }),
    ).toBe(false);
  });

  it("restores only primary launches and routes pending projects per window", async () => {
    const h = harness();
    await h.owner.openPrimary({ pendingProjectPath: " /project/a " });
    await h.owner.openAdditional({ pendingProjectPath: "/project/b" });
    expect(h.launches).toEqual([
      { initialRoute: null, restoreWindowState: true },
      { initialRoute: null, restoreWindowState: false },
    ]);
    expect(h.owner.takePendingProject(1)).toBe("/project/a");
    expect(h.owner.takePendingProject(2)).toBe("/project/b");
  });

  it("focuses an existing window and delivers navigation through its inbox", async () => {
    const h = harness();
    await h.owner.openPrimary();
    h.setFocused(h.windows[0]);
    await h.owner.openOrFocusNavigation({ id: "agent-7" });
    expect(h.launches).toHaveLength(1);
    expect(h.sent).toEqual([{ webContentsId: 1, target: { id: "agent-7" } }]);
  });

  it("prefers the sender window when preferredWindow is specified", async () => {
    const h = harness();
    await h.owner.openPrimary();
    await h.owner.openAdditional();
    h.setFocused(h.windows[0]);

    await h.owner.openOrFocusNavigation({ id: "agent-9" }, { preferredWindow: h.windows[1] });
    expect(h.sent).toEqual([{ webContentsId: 2, target: { id: "agent-9" } }]);
  });

  it("restores a hidden window on relaunch without creating another", async () => {
    const h = harness();
    await h.owner.openPrimary();
    h.windows[0].isVisible = () => false;
    h.windows[0].isMinimized = () => true;

    await h.owner.restoreOrCreate({ pendingProjectPath: "/ignored" });

    expect(h.launches).toHaveLength(1);
    expect(h.restored).toEqual([1]);
    expect(h.shown).toEqual([1]);
    expect(h.focusedWindows).toEqual([1]);
  });

  it("creates a window on relaunch when none exist", async () => {
    const h = harness();
    await h.owner.restoreOrCreate();
    expect(h.launches).toEqual([{ initialRoute: null, restoreWindowState: false }]);
  });

  it("removes pending routing state when a window closes", async () => {
    const h = harness();
    await h.owner.openAdditional({ pendingProjectPath: "/project/a" });
    h.close(1);
    expect(h.owner.takePendingProject(1)).toBeNull();
  });
});
