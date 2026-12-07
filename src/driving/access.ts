export type DrivingPanelTab = "drive" | "track" | "car";

export function drivingAccessRequest(event?: Event): {
  settings: boolean;
  tab?: DrivingPanelTab;
} {
  const detail = event instanceof CustomEvent ? event.detail : undefined;
  const tab = detail?.tab;
  return {
    settings: !detail?.compact,
    tab: tab === "drive" || tab === "track" || tab === "car" ? tab : undefined,
  };
}
export const drivingStorageKey=(user:string)=>'e34lore.driving.v3.'+(user||'guest');
