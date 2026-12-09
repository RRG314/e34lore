"use client";
import { ModelCredits } from "../components/ModelCredits";
import { featureActivity } from "../lib/feature-activity";
import { drivingInstructions } from "./instructions";
import { drivingAccessRequest,drivingStorageKey,readDemoChoice,writeDemoChoice, type DrivingPanelTab } from "./access";
import { randomId } from "../lib/id";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Settings2, X, Pause, Play, Wrench, ChevronDown, Flag, CarFront, RotateCw, Copy, Trash2, Check } from "lucide-react";
import { createCourse,createPageJump, courseNames, type CourseKind } from "./course";
import {TrackBuilder,pieceNames as labels} from './TrackBuilder';
import {TrackLibrary} from './TrackLibrary';
import { useApp } from "../lib/app-state";
import { db } from "../lib/supabase";
import {
  referencesForSeries,
  loadReference,
  loadPinnedReference,
} from "../digital-twin/public/load-reference";
import {
  useReferenceSelection,
  rememberReferenceChoice,
} from "../vehicle/use-reference-selection";
import { resolveVehicleReference } from "../vehicle/reference-context";
import { useOwnedCars } from "../vehicle/use-owned-cars";
import {
  seriesDefinitions,
  seriesForModel,
  seriesHref,
} from "../series/registry";
import { paintReferences } from "../build-studio/appearance";
import {
  appearanceSchema,
  defaultAppearance,
  type BuildAppearance,
} from "../build-studio/schema";
import { DocumentLink } from "../components/DocumentLink";
import { DrivingRenderer, type DrivingStatus } from "./renderer";
import { NativeVehicle } from "./native-vehicle";
import {heroShowcases,heroShowcase} from '../hero/showcases';
import {demoDrivingProfiles} from './demo-profiles';
import { DrivingInput } from "./input";
import { TouchControls,BoostButton } from "./TouchControls";
import { usePageTravel } from "./PageTravel";
import type { DriveDirection } from "./page-travel";
import { countPublicActivity } from "../analytics/activity";
import { DriverPanel } from "./DriverPanel";
import {
  useDriver,
  driverSnapshot,
  driverRequest,
  rememberGuestChassis,
} from "./progression";
import { eligibleTune, stockTune, type DrivingTune } from "./tuning";
import type { DriverVehicle } from "./progression";
import { E34ProfileIcon } from "./E34ProfileIcon";
import { propCredits } from "./props";
import {
  defaultPreferences,
  drivingPreferences,
  readPreferences,
  writePreferences,
  readChallenges,
  saveChallenge,
  typingTarget,
  type DrivingPreferences,
} from "./preferences";
import { clamp, obstacleShape, type ObstacleKind } from "./physics";
import {isRoad,snapPiece,storePiece,replaceTrackPage,emptyTrackPage,trackPageKey,piecePorts,connectedPiece,trackPagesSchema,type WorldPiece,type TrackPage} from './track-world';
import {drivingRoute,drivingPages} from './page-travel';
import {type RampSetup} from './ramps';

type Reward = {
  id: string;
  title: string;
  description: string;
  earned: boolean;
  object: ObstacleKind | null;
};
type AccountDriving = {
  preferences: unknown;
  rewards: Reward[];
  revision: number;
  can_review?: boolean;
};
type Project = {
  id: string;
  vehicle_id: string | null;
  state: {
    title: string;
    reference: { id: string };
    appearance: BuildAppearance;
  };
};
const emptyStatus: DrivingStatus = {
  speed: 0,
  condition: 100,
  drift: 0,
  best: 0,
  fps: 0,
  drawCalls: 0,
  triangles: 0,
  bytes: 0,
  effects: 0,
  loadingMs: 0,
  cleanDistance: 0,
  parking: 0,
  airborne: false,
  lastJump: 0,
  lastTrick:0,
  boostCharge:1,
};
export default function DrivingLayer({
  section,
  close,
  initialSettings = true,
  initialTab = "drive",
  initialDemo,
}: {
  section: string;
  close: () => void;
  initialSettings?: boolean;
  initialTab?: DrivingPanelTab;
  initialDemo?:string;
}) {
  const app = useApp(),
    owned = useOwnedCars(),
    selection = useReferenceSelection();
  const travel = usePageTravel(),
    travelRef = useRef(travel);
  useLayoutEffect(() => {
    travelRef.current = travel;
  }, [travel]);
  const pageKey=travel?.pageKey||`${app.series}:0`;
  const [edgePage, setEdgePage] = useState<{
    side: DriveDirection;
    label: string;
    progress: number;
    pending: boolean;
  } | null>(null);
  const driver = useDriver(
    app.user && !app.user.is_anonymous ? app.user.id : "",
  );
  const setupAppearance = useRef("");
  const driveSession = useRef<{
    token: Promise<string | null>;
    distance: number;
    time: number;
    parking: number;
    best: number;
  } | null>(null);
  const user = app.user && !app.user.is_anonymous ? app.user.id : "";
  const [prefs, setPrefs] = useState<DrivingPreferences>(() =>
    typeof window === "undefined"
      ? defaultPreferences()
      : { ...readPreferences(user), enabled: true },
  );
  const [demoId,setDemoId]=useState<string|undefined>(()=>initialDemo||readDemoChoice(user));
  const demo=heroShowcase(demoId);
  useEffect(()=>writeDemoChoice(user,demoId),[user,demoId]);
  const hadLocal = useRef(
    typeof window !== "undefined" &&
      (() => {
        try {
          return !!localStorage.getItem(drivingStorageKey(user)) || !!localStorage.getItem(
            "e34lore.driving.v1." + (user || "guest"),
          );
        } catch {
          return false;
        }
      })(),
  );
  const closing = useRef(false);
  const pendingProjects = useRef<Project[] | null>(null);
  const preferenceEdits = useRef(0);
  const prefsRef = useRef(prefs);
  useEffect(() => {
    prefsRef.current = prefs;
  }, [prefs]);
  const [settings, setSettings] = useState(initialSettings),
    [panelTab, setPanelTab] = useState<DrivingPanelTab>(initialTab),
    [previousLayout, setPreviousLayout] = useState<TrackPage[] | null>(null),
    [active, setActive] = useState(false),
    [message, setMessage] = useState(""),
    [loading, setLoading] = useState(""),
    [error, setError] = useState("");
  const [status, setStatus] = useState(emptyStatus),
    [revision, setRevision] = useState(0),
    [accountRevision, setAccountRevision] = useState(0),
    [saving, setSaving] = useState(false),
    [starting, setStarting] = useState(false);
  const [rewards, setRewards] = useState<Reward[]>([]),
    [projects, setProjects] = useState<Project[]>([]),
    [inspecting, setInspecting] = useState(false),
    [editing, setEditing] = useState(false),
    [edited, setEdited] = useState(""),
    [lights, setLights] = useState(false);
  const [course, setCourse] = useState<{
    objects: (WorldPiece&{sx:number;sy:number})[];
    cleanDistance: number;
  }>({ objects: [], cleanDistance: 0 });
  const [hitbox, setHitbox] = useState({
    x: -500,
    y: -500,
    width: 1,
    height: 1,
  });
  const viewport = useRef<HTMLDivElement>(null),
    controls = useRef<HTMLDivElement>(null),
    driveButton = useRef<HTMLButtonElement>(null),
    engine = useRef<DrivingRenderer | null>(null),
    input = useRef<DrivingInput | null>(null),
    abort = useRef<AbortController | null>(null),
    activeRef = useRef(false);
  const blocked = ["scanner", "account", "manage", "checkout"].includes(
    section,
  );
  const retained =
    !demo && prefs.follow === "garage"
      ? owned.cars.find((c) => c.id === prefs.garageId)
      : undefined;
  const chassis = retained ? seriesForModel(retained.model_id) : app.series;
  const rows = referencesForSeries(chassis);
  const chosen = demo || (
    prefs.follow === "garage"
      ? retained
        ? resolveVehicleReference(rows, retained.configuration).selected
        : undefined
      : prefs.follow === "section"
        ? rows.find((r) => r.id === seriesDefinitions[chassis].reference)
        : selection.selected);
  const project = projects.find(
    (p) =>
      p.id === prefs.buildId &&
      p.state.reference.id === chosen?.id &&
      (!retained || p.vehicle_id === retained.id),
  );
  const garageColor = retained?.exterior_color?.trim() || "";
  const paint = paintReferences.find(
    (p) =>
      garageColor &&
      (p.code === garageColor ||
        p.name.toLowerCase() === garageColor.toLowerCase()),
  );
  const garageAppearance = structuredClone(defaultAppearance);
  if (paint)
    garageAppearance.paint = {
      enabled: true,
      color: paint.color,
      finish: paint.finish as BuildAppearance["paint"]["finish"],
      factoryCode: paint.code,
    };
  else if (/^#[a-f0-9]{6}$/i.test(garageColor))
    garageAppearance.paint = {
      enabled: true,
      color: garageColor,
      finish: "gloss",
      factoryCode: null,
    };
  const appearanceKey = JSON.stringify(
    project?.state.appearance || garageAppearance,
  );
  const appearance = appearanceSchema.parse(JSON.parse(appearanceKey));
  const modelId = chosen?.id || "";
  const [canReview, setCanReview] = useState(false);
  const [creditBusy, setCreditBusy] = useState(false);
  const [selectedPart, setSelectedPart] = useState("");
  const [native, setNative] = useState<NativeVehicle | null>(null);
  const update = (patch: Partial<DrivingPreferences>) => {
    preferenceEdits.current++;
    setPrefs((p) => drivingPreferences.parse({ ...p, ...patch }));
  };
  const persistChallenge = useCallback(
    (renderer = engine.current) => {
      if (renderer) {
        const c = renderer.simulation.car;
        saveChallenge(user, renderer.vehicle.model.id, {
          bestDrift: c.bestDrift,
          cleanDistance: c.cleanDistance,
          parking: c.parking,
        });
      }
    },
    [user],
  );
  const park = useCallback(() => {
    if(activeRef.current) featureActivity("drive_park");
    persistChallenge();
    const session = driveSession.current,
      renderer = engine.current;
    driveSession.current = null;
    if (session && renderer) {
      const c = renderer.simulation.car;
      const stats = {
        distance: Math.max(0, c.distance - session.distance),
        seconds: Math.max(0, c.time - session.time),
        clean: Math.min(
          c.cleanDistance,
          Math.max(0, c.distance - session.distance),
        ),
        bestDrift: session.best,
        parking: Math.max(0, c.parking - session.parking),
      };
      if (stats.seconds >= 10) {
        if (!user)
          rememberGuestChassis(renderer.vehicle.model.id.split("-")[0]);
        else
          void session.token
            .then((token) => token && driverRequest("finish", { token, stats }))
            .catch(() => {});
      }
    }
    activeRef.current = false;
    input.current?.park();
    engine.current?.park();
    setActive(false);
    if (pendingProjects.current && !closing.current) {
      setProjects(pendingProjects.current);
      pendingProjects.current = null;
    }
  }, [persistChallenge, user]);
  function disable() {
    featureActivity("drive_hide");
    closing.current = true;
    park();
    writePreferences(user, { ...prefsRef.current,...engine.current?.trackPreferences(), enabled: false });
    close();
  }
  function refreshCourse(renderer = engine.current) {
    if (renderer)
      setCourse({
        objects: renderer.worldPieces().map((o) => {
          const p = renderer.project(o.x, o.y);
          return { ...o,sx:p.x,sy:p.y };
        }),
        cleanDistance: renderer.simulation.car.cleanDistance,
      });
  }
  function saveLayout() {
    refreshCourse();
    const e = engine.current;
    if (e)
      update({
        ...e.commitTrack(),
        parked: e.parkedPosition(),
      });
  }
  useEffect(() => {
    const save = () => {
      persistChallenge();
      if (closing.current) return;
      const e = engine.current;
      if (!e) return;
      writePreferences(user, {
        ...prefsRef.current,
        ...e.trackPreferences(),
        parked: e.parkedPosition(),
      });
    };
    window.addEventListener("pagehide", save);
    return () => {
      save();
      window.removeEventListener("pagehide", save);
    };
  }, [user, persistChallenge]);
  useEffect(() => {
    const id = setTimeout(() => {
      if(!writePreferences(user,prefs))setMessage('Browser storage is unavailable. Sign in to save a named track.');
    }, 300);
    return () => clearTimeout(id);
  }, [prefs, user]);
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    const beforeEdits = preferenceEdits.current;
    db.rpc("driving_account", { operation: "read", payload: {} })
      .abortSignal(controller.signal)
      .then(({ data, error }) => {
        if (controller.signal.aborted) return;
        if (error) {
          setMessage(
            "Account settings are unavailable. You can still drive on this device.",
          );
          return;
        }
        const result = data as AccountDriving;
        setRewards(result.rewards);
        setCanReview(!!result.can_review);
        setAccountRevision(result.revision);
        if (
          result.preferences &&
          !hadLocal.current &&
          preferenceEdits.current === beforeEdits &&
          !activeRef.current
        ) {
          const parsed = drivingPreferences.safeParse(result.preferences);
          if (parsed.success)
            setPrefs({ ...parsed.data, audio: false, enabled: true });
        }
      });
    db.from("build_projects")
      .select("id,vehicle_id,state")
      .eq("user_id", user)
      .order("updated_at", { ascending: false })
      .limit(30)
      .abortSignal(controller.signal)
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        const rows = (data || []).filter(
          (p: Project) =>
            appearanceSchema.safeParse(p.state?.appearance).success,
        );
        if (activeRef.current) pendingProjects.current = rows;
        else setProjects(rows);
      });
    return () => controller.abort();
  }, [user]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Reset the UI when the external model renderer is replaced.
    setNative(null);
    setupAppearance.current = "";
    setLoading("");
    setError("");
    setActive(false);
    activeRef.current = false;
    if (!viewport.current || !controls.current || !modelId || blocked) return;
    const controller = new AbortController();
    abort.current = controller;
    let renderer: DrivingRenderer | null = null,
      vehicle: NativeVehicle | null = null;
    const handler = new DrivingInput(controls.current, prefsRef.current, park);
    input.current = handler;
    setLoading("Loading " + (chosen?.label || "car") + "…");
    setError("");
    setNative(null);
    // eslint-disable-next-line react-hooks/purity -- Measure asynchronous loading inside the renderer lifecycle, outside render.
    const startedAt = performance.now();
    (async () => {
      const featured=heroShowcase(modelId);
      const model = featured?await loadPinnedReference(controller.signal,featured):await loadReference(controller.signal, undefined, modelId);
      controller.signal.throwIfAborted();
      vehicle = new NativeVehicle(model);
      await vehicle.load(controller.signal);
      controller.signal.throwIfAborted();
      await vehicle.customize(appearance, controller.signal);
      controller.signal.throwIfAborted();
      renderer = new DrivingRenderer(
        viewport.current!,
        vehicle,
        prefsRef.current,
        () => {
          const c = renderer!.simulation.car;
          return handler.read(c.vx * Math.cos(c.yaw) + c.vy * Math.sin(c.yaw));
        },
        (state) => {
          setStatus(state);
          if (driveSession.current && renderer)
            driveSession.current.best = Math.max(
              driveSession.current.best,
              renderer.simulation.car.chain,
            );
          refreshCourse(renderer);
        },
        (box) => {
          if (!activeRef.current) setHitbox(box);
        },
        setMessage,
        pageKey,
        patch=>setPrefs(p=>drivingPreferences.parse({...p,...patch})),
      );
      const record = readChallenges(user)[modelId];
      if (record) {
        renderer.simulation.car.bestDrift = record.bestDrift;
        renderer.simulation.car.parking = record.parking;
      }
      engine.current = renderer;
      setPrefs(p=>drivingPreferences.parse({...p,...renderer!.trackPreferences()}));
      const saved = driverSnapshot().vehicles?.find(
        (v) => v.reference_id === modelId,
      );
      renderer.simulation.tuning = eligibleTune(
        saved?.tune || stockTune(),
        new Set(driverSnapshot().inventory),
      );
      if (
        (saved?.paint && driverSnapshot().inventory?.includes("paint")) ||
        (saved?.wheel && driverSnapshot().inventory?.includes("tires"))
      ) {
        const tinted = structuredClone(appearance);
        if (saved?.paint && driverSnapshot().inventory?.includes("paint"))
          tinted.paint = {
            enabled: true,
            color: saved.paint,
            finish: saved.finish,
            factoryCode: null,
          };
        if (saved?.wheel && driverSnapshot().inventory?.includes("tires"))
          tinted.wheels.packageId = saved.wheel;
        await vehicle.customize(tinted, controller.signal);
      }
      renderer.ready(performance.now() - startedAt);
      setNative(vehicle);
      setLoading("");
      if (import.meta.env.DEV) {
        const diagnostics = window as Window & {
          render_game_to_text?: () => string;
          advanceTime?: (ms: number) => void;
        };
        diagnostics.render_game_to_text = () => renderer?.stateText() || "{}";
        diagnostics.advanceTime = (ms) => {
          if (renderer && activeRef.current) renderer.advanceTime(ms);
        };
      }
    })().catch((e) => {
      if (!controller.signal.aborted) {
        vehicle?.dispose();
        setLoading("");
        setError(e instanceof Error ? e.message : "The car could not load.");
      }
    });
    return () => {
      activeRef.current = false;
      persistChallenge(renderer);
      controller.abort();
      handler.dispose();
      renderer?.dispose();
      if (!renderer) vehicle?.dispose();
      engine.current = null;
      input.current = null;
      if (import.meta.env.DEV) {
        const diagnostics = window as Window & {
          render_game_to_text?: () => string;
          advanceTime?: (ms: number) => void;
        };
        delete diagnostics.render_game_to_text;
        delete diagnostics.advanceTime;
      }
    };
    // Geometry reloads only for identity, saved appearance, retry or a protected workflow.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelId, appearanceKey, revision, blocked]);
  useEffect(()=>{
    const e=engine.current;if(!e||!native)return;
    e.setTrackPage(pageKey);refreshCourse(e);
    setEdited('');setPreviousLayout(null);
  },[pageKey,native]);
  useEffect(() => {
    const hint = () => { featureActivity("drive_bindings", drivingInstructions(prefsRef.current), ["keys","touch","tilt","gamepad"].indexOf(prefsRef.current.input)); featureActivity("drive_settings", settings ? "open" : "closed"); };
    hint(); window.addEventListener("e34-guidance-bindings", hint);
    return () => window.removeEventListener("e34-guidance-bindings", hint);
  }, [prefs.input, prefs.controls, settings]);
  useEffect(() => {
    const show = (event: Event) => {
      const request = drivingAccessRequest(event);
      park();
      if (request.tab) setPanelTab(request.tab);
      if(request.demo)setDemoId(request.demo);
      setSettings(request.settings);
    };
    window.addEventListener("e34-driving-settings", show);
    return () => window.removeEventListener("e34-driving-settings", show);
  }, [park]);
  useEffect(() => {
    if (input.current) input.current.prefs = prefs;
    engine.current?.applyPreferences(prefs);
  }, [prefs]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Release external keyboard and renderer state on navigation.
    park();
  }, [modelId, park]); // A model change parks the car; a driven page change preserves its controls.
  useEffect(() => {
    const renderer = engine.current;
    if (!renderer || !native) return;
    renderer.pageTravel = {
      key:()=>travelRef.current?.pageKey||null,
      stop: park,
      allowed: (side) =>
        !!travelRef.current?.neighbor(side) && !!travelRef.current?.canLeave(),
      prepare: (side) => travelRef.current?.prepare(side),
      cross: (side, signal) =>
        travelRef.current?.cross(side, signal) || Promise.resolve(false),
      peek: (side, amount, pending) => {
        const page = side ? travelRef.current?.neighbor(side) : null;
        const progress = Math.round(amount * 10) / 10;
        setEdgePage((old) =>
          !side || !page
            ? old
              ? null
              : old
            : old?.side === side &&
                old.label === page.label &&
                old.progress === progress &&
                old.pending === pending
              ? old
              : { side, label: page.label, progress, pending },
        );
      },
    };
    return () => {
      renderer.pageTravel = null;
    };
  }, [native, park]);
  useEffect(() => {
    const clicked = () => engine.current?.retainScreenPosition(false);
    const restore = () => {
      park();
      engine.current?.retainScreenPosition();
    };
    window.addEventListener("e34-driving-page-history", restore);
    window.addEventListener("e34-driving-page-click", clicked);
    return () => {
      window.removeEventListener("e34-driving-page-history", restore);
      window.removeEventListener("e34-driving-page-click", clicked);
    };
  }, [park]);
  useEffect(() => {
    const e = engine.current;
    if (!e) return;
    e.lights = lights;
    e.invalidate();
  }, [lights]);
  useEffect(() => {
    if (!native || !inspecting || !abort.current) return;
    const current = abort.current;
    native
      .detail(current.signal)
      .then(() => {
        engine.current?.refreshVehicle();
      })
      .catch(() => {
        if (!current.signal.aborted)
          setMessage(
            "Some inspection details could not load. Open the full Workshop to inspect them.",
          );
      });
  }, [native, inspecting]);
  useEffect(() => {
    engine.current?.inspect(inspecting);
  }, [inspecting, native]);
  async function applySetup(
    tune: DrivingTune,
    paint: string | null,
    finish: DriverVehicle["finish"],
    wheel: string | null = null,
  ) {
    const renderer = engine.current,
      current = abort.current;
    if (!renderer || !current || activeRef.current) return;
    renderer.simulation.tuning = eligibleTune(
      tune,
      new Set(driverSnapshot().inventory),
    );
    const value = structuredClone(appearance);
    if (paint && driverSnapshot().inventory?.includes("paint"))
      value.paint = { enabled: true, color: paint, finish, factoryCode: null };
    if (wheel && driverSnapshot().inventory?.includes("tires"))
      value.wheels.packageId = wheel;
    const appearanceId = JSON.stringify(value);
    if (setupAppearance.current === appearanceId) {
      renderer.invalidate();
      return;
    }
    setupAppearance.current = appearanceId;
    try {
      await renderer.vehicle.customize(value, current.signal);
      if (!current.signal.aborted) renderer.refreshVehicle();
    } catch {
      if (setupAppearance.current === appearanceId)
        setupAppearance.current = "";
      if (!current.signal.aborted)
        setMessage("The setup could not load. Try again.");
    }
  }
  useEffect(() => {
    if (!native || activeRef.current) return;
    const saved = driver.vehicles?.find((v) => v.reference_id === modelId);
    void applySetup(
      saved?.tune || stockTune(),
      saved?.paint || null,
      saved?.finish || "gloss",
      saved?.wheel || null,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Refresh a parked native model when its saved setup or inventory changes.
  }, [native, driver.vehicles, driver.inventory, modelId]);
  async function drive() {
    preferenceEdits.current++;
    const renderer = engine.current,
      handler = input.current,
      signal = abort.current?.signal;
    if (!renderer || !handler || starting) return;
    if (prefs.reducedMotion) {
      setMessage(
        "Reduced motion is on. Turn it off in Driving & performance to start the moving car.",
      );
      return;
    }
    if (
      prefs.input === "gamepad" &&
      !navigator.getGamepads?.().some((p) => p?.connected)
    ) {
      setMessage(
        "Connect a controller and press one of its buttons, then press Play.",
      );
      return;
    }
    const inputVersion = handler.pauseVersion;
    let startMessage = "";
    setStarting(true);
    driveButton.current?.focus();
    try {
      if (prefs.input === "tilt") {
        try {
          await handler.enableTilt();
        } catch (error) {
          if (
            handler.pauseVersion !== inputVersion ||
            signal?.aborted ||
            closing.current
          )
            return;
          handler.park();
          handler.prefs = { ...handler.prefs, input: "touch" };
          update({ input: "touch" });
          startMessage = (error as Error).message;
        }
      }
      if (prefs.audio) await renderer.audioOn();
    } catch (e) {
      handler.park();
      if (
        !signal?.aborted &&
        !closing.current &&
        document.activeElement === driveButton.current
      ) {
        setMessage((e as Error).message);
      }
      return;
    } finally {
      setStarting(false);
    }
    if (
      signal?.aborted ||
      document.hidden ||
      !document.hasFocus() ||
      handler.pauseVersion !== inputVersion ||
      closing.current ||
      engine.current !== renderer ||
      typingTarget(document.activeElement) ||
      !controls.current?.contains(document.activeElement)
    ) {
      handler.park();
      return;
    }
    setEditing(false);
    setInspecting(false);
    setSettings(false);
    setMessage(startMessage);
    input.current!.active = true;
    activeRef.current = true;
    setActive(true);
    countPublicActivity(user ? "driving_member" : "driving_guest");
    const car = renderer.simulation.car;
    car.chain = 0;
    car.cleanDistance = 0;
    driveSession.current = {
      distance: car.distance,
      time: car.time,
      parking: car.parking,
      best: 0,
      token:
        user && !demo && driverSnapshot().enabled
          ? driverRequest("begin", { rule: "drive", reference: modelId })
              .then((r) => r.token as string)
              .catch(() => null)
          : Promise.resolve(null),
    };
    engine.current.start();
    featureActivity("drive_start");
    driveButton.current?.focus();
  }
  function panel(id: string) {
    if (!native) return;
    park();
    native.toggle(id);
    featureActivity("drive_panel");
    engine.current?.refreshVehicle();
    setStatus((s) => ({ ...s }));
    setInspecting(true);
  }
  function addObstacle(kind: WorldPiece['kind'],ramp?:RampSetup) {
    const e = engine.current;
    if(!e)return;
    if(e.worldPieces().length>=24||(!isRoad(kind)&&e.simulation.obstacles.length>=16)||(e.prefs.tracks||[]).reduce((n,p)=>n+p.pieces.length,0)>=64){setMessage('This track is full. Remove a few pieces before adding more.');return;}
    e.retryProps();
    const candidates:{x:number;y:number;angle?:number}[] = [{ x: 0, y: e.pageOffset }];
    for (
      let y = -Math.floor(e.worldHeight / 9);
      y <= Math.floor(e.worldHeight / 9);
      y++
    )
      for (
        let x = -Math.floor(e.worldWidth / 9);
        x <= Math.floor(e.worldWidth / 9);
        x++
      )
        candidates.push({ x: x * 4.5, y: e.pageOffset + y * 4.5 });
    candidates.sort(
      (a, b) =>
        Math.hypot(a.x, a.y - e.pageOffset) -
        Math.hypot(b.x, b.y - e.pageOffset),
    );
    const selected=e.worldPieces().find(o=>o.id===edited);
    const joined=selected&&connectedPiece({id:'placement',kind,x:0,y:0,angle:0,...(ramp?{ramp}:{})},selected);
    if(joined)candidates.unshift(joined);
    const radius = isRoad(kind)?4:Math.max(...obstacleShape(kind).slice(0, 2));
    const position = candidates.find(
      (p) =>
        Math.abs(p.x) + radius < e.worldWidth / 2 - 0.5 &&
        (isRoad(kind)?p.y-radius>e.simulation.top&&p.y+radius<e.simulation.bottom:Math.abs(p.y-e.pageOffset)+radius<e.worldHeight/2-.5) &&
        (isRoad(kind)||Math.hypot(p.x-e.simulation.car.x,p.y-e.simulation.car.y)>radius+2.7)&&
        (isRoad(kind)||e.simulation.obstacles.every(
          (o) =>
            Math.hypot(p.x - o.x, p.y - o.y) >
            radius + Math.max(...obstacleShape(o.kind).slice(0, 2)) + 0.25,
        )),
    );
    if (!position) {
      setMessage("Move or remove an object to make room.");
      return;
    }
    const o:WorldPiece = {
      id: randomId(),
      kind,
      x: position.x,
      y: position.y,
      angle:position.angle||0,
      ...(ramp?{ramp}:{}),
    };
    if(!e.replacePieces([...e.worldPieces(),o]))return;
    e.invalidate();
    setEdited(o.id);
    setEditing(true);
    setSettings(window.matchMedia('(min-width:800px)').matches);
    if (kind === "ramp") update({ perspective: "perspective" });
    saveLayout();
  }
  function loadCourse(kind: CourseKind) {
    const e = engine.current;
    if (!e) return;
    park();
    setPreviousLayout(e.trackPreferences().tracks!);
    const layout = createCourse(kind, e.worldWidth, e.worldHeight, e.pageOffset);
    const pieces:WorldPiece[]=layout.objects.map(({kind,x,y,angle})=>({id:randomId(),kind,x,y,angle}));
    if(kind==='jump'){
      const ramp=pieces.find(o=>o.kind==='ramp')!;ramp.ramp={type:'straight',angle:18};
      for(const offset of [-6.8,6.8])pieces.push({id:randomId(),kind:offset<0?'road-start':'road-straight',x:ramp.x,y:ramp.y+offset,angle:0});
    }
    if(!e.replaceTrack({...e.currentTrack(),road:'none',pieces:pieces.map(o=>storePiece(o,e.worldWidth,e.worldHeight))}))return;
    Object.assign(e.simulation.car, layout.start, { vx: 0, vy: 0, yawRate: 0, lastJump: 0 });
    e.simulation.settle();
    setEdited("");
    setEditing(false);
    e.setTrackOptions({road:'none'});
    update({ perspective: kind === "jump" ? "perspective" : "overhead" });
    e.invalidate();
    saveLayout();
    setMessage(courseNames[kind] + " ready.");
  }
  function rotateObject(delta=Math.PI/12) {
    const e = engine.current, o = e?.worldPieces().find(o => o.id === edited);
    if (!e || !o) return;
    e.updatePiece(o.id,{angle:Math.atan2(Math.sin(o.angle+delta),Math.cos(o.angle+delta))});
    e.invalidate(); saveLayout();
  }
  function removeObject() {
    const e = engine.current;
    if (!e) return;
    e.replacePieces(e.worldPieces().filter(o=>o.id!==edited));
    setEdited(""); e.invalidate(); saveLayout();
  }
  function copyObject() {
    const e = engine.current, o = e?.worldPieces().find(o => o.id === edited);
    if (!e || !o) return;
    const before=new Set(e.worldPieces().map(p=>p.id));addObstacle(o.kind,o.ramp);
    const copy=[...e.simulation.obstacles,...e.roads].find(p=>!before.has(p.id));
    if(copy){if(!isRoad(o.kind))e.updatePiece(copy.id,{angle:o.angle});saveLayout();}
  }
  function moveObstacle(id: string, x: number, y: number) {
    const e = engine.current,
      o = e?.worldPieces().find((o) => o.id === id);
    if (!e || !o) return;
    const p = e.unproject(x, y);
    if (!p) return;
    const snapped=e.currentTrack().snap?snapPiece({...o,x:p.x,y:p.y},e.worldPieces()):{...o,x:p.x,y:p.y};
    e.updatePiece(id,{x:clamp(snapped.x,-e.worldWidth/2+.25,e.worldWidth/2-.25),y:clamp(snapped.y,e.simulation.top+.25,e.simulation.bottom-.25),angle:snapped.angle});
    e.invalidate();
    refreshCourse();
  }
  function changeRamp(patch:Partial<RampSetup>){
    const e=engine.current,o=e?.worldPieces().find(o=>o.id===edited);
    if(!e||!o||o.kind!=='ramp')return;
    const next={...o,ramp:{type:'straight' as const,angle:18,...o.ramp,...patch}},before=piecePorts(o)[0],after=piecePorts(next)[0];
    e.updatePiece(o.id,{ramp:next.ramp,x:o.x+before.x-after.x,y:o.y+before.y-after.y});saveLayout();
  }
  function clearTrack(){
    const e=engine.current;if(!e)return;park();
    setPreviousLayout(e.trackPreferences().tracks!);
    e.replaceTrack({...e.currentTrack(),pieces:[],road:'none'});setEdited('');saveLayout();
  }
  function connectJump(){
    const e=engine.current,next=travelRef.current?.neighbor(1);if(!e||!next)return;
    const key=trackPageKey(drivingRoute(next.href),app.series);if(!key)return;
    const pages=e.trackPreferences().tracks!,current=pages.find(p=>p.key===e.pageKey)!,destination=pages.find(p=>p.key===key)||emptyTrackPage(key);
    park();setPreviousLayout(pages);
    const {source,target,start}=createPageJump(current,destination,e.worldWidth,e.worldHeight,e.pageOffset);
    try{
      const tracks=replaceTrackPage(replaceTrackPage(pages,source),target);
      if(JSON.stringify(tracks).length>8500)throw Error('Track size');
      update({tracks,layout:[],track:'none',perspective:'perspective',pageTravel:true});
    }catch{setMessage('Remove a few pieces to make room for the page jump.');return;}
    Object.assign(e.simulation.car,start,{vx:0,vy:0});e.simulation.settle();e.invalidate();
    setMessage(`Jump to ${next.label} ready. Its landing stays on that page.`);
  }
  function restoreTrack(value:unknown){
    const pages=trackPagesSchema.safeParse(value&&typeof value==='object'&&'pages' in value?value.pages:null);
    if(pages.success){park();setPreviousLayout(engine.current?.trackPreferences().tracks||[]);update({tracks:pages.data,layout:[],track:'none'});setEdited('');return true;}
    const legacy=drivingPreferences.shape.layout.safeParse(value),e=engine.current;
    if(legacy.success&&e){
      const page={...e.currentTrack(),pieces:legacy.data.map(o=>storePiece({...o,x:(o.x-.5)*e.worldWidth,y:e.pageOffset+(o.y-.5)*e.worldHeight},e.worldWidth,e.worldHeight))};
      park();if(!e.replaceTrack(page))return false;setEdited('');saveLayout();return true;
    }
    return false;
  }
  async function saveAccount() {
    if (!user || saving) return;
    park();
    saveLayout();
    setSaving(true);
    const value = {
      ...prefsRef.current,
      ...engine.current?.trackPreferences(),
      parked: engine.current?.parkedPosition() || prefs.parked,
    };
    const { data, error } = await db
      .rpc("driving_account", {
        operation: "save",
        payload: { preferences: value, expected_revision: accountRevision },
      })
      .abortSignal(AbortSignal.timeout(12000));
    setSaving(false);
    if (error)
      setMessage(
        error.code === "40001"
          ? "Settings changed on another device. Reload them before saving."
          : "Account settings could not save. Your device copy is kept.",
      );
    else {
      setAccountRevision(data.revision);
      setMessage("Driving settings saved to your account.");
    }
  }
  async function restoreAccount() {
    if (!user || saving) return;
    park();
    setSaving(true);
    const { data, error } = await db
      .rpc("driving_account", { operation: "read", payload: {} })
      .abortSignal(AbortSignal.timeout(12000));
    setSaving(false);
    const parsed = drivingPreferences.safeParse(data?.preferences);
    if (error || !parsed.success) {
      setMessage(
        "No saved account settings are available. Your device copy is kept.",
      );
      return;
    }
    setPrefs({ ...parsed.data, enabled: true, audio: false });
    setAccountRevision(data.revision);
    setMessage("Account driving settings restored.");
  }
  const unlocked = new Set<ObstacleKind>([
    "cone",
    "barrier",
    "barrel",
    "tires",
    "gate",
    "ramp",
  ]);
  rewards
    .filter((r) => r.earned && r.object)
    .forEach((r) => unlocked.add(r.object!));
  if (driver.inventory?.includes("cabinet")) unlocked.add("cabinet");
  const workshop = chosen
    ? seriesHref(
        "/workshop?" +
          new URLSearchParams({
            mode: "explore",
            reference: chosen.id,
            ...(retained ? { vehicle: retained.id } : {}),
            ...(project ? { project: project.id } : {}),
          }),
        chassis,
      )
    : seriesHref("/workshop", chassis);
  return (
    <>
      <div ref={viewport} className="driving-viewport" aria-hidden="true" />
      {active && edgePage && (
        <div
          className="driving-page-edge"
          data-side={edgePage.side}
          style={{ opacity: 0.65 + edgePage.progress * 0.35 }}
        >
          <span aria-hidden="true">{edgePage.side === -1 ? "←" : "→"}</span>
          <strong>{edgePage.label}</strong>
          <small role="status">
            {edgePage.pending ? "Opening…" : "Drive across"}
          </small>
        </div>
      )}
      {!active && native && !blocked && (
        <button
          data-driving-hit
          className="driving-car-hit"
          aria-label="Inspect miniature car"
          style={{
            left: hitbox.x,
            top: hitbox.y,
            width: hitbox.width,
            height: hitbox.height,
          }}
          onClick={(e) => {
            const id = engine.current?.pick(e.clientX, e.clientY);
            if (id) setSelectedPart(id);
            const opening = id && native.panelFor(id);
            if (opening) panel(opening.id);
            else {
              setSettings(true);
              setInspecting(true);
            }
          }}
        />
      )}
      <div className="driving-controls" ref={controls}>
        <div className="driving-bar">
          <button
            className="driving-brand"
            aria-label="Miniature car settings"
            aria-expanded={settings}
            onClick={() => {
              park();
              setSettings((s) => !s);
            }}
          >
            <E34ProfileIcon />
            <span>{active ? Math.round(status.speed) + " km/h" : "Drive"}</span>
            <ChevronDown size={12} />
          </button>
          <button
            data-guide="drive-start" ref={driveButton}
            aria-label={active ? "Park miniature car" : "Drive miniature car"}
            title={active ? "Park (Esc)" : "Drive"}
            disabled={!native || !!loading || !!error || blocked}
            aria-disabled={starting || undefined}
            aria-busy={starting}
            onClick={() => (active ? park() : void drive())}
          >
            {active ? <Pause size={18} /> : <Play size={18} />}
          </button>
          {active&&prefs.input!=='touch'&&prefs.input!=='tilt'&&<BoostButton inputRef={input} charge={status.boostCharge}/>}
          <button
            className="driving-track-access"
            aria-label="Build track"
            aria-expanded={settings && panelTab === "track"}
            title="Add ramps, cones and barriers"
            onClick={() => {
              park();
              setPanelTab("track");
              setSettings(true);
            }}
          >
            <Flag size={16} /><span>Build track</span>
          </button>
          <button
            data-guide="drive-settings"
            aria-label="Driving settings"
            title="Settings"
            onClick={() => {
              park();
              setSettings((s) => !s);
            }}
          >
            <Settings2 size={17} />
          </button>
          <button
            data-guide="drive-hide" aria-label="Hide miniature car"
            title="Hide"
            onClick={disable}
          >
            <X size={18} />
          </button>
        </div>
        {active && (
          <div data-guide="drive-keyboard" className="driving-readout" aria-live="off">
            {prefs.input === 'keys' && <span aria-label={drivingInstructions(prefs)}><kbd>{prefs.controls === 'wasd' ? 'W A S D' : '↑ ← ↓ →'}</kbd><kbd>Space</kbd> Handbrake <kbd>B</kbd> Boost</span>}
            {status.drift > 0 && <strong>Drift {status.drift}</strong>}
            {status.airborne ? <strong>Airborne</strong> : status.lastJump > 0 ? <strong>Jump {status.lastJump.toFixed(1)} m{status.lastTrick>0?` · ${status.lastTrick} ${status.lastTrick===1?'flip':'flips'}`:''}</strong> : null}
          </div>
        )}
        {active && message && (
          <div className="driving-notice" role="status">
            <span>{message}</span>
            <button
              aria-label="Dismiss driving message"
              onClick={() => setMessage("")}
            >
              ×
            </button>
          </div>
        )}
        {settings && (
          <section
            className="driving-panel"
            aria-label="Miniature car settings"
          >
            <header>
              <strong>Miniature BMW</strong>
              <button
                aria-label="Close driving settings"
                onClick={() => setSettings(false)}
              >
                <X size={18} />
              </button>
            </header>
            {blocked && (
              <p>
                Parked while you use{" "}
                {section === "scanner" ? "the scanner" : "this page"}. Continue
                driving from another page.
              </p>
            )}
            <>
              <p className="driving-identity">
                {demo?demo.title:chosen
                  ? `${chassis.toUpperCase()} · ${chosen.year} ${chosen.label}`
                  : "Choose an available 3D reference in Workshop."}
              </p>
              {selectedPart && native?.parts.has(selectedPart) && (
                <p>
                  {native.model.nodes.find((n) => n.id === selectedPart)?.name}{" "}
                  <DocumentLink
                    href={
                      demo?demo.href:workshop + "&node=" + encodeURIComponent(selectedPart)
                    }
                  >
                    {demo?'Featured vehicle':'Part details'} ↗
                  </DocumentLink>
                </p>
              )}
              {loading && <p role="status">{loading}</p>}
              {error && (
                <p role="alert">
                  {error}{" "}
                  <button onClick={() => setRevision((r) => r + 1)}>
                    Retry
                  </button>
                </p>
              )}
              {!chosen && (
                <p>
                  {prefs.follow === "garage"
                    ? "There is no exact interactive reference for that saved car. Choose another car or follow the Workshop selection."
                    : "That vehicle has no matching miniature. Select an available reference in Workshop."}
                </p>
              )}
              <div className="driving-tabs" role="tablist" aria-label="Miniature car">
                {([['drive', 'Drive', Play], ['track', 'Track', Flag], ['car', 'Car', CarFront]] as const).map(([id, title, Icon], index) => (
                  <button key={id} id={'driving-tab-' + id} role="tab" aria-selected={panelTab === id} aria-controls={'driving-tabpanel-' + id} tabIndex={panelTab === id ? 0 : -1}
                    onClick={() => setPanelTab(id)} onKeyDown={event => {
                      const ids = ['drive', 'track', 'car'] as const;
                      const next = event.key === 'ArrowRight' ? (index + 1) % 3 : event.key === 'ArrowLeft' ? (index + 2) % 3 : event.key === 'Home' ? 0 : event.key === 'End' ? 2 : null;
                      if (next === null) return;
                      event.preventDefault(); setPanelTab(ids[next]);
                      (event.currentTarget.parentElement?.children[next] as HTMLButtonElement)?.focus();
                    }}><Icon size={16} />{title}</button>
                ))}
              </div>
              <div className="driving-row driving-actions">
                <button className="driving-primary" disabled={!native || blocked || starting} onClick={() => void drive()}><Play size={15} />Drive</button>
                <button
                  disabled={!native}
                  onClick={() => {
                    engine.current?.repair();featureActivity("drive_repair");
                    setMessage("Miniature repaired.");
                  }}
                >
                  <Wrench size={15} />
                  Repair
                </button>
                <button
                  disabled={!native}
                  onClick={() => engine.current?.reset()}
                >
                  Move to clear space
                </button>
                <DocumentLink href={demo?demo.href:workshop}>{demo?'Explore featured vehicle':'Full Workshop'} ↗</DocumentLink>
              </div>
              <div className="driving-tabpanel" role="tabpanel" id="driving-tabpanel-drive" aria-labelledby="driving-tab-drive" hidden={panelTab !== "drive"}>
              <div className="driving-row">
                <label>
                  View
                  <select
                    data-guide="drive-view" value={prefs.perspective}
                    onChange={(e) => {
                      setInspecting(false);
                      featureActivity("drive_view");
                      update({
                        perspective: e.target
                          .value as DrivingPreferences["perspective"],
                      });
                    }}
                  >
                    <option value="paper">Paper · lightest</option>
                    <option value="overhead">3D overhead</option>
                    <option value="perspective">3D fixed camera</option>
                  </select>
                </label>
                <label>
                  Controls
                  <select
                    value={prefs.input}
                    onChange={(e) => {
                      park();
                      setMessage("");
                      update({
                        input: e.target.value as DrivingPreferences["input"],
                      });
                    }}
                  >
                    <option value="keys">Keyboard</option>
                    <option value="touch">Touch</option>
                    <option value="tilt">Phone tilt</option>
                    <option value="gamepad">Gamepad</option>
                  </select>
                </label>
              </div>
              <label>
                <input
                  type="checkbox"
                  data-guide="drive-travel" checked={prefs.pageTravel}
                  onChange={(e) => {
                    park();
                    update({ pageTravel: e.target.checked });
                  }}
                />
                Switch pages with the car
              </label>
              <p className="driving-help">
                {drivingInstructions(prefs)}
              </p>
              <details>
                <summary>Driving &amp; performance</summary>
                <label>
                  Car size
                  <input
                    type="range"
                    min=".7"
                    max="1.4"
                    step=".05"
                    value={prefs.scale}
                    onChange={(e) => update({ scale: Number(e.target.value) })}
                  />
                </label>
                <div className="driving-row">
                  <label>
                    Graphics
                    <select
                      value={prefs.quality}
                      onChange={(e) =>
                        update({
                          quality: e.target.value as "low" | "balanced",
                        })
                      }
                    >
                      <option value="balanced">Balanced</option>
                      <option value="low">Low</option>
                    </select>
                  </label>
                  <label>
                    Surface
                    <select
                      value={prefs.surface}
                      onChange={(e) =>
                        update({
                          surface: e.target
                            .value as DrivingPreferences["surface"],
                        })
                      }
                    >
                      <option value="asphalt">Dry asphalt</option>
                      <option value="wet">Wet asphalt</option>
                      <option value="gravel">Gravel</option>
                    </select>
                  </label>
                </div>
                <label>
                  Keyboard
                  <select
                    value={prefs.controls}
                    onChange={(e) =>
                      update({
                        controls: e.target
                          .value as DrivingPreferences["controls"],
                      })
                    }
                  >
                    <option value="both">WASD &amp; arrows</option>
                    <option value="wasd">WASD</option>
                    <option value="arrows">Arrows</option>
                  </select>
                </label>
                {(
                  [
                    ["assist", "Steering assist"],
                    ["edgeScroll", "Scroll up and down at page edges"],
                    ["effects", "Fading tire marks & smoke"],
                    ["damage", "Cosmetic damage"],
                    ["reducedMotion", "Reduced motion"],
                    ["showAchievements", "Collection and local scores"],
                  ] as const
                ).map(([key, title]) => (
                  <label key={key}>
                    <input
                      type="checkbox"
                      checked={prefs[key]}
                      onChange={(e) => update({ [key]: e.target.checked })}
                    />
                    {title}
                  </label>
                ))}
                <label>
                  <input
                    type="checkbox"
                    checked={prefs.audio}
                    onChange={async (e) => {
                      const on = e.target.checked;
                      try {
                        if (on) await engine.current?.audioOn();
                        update({ audio: on });
                      } catch {
                        setMessage("Audio is unavailable in this browser.");
                      }
                    }}
                  />
                  Vehicle sound
                </label>
                {prefs.audio && (
                  <label>
                    Volume
                    <input
                      type="range"
                      min="0"
                      max=".6"
                      step=".02"
                      value={prefs.volume}
                      onChange={(e) =>
                        update({ volume: Number(e.target.value) })
                      }
                    />
                  </label>
                )}
                {prefs.input === "tilt" && (
                  <>
                    <p>
                      Hold the phone comfortably, then press Play and allow
                      motion access. Tilt to steer; use the buttons for
                      throttle, braking and reverse. Slide toward Handbrake
                      while holding a pedal. Tilt needs HTTPS.
                    </p>
                    <button onClick={() => input.current?.calibrate()}>
                      Recenter tilt
                    </button>
                  </>
                )}
                <p className="driving-help">
                  {status.fps || "—"} fps ·{" "}
                  {Math.round((status.bytes / 1024 / 1024) * 10) / 10} MB of
                  native assets · {(status.loadingMs / 1000).toFixed(1)} s load
                  · {status.drawCalls} draw calls. No driving data is sent while
                  you drive.
                </p>
              </details>
              </div>
              <div className="driving-tabpanel" role="tabpanel" id="driving-tabpanel-track" aria-labelledby="driving-tab-track" hidden={panelTab !== "track"}>
                <TrackBuilder ready={!!native} pageName={travel?.pageName||drivingPages(app.series)[Number(pageKey.split(':')[1])]?.label||'This page'} page={prefs.tracks?.find(p=>p.key===pageKey)||emptyTrackPage(pageKey)} pieces={course.objects} selected={edited} unlocked={unlocked} nextName={travel?.neighbor(1)?.label||''}
                  onAdd={(kind,ramp)=>{park();addObstacle(kind,ramp);}} onArrange={()=>{park();setEditing(true);setSettings(false);}} onSelect={setEdited} onStart={()=>{park();engine.current?.startAtPiece(edited);setEditing(false);setSettings(false);saveLayout();}} onRotate={rotateObject} onCopy={copyObject} onRemove={removeObject} onClear={clearTrack} onPreset={loadCourse}
                  canUndo={!!previousLayout} onUndo={()=>{if(previousLayout){park();update({tracks:previousLayout});setPreviousLayout(null);setEdited('');saveLayout();}}}
                  onOptions={patch=>{park();engine.current?.setTrackOptions(patch);saveLayout();}} onRamp={changeRamp} onConnect={connectJump}>
                  <TrackLibrary key={user||'guest'} snapshot={()=>({...prefsRef.current,...engine.current?.trackPreferences()})} restore={restoreTrack}/>
                </TrackBuilder>
              </div>
              <div className="driving-tabpanel" role="tabpanel" id="driving-tabpanel-car" aria-labelledby="driving-tab-car" hidden={panelTab !== "car"}>
              <label>
                Car follows
                <select
                  value={demo?'demo':prefs.follow}
                  onChange={(e) => {
                    park();
                    if(e.target.value==='demo'){setDemoId(heroShowcases[0].id);return;}
                    setDemoId(undefined);
                    update({
                      follow: e.target.value as DrivingPreferences["follow"],
                    });
                  }}
                >
                  <option value="technical">Current Workshop selection</option>
                  <option value="section">Current chassis default</option>
                  <option value="demo">Featured demo car</option>
                  <option value="garage" disabled={!user}>
                    A car in My Garage
                  </option>
                </select>
              </label>
              {demo?<><label>Featured demo<select aria-label="Featured driving car" value={demo.id} onChange={event=>{park();setDemoId(event.target.value);}}>{heroShowcases.map(car=><option key={car.id} value={car.id}>{car.title}</option>)}</select></label><p className="small">{demoDrivingProfiles[demo.id]?.note}</p></>:prefs.follow === "garage" ? (
                <label>
                  My Garage
                  <select
                    value={prefs.garageId || ""}
                    onChange={(e) =>
                      update({
                        garageId: e.target.value || null,
                        buildId: null,
                      })
                    }
                  >
                    <option value="">Choose your car</option>
                    {owned.cars.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nickname} · {c.configuration.model}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <label>
                  Workshop reference
                  <select
                    value={chosen?.id || ""}
                    onChange={(e) => {
                      rememberReferenceChoice(
                        app.series,
                        e.target.value,
                        app.vehicle,
                      );
                      update({ follow: "technical", buildId: null });
                    }}
                  >
                    <option value="" disabled>
                      Choose reference
                    </option>
                    {rows.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {!!projects.filter(
                (p) =>
                  p.state.reference.id === modelId &&
                  (!retained || p.vehicle_id === retained.id),
              ).length && (
                <label>
                  Saved appearance
                  <select
                    value={project?.id || ""}
                    onChange={(e) =>
                      update({ buildId: e.target.value || null })
                    }
                  >
                    <option value="">Reference paint &amp; wheels</option>
                    {projects
                      .filter(
                        (p) =>
                          p.state.reference.id === modelId &&
                          (!retained || p.vehicle_id === retained.id),
                      )
                      .map((p) => (
                        <option value={p.id} key={p.id}>
                          {p.state.title}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              {!!native?.capabilities.panels.length && (
                <details>
                  <summary data-guide="drive-panels">Open panels &amp; inspect</summary>
                  <p>
                    Park the car, then tap a panel in a 3D view or choose it
                    here.
                  </p>
                  <div className="driving-panel-buttons">
                    {native.capabilities.panels.map((p) => (
                      <button
                        key={p.id}
                        aria-pressed={native.targets.has(p.id)}
                        onClick={() => panel(p.id)}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <label>
                    <input
                      type="checkbox"
                      checked={inspecting}
                      onChange={(e) => {
                        park();
                        setInspecting(e.target.checked);
                      }}
                    />
                    Enlarge &amp; inspect cabin, engine bay and trunk
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={lights}
                      onChange={(e) => setLights(e.target.checked)}
                    />
                    Lights
                  </label>
                  {native.model.nodes.some((n) =>
                    /indicator|turn.signal/.test(n.id),
                  ) && (
                    <label>
                      Signals
                      <select
                        defaultValue="off"
                        onChange={(e) => {
                          const renderer = engine.current;
                          if (renderer) {
                            renderer.signals = e.target.value as
                              | "off"
                              | "left"
                              | "right"
                              | "hazard";
                            renderer.invalidate();
                          }
                        }}
                      >
                        <option value="off">Off</option>
                        <option value="left">Left</option>
                        <option value="right">Right</option>
                        <option value="hazard">Hazards</option>
                      </select>
                    </label>
                  )}
                </details>
              )}
              {!demo&&<DriverPanel
                reference={modelId}
                play={!blocked && native ? () => void drive() : undefined}
                apply={(tune, paint, finish, wheel) => {
                  countPublicActivity("driving_tune");
                  void applySetup(tune, paint, finish, wheel);
                }}
              />}
              <details>
                <summary>Model credits</summary>
                {propCredits.map((p) => (
                  <p key={p.kind}>
                    <a href={p.source} target="_blank" rel="noreferrer">
                      {p.title}
                    </a>{" "}
                    · {p.creator} ·{" "}
                    <a href={p.licenseUrl} target="_blank" rel="noreferrer">
                      {p.license}
                    </a>
                    <small>{p.changes}</small>
                  </p>
                ))}
                {native && <ModelCredits model={native.model}/>}
              </details>
              </div>
            </>
            {canReview && (
              <details>
                <summary>Record an accepted contribution</summary>
                <p>
                  Maintainers: review the merged pull request and contribution
                  permissions before recording credit. This does not publish
                  application changes.
                </p>
                <form
                  onSubmit={async (event) => {
                    event.preventDefault();
                    if (creditBusy) return;
                    const form = new FormData(event.currentTarget);
                    setCreditBusy(true);
                    const operation =
                      form.get("action") === "withdraw"
                        ? "revoke_credit"
                        : "credit";
                    const { error } = await db
                      .rpc("driving_account", {
                        operation,
                        payload: {
                          username: String(form.get("username")).trim(),
                          kind: String(form.get("kind")),
                          source_url: String(form.get("source")).trim(),
                          accepted_and_reviewed: form.has("accepted"),
                        },
                      })
                      .abortSignal(AbortSignal.timeout(12000));
                    setCreditBusy(false);
                    setMessage(
                      error
                        ? error.message
                        : operation === "credit"
                          ? "Accepted contribution recorded."
                          : "Contribution credit withdrawn.",
                    );
                  }}
                >
                  <label>
                    Public contributor username
                    <input
                      name="username"
                      required
                      maxLength={40}
                      autoComplete="off"
                    />
                  </label>
                  <label>
                    Contribution
                    <select name="kind">
                      <option value="model">Vehicle model</option>
                      <option value="repair">Repair documentation</option>
                      <option value="parts">Parts correction</option>
                    </select>
                  </label>
                  <label>
                    Merged pull request URL
                    <input
                      name="source"
                      type="url"
                      required
                      maxLength={200}
                      placeholder="https://github.com/RRG314/e34lore/pull/…"
                    />
                  </label>
                  <label>
                    <input type="checkbox" name="accepted" />I checked
                    acceptance, authorship and contribution permissions.
                  </label>
                  <label>
                    Action
                    <select name="action">
                      <option value="record">Record credit</option>
                      <option value="withdraw">Withdraw credit</option>
                    </select>
                  </label>
                  <button disabled={creditBusy}>
                    {creditBusy ? "Saving…" : "Save contribution record"}
                  </button>
                </form>
              </details>
            )}
            {message && <p role="status">{message}</p>}
            <div className="driving-row">
              <button
                onClick={() => {
                  saveLayout();
                  setMessage("Layout and settings saved on this device.");
                }}
              >
                Save on device
              </button>
              {user && (
                <button disabled={saving} onClick={() => void saveAccount()}>
                  {saving ? "Saving…" : "Save to account"}
                </button>
              )}
            </div>
            {user && (
              <button onClick={() => void restoreAccount()} disabled={saving}>
                Restore account settings
              </button>
            )}
            <button className="driving-hide" onClick={disable}>
              Hide miniature car
            </button>
          </section>
        )}
      </div>
      {editing && !active && !settings && <div className="driving-editor-bar" data-driving-hit role="toolbar" aria-label="Arrange track pieces">
        <span>{course.objects.find(o => o.id === edited) ? labels[course.objects.find(o => o.id === edited)!.kind] : 'Drag a piece'}</span>
        <button aria-label="Rotate selected piece" disabled={!edited} onClick={()=>rotateObject()}><RotateCw size={18}/></button>
        <button aria-label="Copy selected piece" disabled={!edited || course.objects.length >= 24} onClick={copyObject}><Copy size={18}/></button>
        <button aria-label="Remove selected piece" disabled={!edited} onClick={removeObject}><Trash2 size={18}/></button>
        <button onClick={() => { setSettings(true); setPanelTab('track'); }}>Add</button>
        <button className="driving-editor-done" onClick={() => { saveLayout(); setEditing(false); }}><Check size={17}/>Done</button>
      </div>}
      {editing &&
        !active &&
        course.objects.map((o) => {
          return (
            <button
              data-driving-hit
              key={o.id}
              className={"driving-object-handle" + (edited === o.id ? " selected" : "")}
              aria-label={"Move " + labels[o.kind]}
              style={{ left: o.sx - 16, top: o.sy - 16 }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setEdited(o.id);
              }}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId))
                  moveObstacle(o.id, e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                e.currentTarget.releasePointerCapture(e.pointerId);
                saveLayout();
              }}
              onPointerCancel={saveLayout}
            >
              ✥
            </button>
          );
        })}
      {active && (prefs.input === "touch" || prefs.input === "tilt") && (
        <TouchControls inputRef={input} tilt={prefs.input === "tilt"} boostCharge={status.boostCharge}/>
      )}
    </>
  );
}
