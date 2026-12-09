import {heroShowcase} from '../hero/showcases';
export type DrivingPanelTab = "drive" | "track" | "car";

export function drivingAccessRequest(event?: Event): {
  settings: boolean;
  tab?: DrivingPanelTab;
  demo?:string;
} {
  const detail = event instanceof CustomEvent ? event.detail : undefined;
  const tab = detail?.tab;
  return {
    settings: !detail?.compact,
    tab: tab === "drive" || tab === "track" || tab === "car" ? tab : undefined,
    ...(heroShowcase(detail?.vehicle)?{demo:detail.vehicle}:{}),
  };
}
export const drivingStorageKey=(user:string)=>'e34lore.driving.v3.'+(user||'guest');
export function readDemoChoice(user:string){try{const id=localStorage.getItem('e34lore.driving.demo.'+(user||'guest'));return heroShowcase(id)?.id;}catch{return undefined;}}
export function writeDemoChoice(user:string,id:string|undefined){try{const key='e34lore.driving.demo.'+(user||'guest');if(heroShowcase(id))localStorage.setItem(key,id!);else localStorage.removeItem(key);}catch{}}
