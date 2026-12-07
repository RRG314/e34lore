import type { ObstacleKind } from "./physics";
import type { CourseKind } from "./course";
import type {RampSetup} from './ramps';

export function PropArt({ kind,rampType }: { kind: ObstacleKind;rampType?:RampSetup['type'] }) {
  return <svg viewBox="0 0 80 52" aria-hidden="true" focusable="false">
    <ellipse cx="40" cy="45" rx="29" ry="4" fill="currentColor" opacity=".12" />
    {kind === "ramp" ? <><path d="M10 42V20L63 40V44Z" fill="#59666b"/><path d="M10 20L25 12L72 33L63 40Z" fill="#354449"/><path d="M13 23L23 18M25 28L35 23M37 33L47 28M49 38L59 33" stroke="#f2bd32" strokeWidth="4"/><path d="M31 22L51 31M31 22L32 28M31 22L38 21" stroke="#fff6d6" fill="none" strokeWidth="2"/></>
    : kind === "cone" ? <><path d="M22 43L28 36H51L58 43Z" fill="#343b3e"/><path d="M28 38L37 8H43L52 38Z" fill="#ed7c29"/><path d="M33 22H47M30 32H50" stroke="#fff7e2" strokeWidth="5"/></>
    : kind === "barrel" ? <><rect x="26" y="10" width="28" height="32" rx="5" fill="#ed7c29"/><path d="M26 20H54M26 32H54" stroke="#fff8e2" strokeWidth="6"/><ellipse cx="40" cy="11" rx="14" ry="3" fill="#9d512c"/></>
    : kind === "barrier" ? <><path d="M7 42L13 31L18 14H63L68 31L74 42Z" fill="#b6beb9"/><path d="M18 14L24 10H66L63 14Z" fill="#d7ded5"/><path d="M20 23H62" stroke="#ecbd35" strokeWidth="5"/></>
    : kind === "tires" ? <><path d="M20 37C20 28 60 28 60 37V42C60 50 20 50 20 42ZM20 24C20 15 60 15 60 24V30C60 38 20 38 20 30ZM20 12C20 3 60 3 60 12V18C60 26 20 26 20 18Z" fill="#344443"/><ellipse cx="40" cy="11" rx="10" ry="3" fill="#e7e9dc"/></>
    : kind === "gate" ? <><path d="M13 43V12H67V43" fill="none" stroke="#52675d" strokeWidth="6"/><path d="M15 14H65" stroke="#eee6c7" strokeWidth="5" strokeDasharray="5 5"/></>
    : <><rect x="17" y="10" width="47" height="33" rx="3" fill="#3a7866"/><path d="M21 19H60M21 28H60M21 37H60" stroke="#c4d5cb" strokeWidth="2"/></>}
    {kind==='ramp'&&rampType&&rampType!=='straight'&&<path d={rampType==='kicker'?'M30 37Q55 39 57 18':rampType==='bank-left'?'M56 35C27 43 22 16 43 19':rampType==='bank-right'?'M28 35C57 43 62 16 41 19':'M24 18L56 38'} fill="none" stroke="#fff4d9" strokeWidth="3"/>}
  </svg>;
}
export function CourseArt({ kind }: { kind: CourseKind }) {
  return <svg viewBox="0 0 100 64" aria-hidden="true" focusable="false">
    <rect x="3" y="3" width="94" height="58" rx="9" fill="#e7eadf"/>
    {kind === "drift" ? <><ellipse cx="50" cy="33" rx="32" ry="19" fill="none" stroke="#818e7b" strokeWidth="15"/><ellipse cx="50" cy="33" rx="32" ry="19" fill="none" stroke="#faf7e8" strokeDasharray="4 4"/><circle cx="50" cy="33" r="5" fill="#35463b"/></>
    : kind === "slalom" ? <><path d="M50 59C5 43 94 42 50 28S5 14 50 5" fill="none" stroke="#89967f" strokeWidth="13"/>{[0,1,2,3].map(i=><path key={i} d={`M${i%2?61:33} ${12+i*12}l3 -7l3 7z`} fill="#de742f"/>)}</>
    : <><path d="M35 60V5H65V60" fill="#8c9984"/><path d="M39 29H61L66 39H34Z" fill="#35494b"/><path d="M40 31H60" stroke="#efbf3d" strokeWidth="3"/><path d="M50 52V42M46 46L50 42L54 46" stroke="#fff9df" strokeWidth="2" fill="none"/><path d="M37 11H63" stroke="#f9f6e3" strokeWidth="5" strokeDasharray="4 4"/></>}
  </svg>;
}
