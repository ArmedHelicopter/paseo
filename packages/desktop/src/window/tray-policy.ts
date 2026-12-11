export interface TrayWindowPolicyInput {
  platform: NodeJS.Platform;
  closeToTray: boolean;
  isQuitting: boolean;
  hasTray: boolean;
}

export function shouldCreateTray({
  platform,
  closeToTray,
}: Pick<TrayWindowPolicyInput, "platform" | "closeToTray">): boolean {
  return platform !== "darwin" && closeToTray;
}

export function shouldHideWindowToTray(input: TrayWindowPolicyInput): boolean {
  return shouldCreateTray(input) && input.hasTray && !input.isQuitting;
}

export function shouldQuitWhenAllWindowsClosed(input: TrayWindowPolicyInput): boolean {
  return input.platform !== "darwin" && !(input.closeToTray && input.hasTray);
}

export function shouldRestoreWindowsAfterTraySettingChange({
  previous,
  next,
}: {
  previous: boolean;
  next: boolean;
}): boolean {
  return previous && !next;
}

export function hideMinimizedWindowToTray(input: TrayWindowPolicyInput & { hide(): void }): void {
  if (shouldHideWindowToTray(input)) input.hide();
}
