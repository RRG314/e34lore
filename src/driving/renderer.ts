import { featureActivity } from "../lib/feature-activity";
import * as T from "three";
import {
  crossedPageEdge,
  pageEntryX,
  pageEntryY,
  type DriveDirection,
} from "./page-travel";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { NativeVehicle } from "./native-vehicle";
import {
  DrivingSimulation,
  clamp,
  obstacleShape,
  type Controls,
} from "./physics";
import type { DrivingPreferences } from "./preferences";
import { TireTrails } from "./trails";
import { trackPath } from "./tracks";
import { DrivingProps } from "./props";
import { trackDressing, courseProp } from "./scenery";
import { rampProp } from "./ramp-prop";
import {emptyTrackPage,isRoad,placePiece,storePiece,replaceTrackPage,type TrackPage,type WorldPiece} from './track-world';

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  kind: "smoke" | "spark" | "debris";
  size?: number;
  rotation?: number;
  opacity?: number;
};
export type DrivingStatus = {
  speed: number;
  condition: number;
  drift: number;
  best: number;
  fps: number;
  drawCalls: number;
  triangles: number;
  bytes: number;
  effects: number;
  loadingMs: number;
  cleanDistance: number;
  parking: number;
  airborne: boolean;
  lastJump: number;
  lastTrick: number;
  boostCharge:number;
};
export class DrivingRenderer {
  readonly simulation;
  readonly gl: T.WebGLRenderer;
  private scene = new T.Scene();
  private camera: T.Camera = new T.OrthographicCamera();
  private effects: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private environment: T.WebGLRenderTarget;
  private sprite: HTMLCanvasElement | null = null;
  private wheelSprites: {
    canvas: HTMLCanvasElement;
    x: number;
    z: number;
    width: number;
    height: number;
    front: boolean;
  }[] = [];
  private wheelSpritesDirty = true;
  private spriteCenter = { x: 0, z: 0 };
  private obstacleRoots = new Map<string, T.Group>();
  private marks = new TireTrails();
  private particles: Particle[] = [];
  private smokeEmission = 0;
  private smokeSprites: HTMLCanvasElement[] = [];
  private props: DrivingProps;
  private propSprites = new Map<string, HTMLCanvasElement>();
  private sceneryKey = "";
  private asphalt: CanvasPattern | null = null;
  pageOffset = 0;
  roads:WorldPiece[]=[];
  private trackFloor=document.createElement('div');
  private nextTrackPage:string|null=null;
  private guideSteering = 0;
  private guideSignals = new Map<string, number>();
  private signalGuide(name: string, now: number) {
    if (now - (this.guideSignals.get(name) ?? -1000) < 1000) return;
    this.guideSignals.set(name, now); featureActivity(name);
  }
  private raf = 0;
  private previous = 0;
  private lastFrame = 0;
  private frames = 0;
  private sample = 0;
  private lastReport = 0;
  private fps = 0;
  private disposed = false;
  private running = false;
  private stepping = false;
  pageTravel: {
    key:()=>string|null;
    allowed: (side: DriveDirection) => boolean;
    prepare: (side: DriveDirection) => void;
    cross: (side: DriveDirection, signal: AbortSignal) => Promise<boolean>;
    stop: () => void;
    peek: (
      side: DriveDirection | null,
      progress: number,
      pending: boolean,
    ) => void;
  } | null = null;
  private pagePending = false;
  private pageAbort: AbortController | null = null;
  private pageCooldown = 0;
  private blinkTimer = 0;
  private signalPhase = -1;
  private rendered = false;
  private inspecting = false;
  private spriteDirty = true;
  private animation = false;
  private dirty = true;
  private resizeObserver: ResizeObserver;
  private audio: AudioContext | null = null;
  private oscillator: OscillatorNode | null = null;
  private soundGain: GainNode | null = null;
  private squeal: OscillatorNode | null = null;
  private squealGain: GainNode | null = null;
  private started = performance.now();
  private effectAt = performance.now();
  private visibility = () => {
    if (!document.hidden) this.invalidate();
  };
  private scroll = () => {
    this.syncPage();
    this.dirty = true;
    this.invalidate();
  };
  private loadedAt = 0;
  lights = false;
  signals: "off" | "left" | "right" | "hazard" = "off";
  width = 1;
  height = 1;
  worldWidth = 40;
  worldHeight = 26;
  private ray = new T.Raycaster();
  private ground = new T.Plane(new T.Vector3(0, 1, 0), 0);
  constructor(
    readonly host: HTMLElement,
    readonly vehicle: NativeVehicle,
    public prefs: DrivingPreferences,
    private controls: () => Controls,
    private report: (state: DrivingStatus) => void,
    private hitbox: (box: {
      x: number;
      y: number;
      width: number;
      height: number;
    }) => void,
    private notice: (message: string) => void = () => {},
    public pageKey='e34:0',
    private trackChanged:(patch:Pick<DrivingPreferences,'tracks'|'layout'|'track'>)=>void=()=>{},
  ) {
    this.simulation = new DrivingSimulation(vehicle.capabilities.dynamics);
    this.trackFloor.setAttribute('aria-hidden','true');
    this.trackFloor.className='driving-track-floor';
    document.body.appendChild(this.trackFloor);
    this.props = new DrivingProps(
      () => {
        this.dirty = true;
        this.invalidate();
      },
      () => this.notice("An obstacle could not load. Remove it and try again."),
    );
    this.gl = new T.WebGLRenderer({
      alpha: true,
      antialias: prefs.quality !== "low",
      powerPreference: "low-power",
    });
    this.gl.setClearColor(0, 0);
    this.gl.setPixelRatio(
      Math.min(devicePixelRatio, prefs.quality === "low" ? 1 : 1.5),
    );
    this.gl.toneMapping = T.ACESFilmicToneMapping;
    this.gl.toneMappingExposure = 1.05;
    this.gl.domElement.setAttribute("aria-hidden", "true");
    this.effects = document.createElement("canvas");
    this.effects.setAttribute("aria-hidden", "true");
    this.ctx = this.effects.getContext("2d")!;
    const grain = document.createElement("canvas");
    grain.width = grain.height = 96;
    const paint = grain.getContext("2d")!,
      pixels = paint.createImageData(96, 96);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const shade = 45 + ((i * 17 + i * i * 3) % 23);
      pixels.data[i] = shade;
      pixels.data[i + 1] = shade + 5;
      pixels.data[i + 2] = shade + 1;
      pixels.data[i + 3] = 225;
    }
    paint.putImageData(pixels, 0, 0);
    this.asphalt = this.ctx.createPattern(grain, "repeat");
    this.host.appendChild(this.effects);
    this.host.appendChild(this.gl.domElement);
    this.scene.add(
      vehicle.root,
      new T.HemisphereLight("#ffffff", "#777b70", 2.1),
    );
    const sun = new T.DirectionalLight("#fff8ec", 2.6);
    sun.position.set(7, 15, -8);
    this.scene.add(sun);
    const pmrem = new T.PMREMGenerator(this.gl),
      room = new RoomEnvironment();
    this.environment = pmrem.fromScene(room, 0.05);
    this.scene.environment = this.environment.texture;
    pmrem.dispose();
    room.dispose();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();
    this.applyPreferences(prefs, true);
    document.addEventListener("visibilitychange", this.visibility);
    window.addEventListener("scroll", this.scroll, { passive: true });
  }
  refreshVehicle() {
    this.dirty = true;
    this.spriteDirty = true;
    this.wheelSpritesDirty = true;
    this.invalidate();
  }
  retryProps() {
    this.props.retry();
    this.dirty = true;
    this.invalidate();
  }
  ready(loadingMs = performance.now() - this.started) {
    this.loadedAt = loadingMs;
    this.invalidate();
  }
  private resize() {
    this.width = Math.max(1, this.host.clientWidth);
    this.height = Math.max(1, this.host.clientHeight);
    const oldW = this.worldWidth,
      oldH = this.worldHeight;
    const positions=new Map(this.worldPieces().map(o=>[o.id,storePiece(o,oldW,oldH)]));
    this.worldWidth=36/this.prefs.scale;
    this.worldHeight=Math.max(12,this.height/this.width*this.worldWidth);
    const car = this.simulation.car,
      carX = car.x,
      carY = car.y+(oldH-this.worldHeight)/2;
    for (const o of this.simulation.obstacles) {
      const next=placePiece(positions.get(o.id)!,this.worldWidth,this.worldHeight);o.x=next.x;o.y=next.y;
    }
    for(const o of this.roads){const next=placePiece(positions.get(o.id)!,this.worldWidth,this.worldHeight);o.x=next.x;o.y=next.y;}
    this.simulation.resize(this.worldWidth, this.worldHeight);
    const clearance = this.simulation.vehicle.length * 0.52;
    car.x = clamp(
      carX,
      -this.worldWidth / 2 + clearance,
      this.worldWidth / 2 - clearance,
    );
    car.y = carY;
    this.marks.shiftY((oldH - this.worldHeight) / 2);
    this.particles.forEach((p) => {
      p.y += (oldH - this.worldHeight) / 2;
    });
    this.pageOffset = window.scrollY / (this.width / this.worldWidth);
    this.syncPage();
    this.gl.setSize(this.width, this.height, false);
    const ratio = Math.min(devicePixelRatio, 1.5);
    this.effects.width = this.width * ratio;
    this.effects.height = this.height * ratio;
    this.effects.style.width = this.width + "px";
    this.effects.style.height = this.height + "px";
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.setCamera();
    this.dirty = true;
    this.invalidate();
  }
  private syncPage() {
    const ppm = this.width / this.worldWidth,
      offset = window.scrollY / ppm,
      delta = offset - this.pageOffset;
    this.pageOffset = offset;
    const lastPiece=this.worldPieces().reduce((end,p)=>Math.max(end,p.y+this.worldHeight/2+Math.max(8,this.worldHeight/2+3)),0);
    const naturalHeight=document.documentElement.scrollHeight-this.trackFloor.offsetHeight;
    const extra=Math.max(0,Math.ceil(lastPiece*ppm-naturalHeight));
    if(this.trackFloor.style.height!==extra+'px')this.trackFloor.style.height=extra+'px';
    if (delta) {
      this.camera.position.z += delta;
      this.camera.updateMatrixWorld();
    }
    const scrollable = this.prefs.edgeScroll && !this.prefs.reducedMotion;
    this.simulation.setPageBounds(
      scrollable ? -this.worldHeight / 2 : offset - this.worldHeight / 2,
      scrollable
        ? Math.max(this.height, document.documentElement.scrollHeight) / ppm -
            this.worldHeight / 2
        : offset + this.worldHeight / 2,
    );
  }
  parkedPosition() {
    const c = this.simulation.car;
    return {
      x: clamp(c.x / this.worldWidth + 0.5, 0, 1),
      y: clamp((c.y - this.pageOffset) / this.worldHeight + 0.5, 0, 1),
      yaw: c.yaw,
    };
  }
  private trackPoints() {
    const height =
      Math.max(this.height, document.documentElement.scrollHeight) /
      (this.width / this.worldWidth);
    return trackPath(
      this.currentTrack().road,
      this.worldWidth,
      height,
      (height - this.worldHeight) / 2,
    );
  }
  retainScreenPosition(park = true) {
    const saved = this.parkedPosition();
    if (park) this.park();
    requestAnimationFrame(() => {
      if (this.disposed) return;
      this.syncPage();
      const c = this.simulation.car;
      c.x = (saved.x - 0.5) * this.worldWidth;
      c.y = this.pageOffset + (saved.y - 0.5) * this.worldHeight;
      this.dirty = true;
      this.updateHitbox();
      this.invalidate();
    });
  }
  startOnTrack() {
    this.park();
    const points = this.trackPoints(),
      c = this.simulation.car;
    if (points.length) {
      const a = points[0],
        b = points[1];
      c.x = a.x;
      c.y = a.y;
      c.yaw = Math.atan2(b.y - a.y, b.x - a.x);
      window.scrollTo({
        top: Math.max(
          0,
          (c.y + this.worldHeight / 2) * (this.width / this.worldWidth) -
            this.height * 0.35,
        ),
        behavior: "instant",
      });
      this.syncPage();
    }
    this.dirty = true;
    this.invalidate();
  }
  private setCamera() {
    const w = this.worldWidth,
      h = this.worldHeight;
    if (this.inspecting) {
      const c = this.simulation.car,
        camera = new T.PerspectiveCamera(
          36,
          this.width / this.height,
          0.1,
          120,
        );
      const distance = Math.max(8, 6 / (this.width / this.height));
      camera.position.set(c.x + distance * 0.68, 5, c.y + distance);
      camera.lookAt(c.x, 0.6, c.y);
      this.camera = camera;
    } else if (this.prefs.perspective === "perspective") {
      const camera = new T.PerspectiveCamera(
        36,
        this.width / this.height,
        0.1,
        200,
      );
      const altitude = Math.max(h * 0.96, (w / camera.aspect) * 0.96);
      camera.position.set(0, altitude * 1.6, this.pageOffset + altitude * 0.95);
      camera.lookAt(0, 0, this.pageOffset - h * 0.05);
      camera.updateProjectionMatrix();
      this.camera = camera;
    } else {
      const camera = new T.OrthographicCamera(
        -w / 2,
        w / 2,
        h / 2,
        -h / 2,
        0.1,
        120,
      );
      camera.position.set(
        0,
        40,
        this.pageOffset +
          (this.prefs.perspective === "paper" ? 0.001 : h * 0.22),
      );
      camera.up.set(0, 0, -1);
      camera.lookAt(0, 0, this.pageOffset);
      camera.updateProjectionMatrix();
      this.camera = camera;
    }
    this.camera.updateMatrixWorld();
    this.gl.domElement.style.display =
      this.prefs.perspective === "paper" && !this.inspecting ? "none" : "block";
  }
  applyPreferences(prefs: DrivingPreferences, initial = false) {
    const layoutChanged =
      JSON.stringify(this.prefs.tracks) !== JSON.stringify(prefs.tracks) || JSON.stringify(this.prefs.layout)!==JSON.stringify(prefs.layout);
    const viewChanged = this.prefs.perspective !== prefs.perspective,
      scaleChanged = this.prefs.scale !== prefs.scale;
    this.prefs = prefs;
    this.simulation.assist = prefs.assist;
    this.simulation.damageEnabled = prefs.damage;
    this.simulation.grip =
      prefs.surface === "wet" ? 0.67 : prefs.surface === "gravel" ? 0.76 : 1;
    if (!prefs.effects || prefs.reducedMotion) {
      this.marks.clear();
      this.particles.length = 0;
    }
    this.gl.setPixelRatio(
      Math.min(devicePixelRatio, prefs.quality === "low" ? 1 : 1.5),
    );
    if (initial) {
      this.simulation.car.x = (prefs.parked.x - 0.5) * this.worldWidth;
      this.simulation.car.y =
        this.pageOffset + (prefs.parked.y - 0.5) * this.worldHeight;
      this.simulation.car.yaw = prefs.parked.yaw;
      this.simulation.resize(this.worldWidth, this.worldHeight);
      this.simulation.car.y =
        this.pageOffset + (prefs.parked.y - 0.5) * this.worldHeight;
      this.restoreLayout();
    }
    if (layoutChanged && !initial) this.restoreLayout();
    if (viewChanged) this.setCamera();
    if (scaleChanged) this.resize();
    this.syncPage();
    this.dirty = true;
    this.invalidate();
    this.updateAudio();
  }
  restoreLayout() {
    if(!this.prefs.tracks){
      const page:TrackPage={...emptyTrackPage(this.pageKey),road:this.prefs.track,pieces:this.prefs.layout.map(o=>storePiece({...o,x:(o.x-.5)*this.worldWidth,y:this.pageOffset+(o.y-.5)*this.worldHeight},this.worldWidth,this.worldHeight))};
      this.prefs={...this.prefs,tracks:[page],layout:[],track:'none'};
    }
    const objects=this.currentTrack().pieces.map(o=>placePiece(o,this.worldWidth,this.worldHeight));
    this.roads=objects.filter(o=>isRoad(o.kind));
    this.simulation.obstacles=objects.filter(o=>!isRoad(o.kind)).map(o=>({...o,kind:o.kind as import('./physics').ObstacleKind,vx:0,vy:0}));
    if (!this.running) this.simulation.settle();
    this.syncPage();
    this.dirty = true;
    this.invalidate();
  }
  currentTrack():TrackPage{return this.prefs.tracks?.find(p=>p.key===this.pageKey)||emptyTrackPage(this.pageKey);}
  worldPieces():WorldPiece[]{return [...this.simulation.obstacles,...this.roads].map(({id,kind,x,y,angle,ramp,anchor})=>({id,kind,x,y,angle,...(ramp?{ramp}: {}),...(anchor?{anchor}:{})}));}
  updatePiece(id:string,patch:Partial<Pick<WorldPiece,'x'|'y'|'angle'|'ramp'>>){
    return this.replacePieces(this.worldPieces().map(o=>o.id===id?{...o,...patch}:o));
  }
  replacePieces(pieces:WorldPiece[]){
    return this.replaceTrack({...this.currentTrack(),pieces:pieces.map(o=>storePiece(o,this.worldWidth,this.worldHeight))});
  }
  startAtPiece(id:string){
    const piece=this.worldPieces().find(p=>p.id===id);if(!piece)return;
    const distance=piece.kind==='ramp'?(piece.ramp?.length||5.6)/2+3.5:isRoad(piece.kind)?1:5;
    const c=this.simulation.car;
    Object.assign(c,{x:clamp(piece.x-Math.sin(piece.angle)*distance,-this.worldWidth/2+2.5,this.worldWidth/2-2.5),y:piece.y+Math.cos(piece.angle)*distance,yaw:piece.angle-Math.PI/2,height:0,vertical:0,grounded:true});
    this.simulation.settle();this.syncPage();
    c.y=clamp(c.y,this.simulation.top+2.5,this.simulation.bottom-2.5);
    const ppm=this.width/this.worldWidth;
    window.scrollTo({top:Math.max(0,c.y*ppm),behavior:'instant'});
    this.syncPage();this.invalidate();
  }
  trackPreferences():Pick<DrivingPreferences,'tracks'|'layout'|'track'>{
    const page={...this.currentTrack(),pieces:this.worldPieces().map(o=>storePiece(o,this.worldWidth,this.worldHeight))};
    return {tracks:replaceTrackPage(this.prefs.tracks||[],page),layout:[],track:'none'};
  }
  commitTrack(){const patch=this.trackPreferences();this.prefs={...this.prefs,...patch};this.trackChanged(patch);return patch;}
  setTrackPage(key:string){
    if(key===this.pageKey)return;
    if(this.pagePending){this.nextTrackPage=key;return;}
    this.commitTrack();this.pageKey=key;this.restoreLayout();this.sceneryKey='';
  }
  replaceTrack(page:TrackPage){
    try{
      const tracks=replaceTrackPage(this.prefs.tracks||[],page);
      if(JSON.stringify(tracks).length>8500)throw Error('Track size');
      this.prefs={...this.prefs,tracks};this.restoreLayout();this.commitTrack();return true;
    }catch{this.notice('This track is full. Remove a few pieces before adding more.');return false;}
  }
  setTrackOptions(patch:Partial<Pick<TrackPage,'road'|'snap'>>){
    this.prefs={...this.prefs,...this.trackPreferences()};
    this.replaceTrack({...this.currentTrack(),...patch});
  }
  layout() {
    return this.simulation.obstacles.map((o) => ({
      id: o.id,
      kind: o.kind,
      x: clamp(o.x / this.worldWidth + 0.5, 0, 1),
      y: clamp((o.y - this.pageOffset) / this.worldHeight + 0.5, 0, 1),
      angle: o.angle,
    }));
  }
  start() {
    this.guideSteering = 0; this.guideSignals.clear();
    this.inspect(false);
    this.running = true;
    this.previous = 0;
    this.sample = performance.now();
    this.frames = 0;
    this.fps = 0;
    this.invalidate();
  }
  park() {
    this.pageAbort?.abort();
    this.running = false;
    this.simulation.park();
    this.previous = 0;
    this.updateAudio();
    if (import.meta.env.DEV) this.host.dataset.drivingState = this.stateText();
    this.invalidate();
  }
  private async crossPage(side: DriveDirection) {
    const travel = this.pageTravel;
    if (
      !travel ||
      this.pagePending ||
      !travel.allowed(side) ||
      !this.prefs.pageTravel
    )
      return;
    const c = this.simulation.car;
    const entryScroll=window.scrollY;
    const screenY=(c.y-this.pageOffset)/this.worldHeight;
    const entryX = pageEntryX(
      c.x,
      this.worldWidth,
      this.simulation.vehicle.length,
      side,
    );
    this.pagePending = true;
    this.commitTrack();
    const controller = new AbortController();
    this.pageAbort = controller;
    travel.peek(side, 1, true);
    this.updateAudio();
    let changed = false;
    try {
      changed = await travel.cross(side, controller.signal);
      if (!changed && !controller.signal.aborted) {
        travel.stop();
        this.notice(
          "Finish what you’re editing before driving to another page.",
        );
      }
    } catch {
      if (!controller.signal.aborted) {
        travel.stop();
        this.notice(
          "That page could not load. You’re still on this page. Try crossing again.",
        );
      }
    } finally {
      if (!this.disposed) {
        this.syncPage();
        const margin = this.vehicle.capabilities.dynamics.length * 0.55;
        c.x = changed ? entryX : side * (this.worldWidth / 2 - margin);
        c.y = pageEntryY(screenY, this.pageOffset, this.worldHeight);
        if (!changed) {
          c.vx = c.vy = c.yawRate = 0;
        }
        if (changed) {
          const key=this.nextTrackPage||travel.key();
          if(key){this.pageKey=key;this.nextTrackPage=null;this.restoreLayout();}
          window.scrollTo({top:entryScroll,behavior:'instant'});
          this.syncPage();
          c.y = pageEntryY(screenY, this.pageOffset, this.worldHeight);
          this.marks.clear();
          this.particles.length = 0;
          this.sceneryKey = "";
        }
        this.pageCooldown = performance.now() + 650;
        this.previous = 0;
        this.pagePending = false;
        this.pageAbort = null;
        this.dirty = true;
        travel.peek(null, 0, false);
        this.invalidate();
      }
    }
  }
  repair() {
    this.simulation.repair();
    this.marks.clear();
    this.particles.length = 0;
    this.spriteDirty = true;
    this.wheelSpritesDirty = true;
    this.dirty = true;
    this.invalidate();
  }
  reset() {
    this.park();
    const radius=this.simulation.vehicle.length*.55;
    const candidates=[{x:0,y:this.pageOffset}];
    for(const x of [-.30,.30])for(const y of [0,-.27,.27])candidates.push({x:x*this.worldWidth,y:this.pageOffset+y*this.worldHeight});
    const clear=candidates.find(p=>Math.abs(p.x)+radius<this.worldWidth/2&&Math.abs(p.y-this.pageOffset)+radius<this.worldHeight/2&&[...this.simulation.obstacles,...this.simulation.courseObstacles].every(o=>Math.hypot(p.x-o.x,p.y-o.y)>Math.max(...obstacleShape(o.kind).slice(0,2))+radius));
    if(!clear){this.notice("Move a track piece to make a clear space for the car.");return;}
    this.simulation.car.x = clear.x;
    this.simulation.car.y = clear.y;
    this.simulation.car.yaw = -Math.PI / 2;
    this.simulation.settle();
    this.dirty = true;
    this.invalidate();
  }
  inspect(enlarged: boolean) {
    this.inspecting = enlarged;
    this.setCamera();
    this.dirty = true;
    this.invalidate();
  }
  project(x: number, y: number, height = 0.02) {
    const p = new T.Vector3(x, height, y).project(this.camera);
    return {
      x: ((p.x + 1) / 2) * this.width,
      y: ((1 - p.y) / 2) * this.height,
    };
  }
  private projectSurface(points:{x:number;y:number}[]){
    const camera=this.camera as T.PerspectiveCamera|T.OrthographicCamera;
    let vertices=points.map(p=>new T.Vector3(p.x,.02,p.y).applyMatrix4(this.camera.matrixWorldInverse));
    for(const distance of [(p:T.Vector3)=>-camera.near-p.z,(p:T.Vector3)=>p.z+camera.far]){
      const clipped:T.Vector3[]=[];
      for(let i=0;i<vertices.length;i++){
        const a=vertices[i],b=vertices[(i+1)%vertices.length],da=distance(a),db=distance(b);
        if(da>=0)clipped.push(a);
        if((da>=0)!==(db>=0))clipped.push(a.clone().lerp(b,da/(da-db)));
      }
      vertices=clipped;
    }
    return vertices.map(p=>{p.applyMatrix4(this.camera.projectionMatrix);return{x:(p.x+1)/2*this.width,y:(1-p.y)/2*this.height};});
  }
  unproject(x: number, y: number) {
    this.ray.setFromCamera(
      new T.Vector2((x / this.width) * 2 - 1, 1 - (y / this.height) * 2),
      this.camera,
    );
    const point = new T.Vector3();
    return this.ray.ray.intersectPlane(this.ground, point)
      ? { x: point.x, y: point.z }
      : null;
  }
  pick(x: number, y: number) {
    if (this.prefs.perspective === "paper" && !this.inspecting) return null;
    this.ray.setFromCamera(
      new T.Vector2((x / this.width) * 2 - 1, 1 - (y / this.height) * 2),
      this.camera,
    );
    const hit = this.ray.intersectObject(this.vehicle.root, true)[0];
    return hit?.object.userData.partId as string | null;
  }
  invalidate() {
    if (!this.disposed && !this.raf && !this.stepping)
      this.raf = requestAnimationFrame(this.frame);
  }
  advanceTime(ms: number) {
    if (!import.meta.env.DEV || this.disposed || !this.running) return;
    cancelAnimationFrame(this.raf); this.raf = 0; this.stepping = true;
    const step=1000/60, count=Math.ceil(clamp(Number.isFinite(ms)?ms:0,0,10000)/step);
    let now=performance.now();
    this.previous=now;this.lastFrame=now;this.effectAt=now;
    try { for(let i=0;i<count;i++) this.frame(now+=step); }
    finally {
      this.stepping=false;this.previous=0;this.lastFrame=0;this.lastReport=0;
      this.effectAt=performance.now();this.sample=this.effectAt;this.frames=0;
      this.invalidate();
    }
  }
  private makeSprite() {
    const car = this.simulation.car;
    if (this.wheelSpritesDirty)
      this.vehicle.update(
        { ...car, steer: 0, wheel: 0, rearWheel: 0 },
        0,
        this.lights,
        this.signals,
        performance.now() / 1000,
      );
    const root = this.vehicle.root,
      position = root.position.clone(),
      rotation = root.rotation.clone(),
      bodyRotation = this.vehicle.body.rotation.clone();
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
    this.vehicle.body.rotation.set(0, 0, 0);
    root.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(root),
      size = box.getSize(new T.Vector3()),
      center = box.getCenter(new T.Vector3());
    this.spriteCenter = { x: center.x, z: center.z };
    const camera = new T.OrthographicCamera(
      -size.x * 0.6,
      size.x * 0.6,
      size.z * 0.6,
      -size.z * 0.6,
      0.1,
      40,
    );
    camera.position.set(center.x, 15, center.z);
    camera.up.set(0, 0, -1);
    camera.lookAt(center.x, 0, center.z);
    const hidden: T.Object3D[] = [];
    for (const group of this.obstacleRoots.values()) {
      group.visible = false;
      hidden.push(group);
    }
    const wheels = this.vehicle.wheelRenderGroups();
    for (const group of wheels)
      for (const object of group.objects) object.visible = false;
    this.gl.setSize(400, Math.round((400 * size.z) / size.x), false);
    this.gl.render(this.scene, camera);
    this.sprite ||= document.createElement("canvas");
    this.sprite.width = this.gl.domElement.width;
    this.sprite.height = this.gl.domElement.height;
    this.sprite.getContext("2d")!.drawImage(this.gl.domElement, 0, 0);
    this.sprite.dataset.worldWidth = String(size.x * 1.2);
    this.sprite.dataset.worldHeight = String(size.z * 1.2);
    if (this.wheelSpritesDirty) {
      this.wheelSprites = [];
      this.vehicle.body.visible = false;
      for (const { wheel, objects } of wheels) {
        if (!objects.length) continue;
        const bounds = new T.Box3();
        for (const object of objects) {
          object.visible = true;
          bounds.union(new T.Box3().setFromObject(object));
        }
        const wheelSize = bounds.getSize(new T.Vector3());
        const width = Math.max(0.1, wheelSize.x * 1.1),
          height = Math.max(0.1, wheelSize.z * 1.1);
        const wheelCamera = new T.OrthographicCamera(
          -width / 2,
          width / 2,
          height / 2,
          -height / 2,
          0.1,
          40,
        );
        wheelCamera.position.set(wheel.center.x, 15, wheel.center.z);
        wheelCamera.up.set(0, 0, -1);
        wheelCamera.lookAt(wheel.center.x, 0, wheel.center.z);
        this.gl.setSize(
          96,
          Math.max(16, Math.round((96 * height) / width)),
          false,
        );
        this.gl.render(this.scene, wheelCamera);
        const canvas = document.createElement("canvas");
        canvas.width = this.gl.domElement.width;
        canvas.height = this.gl.domElement.height;
        canvas.getContext("2d")!.drawImage(this.gl.domElement, 0, 0);
        this.wheelSprites.push({
          canvas,
          x: wheel.center.x,
          z: wheel.center.z,
          width,
          height,
          front: wheel.id.includes("front"),
        });
        for (const object of objects) object.visible = false;
      }
      this.vehicle.body.visible = true;
      this.wheelSpritesDirty = false;
    }
    for (const group of wheels)
      for (const object of group.objects) object.visible = true;
    hidden.forEach((o) => {
      o.visible = true;
    });
    root.position.copy(position);
    root.rotation.copy(rotation);
    this.vehicle.body.rotation.copy(bodyRotation);
    this.vehicle.update(
      car,
      0,
      this.lights,
      this.signals,
      performance.now() / 1000,
    );
    root.updateMatrixWorld(true);
    this.gl.setSize(this.width, this.height, false);
    this.spriteDirty = false;
  }
  private updateObstacles() {
    const all = [
      ...this.simulation.obstacles,
      ...this.simulation.courseObstacles,
    ];
    const ids = new Set(all.map((o) => o.id));
    for (const [id, group] of this.obstacleRoots)
      if (!ids.has(id)) {
        group.removeFromParent();
        (group.userData.resources as (T.BufferGeometry | T.Material)[]).forEach(
          (r) => r.dispose(),
        );
        this.obstacleRoots.delete(id);
      }
    for (const o of all) {
      let group = this.obstacleRoots.get(o.id);
      if (!group) {
        if (o.kind === "ramp") {
          group = rampProp(o.ramp);
          group.userData.ramp=JSON.stringify(o.ramp);
          this.scene.add(group);
          this.obstacleRoots.set(o.id, group);
          this.bakeProp(group,this.rampSpriteKey(o));
        } else if (o.id.startsWith("course-") || o.kind === "tires") {
          const tree = o.id.startsWith("course-tree"),
            wall = o.id.startsWith("course-tires");
          group = courseProp(tree, wall);
          this.scene.add(group);
          this.obstacleRoots.set(o.id, group);
          const key = tree ? "tree" : wall ? "tirewall" : "tires";
          if (!this.propSprites.has(key)) this.bakeProp(group, key);
        } else if (this.props.supports(o.kind)) {
          const source = this.props.instance(o.kind);
          if (!source) continue;
          group = new T.Group();
          group.add(source);
          group.userData.resources = [];
          this.scene.add(group);
          this.obstacleRoots.set(o.id, group);
          if (!this.propSprites.has(o.kind)) this.bakeProp(group, o.kind);
        } else {
          group = new T.Group();
          const material = new T.MeshStandardMaterial({
            color:
              o.kind === "cone"
                ? "#f66b20"
                : o.kind === "cabinet"
                  ? "#306858"
                  : "#51524d",
            roughness: 0.55,
            metalness: o.kind === "cabinet" ? 0.35 : 0,
          });
          const [w, h] = obstacleShape(o.kind),
            height = o.kind === "cone" ? 0.8 : o.kind === "cabinet" ? 1.3 : 0.6;
          const geometry: T.BufferGeometry =
            o.kind === "cone"
              ? new T.ConeGeometry(0.32, height, 16)
              : new T.BoxGeometry(w * 2, height, h * 2);
          const mesh = new T.Mesh(geometry, material);
          mesh.position.y = height / 2;
          group.add(mesh);
          group.userData.resources = [geometry, material];
          if (o.kind === "gate") {
            mesh.position.y = 2.1;
            mesh.scale.y = 0.3;
            for (const side of [-1, 1]) {
              const postGeo = new T.BoxGeometry(0.24, 2.15, 0.24),
                post = new T.Mesh(postGeo, material);
              post.position.set(side * 2.5, 1.075, 0);
              group.add(post);
              group.userData.resources.push(postGeo);
            }
          }
          const stripeMaterial = new T.MeshStandardMaterial({
              color: "#f2e9d4",
              roughness: 0.7,
            }),
            stripeGeometry = new T.BoxGeometry(w * 1.9, 0.12, h * 2.02);
          const stripe = new T.Mesh(stripeGeometry, stripeMaterial);
          stripe.position.y = o.kind === "gate" ? 2.12 : height * 0.6;
          group.add(stripe);
          group.userData.resources.push(stripeGeometry, stripeMaterial);
          this.scene.add(group);
          this.obstacleRoots.set(o.id, group);

        }
      }
      if(o.kind==='ramp'&&group.userData.ramp!==JSON.stringify(o.ramp)){
        group.removeFromParent();(group.userData.resources as (T.BufferGeometry|T.Material)[]).forEach(r=>r.dispose());
        group=rampProp(o.ramp);group.userData.ramp=JSON.stringify(o.ramp);this.scene.add(group);this.obstacleRoots.set(o.id,group);this.bakeProp(group,this.rampSpriteKey(o));
      }
      group.position.set(o.x, 0, o.y);
      group.rotation.y = -o.angle;
    }
  }
  private rampSpriteKey(o:{ramp?:import('./ramps').RampSetup}){return 'ramp:'+JSON.stringify(o.ramp||null);}
  private bakeProp(group: T.Group, kind: string) {
    const hidden: T.Object3D[] = [];
    for (const o of [this.vehicle.root, ...this.obstacleRoots.values()])
      if (o !== group && o.visible) {
        o.visible = false;
        hidden.push(o);
      }
    const position = group.position.clone(),
      rotation = group.rotation.clone();
    group.position.set(0, 0, 0);
    group.rotation.set(0, 0, 0);
    group.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(group),
      size = box.getSize(new T.Vector3()),
      center = box.getCenter(new T.Vector3());
    const camera = new T.OrthographicCamera(
      -size.x * 0.6,
      size.x * 0.6,
      size.z * 0.6,
      -size.z * 0.6,
      0.01,
      20,
    );
    camera.position.set(center.x, 10, center.z);
    camera.up.set(0, 0, -1);
    camera.lookAt(center.x, 0, center.z);
    camera.updateMatrixWorld();
    this.gl.setSize(
      160,
      Math.max(24, Math.round((160 * size.z) / size.x)),
      false,
    );
    this.gl.render(this.scene, camera);
    const sprite = document.createElement("canvas");
    sprite.width = this.gl.domElement.width;
    sprite.height = this.gl.domElement.height;
    sprite.getContext("2d")!.drawImage(this.gl.domElement, 0, 0);
    sprite.dataset.worldWidth = String(size.x * 1.2);
    sprite.dataset.worldHeight = String(size.z * 1.2);
    this.propSprites.set(kind, sprite);
    group.userData.spriteKey=kind;
    if(this.propSprites.size>32){
      const active=new Set([...this.obstacleRoots.values()].map(root=>root.userData.spriteKey));
      for(const key of this.propSprites.keys())if(this.propSprites.size>32&&key.startsWith('ramp:')&&!active.has(key))this.propSprites.delete(key);
    }
    hidden.forEach((o) => {
      o.visible = true;
    });
    group.position.copy(position);
    group.rotation.copy(rotation);
    group.updateMatrixWorld(true);
    this.gl.setSize(this.width, this.height, false);
  }
  private effectStep(dt: number, controls: Controls) {
    const c = this.simulation.car;
    this.particles.forEach((p) => {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
    });
    this.particles = this.particles.filter((p) => p.age < p.life);
    if (!this.prefs.effects || this.prefs.reducedMotion) {
      this.marks.clear();
      this.particles.length = 0;
      this.smokeEmission = 0;
      return;
    }
    const sliding =
      c.slip > 0.18 ||
      controls.handbrake ||
      Math.abs(c.wheelspin) > 4 ||
      controls.brake > 0.7;
    if (
      this.running &&
      sliding &&
      (Math.hypot(c.vx, c.vy) > 0.3 || Math.abs(c.wheelspin) > 5) &&
      !c.height
    ) {
      const cs = Math.cos(c.yaw),
        sn = Math.sin(c.yaw),
        base = this.vehicle.capabilities.dynamics.wheelbase;
      const samples = [-1, 1].map((side) => ({
        tire: side,
        x:
          c.x -
          cs * base * 0.5 -
          sn * side * this.simulation.vehicle.width * 0.38,
        y:
          c.y -
          sn * base * 0.5 +
          cs * side * this.simulation.vehicle.width * 0.38,
        alpha: clamp(
          c.slip * 0.45 + Math.abs(c.wheelspin) * 0.018 + 0.18,
          0.22,
          0.62,
        ),
      }));
      this.marks.step(dt, samples);
      const heat = clamp((Math.abs(c.wheelspin) + c.slip * 12 - 3) / 18, 0, 1);
      this.smokeEmission = Math.min(
        3,
        this.smokeEmission +
          dt * heat * (this.prefs.quality === "low" ? 10 : 18),
      );
      while (this.smokeEmission >= 1) {
        this.smokeEmission--;
        for (const { x, y } of samples) {
          if (this.particles.length >= (this.prefs.quality === "low" ? 36 : 72))
            break;
          this.particles.push({
            x: x + (Math.random() - 0.5) * 0.08,
            y: y + (Math.random() - 0.5) * 0.08,
            vx: c.vx * 0.18 + 0.2 + (Math.random() - 0.5) * 0.7,
            vy: c.vy * 0.18 + (Math.random() - 0.5) * 0.7,
            age: 0,
            life: 1.8 + Math.random() * 0.9,
            kind: "smoke",
            size: 0.75 + Math.random() * 0.4,
            rotation: Math.random() * Math.PI * 2,
            opacity: 0.3 + heat * 0.3,
          });
        }
      }
    } else {
      this.marks.step(dt);
      this.smokeEmission = 0;
    }
    for (const contact of this.simulation.contacts)
      for (let i = 0; i < Math.min(10, contact.speed); i++)
        if (this.particles.length < 96)
          this.particles.push({
            x: contact.x,
            y: contact.y,
            vx: (Math.random() - 0.5) * 5,
            vy: (Math.random() - 0.5) * 5,
            age: 0,
            life: 0.45,
            kind: i % 3 ? "spark" : "debris",
          });
  }
  private paintRoadPieces(){
    const ctx=this.ctx;
    for(const road of this.roads){
      const turn=road.kind==='road-left'?-1:road.kind==='road-right'?1:0;
      const cs=Math.cos(road.angle),sn=Math.sin(road.angle);
      const path=Array.from({length:33},(_,i)=>{
        const u=i/32;
        if(!turn)return{x:0,y:4-u*8,nx:1,ny:0};
        const a=turn>0?Math.PI+u*Math.PI/2:-u*Math.PI/2;
        return{x:turn*4+Math.cos(a)*4,y:4+Math.sin(a)*4,nx:turn>0?-Math.cos(a):Math.cos(a),ny:turn>0?-Math.sin(a):Math.sin(a)};
      });
      const polygon=(points:{x:number;y:number}[],color:string)=>{
        const projected=this.projectSurface(points.map(p=>({x:road.x+cs*p.x-sn*p.y,y:road.y+sn*p.x+cs*p.y})));
        if(projected.length<3)return;
        ctx.beginPath();projected.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle=color;ctx.fill();
      };
      const strip=(a:number,b:number,color:string,points=path)=>polygon([...points.map(p=>({x:p.x+p.nx*a,y:p.y+p.ny*a})),...points.map(p=>({x:p.x+p.nx*b,y:p.y+p.ny*b})).reverse()],color);
      strip(-2.12,2.12,'#f0eee2');strip(-1.94,1.94,'#37413e');
      for(let i=0;i<32;i+=2)for(const side of [-1,1])strip(side*2.12,side*1.98,(i/2)%2?'#f4eee4':'#b74d3c',path.slice(i,i+3));
      if(road.kind==='road-start')for(let row=0;row<2;row++)for(let col=0;col<12;col++){
        const x=-1.94+col*3.88/12,y=(row-1)*.32;
        polygon([{x,y},{x:x+3.88/12,y},{x:x+3.88/12,y:y+.32},{x,y:y+.32}],(col+row)%2?'#25332d':'#faf7e9');
      }
    }
  }
  private paintEffects() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    this.paintTrack();
    this.paintRoadPieces();
    for (const trail of this.marks.trails) {
      const points = trail.points.map((p) => this.project(p.x, p.y));
      if (points.length < 2) continue;
      const age = trail.points.at(-1)!.age;
      ctx.strokeStyle = `rgba(35,34,30,${trail.alpha * Math.pow(Math.max(0, 1 - age / 12), 1.5)})`;
      ctx.lineWidth = (this.width / this.worldWidth) * 0.19;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length - 1; i++)
        ctx.quadraticCurveTo(
          points[i].x,
          points[i].y,
          (points[i].x + points[i + 1].x) / 2,
          (points[i].y + points[i + 1].y) / 2,
        );
      ctx.lineTo(points.at(-1)!.x, points.at(-1)!.y);
      ctx.stroke();
    }
    for (const patch of this.marks.patches) {
      const p = this.project(patch.x, patch.y),
        radius = (this.width / this.worldWidth) * 0.16;
      const fade = Math.pow(Math.max(0, 1 - patch.age / 12), 1.5);
      const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
      gradient.addColorStop(0, `rgba(30,29,26,${patch.alpha * fade})`);
      gradient.addColorStop(0.55, `rgba(30,29,26,${patch.alpha * fade * 0.8})`);
      gradient.addColorStop(1, "rgba(30,29,26,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(p.x - radius, p.y - radius, radius * 2, radius * 2);
    }
    for (const o of this.simulation.obstacles)
      if (o.kind === "gate") {
        const cs = Math.cos(o.angle),
          sn = Math.sin(o.angle);
        const points = [
          [-1.3, -0.7],
          [1.3, -0.7],
          [1.3, -5.5],
          [-1.3, -5.5],
        ].map(([x, y]) =>
          this.project(o.x + cs * x - sn * y, o.y + sn * x + cs * y),
        );
        ctx.save();
        ctx.strokeStyle = "#527c6980";
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        points.forEach((p, i) =>
          i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y),
        );
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
    for (const o of [
      ...this.simulation.obstacles,
      ...this.simulation.courseObstacles,
    ])
      if (this.prefs.perspective === "paper" && !this.inspecting) {
        const p = this.project(o.x, o.y),
          [w, h] = obstacleShape(o.kind),
          ppm = this.width / this.worldWidth;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(o.angle);
        const sprite = this.propSprites.get(
          o.id.startsWith("course-tree")
            ? "tree"
            : o.id.startsWith("course-tires")
              ? "tirewall"
              : o.kind==='ramp'?this.rampSpriteKey(o):o.kind,
        );
        if (sprite) {
          const sw = Number(sprite.dataset.worldWidth) * ppm,
            sh = Number(sprite.dataset.worldHeight) * ppm;
          ctx.drawImage(sprite, -sw / 2, -sh / 2, sw, sh);
          ctx.restore();
          continue;
        }
        if (this.props.supports(o.kind)) {
          ctx.restore();
          continue;
        }
        ctx.fillStyle =
          o.kind === "cone"
            ? "#ed702c"
            : o.kind === "cabinet"
              ? "#346b59"
              : "#50554d";
        ctx.strokeStyle = "#f3eddb";
        ctx.lineWidth = 3;
        if (o.kind === "gate") {
          for (const side of [-1, 1])
            ctx.fillRect(
              (side * w - 0.15) * ppm,
              -0.2 * ppm,
              0.3 * ppm,
              0.4 * ppm,
            );
        } else ctx.fillRect(-w * ppm, -h * ppm, 2 * w * ppm, 2 * h * ppm);
        ctx.strokeRect(
          -w * ppm + 3,
          -h * ppm + 3,
          Math.max(2, 2 * w * ppm - 6),
          Math.max(2, 2 * h * ppm - 6),
        );
        ctx.restore();
      }
    const c = this.simulation.car,
      p = this.project(c.x, c.y),
      ppm = this.width / this.worldWidth;
    ctx.save();
    ctx.translate(p.x + 2, p.y + 3);
    ctx.rotate(c.yaw);
    ctx.fillStyle = "#15211730";
    ctx.beginPath();
    ctx.ellipse(
      0,
      0,
      this.simulation.vehicle.length * ppm * 0.49,
      this.simulation.vehicle.width * ppm * 0.53,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();
    if (this.prefs.perspective === "paper" && !this.inspecting && this.sprite) {
      ctx.save();
      ctx.translate(p.x, p.y - c.height * ppm);
      ctx.rotate(c.yaw);
      const w = Number(this.sprite.dataset.worldWidth) * ppm,
        h = Number(this.sprite.dataset.worldHeight) * ppm;
      for (const wheel of this.wheelSprites) {
        ctx.save();
        ctx.translate(
          (wheel.x - this.spriteCenter.x) * ppm,
          (wheel.z - this.spriteCenter.z) * ppm,
        );
        if (wheel.front) ctx.rotate(c.steer);
        ctx.drawImage(
          wheel.canvas,
          (-wheel.width * ppm) / 2,
          (-wheel.height * ppm) / 2,
          wheel.width * ppm,
          wheel.height * ppm,
        );
        ctx.restore();
      }
      ctx.drawImage(this.sprite, -w / 2, -h / 2, w, h);
      ctx.restore();
    }
    for (const effect of this.particles) {
      const p = this.project(
          effect.x,
          effect.y,
          effect.kind === "smoke" ? effect.age * 0.45 : 0.1,
        ),
        life = 1 - effect.age / effect.life;
      if (effect.kind === "smoke") {
        const smoke = this.smokeSprite(
          (effect.rotation || 0) > Math.PI ? 1 : 0,
        );
        const size = ppm * (0.3 + effect.age * 1.3) * (effect.size || 1);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((effect.rotation || 0) + effect.age * 0.14);
        ctx.globalAlpha =
          Math.min(1, effect.age / 0.12) *
          (1 - (1 - life) ** 2) *
          (effect.opacity || 0.5);
        ctx.drawImage(smoke, -size / 2, -size / 2, size, size);
        ctx.restore();
        continue;
      }
      ctx.fillStyle =
        effect.kind === "spark"
          ? `rgba(242,161,40,${life})`
          : `rgba(45,47,40,${life})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.running) {
      ctx.strokeStyle = "#2d463335";
      ctx.lineWidth = 1;
      ctx.strokeRect(2, 2, this.width - 4, this.height - 4);
    }
  }
  private smokeSprite(index: number) {
    if (this.smokeSprites[index]) return this.smokeSprites[index];
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 96;
    const ctx = canvas.getContext("2d")!;
    // Overlapping soft lobes give each puff depth without a texture download or blur filter.
    for (let i = 0; i < 9; i++) {
      const angle = i * 2.4 + index,
        radius = i ? 14 + (i % 3) * 4 : 0;
      const x = 48 + Math.cos(angle) * radius,
        y = 48 + Math.sin(angle) * radius;
      const r = 20 + (i % 3) * 3;
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
      gradient.addColorStop(
        0,
        i % 2 ? "rgba(233,234,231,0.65)" : "rgba(181,185,183,0.5)",
      );
      gradient.addColorStop(0.4, "rgba(207,211,207,0.38)");
      gradient.addColorStop(1, "rgba(207,211,207,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    this.smokeSprites[index] = canvas;
    return canvas;
  }
  private paintTrack() {
    const path = this.trackPoints();
    if (!path.length || this.inspecting) return;
    const ctx = this.ctx,
      count = path.length - 1,
      half = 2.65;
    const road = path.slice(0, -1).map((p, i) => {
      const before = path[(i + count - 1) % count],
        after = path[(i + 1) % count],
        dx = after.x - before.x,
        dy = after.y - before.y,
        length = Math.hypot(dx, dy) || 1;
      return { p, nx: -dy / length, ny: dx / length };
    });
    const edge = (side: number, extra = 0) =>
      road.map(({ p, nx, ny }) =>
        this.project(
          p.x + nx * side * (half + extra),
          p.y + ny * side * (half + extra),
        ),
      );
    const trace = (points: { x: number; y: number }[]) => {
      ctx.moveTo(points[0].x, points[0].y);
      for (const p of points.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.closePath();
    };
    const polygon = (points: { x: number; y: number }[], color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      trace(points);
      ctx.fill();
    };
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    trace(edge(1, 0.35));
    trace(edge(-1, 0.35).reverse());
    ctx.fillStyle = "#79857875";
    ctx.fill("evenodd");
    ctx.beginPath();
    trace(edge(1));
    trace(edge(-1).reverse());
    ctx.fillStyle = "#303733d9";
    ctx.fill("evenodd");
    if (this.asphalt) {
      ctx.save();
      ctx.clip("evenodd");
      ctx.translate(0, -this.pageOffset * (this.width / this.worldWidth));
      ctx.globalAlpha = 0.48;
      ctx.fillStyle = this.asphalt;
      ctx.fillRect(
        0,
        this.pageOffset * (this.width / this.worldWidth),
        this.width,
        this.height,
      );
      ctx.restore();
    }
    for (const side of [-1, 1]) {
      const boundary = edge(side, -0.08);
      ctx.beginPath();
      trace(boundary);
      ctx.strokeStyle = "#fff9dfcf";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      let distance = 0;
      for (let i = 0; i < count; i++) {
        const a = road[i],
          b = road[(i + 1) % count],
          length = Math.hypot(b.p.x - a.p.x, b.p.y - a.p.y),
          steps = Math.max(1, Math.ceil(length / 0.7));
        const bent = Math.abs(a.nx - b.nx) + Math.abs(a.ny - b.ny) > 0.012;
        for (let k = 0; k < steps; k++) {
          if (bent) {
            const points = [];
            for (const [u, w] of [
              [k / steps, half],
              [(k + 1) / steps, half],
              [(k + 1) / steps, half + 0.3],
              [k / steps, half + 0.3],
            ]) {
              const x = a.p.x + (b.p.x - a.p.x) * u,
                y = a.p.y + (b.p.y - a.p.y) * u,
                nx = a.nx + (b.nx - a.nx) * u,
                ny = a.ny + (b.ny - a.ny) * u;
              points.push(this.project(x + nx * side * w, y + ny * side * w));
            }
            polygon(
              points,
              Math.floor(distance / 0.7) % 2 ? "#f3f1e4f0" : "#bd482cf0",
            );
          }
          distance += length / steps;
        }
      }
    }
    const start = road[0],
      tx = start.ny,
      ty = -start.nx,
      tile = 0.44;
    for (let row = 0; row < 12; row++)
      for (let col = 0; col < 2; col++) {
        const across = (row - 6) * tile,
          along = (col - 0.5) * tile;
        polygon(
          [
            [across, along],
            [across + tile, along],
            [across + tile, along + tile],
            [across, along + tile],
          ].map(([a, l]) =>
            this.project(
              start.p.x + start.nx * a + tx * l,
              start.p.y + start.ny * a + ty * l,
            ),
          ),
          (row + col) % 2 ? "#17251ef2" : "#fffef1f2",
        );
      }
    ctx.restore();
  }
  private updateHitbox() {
    this.vehicle.root.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(this.vehicle.root),
      points: { x: number; y: number }[] = [];
    for (const x of [box.min.x, box.max.x])
      for (const y of [box.min.y, box.max.y])
        for (const z of [box.min.z, box.max.z])
          points.push(this.project(x, z, y));
    const minX = Math.min(...points.map((p) => p.x)),
      maxX = Math.max(...points.map((p) => p.x)),
      minY = Math.min(...points.map((p) => p.y)),
      maxY = Math.max(...points.map((p) => p.y));
    this.hitbox({ x: minX, y: minY, width: maxX - minX, height: maxY - minY });
  }
  private frame = (now: number) => {
    this.raf = 0;
    if (this.disposed || document.hidden) return;
    const limit =
      this.prefs.quality === "low" || (this.fps > 0 && this.fps < 24)
        ? 1000 / 30
        : 1000 / 60;
    if (!this.stepping && this.previous && now - this.lastFrame < limit - 1) {
      this.invalidate();
      return;
    }
    const dt = this.previous
      ? clamp((now - this.previous) / 1000, 0, 0.1)
      : 1 / 60;
    this.previous = now;
    this.lastFrame = now;
    const c = this.simulation.car,
      forward = c.vx * Math.cos(c.yaw) + c.vy * Math.sin(c.yaw),
      controls = this.controls();
    const pageHeight =
      Math.max(this.height, document.documentElement.scrollHeight) /
      (this.width / this.worldWidth);
    const road=this.currentTrack().road;
    const sceneryKey = [road, this.worldWidth, pageHeight].join(
      ":",
    );
    if (sceneryKey !== this.sceneryKey) {
      this.sceneryKey = sceneryKey;
      this.simulation.courseObstacles = trackDressing(
        road,
        this.worldWidth,
        pageHeight,
        (pageHeight - this.worldHeight) / 2,
      );
      this.dirty = true;
    }
    if (this.running && !this.pagePending) {
      this.syncPage();
      const canTravel =
        this.prefs.pageTravel && !this.inspecting && !this.prefs.reducedMotion;
      const leftOpen = canTravel && !!this.pageTravel?.allowed(-1),
        rightOpen = canTravel && !!this.pageTravel?.allowed(1);
      this.simulation.pageLeftOpen = leftOpen;
      this.simulation.pageRightOpen = rightOpen;
      for (const o of this.simulation.obstacles)
        o.loading = this.props.supports(o.kind) && !this.props.ready(o.kind);
      this.simulation.panelProxies = this.vehicle.collisionProxies();
      this.simulation.advance(dt, controls);
      const speed = Math.hypot(c.vx, c.vy);
      if (speed > 1 && controls.throttle > 0.1) this.signalGuide("drive_move", now);
      if (speed > 0.6 && Math.abs(c.steer) > 0.2) {
        this.guideSteering |= c.steer < 0 ? 1 : 2;
        if (this.guideSteering === 3) this.signalGuide("drive_steer", now);
      }
      if (forward < -0.75 && controls.throttle < -0.1) this.signalGuide("drive_reverse", now);
      if (controls.handbrake && speed > 1 && Math.abs(c.steer) > 0.12) this.signalGuide("drive_handbrake", now);

      if (leftOpen || rightOpen) {
        const distance = this.worldWidth / 2 - Math.abs(c.x);
        const side: DriveDirection = c.x < 0 ? -1 : 1;
        const sideOpen = side === -1 ? leftOpen : rightOpen;
        const approaching = sideOpen && c.vx * side > 0.3 && distance < 6;
        if (approaching) this.pageTravel?.prepare(side);
        this.pageTravel?.peek(
          approaching ? side : null,
          clamp(1 - distance / 6, 0, 1),
          false,
        );
        const crossed = crossedPageEdge(
          c.x,
          c.vx,
          this.worldWidth,
          this.simulation.vehicle.length,
        );
        if (sideOpen && crossed && now > this.pageCooldown)
          void this.crossPage(crossed);
      } else this.pageTravel?.peek(null, 0, false);
      if (
        this.prefs.edgeScroll &&
        !this.prefs.reducedMotion &&
        !this.inspecting
      ) {
        const screen = this.project(c.x, c.y), cs=Math.cos(c.yaw), sn=Math.sin(c.yaw), v=this.simulation.vehicle;
        let clearance=65;
        for(const front of [-1,1])for(const side of [-1,1])for(const height of [.2,1.5]){
          const x=front*v.length*.55,y=side*v.width*.55;
          const point=this.project(c.x+cs*x-sn*y,c.y+sn*x+cs*y,c.height+height);
          clearance=Math.max(clearance,Math.abs(point.y-screen.y)+18);
        }
        const edge=Math.min(this.height*.28,clearance),vy=c.vy;
        if (
          (screen.y < edge && vy < -0.3) ||
          (screen.y > this.height - edge && vy > 0.3)
        ) {
          window.scrollBy({
            top: clamp(vy * dt * (this.width / this.worldWidth), -30, 30),
            behavior: "instant",
          });
          this.syncPage();
        }
      }
    }
    const effectDt = Math.min(60, Math.max(0, (now - this.effectAt) / 1000));
    this.effectAt = now;
    this.effectStep(this.pagePending ? 0 : effectDt, controls);
    const phase = Math.floor(now / 380);
    if (this.signals !== "off" && phase !== this.signalPhase) {
      this.signalPhase = phase;
      this.dirty = true;
      this.spriteDirty = true;
    }
    this.animation = this.vehicle.update(
      c,
      dt,
      this.lights,
      this.signals,
      now / 1000,
    );
    if (this.animation) this.spriteDirty = true;
    if (this.dirty || this.running || this.animation || !this.rendered) {
      this.updateObstacles();
      if (this.prefs.perspective === "paper" && !this.inspecting) {
        if (this.spriteDirty || this.simulation.contacts.length)
          this.makeSprite();
      } else this.gl.render(this.scene, this.camera);
      if (!this.running) this.updateHitbox();
      this.dirty = false;
      this.rendered = true;
    }
    this.simulation.contacts.length = 0;
    this.paintEffects();
    if (!this.pagePending) this.updateAudio(forward, controls);
    this.frames++;
    if (now - this.sample > 1000) {
      this.fps = (this.frames * 1000) / Math.max(1, now - this.sample);
      this.frames = 0;
      this.sample = now;
    }
    if (import.meta.env.DEV) this.host.dataset.drivingState = this.stateText();
    if (now - this.lastReport > 300 || !this.rendered) {
      this.lastReport = now;
      this.report({
        speed: Math.hypot(c.vx, c.vy) * 3.6,
        condition: Math.round((1 - c.damage.reduce((a, b) => a + b) / 4) * 100),
        drift: Math.round(c.chain),
        best: Math.round(c.bestDrift),
        fps: Math.round(this.fps),
        drawCalls: this.gl.info.render.calls,
        triangles: this.vehicle.triangles,
        bytes: this.vehicle.bytes,
        effects: this.marks.points + this.particles.length,
        loadingMs: Math.round(this.loadedAt),
        cleanDistance: Math.round(c.cleanDistance),
        parking: c.parking,
        airborne: !c.grounded,
        lastJump: c.lastJump,
        lastTrick:c.lastTrick,
        boostCharge:c.boostCharge,
      });
    }
    if (
      this.running ||
      this.animation ||
      this.marks.points ||
      this.particles.length
    )
      this.invalidate();
    else {
      this.previous = 0;
      if (this.signals !== "off") {
        window.clearTimeout(this.blinkTimer);
        this.blinkTimer = window.setTimeout(() => this.invalidate(), 380);
      }
    }
  };
  async audioOn() {
    this.audio ||= new AudioContext();
    await this.audio.resume();
    if (this.oscillator) return;
    this.oscillator = this.audio.createOscillator();
    this.oscillator.type = "sawtooth";
    const filter = this.audio.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 380;
    this.soundGain = this.audio.createGain();
    this.soundGain.gain.value = 0;
    this.oscillator
      .connect(filter)
      .connect(this.soundGain)
      .connect(this.audio.destination);
    this.oscillator.start();
    this.squeal = this.audio.createOscillator();
    this.squeal.type = "triangle";
    this.squealGain = this.audio.createGain();
    this.squealGain.gain.value = 0;
    this.squeal.connect(this.squealGain).connect(this.audio.destination);
    this.squeal.start();
  }
  private updateAudio(speed = 0, controls?: Controls) {
    if (
      !this.audio ||
      !this.oscillator ||
      !this.soundGain ||
      !this.squeal ||
      !this.squealGain
    )
      return;
    const t = this.audio.currentTime,
      gain = this.running && this.prefs.audio ? this.prefs.volume : 0;
    const gear = Math.min(4, Math.floor(Math.abs(speed) / 7)),
      rpm =
        34 +
        (Math.abs(speed) % 7) * 8 +
        Math.abs(controls?.throttle || 0) * 12 +
        gear * 2;
    this.oscillator.frequency.setTargetAtTime(rpm, t, 0.06);
    this.soundGain.gain.setTargetAtTime(gain * 0.07, t, 0.07);
    this.squeal.frequency.setTargetAtTime(
      650 + this.simulation.car.slip * 160,
      t,
      0.06,
    );
    this.squealGain.gain.setTargetAtTime(
      gain * clamp(this.simulation.car.slip - 0.22, 0, 0.5) * 0.05,
      t,
      0.1,
    );
  }
  stateText() {
    const c = this.simulation.car;
    return JSON.stringify({
      coordinates:
        "meters; x right, y down the screen; yaw clockwise from right",
      active: this.running,
      vehicle: this.vehicle.model.id,
      perspective: this.prefs.perspective,
      car: {
        boostCharge:+c.boostCharge.toFixed(3),boostActive:c.boostActive,turbo:+c.turbo.toFixed(3),rpm:Math.round(c.rpm),gear:c.gear,
        x: +c.x.toFixed(2),
        y: +c.y.toFixed(2),
        yaw: +c.yaw.toFixed(3),
        vx: +c.vx.toFixed(2),
        vy: +c.vy.toFixed(2),
        steer: +c.steer.toFixed(3),
        yawRate: +c.yawRate.toFixed(3),
        slip: +c.slip.toFixed(3),
        damage: c.damage,
        height: c.height,
        vertical: +c.vertical.toFixed(3),
        grounded: c.grounded,
        pitch: +c.pitch.toFixed(3),
        roll:+c.roll.toFixed(3),
        lastJump:+c.lastJump.toFixed(2),
        tricks:c.tricks,
        jumps: c.jumps,
        landings: c.landings,
      },
      obstacles: this.simulation.obstacles,
      open: [...this.vehicle.targets],
      effects: {
        marks: this.marks.points,
        trails: this.marks.trails.length,
        particles: this.particles.length,
        rubberPatches: this.marks.patches.length,
      },
      pageOffset: this.pageOffset,
      pageBounds: [this.simulation.top, this.simulation.bottom],
      scenery: this.simulation.courseObstacles.length,
      props: this.props.status(),
      track: this.currentTrack().road,
      page:this.pageKey,
      roads:this.roads,
      limits: [this.worldWidth, this.worldHeight],
    });
  }
  dispose() {
    this.trackFloor.remove();
    this.disposed = true;
    this.pageAbort?.abort();
    window.clearTimeout(this.blinkTimer);
    cancelAnimationFrame(this.raf);
    this.resizeObserver.disconnect();
    document.removeEventListener("visibilitychange", this.visibility);
    window.removeEventListener("scroll", this.scroll);
    this.vehicle.dispose();
    this.environment.dispose();
    this.obstacleRoots.forEach((g) =>
      (g.userData.resources as (T.BufferGeometry | T.Material)[]).forEach((r) =>
        r.dispose(),
      ),
    );
    this.obstacleRoots.clear();
    this.props.dispose();
    this.asphalt = null;
    this.propSprites.clear();
    this.gl.dispose();
    this.gl.forceContextLoss();
    this.host.replaceChildren();
    this.sprite = null;
    this.oscillator?.stop();
    this.squeal?.stop();
    void this.audio?.close();
    this.particles.length = 0;
    this.marks.clear();
  }
}
