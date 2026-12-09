import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type RefObject,
  type CSSProperties,
} from "react";
import type { DrivingInput } from "./input";
import type { Controls } from "./physics";

type Action = "left" | "right" | "throttle" | "reverse" | "handbrake";
const actions: Record<Action, Partial<Controls>> = {
  left: { steer: -1 },
  right: { steer: 1 },
  throttle: { throttle: 1, handbrake: false },
  reverse: { throttle: -1 },
  handbrake: { handbrake: true },
};

export function TouchControls({
  inputRef,
  tilt,
  boostCharge,
}: {
  inputRef: RefObject<DrivingInput | null>;
  tilt: boolean;
  boostCharge:number;
}) {
  const contacts = useRef(
    new Map<number, { action: Action; patch: Partial<Controls> }>(),
  );
  const [held, setHeld] = useState(new Set<string>());
  function refresh() {
    const next = new Set<string>();
    for (const { action, patch } of contacts.current.values()) {
      if (action === "handbrake") next.add(action);
      if (patch.throttle === 1) next.add("throttle");
      if (patch.throttle === -1) next.add("reverse");
      if (patch.steer === -1) next.add("left");
      if (patch.steer === 1) next.add("right");
      if (patch.handbrake) next.add("handbrake");
    }
    setHeld(next);
  }
  useEffect(() => {
    const pointers = contacts.current;
    const input = inputRef.current;
    return () => {
      for (const id of pointers.keys()) input?.releaseTouch(id);
      pointers.clear();
    };
  }, [inputRef]);
  function down(event: PointerEvent<HTMLButtonElement>, action: Action) {
    const input = inputRef.current;
    if (!input?.active || (event.pointerType === "mouse" && event.button !== 0))
      return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const patch = { ...actions[action] };
    contacts.current.set(event.pointerId, { action, patch });
    input.holdTouch(event.pointerId, patch);
    refresh();
  }
  function move(event: PointerEvent<HTMLButtonElement>) {
    const contact = contacts.current.get(event.pointerId);
    if (!contact) return;
    const patch = { ...contact.patch };
    if (contact.action === "throttle" || contact.action === "reverse") {
      const group = event.currentTarget.parentElement!.getBoundingClientRect();
      const button = event.currentTarget.getBoundingClientRect();
      const middle = group.top + group.height / 2;
      if (event.clientX>=button.left-5&&Math.abs(event.clientY - middle) > 5)
        patch.throttle = event.clientY < middle ? 1 : -1;
      // Keep the pedal held when the same thumb slides toward the handbrake.
      const beside=event.clientX<button.left+((patch.handbrake||patch.boost)?16:5);
      patch.handbrake=beside&&event.clientY>=middle;
      patch.boost=beside&&event.clientY<middle;
    } else if (contact.action === "left" || contact.action === "right") {
      const bounds = event.currentTarget.parentElement!.getBoundingClientRect();
      const x = event.clientX - bounds.left - bounds.width / 2;
      patch.steer = Math.abs(x) < 4 ? 0 : Math.sign(x);
    }
    if (
      patch.steer === contact.patch.steer &&
      patch.throttle === contact.patch.throttle &&
      patch.handbrake === contact.patch.handbrake
      &&patch.boost===contact.patch.boost
    )
      return;
    contact.patch = patch;
    inputRef.current?.updateTouch(event.pointerId, patch);
    refresh();
  }
  function release(event: PointerEvent<HTMLButtonElement>) {
    if (!contacts.current.delete(event.pointerId)) return;
    inputRef.current?.releaseTouch(event.pointerId);
    refresh();
  }
  function button(action: Action, label: string, text: string, hint?: string) {
    return (
      <button
        type="button"
        className={`driving-touch-${action}`}
        aria-label={label}
        aria-pressed={held.has(action)}
        onPointerDown={(event) => down(event, action)}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
      >
        <span>{text}</span>
        {hint && <small>{hint}</small>}
      </button>
    );
  }
  return (
    <div
      className="driving-touch"
      onContextMenu={(event) => event.preventDefault()}
    >
      <div
        data-guide="drive-steer" className="driving-touch-steering"
        data-driving-hit
        onPointerDown={(event) => event.preventDefault()}
      >
        {!tilt && (
          <>
            {button("left", "Steer left", "←")}
            {button("right", "Steer right", "→")}
          </>
        )}
      </div>
      <div
        data-guide="drive-pedals" className="driving-touch-pedals"
        data-driving-hit
        onPointerDown={(event) => event.preventDefault()}
      >
        {button("handbrake", "Handbrake", "Handbrake")}
        <BoostButton inputRef={inputRef} charge={boostCharge}/>
        {button("throttle", "Accelerate", "↑", "Forward")}
        {button("reverse", "Reverse", "↓", "Brake / reverse")}
      </div>
    </div>
  );
}

export function BoostButton({inputRef,charge}:{inputRef:RefObject<DrivingInput|null>;charge:number}){
 const [held,setHeld]=useState(false),pointer=useRef<number|null>(null);
 useEffect(()=>()=>{if(pointer.current!==null)inputRef.current?.releaseTouch(pointer.current);inputRef.current?.releaseTouch(-991);},[inputRef]);
 const release=()=>{if(pointer.current!==null)inputRef.current?.releaseTouch(pointer.current);pointer.current=null;inputRef.current?.releaseTouch(-991);setHeld(false);};
 return <button type="button" className="driving-boost" aria-label="Boost" aria-pressed={held} title="Hold for boost · B on keyboard · recharges after release" style={{'--boost-charge':Math.round(charge*100)+'%'} as CSSProperties}
  onPointerDown={event=>{if(!inputRef.current?.active)return;event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);pointer.current=event.pointerId;inputRef.current.holdTouch(event.pointerId,{boost:true});setHeld(true);}}
  onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release} onBlur={release}
  onKeyDown={event=>{if(![' ','Enter'].includes(event.key)||!inputRef.current?.active)return;event.preventDefault();event.stopPropagation();inputRef.current.holdTouch(-991,{boost:true});setHeld(true);}}
  onKeyUp={event=>{if([' ','Enter'].includes(event.key)){event.preventDefault();event.stopPropagation();release();}}}>
  <span>Boost</span><small>{Math.round(charge*100)}%</small>
 </button>;
}
