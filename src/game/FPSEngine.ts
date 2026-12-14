import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  buildGripAttachment,
  buildMuzzleAttachment,
  buildOpticAttachment,
  buildStockAttachment,
} from './attachments';
import { ballisticAudio } from './audio';
import { createAbandonedFactoryStage } from './abandonedFactoryStage';
import { createFactoryStage } from './factoryStage';
import { createGunMaterialLibrary, type GunMaterialLibrary } from './materials';
import { createMilitaryBaseStage } from './militaryBaseStage';
import { createFlatRangeStage, type RangeStage } from './rangeStage';
import type { HitFeedbackEvent, MultiplayerClient, RemoteShotEvent } from './network';
import { RemotePlayerAvatar, type TeamRelation } from './remotePlayer';
import { createRuinedCityStage } from './ruinedCityStage';
import { createUrbanStage } from './urbanStage';
import type {
  ArticulatedWeapon,
  AttachmentSlot,
  FireMode,
  GripId,
  HitmarkerSnapshot,
  HudSnapshot,
  MagId,
  MuzzleId,
  OpticId,
  PlayerMatchState,
  RoomSnapshot,
  SkinId,
  SpawnPoint,
  StageId,
  StockId,
  TacticalId,
  WeaponId,
  WeaponLoadout,
} from './types';
import { createTacticalAssetKit, type TacticalAssetKit } from './tacticalModels';
import { buildWeaponModel } from './weaponModels';
import {
  DEFAULT_LOADOUT,
  getEffectiveMagSize,
  GRIPS,
  MAGAZINES,
  MUZZLES,
  OPTICS,
  STOCKS,
  TACTICAL_ORDER,
  TACTICALS,
  WEAPON_ORDER,
  WEAPONS,
} from './weaponsData';
import type { RemoteTacticalEvent } from './network';

interface WeaponRuntimeState {
  ammo: number;
  reserve: number;
  fireMode: FireMode;
  loadout: WeaponLoadout;
}

interface EjectedShell {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  angVel: THREE.Vector3;
  life: number;
  bounced: boolean;
}

interface BulletTracer {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface ImpactParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

interface ThrownTactical {
  id: TacticalId;
  mesh: THREE.Group;
  vel: THREE.Vector3;
  angVel: THREE.Vector3;
  fuse: number;
  isLocal: boolean;
  bounceCount: number;
}

interface BlastFlashVfx {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  light: THREE.PointLight | null;
  life: number;
  maxLife: number;
  maxScale: number;
  maxLightIntensity: number;
}

interface SmokePuffVfx {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  startScale: number;
  peakScale: number;
  rotSpeed: number;
}

interface SmokeCloudVolume {
  pos: THREE.Vector3;
  life: number;
  maxLife: number;
  radius: number;
}

function createSoftSmokeTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const lobes: Array<[number, number, number, number]> = [
    [64, 64, 56, 0.72],
    [48, 56, 38, 0.45],
    [80, 58, 36, 0.45],
    [58, 80, 36, 0.4],
    [72, 46, 32, 0.35],
  ];
  for (const [cx, cy, r, alpha] of lobes) {
    const grad = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    grad.addColorStop(0, `rgba(242, 246, 250, ${alpha})`);
    grad.addColorStop(0.55, `rgba(225, 232, 240, ${alpha * 0.55})`);
    grad.addColorStop(1, 'rgba(215, 224, 235, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _quatA = new THREE.Quaternion();
const _camEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _pointerNdc = new THREE.Vector2();

const EYE_HEIGHT = 1.68;
const SLIDE_EYE_HEIGHT = 0.88;
const WALK_SPEED = 7.4;
const ADS_SPEED = 4.2;
const SLIDE_INITIAL_SPEED = 14.8;
const SLIDE_END_SPEED = 8.4;
const SLIDE_DURATION = 0.62;
const SLIDE_COOLDOWN = 1.45;
const JUMP_VELOCITY = 10.6;
const GRAVITY_UP = 28.0;
const GRAVITY_DOWN = 42.0;
const PLAYER_RADIUS = 0.38;

const ARMORY_BG = 0x130f1e;
const RANGE_BG = 0x1b222c;
const FACTORY_BG = 0x161a22;
const URBAN_BG = 0x8ea8c3;
const ABANDONED_FACTORY_BG = 0x2c333c;
const RUINED_CITY_BG = 0x8b8478;
const MILITARY_BASE_BG = 0x8aa8c4;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function segmentLerp(p: number, start: number, end: number): number {
  return smoothstep(start, end, p);
}

function getArmoryFraming(id: WeaponId): { dist: number; offsetZ: number; offsetY: number } {
  switch (id) {
    case 'm4':
      return { dist: 0.78, offsetZ: 0.1, offsetY: 0.01 };
    case 'ak74':
      return { dist: 0.8, offsetZ: 0.1, offsetY: 0.01 };
    case 'stg44':
      return { dist: 0.84, offsetZ: 0.1, offsetY: 0.01 };
    case 'm870':
      return { dist: 0.9, offsetZ: 0.1, offsetY: 0.01 };
    case 'm11a1':
      return { dist: 0.56, offsetZ: -0.02, offsetY: 0.02 };
    case 'uzi':
      return { dist: 0.62, offsetZ: 0.01, offsetY: 0.02 };
    case 'tommy':
      return { dist: 0.78, offsetZ: 0.06, offsetY: 0.015 };
    case 'p90':
      return { dist: 0.64, offsetZ: 0.0, offsetY: 0.02 };
    case 'kar98k':
      return { dist: 0.92, offsetZ: 0.11, offsetY: 0.01 };
    case 'glock17':
    case 'm9':
      return { dist: 0.48, offsetZ: 0.0, offsetY: 0.025 };
  }
}

function buildTacticalSupportHand(mats: GunMaterialLibrary): THREE.Group {
  const hand = new THREE.Group();

  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x202328,
    roughness: 0.85,
    metalness: 0.08,
  });
  const cuffMat = new THREE.MeshStandardMaterial({
    color: 0x2e352b,
    roughness: 0.9,
    metalness: 0.02,
  });

  const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.058, 0.24), cuffMat);
  forearm.position.set(-0.045, -0.055, 0.145);
  forearm.rotation.set(0.32, -0.26, 0.12);
  hand.add(forearm);

  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.026, 0.072), gloveMat);
  palm.position.set(0, 0, 0);
  hand.add(palm);

  const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.022), mats.mattePolymer);
  knuckle.position.set(0, 0.014, -0.022);
  hand.add(knuckle);

  for (let i = 0; i < 4; i++) {
    const finger = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.014, 0.042), gloveMat);
    finger.position.set(-0.021 + i * 0.014, 0.008, -0.048);
    finger.rotation.x = 0.55;
    hand.add(finger);
  }

  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.044), gloveMat);
  thumb.position.set(0.032, 0.01, -0.016);
  thumb.rotation.set(0.2, -0.35, 0);
  hand.add(thumb);

  hand.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  hand.visible = false;
  return hand;
}

export class FPSEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onArmorySlotSelect?: (slot: AttachmentSlot) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private rangeFog: THREE.FogExp2;
  private camera: THREE.PerspectiveCamera;
  private controls: PointerLockControls;
  private gunMats: GunMaterialLibrary;
  private sharedMats: Set<THREE.Material>;
  private stages: Record<StageId, RangeStage>;
  private stageId: StageId = 'factory';

  private weaponPivot: THREE.Group;
  private supportHand: THREE.Group;
  private showcasePivot: THREE.Group;
  private tacticalKit: TacticalAssetKit;
  private tacticalHandGroup: THREE.Group;
  private tacticalViewModels = new Map<TacticalId, THREE.Group>();
  private weaponModels = new Map<WeaponId, ArticulatedWeapon>();
  private weaponStates = new Map<WeaponId, WeaponRuntimeState>();

  private currentWeaponId: WeaponId = 'm4';
  private equippedWeapons: [WeaponId, WeaponId] = ['m4', 'glock17'];
  private equippedTactical: TacticalId = 'frag';
  private activeSlotIsTactical = false;
  private tacticalAmmo = 10;
  private tacticalMax = 10;
  private tacticalSoloRestockTimer = 0;
  private throwWindupTimer = 0;
  private tacticalReturnDelay = 0;
  private flashOverlayAlpha = 0;
  private smokeBlindAlpha = 0;
  private explosionShake = 0;
  private viewMode: 'fps' | 'armory' = 'armory';
  private explodedView = true;
  private explodeBlend = 1;
  private sensitivity = 1.0;

  // Accurate lock / fallback state
  private pointerLocked = false;
  private freeAimActive = false;
  private isFreeAimDragging = false;
  private savedFpsCamPos = new THREE.Vector3(0, EYE_HEIGHT, 2);
  private savedFpsCamQuat = new THREE.Quaternion();

  // Mobile / Touch Input State
  private mobileMoveX = 0;
  private mobileMoveY = 0;
  private lastTouchAt = 0;
  private armoryTouchId: number | null = null;
  private armoryPinchDist = 0;

  // Player movement & slide state
  private keys = new Set<string>();
  private playerVel = new THREE.Vector3();
  private playerGroundY = 0;
  private currentEyeHeight = EYE_HEIGHT;
  private onGround = true;
  private walkBobPhase = 0;
  private slideTimer = 0;
  private slideCooldown = 0;
  private slideBufferTimer = 0;
  private slideDir = new THREE.Vector3(0, 0, -1);
  private slideBlend = 0;
  private landDip = 0;
  private cameraRoll = 0;

  // Shooting & weapon animation state
  private isFiringHeld = false;
  private isAiming = false;
  private isInspecting = false;
  private fireCooldown = 0;
  private reloadTimer = 0;
  private reloadAudioStage = 0;
  private boltCycleTimer = 0;
  private boltShellEjected = false;
  private boltPumpReleased = false;
  private switchTimer = 0;

  // Smooth springs / damped offsets
  private weaponPos = new THREE.Vector3();
  private weaponRot = new THREE.Euler(0, 0, 0, 'YXZ');
  private swayX = 0;
  private swayY = 0;
  private recoilKickZ = 0;
  private recoilPitch = 0;
  private recoilYaw = 0;
  private boltKick = 0;
  private triggerPull = 0;
  private adsBlend = 0;
  private inspectBlend = 0;
  private spreadBoost = 0;

  // Armory Studio orbit angles
  private showcaseYaw = 0.88;
  private showcasePitch = 0.14;
  private showcaseDist = 0.78;
  private isDraggingShowcase = false;
  private showcaseDownPos = { x: 0, y: 0 };
  private lastPointerX = 0;
  private lastPointerY = 0;

  // VFX
  private muzzleFlashGroup: THREE.Group;
  private muzzleLight: THREE.PointLight;
  private muzzleFlashTimer = 0;
  private shells: EjectedShell[] = [];
  private tracers: BulletTracer[] = [];
  private decals: THREE.Mesh[] = [];
  private particles: ImpactParticle[] = [];
  private thrownTacticals: ThrownTactical[] = [];
  private blastFlashes: BlastFlashVfx[] = [];
  private smokePuffs: SmokePuffVfx[] = [];
  private smokeClouds: SmokeCloudVolume[] = [];
  private blastLightPool: THREE.PointLight[] = [];
  private blastFlashPool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
  private smokeSpritePool: Array<{ sprite: THREE.Sprite; mat: THREE.SpriteMaterial }> = [];
  private sparkPool: THREE.Mesh[] = [];
  private projectileMeshPools: Record<TacticalId, THREE.Group[]> = {
    frag: [],
    smoke: [],
    flash: [],
  };
  private raycaster = new THREE.Raycaster();

  // Shared VFX geometries/materials
  private shellGeo: THREE.CylinderGeometry;
  private shellMat: THREE.MeshStandardMaterial;
  private shotgunShellMat: THREE.MeshStandardMaterial;
  private decalGeo: THREE.CircleGeometry;
  private decalMat: THREE.MeshBasicMaterial;
  private tracerGeo: THREE.CylinderGeometry;
  private tracerMat: THREE.MeshBasicMaterial;
  private sparkGeo: THREE.BoxGeometry;
  private sparkMat: THREE.MeshBasicMaterial;
  private blastSphereGeo: THREE.SphereGeometry;
  private smokeSpriteTex: THREE.CanvasTexture;

  // Stats
  private shotsFired = 0;
  private targetsHit = 0;
  private lastHitDistance: number | null = null;
  private lastHitZone: 'bullseye' | 'plate' | 'target' | null = null;

  // Multiplayer FFA State
  private mpClient: MultiplayerClient | null = null;
  private roomSnapshot: RoomSnapshot | null = null;
  private remotePlayersGroup = new THREE.Group();
  private remoteAvatars = new Map<string, RemotePlayerAvatar>();
  private localHp = 100;
  private localAlive = true;
  private respawnAtMs = 0;
  private killedBy: string | null = null;
  private hitmarker: HitmarkerSnapshot | null = null;
  private lastPoseEmit = 0;

  // Loop
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private lastHudEmit = 0;
  private preferTouchMode = false;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    // 1. Detect Software WebGL
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    const isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isCoarsePointer ? 1.5 : 2)
    );
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // 3. Scene & Camera (ALWAYS use YXZ rotation order for FPS)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(ARMORY_BG);
    this.rangeFog = new THREE.FogExp2(RANGE_BG, 0.0082);
    this.scene.fog = null;

    const aspect =
      (container.clientWidth || window.innerWidth) /
      (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(45, aspect, 0.015, 320);
    this.camera.rotation.order = 'YXZ';
    this.camera.position.set(0, EYE_HEIGHT + 0.15, 1.28);
    this.camera.rotation.set(0, 0, 0);
    this.scene.add(this.camera);

    // 4. Studio Environment Map (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 5. Three-Point Studio / Range Lighting
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x3b354d, 0.8);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff4e6, 2.45);
    sun.position.set(28, 56, 12);
    sun.target.position.set(0, 0, -40);
    this.scene.add(sun.target);
    if (!this.isSoftwareGl) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.near = 2;
      sun.shadow.camera.far = 190;
      const d = 70;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
      sun.shadow.bias = -0.0005;
      sun.shadow.normalBias = 0.02;
    }
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x67e8f9, 0.85);
    rim.position.set(-14, 10, -20);
    this.scene.add(rim);

    // 6. Stage & Materials
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.gunMats = createGunMaterialLibrary(maxAniso);
    const topMats = Object.values(this.gunMats).filter(
      (v): v is THREE.Material => v instanceof THREE.Material
    );
    const skinMats = Object.values(this.gunMats.skinPresets).flatMap((p) => [p.body, p.accent]);
    this.sharedMats = new Set([...topMats, ...skinMats]);

    this.stages = {
      factory: createFactoryStage(maxAniso),
      urban: createUrbanStage(maxAniso),
      flat: createFlatRangeStage(maxAniso),
      abandoned_factory: createAbandonedFactoryStage(maxAniso),
      ruined_city: createRuinedCityStage(maxAniso),
      military_base: createMilitaryBaseStage(maxAniso),
    };
    for (const st of Object.values(this.stages)) {
      st.group.visible = false;
      this.scene.add(st.group);
    }
    this.syncTargetsVisibility();

    // 7. Weapon Viewmodel, Support Hand & Armory Showcase Pivots
    this.weaponPivot = new THREE.Group();
    this.camera.add(this.weaponPivot);

    this.supportHand = buildTacticalSupportHand(this.gunMats);
    this.weaponPivot.add(this.supportHand);

    this.tacticalKit = createTacticalAssetKit(this.gunMats);
    this.tacticalHandGroup = new THREE.Group();
    this.tacticalHandGroup.visible = false;
    for (const tid of TACTICAL_ORDER) {
      const tMesh = this.tacticalKit.createViewModel(tid);
      tMesh.visible = tid === this.equippedTactical;
      this.tacticalHandGroup.add(tMesh);
      this.tacticalViewModels.set(tid, tMesh);
    }
    this.weaponPivot.add(this.tacticalHandGroup);

    this.showcasePivot = new THREE.Group();
    this.showcasePivot.position.set(0, EYE_HEIGHT + 0.15, 0.5);
    this.showcasePivot.visible = true;
    this.scene.add(this.showcasePivot);

    this.remotePlayersGroup.visible = false;
    this.scene.add(this.remotePlayersGroup);

    // 8. Build all detailed weapons
    for (const id of WEAPON_ORDER) {
      const spec = WEAPONS[id];
      const model = buildWeaponModel(id, this.gunMats);
      model.root.visible = id === this.currentWeaponId;
      if (id === this.currentWeaponId) {
        this.showcasePivot.add(model.root);
      } else {
        this.weaponPivot.add(model.root);
      }
      this.weaponModels.set(id, model);
      this.weaponStates.set(id, {
        ammo: spec.magSize,
        reserve: spec.reserveMax,
        fireMode: spec.defaultFireMode,
        loadout: { ...DEFAULT_LOADOUT },
      });
      this.applyWeaponLoadout(id);
    }

    const startSpec = WEAPONS[this.currentWeaponId];
    this.weaponPos.set(...startSpec.hipPos);
    this.enterArmorySceneSetup();

    // 9. Muzzle Flash & Light
    this.muzzleFlashGroup = new THREE.Group();
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffd27d,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 3; i++) {
      const fin = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.045), flashMat);
      fin.rotation.z = (i * Math.PI) / 3;
      this.muzzleFlashGroup.add(fin);
    }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), flashMat);
    this.muzzleFlashGroup.add(core);
    this.muzzleFlashGroup.visible = false;
    this.camera.add(this.muzzleFlashGroup);

    this.muzzleLight = new THREE.PointLight(0xffb84d, 0, 8, 2);
    this.camera.add(this.muzzleLight);

    // 10. Shared VFX primitives
    this.shellGeo = new THREE.CylinderGeometry(0.0042, 0.0045, 0.022, 8);
    this.shellGeo.rotateX(Math.PI / 2);
    this.shellMat = new THREE.MeshStandardMaterial({
      color: 0xdcb349,
      metalness: 0.92,
      roughness: 0.22,
    });
    this.shotgunShellMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      metalness: 0.18,
      roughness: 0.46,
    });
    this.decalGeo = new THREE.CircleGeometry(0.026, 10);
    this.decalMat = new THREE.MeshBasicMaterial({
      color: 0x111214,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    this.tracerGeo = new THREE.CylinderGeometry(0.003, 0.003, 1.4, 6);
    this.tracerGeo.rotateX(Math.PI / 2);
    this.tracerMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkGeo = new THREE.BoxGeometry(0.015, 0.015, 0.015);
    this.sparkMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      blending: THREE.AdditiveBlending,
    });
    this.blastSphereGeo = new THREE.SphereGeometry(1, 12, 8);
    this.smokeSpriteTex = createSoftSmokeTexture();

    // Pre-allocated PointLight pool (fixed light count prevents WebGL shader recompilation stalls)
    for (let i = 0; i < 2; i++) {
      const l = new THREE.PointLight(0xff7b29, 0, 18, 1.6);
      this.scene.add(l);
      this.blastLightPool.push(l);
    }

    // Pre-allocated blast spheres
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff8a2b,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.blastSphereGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.blastFlashPool.push({ mesh, mat });
    }

    // Pre-allocated soft smoke sprite pool (max 45 simultaneous puffs, zero runtime GC/shader stalls)
    for (let i = 0; i < 45; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.smokeSpriteTex,
        color: i % 3 === 0 ? 0xd9e1e8 : i % 3 === 1 ? 0xc7d0da : 0xb8c3ce,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: true,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.scene.add(sprite);
      this.smokeSpritePool.push({ sprite, mat });
    }

    // Pre-allocated spark particle pool
    for (let i = 0; i < 64; i++) {
      const spark = new THREE.Mesh(this.sparkGeo, this.sparkMat);
      spark.visible = false;
      this.scene.add(spark);
      this.sparkPool.push(spark);
    }

    // Pre-allocated projectile canister pools
    for (const tid of TACTICAL_ORDER) {
      for (let i = 0; i < 4; i++) {
        const proj = this.tacticalKit.createProjectileMesh(tid);
        proj.visible = false;
        this.scene.add(proj);
        this.projectileMeshPools[tid].push(proj);
      }
    }

    // 11. PointerLockControls
    this.controls = new PointerLockControls(this.camera, this.renderer.domElement);
    this.controls.pointerSpeed = this.sensitivity;

    this.controls.addEventListener('lock', () => {
      this.pointerLocked = true;
      this.freeAimActive = false;
      this.emitHud(true);
    });
    this.controls.addEventListener('unlock', () => {
      this.pointerLocked = false;
      this.isFiringHeld = false;
      this.isAiming = false;
      if (this.viewMode === 'fps' && !this.roomSnapshot?.winnerId) {
        this.setViewMode('armory');
      } else {
        this.emitHud(true);
      }
    });

    this.bindEvents();

    if (!this.isSoftwareGl) {
      // Briefly make one of each pooled VFX/projectile visible so WebGL compiles their shaders at boot
      const warmupTargets: THREE.Object3D[] = [
        this.blastFlashPool[0].mesh,
        this.smokeSpritePool[0].sprite,
        this.sparkPool[0],
        this.projectileMeshPools.frag[0],
        this.projectileMeshPools.smoke[0],
        this.projectileMeshPools.flash[0],
      ];
      for (const obj of warmupTargets) {
        obj.position.set(0, -100, 0);
        obj.visible = true;
      }
      this.renderer.compile(this.scene, this.camera);
      for (const obj of warmupTargets) {
        obj.visible = false;
      }
    }

    this.emitHud(true);
    this.clock.start();
    this.tick();
  }

  private get rangeStage(): RangeStage {
    return this.stages[this.stageId];
  }

  public setOnArmorySlotSelect(cb?: (slot: AttachmentSlot) => void): void {
    this.onArmorySlotSelect = cb;
  }

  private clearRemoteAvatars(): void {
    for (const avatar of this.remoteAvatars.values()) {
      this.remotePlayersGroup.remove(avatar.root);
      avatar.dispose();
    }
    this.remoteAvatars.clear();
  }

  private syncTargetsVisibility(): void {
    const soloOnly = !this.roomSnapshot;
    for (const st of Object.values(this.stages)) {
      st.setTargetsVisible(soloOnly);
    }
  }

  public setMultiplayerClient(client: MultiplayerClient | null): void {
    this.mpClient = client;
    this.clearRemoteAvatars();
    this.roomSnapshot = client?.getSnapshot() ?? null;
    this.localHp = 100;
    this.localAlive = true;
    this.respawnAtMs = 0;
    this.killedBy = null;
    this.hitmarker = null;
    this.syncTargetsVisibility();
    if (this.roomSnapshot) {
      this.applyRoomSnapshot(this.roomSnapshot);
    } else {
      this.emitHud(true);
    }
  }

  private isTeammate(playerId: string): boolean {
    if (!this.roomSnapshot || this.roomSnapshot.gameMode !== 'team') return false;
    const local = this.roomSnapshot.players.find(
      (pl) => pl.id === this.roomSnapshot?.localPlayerId
    );
    const other = this.roomSnapshot.players.find((pl) => pl.id === playerId);
    return Boolean(local?.team && other?.team && local.team === other.team);
  }

  private getTeamRelation(p: PlayerMatchState, localTeam: string | null): TeamRelation {
    if (!this.roomSnapshot || this.roomSnapshot.gameMode !== 'team' || !p.team || !localTeam) {
      return null;
    }
    return p.team === localTeam ? 'ally' : 'enemy';
  }

  public applyRoomSnapshot(snapshot: RoomSnapshot | null): void {
    this.roomSnapshot = snapshot;
    this.syncTargetsVisibility();
    if (!snapshot) {
      this.clearRemoteAvatars();
      this.emitHud(true);
      return;
    }

    if (snapshot.stageId !== this.stageId) {
      this.setStage(snapshot.stageId);
    }

    const localPlayer = snapshot.players.find((pl) => pl.id === snapshot.localPlayerId);
    const localTeam = localPlayer?.team ?? null;

    const activeIds = new Set<string>();
    for (const p of snapshot.players) {
      if (p.id === snapshot.localPlayerId) {
        const wasDead = !this.localAlive;
        this.localHp = p.hp;
        this.localAlive = p.alive;
        if (wasDead && p.alive) {
          this.respawnAtMs = 0;
          this.killedBy = null;
          this.refillEquippedAmmo();
        }
        continue;
      }

      const relation = this.getTeamRelation(p, localTeam);
      activeIds.add(p.id);
      const existing = this.remoteAvatars.get(p.id);
      if (existing) {
        existing.applyState(p, false, relation);
      } else {
        const avatar = new RemotePlayerAvatar(p, relation);
        this.remoteAvatars.set(p.id, avatar);
        this.remotePlayersGroup.add(avatar.root);
      }
    }

    for (const [id, avatar] of this.remoteAvatars.entries()) {
      if (!activeIds.has(id)) {
        this.remotePlayersGroup.remove(avatar.root);
        avatar.dispose();
        this.remoteAvatars.delete(id);
      }
    }

    if (snapshot.winnerId && this.pointerLocked) {
      this.controls.unlock();
    }

    this.emitHud(true);
  }

  private refillEquippedAmmo(): void {
    for (const wid of this.equippedWeapons) {
      const spec = WEAPONS[wid];
      const st = this.weaponStates.get(wid);
      if (spec && st) {
        st.ammo = getEffectiveMagSize(spec, st.loadout.mag);
        st.reserve = spec.reserveMax;
      }
    }
    this.tacticalMax = TACTICALS[this.equippedTactical].maxCount;
    this.tacticalAmmo = this.tacticalMax;
    this.tacticalSoloRestockTimer = 0;
    this.tacticalReturnDelay = 0;
  }

  public spawnAt(spawn: SpawnPoint): void {
    this.savedFpsCamPos.set(spawn.x, spawn.y + EYE_HEIGHT, spawn.z);
    _camEuler.set(0, spawn.yaw, 0, 'YXZ');
    this.savedFpsCamQuat.setFromEuler(_camEuler);
    this.playerGroundY = spawn.y;
    this.playerVel.set(0, 0, 0);
    this.currentEyeHeight = EYE_HEIGHT;
    this.onGround = true;
    this.slideTimer = 0;
    this.slideBufferTimer = 0;
    this.slideBlend = 0;
    this.cameraRoll = 0;
    this.localHp = 100;
    this.localAlive = true;
    this.respawnAtMs = 0;
    this.killedBy = null;
    this.refillEquippedAmmo();

    if (this.viewMode === 'fps') {
      this.camera.position.copy(this.savedFpsCamPos);
      this.camera.quaternion.copy(this.savedFpsCamQuat);
    }
    this.emitHud(true);
  }

  public handleRemoteShot(ev: RemoteShotEvent): void {
    const avatar = this.remoteAvatars.get(ev.shooterId);
    if (!avatar || this.viewMode !== 'fps') return;
    const muzzleWorld = avatar.triggerShotFlash(ev.suppressed);
    const dist = this.camera.position.distanceTo(muzzleWorld);
    ballisticAudio.playRemoteGunshot(ev.weaponId, dist, ev.suppressed);

    const hitVec = new THREE.Vector3(ev.hitPoint[0], ev.hitPoint[1], ev.hitPoint[2]);
    const tracerDist = muzzleWorld.distanceTo(hitVec);
    if (tracerDist > 0.6) {
      const tracer = new THREE.Mesh(this.tracerGeo, this.tracerMat);
      tracer.position.copy(muzzleWorld).lerp(hitVec, 0.5);
      tracer.scale.set(1, 1, Math.min(tracerDist, 32) / 1.4);
      tracer.lookAt(hitVec);
      this.scene.add(tracer);
      this.tracers.push({ mesh: tracer, life: 0.045, maxLife: 0.045 });
    }
  }

  public handleRemoteTactical(ev: RemoteTacticalEvent): void {
    if (this.viewMode !== 'fps') return;
    const origin = new THREE.Vector3(ev.origin[0], ev.origin[1], ev.origin[2]);
    const vel = new THREE.Vector3(ev.velocity[0], ev.velocity[1], ev.velocity[2]);
    const dist = this.camera.position.distanceTo(origin);
    if (dist < 22) {
      ballisticAudio.playGrenadeBounce(dist, 4);
    }
    this.spawnThrownProjectile(ev.tacticalId, origin, vel, false);
  }

  public handleHitFeedback(ev: HitFeedbackEvent): void {
    this.hitmarker = {
      headshot: ev.headshot,
      kill: ev.kill,
      time: Date.now(),
    };
    ballisticAudio.playHitMarker(ev.headshot);
    if (ev.kill) {
      ballisticAudio.playKillConfirm();
    }
    this.remoteAvatars.get(ev.targetId)?.triggerHitFlash();
    this.emitHud(true);
  }

  public handleDamageTaken(hp: number, attackerName: string): void {
    this.localHp = hp;
    ballisticAudio.playDamageTaken();
    if (hp <= 0) {
      this.handleKilled(attackerName, Date.now() + 3000);
    } else {
      this.emitHud(true);
    }
  }

  public handleKilled(killerName: string, respawnAtMs: number): void {
    this.localHp = 0;
    this.localAlive = false;
    this.killedBy = killerName;
    this.respawnAtMs = respawnAtMs;
    this.isFiringHeld = false;
    this.isAiming = false;
    this.reloadTimer = 0;
    this.reloadAudioStage = 0;
    this.throwWindupTimer = 0;
    this.tacticalReturnDelay = 0;
    this.flashOverlayAlpha = 0;
    this.smokeBlindAlpha = 0;
    this.supportHand.visible = false;
    if (this.activeSlotIsTactical) {
      this.activeSlotIsTactical = false;
      this.tacticalHandGroup.visible = false;
      const curModel = this.weaponModels.get(this.currentWeaponId);
      if (curModel) curModel.root.visible = true;
    }
    this.emitHud(true);
  }

  private isCombatAllowed(): boolean {
    if (!this.localAlive) return false;
    if (this.roomSnapshot && this.roomSnapshot.winnerId !== null) return false;
    return true;
  }

  public setStage(stageId: StageId): void {
    if (this.stageId === stageId) return;
    this.stageId = stageId;

    // Clear decals and active tactical effects from previous stage
    for (const d of this.decals) {
      this.scene.remove(d);
    }
    this.decals.length = 0;
    this.clearTacticalEffects();

    this.savedFpsCamPos.set(0, EYE_HEIGHT, 2);
    this.savedFpsCamQuat.identity();
    this.playerVel.set(0, 0, 0);
    this.playerGroundY = 0;
    this.currentEyeHeight = EYE_HEIGHT;
    this.onGround = true;
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this.slideBufferTimer = 0;
    this.slideBlend = 0;
    this.landDip = 0;
    this.cameraRoll = 0;

    this.syncTargetsVisibility();
    if (this.viewMode === 'fps') {
      this.applyStageAtmosphere(stageId);
      this.camera.position.copy(this.savedFpsCamPos);
      this.camera.quaternion.copy(this.savedFpsCamQuat);
    }

    ballisticAudio.playMechanicalClick(800, 0.03, 0.12);
    this.emitHud(true);
  }

  private applyStageAtmosphere(stageId: StageId): void {
    for (const [id, st] of Object.entries(this.stages)) {
      st.group.visible = id === stageId;
    }

    const bgHex =
      stageId === 'factory'
        ? FACTORY_BG
        : stageId === 'urban'
          ? URBAN_BG
          : stageId === 'abandoned_factory'
            ? ABANDONED_FACTORY_BG
            : stageId === 'ruined_city'
              ? RUINED_CITY_BG
              : stageId === 'military_base'
                ? MILITARY_BASE_BG
                : RANGE_BG;
    this.scene.background = new THREE.Color(bgHex);
    this.rangeFog.color.setHex(bgHex);
    this.rangeFog.density =
      stageId === 'factory'
        ? 0.006
        : stageId === 'urban'
          ? 0.0052
          : stageId === 'abandoned_factory'
            ? 0.0046
            : stageId === 'ruined_city'
              ? 0.0044
              : stageId === 'military_base'
                ? 0.0038
                : 0.0082;
    this.scene.fog = this.rangeFog;
  }

  private enterArmorySceneSetup(): void {
    const model = this.weaponModels.get(this.currentWeaponId)!;
    const framing = getArmoryFraming(this.currentWeaponId);

    this.scene.background = new THREE.Color(ARMORY_BG);
    this.scene.fog = null;
    for (const st of Object.values(this.stages)) {
      st.group.visible = false;
    }
    this.showcasePivot.visible = true;

    this.showcaseDist = framing.dist;
    model.root.position.set(0, framing.offsetY, framing.offsetZ);
    model.root.rotation.set(0, 0, 0);

    this.camera.position.set(0, EYE_HEIGHT + 0.15, this.showcasePivot.position.z + this.showcaseDist);
    _camEuler.set(0, 0, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(_camEuler);
    this.camera.fov = 45;
    this.camera.updateProjectionMatrix();
  }

  private isFpsActive(): boolean {
    return this.viewMode === 'fps' && (this.pointerLocked || this.freeAimActive);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    this.renderer.domElement.addEventListener('touchstart', this.handleCanvasTouchStart, {
      passive: false,
    });
    this.renderer.domElement.addEventListener('touchmove', this.handleCanvasTouchMove, {
      passive: false,
    });
    this.renderer.domElement.addEventListener('touchend', this.handleCanvasTouchEnd);
    this.renderer.domElement.addEventListener('touchcancel', this.handleCanvasTouchEnd);
    this.renderer.domElement.addEventListener('wheel', this.handleWheel, { passive: true });
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    document.addEventListener('pointerlockerror', this.handlePointerLockError);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    this.renderer.domElement.removeEventListener('touchstart', this.handleCanvasTouchStart);
    this.renderer.domElement.removeEventListener('touchmove', this.handleCanvasTouchMove);
    this.renderer.domElement.removeEventListener('touchend', this.handleCanvasTouchEnd);
    this.renderer.domElement.removeEventListener('touchcancel', this.handleCanvasTouchEnd);
    this.renderer.domElement.removeEventListener('wheel', this.handleWheel);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    document.removeEventListener('pointerlockerror', this.handlePointerLockError);
  }

  private handlePointerLockError = (): void => {
    if (this.viewMode === 'fps' && !this.pointerLocked) {
      this.freeAimActive = true;
      this.emitHud(true);
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.keys.add(e.code);

    if (this.viewMode === 'fps') {
      if (e.code === 'Digit1') this.selectWeapon(this.equippedWeapons[0]);
      else if (e.code === 'Digit2') this.selectWeapon(this.equippedWeapons[1]);
      else if (e.code === 'Digit3') this.selectTacticalSlot();
      else if (e.code === 'KeyG' && !e.repeat) {
        if (!this.activeSlotIsTactical) {
          this.selectTacticalSlot();
        }
        if (this.activeSlotIsTactical) {
          this.tryThrowTactical();
        }
      } else if (e.code === 'KeyQ' && !e.repeat) {
        if (this.activeSlotIsTactical) {
          this.selectWeapon(this.currentWeaponId);
        } else {
          const next =
            this.currentWeaponId === this.equippedWeapons[0]
              ? this.equippedWeapons[1]
              : this.equippedWeapons[0];
          this.selectWeapon(next);
        }
      }
    } else {
      const armoryKeys = [
        'Digit1',
        'Digit2',
        'Digit3',
        'Digit4',
        'Digit5',
        'Digit6',
        'Digit7',
        'Digit8',
        'Digit9',
        'Digit0',
        'Minus',
      ];
      const idx = armoryKeys.indexOf(e.code);
      if (idx !== -1 && WEAPON_ORDER[idx]) {
        this.selectWeapon(WEAPON_ORDER[idx]);
      }
    }

    if (e.code === 'KeyR') this.startReload();
    else if (e.code === 'KeyB') this.toggleFireMode();
    else if (e.code === 'KeyF') {
      if (this.viewMode === 'fps') {
        this.isInspecting = !this.isInspecting;
        if (this.isInspecting) this.isAiming = false;
        this.emitHud(true);
      }
    } else if (e.code === 'Tab') {
      e.preventDefault();
      if (this.viewMode === 'fps') {
        this.setViewMode('armory');
      } else {
        this.setViewMode('fps');
        this.lockPointer();
      }
    } else if (e.code === 'Escape' && this.viewMode === 'fps') {
      this.freeAimActive = false;
      this.isFiringHeld = false;
      this.isAiming = false;
      this.setViewMode('armory');
    } else if (
      e.code === 'Space' &&
      !e.repeat &&
      this.isFpsActive() &&
      this.isCombatAllowed() &&
      this.onGround
    ) {
      this.playerVel.y = JUMP_VELOCITY;
      this.onGround = false;
      if (this.slideTimer > 0) {
        this.slideTimer = 0;
        this.slideCooldown = SLIDE_COOLDOWN;
      }
      this.slideBufferTimer = 0;
      ballisticAudio.playMechanicalClick(320, 0.04, 0.08);
    } else if (
      (e.code === 'ShiftLeft' || e.code === 'ShiftRight') &&
      !e.repeat &&
      this.isFpsActive() &&
      this.isCombatAllowed() &&
      this.slideTimer <= 0 &&
      this.slideCooldown <= 0
    ) {
      if (!this.onGround) {
        this.slideBufferTimer = 0.25;
      } else {
        this.startSlide();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleCanvasTouchStart = (e: TouchEvent): void => {
    this.lastTouchAt = performance.now();
    if (this.viewMode !== 'armory') return;
    if (e.target !== this.renderer.domElement) return;
    e.preventDefault();
    if (e.touches.length === 1) {
      const t = e.touches[0];
      this.armoryTouchId = t.identifier;
      this.isDraggingShowcase = true;
      this.showcaseDownPos = { x: t.clientX, y: t.clientY };
      this.lastPointerX = t.clientX;
      this.lastPointerY = t.clientY;
    } else if (e.touches.length === 2) {
      this.isDraggingShowcase = false;
      this.armoryTouchId = null;
      this.armoryPinchDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
    }
  };

  private handleCanvasTouchMove = (e: TouchEvent): void => {
    this.lastTouchAt = performance.now();
    if (this.viewMode !== 'armory') return;
    e.preventDefault();
    if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      if (this.armoryPinchDist > 0) {
        const delta = this.armoryPinchDist - dist;
        this.showcaseDist = THREE.MathUtils.clamp(this.showcaseDist + delta * 0.0025, 0.34, 1.45);
      }
      this.armoryPinchDist = dist;
      return;
    }
    if (e.touches.length === 1 && this.isDraggingShowcase) {
      const t = e.touches[0];
      const dx = t.clientX - this.lastPointerX;
      const dy = t.clientY - this.lastPointerY;
      this.lastPointerX = t.clientX;
      this.lastPointerY = t.clientY;
      this.showcaseYaw += dx * 0.009;
      this.showcasePitch = THREE.MathUtils.clamp(this.showcasePitch + dy * 0.007, -0.75, 0.75);
    }
  };

  private handleCanvasTouchEnd = (e: TouchEvent): void => {
    this.lastTouchAt = performance.now();
    if (this.viewMode !== 'armory') return;
    if (e.touches.length < 2) {
      this.armoryPinchDist = 0;
    }
    if (e.touches.length === 0 && this.isDraggingShowcase) {
      this.isDraggingShowcase = false;
      this.armoryTouchId = null;
      const t = e.changedTouches[0];
      if (t) {
        const moveDist = Math.hypot(
          t.clientX - this.showcaseDownPos.x,
          t.clientY - this.showcaseDownPos.y
        );
        if (moveDist < 10) {
          this.tryPickArmorySlot(t.clientX, t.clientY);
        }
      }
    }
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (performance.now() - this.lastTouchAt < 900) return;

    if (this.viewMode === 'armory') {
      if (e.button === 0) {
        this.isDraggingShowcase = true;
        this.showcaseDownPos = { x: e.clientX, y: e.clientY };
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
      return;
    }

    if (!this.pointerLocked && !this.freeAimActive) {
      this.lockPointer();
      return;
    }

    if (this.freeAimActive && e.button === 0) {
      this.isFreeAimDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }

    if (e.button === 0) {
      this.isFiringHeld = true;
      this.isInspecting = false;
      this.tryFire();
    } else if (e.button === 2) {
      this.isAiming = true;
      this.isInspecting = false;
      this.emitHud(true);
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (performance.now() - this.lastTouchAt < 900) return;

    if (this.viewMode === 'armory') {
      if (e.button === 0 && this.isDraggingShowcase) {
        this.isDraggingShowcase = false;
        const moveDist = Math.hypot(
          e.clientX - this.showcaseDownPos.x,
          e.clientY - this.showcaseDownPos.y
        );
        if (moveDist < 6) {
          this.tryPickArmorySlot(e.clientX, e.clientY);
        }
      }
      return;
    }

    if (this.freeAimActive && e.button === 0) {
      this.isFreeAimDragging = false;
    }

    if (e.button === 0) {
      this.isFiringHeld = false;
    } else if (e.button === 2) {
      this.isAiming = false;
      this.emitHud(true);
    }
  };

  private tryPickArmorySlot(clientX: number, clientY: number): void {
    if (!this.onArmorySlotSelect) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(_pointerNdc, this.camera);
    this.raycaster.far = 10;

    const model = this.weaponModels.get(this.currentWeaponId);
    if (!model) return;

    const hits = this.raycaster.intersectObject(model.root, true);
    if (hits.length === 0) return;

    const isDescendant = (node: THREE.Object3D, ancestor?: THREE.Object3D): boolean => {
      if (!ancestor) return false;
      let cur: THREE.Object3D | null = node;
      while (cur) {
        if (cur === ancestor) return true;
        cur = cur.parent;
      }
      return false;
    };

    const hitObj = hits[0].object;
    let detectedSlot: AttachmentSlot = 'skin';

    if (isDescendant(hitObj, model.opticMount) || isDescendant(hitObj, model.carryHandle)) {
      detectedSlot = 'optic';
    } else if (isDescendant(hitObj, model.gripMount)) {
      detectedSlot = 'grip';
    } else if (isDescendant(hitObj, model.stockMount)) {
      detectedSlot = 'stock';
    } else if (isDescendant(hitObj, model.muzzleMount)) {
      detectedSlot = 'muzzle';
    } else if (
      isDescendant(hitObj, model.magazine) ||
      isDescendant(hitObj, model.magMeshes?.extended) ||
      isDescendant(hitObj, model.magMeshes?.drum)
    ) {
      detectedSlot = 'mag';
    }

    ballisticAudio.playMechanicalClick(980, 0.025, 0.1);
    this.onArmorySlotSelect(detectedSlot);
  }

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.viewMode === 'armory') {
      if (this.isDraggingShowcase) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.showcaseYaw += dx * 0.0085;
        this.showcasePitch = THREE.MathUtils.clamp(this.showcasePitch + dy * 0.0065, -0.75, 0.75);
      }
      return;
    }

    if (this.freeAimActive && this.isFreeAimDragging) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      const fovScale = THREE.MathUtils.clamp(this.camera.fov / 70, 0.18, 1.0);
      _camEuler.setFromQuaternion(this.camera.quaternion, 'YXZ');
      _camEuler.y -= dx * 0.0028 * this.sensitivity * fovScale;
      _camEuler.x = THREE.MathUtils.clamp(
        _camEuler.x - dy * 0.0028 * this.sensitivity * fovScale,
        -Math.PI / 2.1,
        Math.PI / 2.1
      );
      _camEuler.z = this.cameraRoll;
      this.camera.quaternion.setFromEuler(_camEuler);
      return;
    }

    if (!this.pointerLocked) return;
    this.swayX = THREE.MathUtils.clamp(this.swayX - e.movementX * 0.00018, -0.022, 0.022);
    this.swayY = THREE.MathUtils.clamp(this.swayY + e.movementY * 0.00018, -0.022, 0.022);
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.viewMode === 'armory') {
      this.showcaseDist = THREE.MathUtils.clamp(this.showcaseDist + e.deltaY * 0.0006, 0.34, 1.45);
    } else if (this.isFpsActive() && Math.abs(e.deltaY) > 2) {
      if (this.activeSlotIsTactical) {
        this.selectWeapon(this.currentWeaponId);
        return;
      }
      const next =
        this.currentWeaponId === this.equippedWeapons[0]
          ? this.equippedWeapons[1]
          : this.equippedWeapons[0];
      this.selectWeapon(next);
    }
  };

  public setPreferTouchMode(enabled: boolean): void {
    this.preferTouchMode = enabled;
    if (enabled) {
      if (this.pointerLocked) {
        this.controls.unlock();
      }
      if (this.viewMode === 'fps') {
        this.freeAimActive = true;
      }
    }
  }

  public lockPointer(preferTouchMode = this.preferTouchMode): void {
    if (this.viewMode === 'armory') return;
    const isCoarsePointer =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches ||
        ('ontouchstart' in window && navigator.maxTouchPoints > 0));
    if (isCoarsePointer || preferTouchMode) {
      this.freeAimActive = true;
      this.emitHud(true);
      return;
    }
    try {
      const res = this.renderer.domElement.requestPointerLock() as unknown as
        | Promise<void>
        | undefined;
      if (res && typeof res.catch === 'function') {
        res.catch(() => {
          this.freeAimActive = true;
          this.emitHud(true);
        });
      }
    } catch {
      this.freeAimActive = true;
      this.emitHud(true);
    }
  }

  public setMobileMove(strafe: number, forward: number, fromTouch = true): void {
    if (fromTouch && (strafe !== 0 || forward !== 0)) {
      this.lastTouchAt = performance.now();
    }
    if (this.viewMode === 'fps' && !this.freeAimActive && !this.pointerLocked) {
      this.freeAimActive = true;
    }
    this.mobileMoveX = THREE.MathUtils.clamp(strafe, -1, 1);
    this.mobileMoveY = THREE.MathUtils.clamp(forward, -1, 1);
  }

  public addLookDelta(dx: number, dy: number, fromTouch = true): void {
    if (fromTouch) {
      this.lastTouchAt = performance.now();
    }
    if (this.viewMode !== 'fps') return;
    if (!this.freeAimActive && !this.pointerLocked) {
      this.freeAimActive = true;
    }
    const fovScale = THREE.MathUtils.clamp(this.camera.fov / 70, 0.18, 1.0);
    _camEuler.setFromQuaternion(this.camera.quaternion, 'YXZ');
    _camEuler.y -= dx * 0.0042 * this.sensitivity * fovScale;
    _camEuler.x = THREE.MathUtils.clamp(
      _camEuler.x - dy * 0.0038 * this.sensitivity * fovScale,
      -Math.PI / 2.1,
      Math.PI / 2.1
    );
    _camEuler.z = this.cameraRoll;
    this.camera.quaternion.setFromEuler(_camEuler);
  }

  public setMobileFiring(firing: boolean, fromTouch = false): void {
    if (fromTouch) {
      this.lastTouchAt = performance.now();
    }
    if (this.viewMode !== 'fps') return;
    if (!this.freeAimActive && !this.pointerLocked) {
      this.freeAimActive = true;
    }
    this.isFiringHeld = firing;
    if (firing) {
      this.isInspecting = false;
      this.tryFire();
    }
  }

  public toggleMobileAiming(): void {
    this.lastTouchAt = performance.now();
    if (this.viewMode !== 'fps') return;
    if (!this.freeAimActive && !this.pointerLocked) {
      this.freeAimActive = true;
    }
    this.isAiming = !this.isAiming;
    if (this.isAiming) this.isInspecting = false;
    this.emitHud(true);
  }

  public triggerMobileJump(): void {
    this.lastTouchAt = performance.now();
    if (this.viewMode !== 'fps') return;
    if (!this.freeAimActive && !this.pointerLocked) {
      this.freeAimActive = true;
    }
    if (!this.isCombatAllowed() || !this.onGround) return;
    this.playerVel.y = JUMP_VELOCITY;
    this.onGround = false;
    if (this.slideTimer > 0) {
      this.slideTimer = 0;
      this.slideCooldown = SLIDE_COOLDOWN;
    }
    this.slideBufferTimer = 0;
    ballisticAudio.playMechanicalClick(320, 0.04, 0.08);
  }

  public triggerMobileSlide(): void {
    this.lastTouchAt = performance.now();
    if (this.viewMode !== 'fps') return;
    if (!this.freeAimActive && !this.pointerLocked) {
      this.freeAimActive = true;
    }
    if (!this.isCombatAllowed() || this.slideTimer > 0 || this.slideCooldown > 0) {
      return;
    }
    if (!this.onGround) {
      this.slideBufferTimer = 0.25;
    } else {
      this.startSlide();
    }
  }

  public triggerMobileWeaponSwitch(): void {
    if (this.viewMode !== 'fps') return;
    const next =
      this.currentWeaponId === this.equippedWeapons[0]
        ? this.equippedWeapons[1]
        : this.equippedWeapons[0];
    this.selectWeapon(next);
  }

  public setSensitivity(val: number): void {
    this.sensitivity = THREE.MathUtils.clamp(val, 0.2, 3.0);
    this.controls.pointerSpeed = this.sensitivity;
  }

  public setExplodedView(exploded: boolean): void {
    if (this.explodedView === exploded) return;
    this.explodedView = exploded;
    ballisticAudio.playMechanicalClick(exploded ? 860 : 720, 0.03, 0.12);
    this.emitHud(true);
  }

  public setEquippedSlot(slotIndex: 0 | 1, weaponId: WeaponId): void {
    if (this.equippedWeapons[slotIndex] === weaponId) return;
    const otherIndex = slotIndex === 0 ? 1 : 0;
    if (this.equippedWeapons[otherIndex] === weaponId) {
      this.equippedWeapons[otherIndex] = this.equippedWeapons[slotIndex];
    }
    this.equippedWeapons[slotIndex] = weaponId;
    ballisticAudio.playMechanicalClick(920, 0.035, 0.14);
    this.emitHud(true);
  }

  public setEquippedTactical(id: TacticalId): void {
    if (this.equippedTactical === id) return;
    this.equippedTactical = id;
    this.tacticalMax = TACTICALS[id].maxCount;
    this.tacticalAmmo = this.tacticalMax;
    this.tacticalSoloRestockTimer = 0;
    for (const [tid, mesh] of this.tacticalViewModels.entries()) {
      mesh.visible = tid === id;
    }
    ballisticAudio.playMechanicalClick(980, 0.035, 0.14);
    this.emitHud(true);
  }

  public selectTacticalSlot(): void {
    if (this.viewMode !== 'fps' || !this.isCombatAllowed()) return;
    if (this.tacticalAmmo <= 0) {
      if (!this.roomSnapshot) {
        this.tacticalAmmo = this.tacticalMax;
        this.tacticalSoloRestockTimer = 0;
      } else {
        ballisticAudio.playDryFire();
        return;
      }
    }
    if (this.activeSlotIsTactical) return;

    this.activeSlotIsTactical = true;
    this.tacticalReturnDelay = 0;
    this.reloadTimer = 0;
    this.reloadAudioStage = 0;
    this.boltCycleTimer = 0;
    this.isAiming = false;
    this.isInspecting = false;
    this.isFiringHeld = false;
    this.supportHand.visible = false;
    this.switchTimer = 0.22;
    this.fireCooldown = 0.2;

    const curModel = this.weaponModels.get(this.currentWeaponId);
    if (curModel) curModel.root.visible = false;
    for (const [tid, mesh] of this.tacticalViewModels.entries()) {
      mesh.visible = tid === this.equippedTactical;
    }
    this.tacticalHandGroup.visible = true;

    ballisticAudio.playMechanicalClick(760, 0.04, 0.14);
    this.emitHud(true);
  }

  public setViewMode(mode: 'fps' | 'armory'): void {
    if (this.viewMode === mode) return;
    if (mode === 'fps' && !this.equippedWeapons.includes(this.currentWeaponId)) {
      this.selectWeapon(this.equippedWeapons[0]);
    }
    this.viewMode = mode;

    const currentModel = this.weaponModels.get(this.currentWeaponId)!;

    if (mode === 'armory') {
      this.savedFpsCamPos.copy(this.camera.position);
      this.savedFpsCamPos.y = EYE_HEIGHT;
      _camEuler.setFromQuaternion(this.camera.quaternion, 'YXZ');
      _camEuler.z = 0;
      this.savedFpsCamQuat.setFromEuler(_camEuler);

      if (this.pointerLocked || document.pointerLockElement) {
        this.controls.unlock();
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
      }
      this.pointerLocked = false;
      this.freeAimActive = false;
      this.isDraggingShowcase = false;
      this.armoryTouchId = null;
      this.armoryPinchDist = 0;
      this.mobileMoveX = 0;
      this.mobileMoveY = 0;
      this.isAiming = false;
      this.isFiringHeld = false;
      this.isInspecting = false;
      this.reloadTimer = 0;
      this.reloadAudioStage = 0;
      this.boltCycleTimer = 0;
      this.throwWindupTimer = 0;
      this.tacticalReturnDelay = 0;
      this.flashOverlayAlpha = 0;
      this.smokeBlindAlpha = 0;
      this.activeSlotIsTactical = false;
      this.tacticalHandGroup.visible = false;
      this.playerVel.set(0, 0, 0);
      this.playerGroundY = 0;
      this.onGround = true;
      this.slideTimer = 0;
      this.slideBufferTimer = 0;
      this.slideBlend = 0;
      this.cameraRoll = 0;
      this.currentEyeHeight = EYE_HEIGHT;
      this.supportHand.visible = false;

      this.weaponPivot.remove(currentModel.root);
      this.showcasePivot.add(currentModel.root);
      this.remotePlayersGroup.visible = false;
      currentModel.root.visible = true;
      this.enterArmorySceneSetup();
    } else {
      // Snap all exploded parts back to exact combat rest before switching to FPS
      this.resetWeaponSubPartTransforms(this.currentWeaponId, currentModel);

      this.showcasePivot.remove(currentModel.root);
      this.showcasePivot.visible = false;
      this.remotePlayersGroup.visible = true;
      this.weaponPivot.add(currentModel.root);
      currentModel.root.position.set(0, 0, 0);
      currentModel.root.rotation.set(0, 0, 0);
      currentModel.root.visible = !this.activeSlotIsTactical;
      this.tacticalHandGroup.visible = this.activeSlotIsTactical;

      this.applyStageAtmosphere(this.stageId);

      this.camera.position.copy(this.savedFpsCamPos);
      this.camera.quaternion.copy(this.savedFpsCamQuat);
      this.camera.fov = 70;
      this.camera.updateProjectionMatrix();
    }

    this.emitHud(true);
  }

  private resetWeaponSubPartTransforms(id: WeaponId, model: ArticulatedWeapon): void {
    model.opticMount.position.copy(model.opticRestPos);
    if (model.carryHandle) model.carryHandle.position.set(0, 0, 0);
    model.gripMount.position.copy(model.gripRestPos);
    model.stockMount.position.copy(model.stockRestPos);
    model.muzzleMount.position.copy(model.muzzleRestPos);

    model.magazine.position.copy(model.magRestPos);
    model.magazine.rotation.set(0, 0, 0);
    if (id === 'kar98k') {
      model.magazine.visible = false;
      if (model.magMeshes) {
        model.magMeshes.extended.position.set(0, -0.028, -0.002);
        model.magMeshes.drum.position.set(0, -0.05, -0.002);
      }
    } else {
      model.magazine.visible = true;
    }

    model.bolt.position.copy(model.boltRestPos);
    if (model.pumpForend && model.pumpRestZ !== undefined) {
      model.pumpForend.position.z = model.pumpRestZ;
    }
    if (model.chargingHandle) model.chargingHandle.position.set(0, 0, 0);
    if (model.boltHandle) model.boltHandle.rotation.set(0, 0, 0);
  }

  public selectWeapon(id: WeaponId): void {
    if (id === this.currentWeaponId && !this.activeSlotIsTactical) return;

    this.activeSlotIsTactical = false;
    this.tacticalHandGroup.visible = false;
    this.tacticalReturnDelay = 0;

    const prevModel = this.weaponModels.get(this.currentWeaponId)!;
    const nextModel = this.weaponModels.get(id)!;

    this.resetWeaponSubPartTransforms(this.currentWeaponId, prevModel);
    if (id !== this.currentWeaponId) {
      prevModel.root.visible = false;
    }

    if (this.viewMode === 'armory') {
      // Return previous weapon to weaponPivot so it stays attached in the scene graph
      if (prevModel.root.parent !== this.weaponPivot) {
        this.weaponPivot.add(prevModel.root);
      }
      prevModel.root.position.set(0, 0, 0);
      prevModel.root.rotation.set(0, 0, 0);

      this.showcasePivot.add(nextModel.root);
      nextModel.root.visible = true;

      const framing = getArmoryFraming(id);
      this.showcaseDist = framing.dist;
      nextModel.root.position.set(0, framing.offsetY, framing.offsetZ);
      nextModel.root.rotation.set(0, 0, 0);
    } else {
      if (nextModel.root.parent !== this.weaponPivot) {
        this.weaponPivot.add(nextModel.root);
      }
      nextModel.root.position.set(0, 0, 0);
      nextModel.root.rotation.set(0, 0, 0);
      nextModel.root.visible = true;
    }

    this.currentWeaponId = id;
    this.reloadTimer = 0;
    this.reloadAudioStage = 0;
    this.boltCycleTimer = 0;
    this.fireCooldown = 0.22;
    this.switchTimer = 0.24;
    this.isAiming = false;
    this.isInspecting = false;
    this.recoilKickZ = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.boltKick = 0;
    this.supportHand.visible = false;

    ballisticAudio.playMechanicalClick(840, 0.04);
    this.emitHud(true);
  }

  private clearAttachmentGroup(group: THREE.Group, preserveChild?: THREE.Object3D): void {
    for (let i = group.children.length - 1; i >= 0; i--) {
      const child = group.children[i];
      if (preserveChild && child === preserveChild) continue;
      group.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of mats) {
            if (mat && !this.sharedMats.has(mat)) {
              mat.dispose();
            }
          }
        }
      });
    }
  }

  private applyWeaponLoadout(id: WeaponId): void {
    const model = this.weaponModels.get(id);
    const state = this.weaponStates.get(id);
    if (!model || !state) return;

    const isOpticPistol = id === 'glock17';
    const isGripPistol = id === 'glock17' || id === 'm9';
    const { skin, optic, stock, grip, mag, muzzle } = state.loadout;

    // 1. Skin Material Swap across tagged receiver / stock / grip / standard-mag zones
    model.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        const zone = mesh.userData.skinZone as 'body' | 'accent' | undefined;
        if (!zone) return;
        if (skin === 'standard') {
          if (mesh.userData.defaultMat) {
            mesh.material = mesh.userData.defaultMat;
          }
        } else {
          mesh.material = this.gunMats.skinPresets[skin][zone];
        }
      }
    });

    // 2. Optic & Rail Bridges / Carry Handle
    if (model.carryHandle) {
      model.carryHandle.visible = optic === 'none';
    }
    if (model.opticRailBridge) {
      model.opticRailBridge.visible = optic !== 'none';
    }
    this.clearAttachmentGroup(model.opticMount);
    const opticMesh = buildOpticAttachment(optic, this.gunMats, isOpticPistol);
    if (opticMesh) {
      model.opticMount.add(opticMesh);
    }

    // 3. Stock / Brace Mount (preserving standard stock mesh)
    this.clearAttachmentGroup(model.stockMount, model.stockStandardMesh);
    if (model.stockStandardMesh) {
      model.stockStandardMesh.visible = stock === 'standard';
    }
    const customStock = buildStockAttachment(stock, this.gunMats, id);
    if (customStock) {
      model.stockMount.add(customStock);
    }

    // 4. Foregrip / Under-barrel Stabilizer
    this.clearAttachmentGroup(model.gripMount);
    const gripMesh = buildGripAttachment(grip, this.gunMats, isGripPistol);
    if (gripMesh) {
      model.gripMount.add(gripMesh);
    }

    // 5. Magazine visual swap
    if (model.magMeshes) {
      model.magMeshes.standard.visible = mag === 'standard';
      model.magMeshes.extended.visible = mag === 'extended';
      model.magMeshes.drum.visible = mag === 'drum';
    }

    // 6. Muzzle Device Swap (preserving standard muzzle crown/brake) + Muzzle Flash Point
    this.clearAttachmentGroup(model.muzzleMount, model.muzzleStandardMesh);
    if (model.muzzleStandardMesh) {
      model.muzzleStandardMesh.visible = muzzle === 'standard';
    }
    const customMuzzle = buildMuzzleAttachment(muzzle, this.gunMats, id);
    if (customMuzzle) {
      model.muzzleMount.add(customMuzzle);
    }
    const muzzleSpec = MUZZLES[muzzle];
    model.muzzlePoint.position.z =
      model.muzzleRestPos.z - 0.042 + muzzleSpec.lengthOffsetZ;
  }

  public setAttachment(
    weaponId: WeaponId,
    slot: keyof WeaponLoadout,
    value: SkinId | OpticId | StockId | GripId | MagId | MuzzleId
  ): void {
    const state = this.weaponStates.get(weaponId);
    const spec = WEAPONS[weaponId];
    if (!state || !spec) return;

    if (slot === 'mag') {
      const prevMax = getEffectiveMagSize(spec, state.loadout.mag);
      const nextMag = value as MagId;
      const newMax = getEffectiveMagSize(spec, nextMag);
      state.loadout.mag = nextMag;
      if (state.ammo === prevMax || !this.isFpsActive()) {
        state.ammo = newMax;
      } else {
        state.ammo = Math.min(state.ammo, newMax);
      }
      if (weaponId === this.currentWeaponId && this.reloadTimer > 0) {
        this.reloadTimer = 0;
        this.reloadAudioStage = 0;
        this.supportHand.visible = false;
      }
    } else if (slot === 'skin') {
      state.loadout.skin = value as SkinId;
    } else if (slot === 'optic') {
      state.loadout.optic = value as OpticId;
    } else if (slot === 'stock') {
      state.loadout.stock = value as StockId;
    } else if (slot === 'grip') {
      state.loadout.grip = value as GripId;
    } else if (slot === 'muzzle') {
      state.loadout.muzzle = value as MuzzleId;
    }

    this.applyWeaponLoadout(weaponId);
    ballisticAudio.playMechanicalClick(960, 0.035, 0.14);
    this.emitHud(true);
  }

  public toggleFireMode(): void {
    const spec = WEAPONS[this.currentWeaponId];
    if (spec.availableFireModes.length <= 1) return;
    const state = this.weaponStates.get(this.currentWeaponId)!;
    const idx = spec.availableFireModes.indexOf(state.fireMode);
    state.fireMode = spec.availableFireModes[(idx + 1) % spec.availableFireModes.length];
    ballisticAudio.playMechanicalClick(1100, 0.03);
    this.emitHud(true);
  }

  public startReload(): void {
    if (this.viewMode !== 'fps' || !this.isCombatAllowed()) return;
    if (this.activeSlotIsTactical) {
      if (!this.roomSnapshot && this.tacticalAmmo < this.tacticalMax) {
        this.tacticalAmmo = this.tacticalMax;
        this.tacticalSoloRestockTimer = 0;
        ballisticAudio.playMechanicalClick(880, 0.04, 0.14);
        this.emitHud(true);
      }
      return;
    }
    const spec = WEAPONS[this.currentWeaponId];
    const state = this.weaponStates.get(this.currentWeaponId)!;
    const magMax = getEffectiveMagSize(spec, state.loadout.mag);
    if (this.reloadTimer > 0 || this.boltCycleTimer > 0) return;
    if (state.ammo >= magMax || state.reserve <= 0) return;

    this.reloadTimer = spec.reloadTime * MAGAZINES[state.loadout.mag].reloadTimeMult;
    this.reloadAudioStage = 0;
    this.isAiming = false;
    this.isInspecting = false;
    ballisticAudio.playMechanicalClick(560, 0.04, 0.12);
    this.emitHud(true);
  }

  public triggerInspect(): void {
    if (this.viewMode !== 'fps') return;
    this.isInspecting = !this.isInspecting;
    if (this.isInspecting) this.isAiming = false;
    this.emitHud(true);
  }

  private tryFire(): void {
    if (this.viewMode !== 'fps' || !this.isCombatAllowed()) return;
    if (this.activeSlotIsTactical) {
      this.isFiringHeld = false;
      this.tryThrowTactical();
      return;
    }
    if (this.reloadTimer > 0 || this.boltCycleTimer > 0 || this.switchTimer > 0) return;
    if (this.fireCooldown > 0) return;

    const spec = WEAPONS[this.currentWeaponId];
    const state = this.weaponStates.get(this.currentWeaponId)!;

    if (state.ammo <= 0) {
      ballisticAudio.playDryFire();
      this.fireCooldown = 0.18;
      this.triggerPull = 1;
      if (state.reserve > 0) {
        this.startReload();
      }
      return;
    }

    state.ammo -= 1;
    this.shotsFired += 1;
    this.fireCooldown = 60 / spec.rpm;

    const gripSpec = GRIPS[state.loadout.grip];
    const stockSpec = STOCKS[state.loadout.stock];
    const muzzleSpec = MUZZLES[state.loadout.muzzle];

    ballisticAudio.playGunshot(this.currentWeaponId, muzzleSpec.suppressed);

    const recoilMult = gripSpec.recoilMult * stockSpec.recoilMult * muzzleSpec.recoilMult;
    const adsScale = (this.isAiming ? 0.56 : 1.0) * recoilMult;

    // Fire along the exact pre-recoil reticle direction BEFORE kicking the camera upward
    this.triggerMuzzleFlash(muzzleSpec.flashScale);
    this.performShotRaycast();

    this.recoilKickZ = Math.min(0.085, this.recoilKickZ + spec.recoilKickZ * adsScale);
    this.recoilPitch += spec.recoilPitch * adsScale;
    this.recoilYaw += (Math.random() - 0.5) * 2 * spec.recoilYaw * adsScale;
    this.triggerPull = 1;
    this.spreadBoost = Math.min(0.036, this.spreadBoost + 0.006 * recoilMult);

    _camEuler.setFromQuaternion(this.camera.quaternion, 'YXZ');
    _camEuler.x = THREE.MathUtils.clamp(
      _camEuler.x + spec.cameraRecoilPitch * adsScale,
      -Math.PI / 2.1,
      Math.PI / 2.1
    );
    _camEuler.y += (Math.random() - 0.5) * 2 * spec.cameraRecoilYaw * adsScale;
    _camEuler.z = this.cameraRoll;
    this.camera.quaternion.setFromEuler(_camEuler);

    if (this.currentWeaponId === 'kar98k') {
      if (state.ammo > 0) {
        this.boltCycleTimer = spec.boltCycleTime;
        this.boltShellEjected = false;
        this.boltPumpReleased = false;
        ballisticAudio.playBoltCycle();
      }
    } else if (spec.pumpAction) {
      if (state.ammo > 0) {
        this.boltCycleTimer = spec.boltCycleTime;
        this.boltShellEjected = false;
        this.boltPumpReleased = false;
        ballisticAudio.playBoltPull();
      } else {
        this.boltKick = 1.0;
        this.spawnEjectedShell();
      }
    } else {
      this.boltKick = 1.0;
      this.spawnEjectedShell();
    }

    if (state.fireMode !== 'auto') {
      this.isFiringHeld = false;
    }

    this.emitHud(true);
  }

  private triggerMuzzleFlash(flashScale: number): void {
    const model = this.weaponModels.get(this.currentWeaponId)!;
    model.muzzlePoint.getWorldPosition(_vecA);
    this.camera.worldToLocal(_vecA);
    this.muzzleFlashGroup.position.copy(_vecA);
    this.muzzleFlashGroup.rotation.z = Math.random() * Math.PI * 2;
    const baseScale =
      this.currentWeaponId === 'kar98k' || this.currentWeaponId === 'm870'
        ? 1.35
        : this.currentWeaponId === 'glock17' || this.currentWeaponId === 'm9'
          ? 0.72
          : 1.0;
    this.muzzleFlashGroup.scale.setScalar(
      baseScale * flashScale * (0.85 + Math.random() * 0.3)
    );
    this.muzzleFlashGroup.visible = true;

    this.muzzleLight.position.copy(_vecA).add(_vecB.set(0, 0.05, -0.05));
    this.muzzleLight.intensity = 4.5 * flashScale;
    this.muzzleFlashTimer = 0.038;
  }

  private spawnEjectedShell(): void {
    const model = this.weaponModels.get(this.currentWeaponId)!;
    const spec = WEAPONS[this.currentWeaponId];
    model.ejectionPoint.getWorldPosition(_vecA);

    const is12ga = spec.shellType === '12ga';
    const shellMesh = new THREE.Mesh(this.shellGeo, is12ga ? this.shotgunShellMat : this.shellMat);
    shellMesh.position.copy(_vecA);
    shellMesh.quaternion.copy(this.camera.quaternion);
    if (is12ga) {
      shellMesh.scale.set(1.55, 1.55, 1.95);
    } else if (spec.shellType === '792') {
      shellMesh.scale.set(1.2, 1.2, 1.8);
    } else if (spec.shellType === '792k') {
      shellMesh.scale.set(1.08, 1.08, 1.15);
    } else if (spec.shellType === '45acp') {
      shellMesh.scale.set(1.02, 1.02, 0.86);
    } else if (spec.shellType === '57') {
      shellMesh.scale.set(0.76, 0.76, 1.05);
    } else if (spec.shellType === '9mm' || spec.shellType === '380') {
      shellMesh.scale.set(0.85, 0.85, 0.72);
    }
    this.scene.add(shellMesh);

    if (spec.shellType === '57') {
      // P90 ejects spent 5.7mm casings downward out of the bottom stock chute
      _vecB.set((Math.random() - 0.5) * 0.5, -1.6 - Math.random() * 0.5, 0.2 + Math.random() * 0.3);
    } else {
      _vecB.set(1.8 + Math.random() * 1.1, 1.4 + Math.random() * 0.7, 0.3 + Math.random() * 0.5);
    }
    _vecB.applyQuaternion(this.camera.quaternion);

    this.shells.push({
      mesh: shellMesh,
      vel: _vecB.clone(),
      angVel: new THREE.Vector3(
        12 + Math.random() * 16,
        15 + Math.random() * 18,
        10 + Math.random() * 12
      ),
      life: 2.2,
      bounced: false,
    });

    if (this.shells.length > 36) {
      const oldest = this.shells.shift()!;
      this.scene.remove(oldest.mesh);
    }
  }

  private performShotRaycast(): void {
    const spec = WEAPONS[this.currentWeaponId];
    const state = this.weaponStates.get(this.currentWeaponId)!;
    const opticSpec = OPTICS[state.loadout.optic];
    const gripSpec = GRIPS[state.loadout.grip];
    const muzzleSpec = MUZZLES[state.loadout.muzzle];

    const adsSpread =
      spec.adsSpread * opticSpec.spreadMult * gripSpec.spreadMult * muzzleSpec.spreadMult;
    const hipSpread = spec.hipSpread * gripSpec.spreadMult * muzzleSpec.spreadMult;
    const adsFactor = this.isAiming ? Math.min(1, this.adsBlend * 1.4) : 0;
    const spread =
      THREE.MathUtils.lerp(hipSpread, adsSpread, adsFactor) +
      (1 - adsFactor) * this.spreadBoost * 0.35;

    const remoteHitMeshes: THREE.Object3D[] = [];
    for (const [pid, avatar] of this.remoteAvatars.entries()) {
      if (avatar.root.visible && !this.isTeammate(pid)) {
        remoteHitMeshes.push(...avatar.hitMeshes);
      }
    }
    const visibleShootables = this.roomSnapshot
      ? this.rangeStage.shootables.filter((o) => o.visible)
      : this.rangeStage.shootables;
    const rayTargets =
      remoteHitMeshes.length > 0 ? [...visibleShootables, ...remoteHitMeshes] : visibleShootables;

    const pelletCount = spec.pellets ?? 1;
    const pelletHits = new Map<string, { body: number; head: number }>();
    const model = this.weaponModels.get(this.currentWeaponId)!;
    model.muzzlePoint.getWorldPosition(_vecA);
    let primaryHitPoint: THREE.Vector3 | null = null;

    for (let i = 0; i < pelletCount; i++) {
      _rayOrigin.copy(this.camera.position);
      _rayDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
      _rayDir.x += (Math.random() - 0.5) * 2 * spread;
      _rayDir.y += (Math.random() - 0.5) * 2 * spread;
      _rayDir.z += (Math.random() - 0.5) * 2 * spread;
      _rayDir.normalize();

      this.raycaster.set(_rayOrigin, _rayDir);
      this.raycaster.far = 220;

      const hits = this.raycaster.intersectObjects(rayTargets, false);

      let hitPoint: THREE.Vector3;
      if (hits.length > 0) {
        hitPoint = hits[0].point;
        const hitObj = hits[0].object;
        const normal = hits[0].face?.normal
          ? hits[0].face.normal.clone().transformDirection(hitObj.matrixWorld)
          : _up.clone();

        const targetPlayerId = hitObj.userData?.playerId as string | undefined;
        if (targetPlayerId) {
          const isHeadshot = hitObj.userData?.hitbox === 'head';
          this.spawnImpactSparks(hitPoint, normal);
          const entry = pelletHits.get(targetPlayerId) ?? { body: 0, head: 0 };
          if (isHeadshot) entry.head += 1;
          else entry.body += 1;
          pelletHits.set(targetPlayerId, entry);
        } else {
          this.spawnBulletDecal(hitPoint, normal);
          this.spawnImpactSparks(hitPoint, normal);

          if (!this.roomSnapshot) {
            const targetMeta = this.rangeStage.registerHit(hitObj);
            if (targetMeta) {
              this.targetsHit += 1;
              this.lastHitDistance = Math.round(hits[0].distance * 10) / 10;
              this.lastHitZone = targetMeta.kind;
              if (targetMeta.kind === 'plate') {
                ballisticAudio.playSteelPing();
              }
            }
          }
        }
      } else {
        hitPoint = _rayOrigin.clone().addScaledVector(_rayDir, 90);
      }

      if (!primaryHitPoint) {
        primaryHitPoint = hitPoint.clone();
      }

      const dist = _vecA.distanceTo(hitPoint);
      if (dist > 0.6) {
        const tracer = new THREE.Mesh(this.tracerGeo, this.tracerMat);
        tracer.position.copy(_vecA).lerp(hitPoint, 0.5);
        tracer.scale.set(1, 1, Math.min(dist, 30) / 1.4);
        tracer.lookAt(hitPoint);
        this.scene.add(tracer);
        this.tracers.push({ mesh: tracer, life: 0.045, maxLife: 0.045 });
      }
    }

    for (const [targetId, counts] of pelletHits.entries()) {
      this.mpClient?.sendHitClaim(
        targetId,
        this.currentWeaponId,
        counts.head > 0,
        counts.body,
        counts.head
      );
    }

    if (this.mpClient && primaryHitPoint) {
      this.mpClient.sendShot(this.currentWeaponId, muzzleSpec.suppressed, [
        primaryHitPoint.x,
        primaryHitPoint.y,
        primaryHitPoint.z,
      ]);
    }
  }

  private spawnBulletDecal(point: THREE.Vector3, normal: THREE.Vector3): void {
    const decal = new THREE.Mesh(this.decalGeo, this.decalMat);
    decal.position.copy(point).addScaledVector(normal, 0.006);
    _quatA.setFromUnitVectors(_vecC.set(0, 0, 1), normal);
    decal.quaternion.copy(_quatA);
    decal.rotateZ(Math.random() * Math.PI * 2);
    this.scene.add(decal);
    this.decals.push(decal);

    if (this.decals.length > 60) {
      const oldest = this.decals.shift()!;
      this.scene.remove(oldest);
    }
  }

  private spawnPooledSpark(pos: THREE.Vector3, vel: THREE.Vector3, life: number): void {
    let spark = this.sparkPool.pop();
    if (!spark) {
      const oldest = this.particles.shift();
      if (!oldest) return;
      spark = oldest.mesh;
    }
    spark.position.copy(pos);
    spark.scale.setScalar(1);
    spark.visible = true;
    this.particles.push({ mesh: spark, vel, life });
  }

  private spawnImpactSparks(point: THREE.Vector3, normal: THREE.Vector3): void {
    for (let i = 0; i < 4; i++) {
      const pos = _vecC.copy(point).addScaledVector(normal, 0.02);
      const vel = normal
        .clone()
        .multiplyScalar(1.5 + Math.random() * 2.5)
        .add(
          new THREE.Vector3(
            (Math.random() - 0.5) * 3,
            Math.random() * 2.4,
            (Math.random() - 0.5) * 3
          )
        );
      this.spawnPooledSpark(pos, vel, 0.24 + Math.random() * 0.14);
    }
  }

  private getSupportY(x: number, z: number, maxReachY: number): number {
    let supportY = 0;
    for (const s of this.rangeStage.surfaces) {
      if (
        x >= s.minX - 0.16 &&
        x <= s.maxX + 0.16 &&
        z >= s.minZ - 0.16 &&
        z <= s.maxZ + 0.16
      ) {
        const sy = s.yAt(x, z);
        if (sy <= maxReachY && sy > supportY) {
          supportY = sy;
        }
      }
    }
    return supportY;
  }

  private startSlide(): void {
    const state = this.weaponStates.get(this.currentWeaponId)!;
    const stockMult = STOCKS[state.loadout.stock].moveSpeedMult;

    const rawForward =
      (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0) + this.mobileMoveY;
    const rawStrafe =
      (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0) + this.mobileMoveX;
    const mag = Math.hypot(rawForward, rawStrafe);
    const forwardInput = mag > 1 ? rawForward / mag : rawForward;
    const strafeInput = mag > 1 ? rawStrafe / mag : rawStrafe;

    _camEuler.setFromQuaternion(this.camera.quaternion, 'YXZ');
    const yaw = _camEuler.y;
    _vecA.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    _vecB.set(Math.cos(yaw), 0, -Math.sin(yaw));

    if (Math.abs(forwardInput) > 0.05 || Math.abs(strafeInput) > 0.05) {
      this.slideDir
        .set(0, 0, 0)
        .addScaledVector(_vecA, forwardInput)
        .addScaledVector(_vecB, strafeInput)
        .normalize();
    } else {
      this.slideDir.copy(_vecA).normalize();
    }

    this.slideTimer = SLIDE_DURATION;
    this.slideBufferTimer = 0;
    this.playerVel.x = this.slideDir.x * SLIDE_INITIAL_SPEED * stockMult;
    this.playerVel.z = this.slideDir.z * SLIDE_INITIAL_SPEED * stockMult;
    ballisticAudio.playSlide();
  }

  private updateMovement(dt: number): boolean {
    if (!this.isFpsActive() || !this.isCombatAllowed()) {
      return false;
    }

    const state = this.weaponStates.get(this.currentWeaponId)!;
    const stockMult = STOCKS[state.loadout.stock].moveSpeedMult;

    if (this.slideCooldown > 0) this.slideCooldown = Math.max(0, this.slideCooldown - dt);
    if (this.slideBufferTimer > 0) this.slideBufferTimer = Math.max(0, this.slideBufferTimer - dt);

    if (
      this.onGround &&
      this.slideBufferTimer > 0 &&
      this.slideTimer <= 0 &&
      this.slideCooldown <= 0
    ) {
      this.startSlide();
    }

    const rawForward =
      (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0) + this.mobileMoveY;
    const rawStrafe =
      (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0) + this.mobileMoveX;
    const moveMag = Math.hypot(rawForward, rawStrafe);
    const forwardInput = moveMag > 1 ? rawForward / moveMag : rawForward;
    const strafeInput = moveMag > 1 ? rawStrafe / moveMag : rawStrafe;
    const isMoving = moveMag > 0.04;

    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
      if (this.slideTimer === 0) {
        this.slideCooldown = SLIDE_COOLDOWN;
      }
      const slideProgress = 1 - this.slideTimer / SLIDE_DURATION;
      const slideSpeed =
        THREE.MathUtils.lerp(SLIDE_INITIAL_SPEED, SLIDE_END_SPEED, slideProgress * slideProgress) *
        stockMult;

      // Slight lateral steering during slide
      if (Math.abs(strafeInput) > 0.05) {
        _camEuler.setFromQuaternion(this.camera.quaternion, 'YXZ');
        const yaw = _camEuler.y;
        _vecB.set(Math.cos(yaw), 0, -Math.sin(yaw));
        this.slideDir.addScaledVector(_vecB, strafeInput * dt * 0.85).normalize();
      }

      this.playerVel.x = this.slideDir.x * slideSpeed;
      this.playerVel.z = this.slideDir.z * slideSpeed;
    } else {
      const speed = (this.isAiming ? ADS_SPEED : WALK_SPEED) * stockMult * Math.min(1, moveMag);

      if (isMoving) {
        _camEuler.setFromQuaternion(this.camera.quaternion, 'YXZ');
        const yaw = _camEuler.y;
        _vecA.set(-Math.sin(yaw), 0, -Math.cos(yaw));
        _vecB.set(Math.cos(yaw), 0, -Math.sin(yaw));

        _vecC
          .set(0, 0, 0)
          .addScaledVector(_vecA, forwardInput)
          .addScaledVector(_vecB, strafeInput)
          .normalize()
          .multiplyScalar(speed);

        const accel = this.onGround ? 18 : 7.5;
        this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, _vecC.x, accel, dt);
        this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, _vecC.z, accel, dt);
      } else {
        const decel = this.onGround ? 16 : 1.8;
        this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, decel, dt);
        this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, decel, dt);
      }
    }

    const wasAirborne = !this.onGround;
    const prevVelY = this.playerVel.y;
    const prevFootY = this.playerGroundY;
    const playerHeight = this.slideTimer > 0 ? 1.05 : 1.78;
    const gravity = this.playerVel.y > 0 ? GRAVITY_UP : GRAVITY_DOWN;
    this.playerVel.y -= gravity * dt;

    const bounds = this.rangeStage.bounds;
    let nextX = THREE.MathUtils.clamp(
      this.camera.position.x + this.playerVel.x * dt,
      bounds.minX,
      bounds.maxX
    );
    let nextZ = THREE.MathUtils.clamp(
      this.camera.position.z + this.playerVel.z * dt,
      bounds.minZ,
      bounds.maxZ
    );

    // 3D height-aware AABB push-out against solid stage props & railings
    for (const box of this.rangeStage.colliders) {
      if (prevFootY + 0.35 >= box.maxY || prevFootY + playerHeight <= box.minY) {
        continue;
      }
      const eMinX = box.minX - PLAYER_RADIUS;
      const eMaxX = box.maxX + PLAYER_RADIUS;
      const eMinZ = box.minZ - PLAYER_RADIUS;
      const eMaxZ = box.maxZ + PLAYER_RADIUS;
      if (nextX > eMinX && nextX < eMaxX && nextZ > eMinZ && nextZ < eMaxZ) {
        const penLeft = nextX - eMinX;
        const penRight = eMaxX - nextX;
        const penBack = nextZ - eMinZ;
        const penFront = eMaxZ - nextZ;
        const minPen = Math.min(penLeft, penRight, penBack, penFront);
        if (minPen === penLeft) nextX = eMinX;
        else if (minPen === penRight) nextX = eMaxX;
        else if (minPen === penBack) nextZ = eMinZ;
        else nextZ = eMaxZ;
      }
    }

    this.camera.position.x = nextX;
    this.camera.position.z = nextZ;

    let nextFootY = prevFootY + this.playerVel.y * dt;

    // Ceiling head-bonk check (prevents jumping through underside of 2nd floor decks)
    if (this.playerVel.y > 0) {
      for (const box of this.rangeStage.colliders) {
        if (
          nextX > box.minX - PLAYER_RADIUS * 0.7 &&
          nextX < box.maxX + PLAYER_RADIUS * 0.7 &&
          nextZ > box.minZ - PLAYER_RADIUS * 0.7 &&
          nextZ < box.maxZ + PLAYER_RADIUS * 0.7 &&
          prevFootY + playerHeight <= box.minY + 0.08 &&
          nextFootY + playerHeight > box.minY
        ) {
          nextFootY = box.minY - playerHeight;
          this.playerVel.y = 0;
        }
      }
    }

    const supportY = this.getSupportY(
      nextX,
      nextZ,
      Math.max(prevFootY, nextFootY) + (this.onGround ? 0.55 : 0.25)
    );

    if (nextFootY <= supportY && this.playerVel.y <= 0) {
      nextFootY = supportY;
      this.playerVel.y = 0;
      this.onGround = true;
      if (wasAirborne && prevVelY < -3.8) {
        const impact = Math.min(1.4, Math.abs(prevVelY) / 9);
        this.landDip = -0.028 * impact;
        ballisticAudio.playLandingThump(impact);
      }
    } else if (this.onGround && supportY < prevFootY - 0.35) {
      this.onGround = false;
    } else if (this.onGround && supportY > prevFootY) {
      nextFootY = supportY;
    }

    this.playerGroundY = nextFootY;

    const isSliding = this.slideTimer > 0;
    const targetEye = isSliding ? SLIDE_EYE_HEIGHT : EYE_HEIGHT;
    this.currentEyeHeight = THREE.MathUtils.damp(
      this.currentEyeHeight,
      targetEye,
      isSliding ? 18 : 13,
      dt
    );
    this.slideBlend = THREE.MathUtils.damp(this.slideBlend, isSliding ? 1 : 0, 14, dt);
    this.camera.position.y = this.playerGroundY + this.currentEyeHeight;

    const targetRoll = isSliding ? -0.055 : 0;
    const nextRoll = THREE.MathUtils.damp(this.cameraRoll, targetRoll, 13, dt);
    if (Math.abs(nextRoll - this.cameraRoll) > 0.0002 || Math.abs(nextRoll) > 0.0002) {
      this.cameraRoll = nextRoll;
      _camEuler.setFromQuaternion(this.camera.quaternion, 'YXZ');
      _camEuler.z = this.cameraRoll;
      this.camera.quaternion.setFromEuler(_camEuler);
    }

    return isMoving && this.onGround && !isSliding;
  }

  private animateReloadChoreography(
    id: WeaponId,
    p: number,
    model: ArticulatedWeapon
  ): {
    offX: number;
    offY: number;
    offZ: number;
    pitch: number;
    yaw: number;
    roll: number;
    boltOverride: number | null;
    handleLift: number;
    chargePull: number;
    pumpPull: number;
  } {
    let offX = 0;
    let offY = 0;
    let offZ = 0;
    let pitch = 0;
    let yaw = 0;
    let roll = 0;
    let boltOverride: number | null = null;
    let handleLift = 0;
    let chargePull = 0;
    let pumpPull = 0;

    this.supportHand.visible = true;

    if (id === 'm4') {
      if (this.reloadAudioStage === 0 && p >= 0.16) {
        this.reloadAudioStage = 1;
        ballisticAudio.playMagOut();
      } else if (this.reloadAudioStage === 1 && p >= 0.62) {
        this.reloadAudioStage = 2;
        ballisticAudio.playMagIn();
      } else if (this.reloadAudioStage === 2 && p >= 0.76) {
        this.reloadAudioStage = 3;
        ballisticAudio.playBoltPull();
      } else if (this.reloadAudioStage === 3 && p >= 0.85) {
        this.reloadAudioStage = 4;
        ballisticAudio.playBoltRelease();
      }

      const cantIn = segmentLerp(p, 0.0, 0.16);
      const cantSwap = segmentLerp(p, 0.68, 0.78);
      const cantOut = segmentLerp(p, 0.88, 1.0);
      const leftPose = cantIn * (1 - cantSwap);
      const rightPose = cantSwap * (1 - cantOut);

      offX = -0.028 * leftPose + 0.014 * rightPose;
      offY = -0.024 * cantIn * (1 - cantOut);
      offZ = 0.035 * cantIn * (1 - cantOut);
      pitch = 0.16 * leftPose + 0.1 * rightPose;
      yaw = -0.24 * leftPose + 0.14 * rightPose;
      roll = 0.48 * leftPose - 0.18 * rightPose;

      if (p < 0.4) {
        const drop = segmentLerp(p, 0.14, 0.36);
        model.magazine.visible = drop < 0.96;
        model.magazine.position.copy(model.magRestPos).addScaledVector(model.magDropOffset, drop);
        model.magazine.rotation.x = -drop * 0.2;
        this.supportHand.position.set(0.0, -0.14 - drop * 0.18, -0.06);
        this.supportHand.rotation.set(0.2, 0.15, 0.3);
      } else if (p < 0.68) {
        const ins = 1 - segmentLerp(p, 0.44, 0.65);
        model.magazine.visible = p >= 0.43;
        model.magazine.position.copy(model.magRestPos).addScaledVector(model.magDropOffset, ins);
        model.magazine.rotation.x = -ins * 0.18;
        this.supportHand.position.set(0.0, -0.14 - ins * 0.18, -0.06);
        this.supportHand.rotation.set(0.2, 0.15, 0.3);
        if (p > 0.63 && p < 0.68) offY += 0.012 * Math.sin(((p - 0.63) / 0.05) * Math.PI);
      } else {
        model.magazine.visible = true;
        model.magazine.position.copy(model.magRestPos);
        model.magazine.rotation.set(0, 0, 0);
        const pull =
          p < 0.82 ? segmentLerp(p, 0.72, 0.81) : 1 - segmentLerp(p, 0.82, 0.88);
        chargePull = pull * 0.065;
        boltOverride = pull * model.boltTravelZ;
        this.supportHand.position.set(-0.025, 0.045, 0.1 + chargePull);
        this.supportHand.rotation.set(-0.2, 0.25, -0.4);
      }
    } else if (id === 'ak74' || id === 'stg44') {
      if (this.reloadAudioStage === 0 && p >= 0.15) {
        this.reloadAudioStage = 1;
        ballisticAudio.playMagOut();
      } else if (this.reloadAudioStage === 1 && p >= 0.64) {
        this.reloadAudioStage = 2;
        ballisticAudio.playMagIn();
      } else if (this.reloadAudioStage === 2 && p >= 0.75) {
        this.reloadAudioStage = 3;
        ballisticAudio.playBoltPull();
      } else if (this.reloadAudioStage === 3 && p >= 0.85) {
        this.reloadAudioStage = 4;
        ballisticAudio.playBoltRelease();
      }

      const cantIn = segmentLerp(p, 0.0, 0.16);
      const cantRack = segmentLerp(p, 0.68, 0.76);
      const cantOut = segmentLerp(p, 0.9, 1.0);
      const leftPose = cantIn * (1 - cantRack);
      const rackPose = cantRack * (1 - cantOut);

      offX = -0.025 * leftPose + (id === 'stg44' ? 0.02 : -0.03) * rackPose;
      offY = -0.02 * cantIn * (1 - cantOut);
      offZ = 0.04 * cantIn * (1 - cantOut);
      pitch = 0.14 * leftPose + 0.16 * rackPose;
      yaw = -0.26 * leftPose + (id === 'stg44' ? -0.18 : 0.25) * rackPose;
      roll = 0.54 * leftPose + (id === 'stg44' ? 0.28 : -0.36) * rackPose;

      if (p < 0.4) {
        const rockOut = segmentLerp(p, 0.12, 0.25);
        const dropOut = segmentLerp(p, 0.23, 0.38);
        model.magazine.visible = dropOut < 0.95;
        model.magazine.rotation.x = rockOut * 0.52;
        model.magazine.position
          .copy(model.magRestPos)
          .addScaledVector(model.magDropOffset, dropOut);
        this.supportHand.position.set(0, -0.14 - dropOut * 0.16, -0.07);
        this.supportHand.rotation.set(0.25 + rockOut * 0.3, 0.1, 0.2);
      } else if (p < 0.68) {
        const raiseIn = 1 - segmentLerp(p, 0.42, 0.54);
        const rockLock = 1 - segmentLerp(p, 0.54, 0.65);
        model.magazine.visible = p >= 0.41;
        model.magazine.rotation.x = rockLock * 0.5;
        model.magazine.position
          .copy(model.magRestPos)
          .addScaledVector(model.magDropOffset, raiseIn);
        this.supportHand.position.set(0, -0.14 - raiseIn * 0.16, -0.07);
        this.supportHand.rotation.set(0.25 + rockLock * 0.3, 0.1, 0.2);
        if (p > 0.63 && p < 0.68) offY += 0.015 * Math.sin(((p - 0.63) / 0.05) * Math.PI);
      } else {
        model.magazine.visible = true;
        model.magazine.position.copy(model.magRestPos);
        model.magazine.rotation.set(0, 0, 0);
        const pull =
          p < 0.82 ? segmentLerp(p, 0.72, 0.81) : 1 - segmentLerp(p, 0.82, 0.88);
        boltOverride = pull * model.boltTravelZ;
        if (id === 'stg44') {
          this.supportHand.position.set(-0.035, 0.025, -0.048 + pull * model.boltTravelZ);
          this.supportHand.rotation.set(-0.18, 0.35, -0.45);
        } else {
          this.supportHand.position.set(0.05, 0.032, -0.04 + pull * model.boltTravelZ);
          this.supportHand.rotation.set(-0.15, -0.45, -0.7);
        }
      }
    } else if (id === 'm870') {
      if (this.reloadAudioStage === 0 && p >= 0.14) {
        this.reloadAudioStage = 1;
        ballisticAudio.playMagOut();
      } else if (this.reloadAudioStage === 1 && p >= 0.32) {
        this.reloadAudioStage = 2;
        ballisticAudio.playClipLoad();
      } else if (this.reloadAudioStage === 2 && p >= 0.52) {
        this.reloadAudioStage = 3;
        ballisticAudio.playClipLoad();
      } else if (this.reloadAudioStage === 3 && p >= 0.68) {
        this.reloadAudioStage = 4;
        ballisticAudio.playMagIn();
      } else if (this.reloadAudioStage === 4 && p >= 0.78) {
        this.reloadAudioStage = 5;
        ballisticAudio.playBoltPull();
      } else if (this.reloadAudioStage === 5 && p >= 0.88) {
        this.reloadAudioStage = 6;
        ballisticAudio.playBoltRelease();
      }

      const cantIn = segmentLerp(p, 0.0, 0.16);
      const pumpReady = segmentLerp(p, 0.72, 0.8);
      const endOut = segmentLerp(p, 0.9, 1.0);
      const feedPose = cantIn * (1 - pumpReady);
      const rackPose = pumpReady * (1 - endOut);

      offX = -0.024 * feedPose;
      offY = -0.015 * cantIn * (1 - endOut);
      offZ = 0.045 * cantIn * (1 - endOut);
      pitch = 0.24 * feedPose + 0.08 * rackPose;
      yaw = -0.22 * feedPose;
      roll = -0.58 * feedPose + 0.16 * rackPose;

      if (p >= 0.16 && p < 0.72) {
        const sub = (p - 0.16) / 0.56;
        const shellCycle = (sub * 2) % 1;
        const insertT = segmentLerp(shellCycle, 0.15, 0.85);
        model.magazine.visible = true;
        model.magazine.position
          .copy(model.magRestPos)
          .addScaledVector(model.magDropOffset, (1 - insertT) * 0.75);
        this.supportHand.position.set(0.0, -0.04 - (1 - insertT) * 0.11, -0.035);
        this.supportHand.rotation.set(0.25, 0.1, 0.3);
        if (shellCycle > 0.75 && shellCycle < 0.92) {
          offY += 0.008 * Math.sin(((shellCycle - 0.75) / 0.17) * Math.PI);
        }
      } else if (p >= 0.72) {
        model.magazine.visible = true;
        model.magazine.position.copy(model.magRestPos);
        const pull =
          p < 0.84 ? segmentLerp(p, 0.75, 0.83) : 1 - segmentLerp(p, 0.84, 0.92);
        pumpPull = pull;
        boltOverride = pull * model.boltTravelZ;
        this.supportHand.position.set(0, -0.03, -0.26 + pull * 0.082);
        this.supportHand.rotation.set(0.1, 0.1, 0.0);
      } else {
        model.magazine.position.copy(model.magRestPos);
        this.supportHand.position.set(0, -0.14, -0.14);
        this.supportHand.rotation.set(0.2, 0.1, 0.2);
      }
    } else if (id === 'p90') {
      if (this.reloadAudioStage === 0 && p >= 0.14) {
        this.reloadAudioStage = 1;
        ballisticAudio.playMagOut();
      } else if (this.reloadAudioStage === 1 && p >= 0.62) {
        this.reloadAudioStage = 2;
        ballisticAudio.playMagIn();
      } else if (this.reloadAudioStage === 2 && p >= 0.74) {
        this.reloadAudioStage = 3;
        ballisticAudio.playBoltPull();
      } else if (this.reloadAudioStage === 3 && p >= 0.85) {
        this.reloadAudioStage = 4;
        ballisticAudio.playBoltRelease();
      }

      const cantIn = segmentLerp(p, 0.0, 0.16);
      const cantRack = segmentLerp(p, 0.68, 0.76);
      const cantOut = segmentLerp(p, 0.9, 1.0);
      const magPose = cantIn * (1 - cantRack);
      const rackPose = cantRack * (1 - cantOut);

      offX = -0.025 * cantIn * (1 - cantOut);
      offY = -0.032 * magPose - 0.015 * rackPose;
      offZ = 0.035 * cantIn * (1 - cantOut);
      pitch = -0.12 * magPose + 0.1 * rackPose;
      yaw = -0.26 * magPose - 0.18 * rackPose;
      roll = -0.34 * magPose + 0.24 * rackPose;

      if (p < 0.4) {
        const lift = segmentLerp(p, 0.13, 0.36);
        model.magazine.visible = lift < 0.96;
        model.magazine.position.copy(model.magRestPos).addScaledVector(model.magDropOffset, lift);
        model.magazine.rotation.x = lift * 0.18;
        this.supportHand.position.set(-0.02, 0.075 + lift * 0.1, -0.08 + lift * 0.05);
        this.supportHand.rotation.set(-0.25, 0.2, -0.3);
      } else if (p < 0.68) {
        const seat = 1 - segmentLerp(p, 0.42, 0.64);
        model.magazine.visible = p >= 0.41;
        model.magazine.position.copy(model.magRestPos).addScaledVector(model.magDropOffset, seat);
        model.magazine.rotation.x = seat * 0.15;
        this.supportHand.position.set(-0.02, 0.075 + seat * 0.1, -0.08 + seat * 0.05);
        this.supportHand.rotation.set(-0.25, 0.2, -0.3);
        if (p > 0.62 && p < 0.67) offY -= 0.015 * Math.sin(((p - 0.62) / 0.05) * Math.PI);
      } else {
        model.magazine.visible = true;
        model.magazine.position.copy(model.magRestPos);
        model.magazine.rotation.set(0, 0, 0);
        const pull =
          p < 0.82 ? segmentLerp(p, 0.72, 0.81) : 1 - segmentLerp(p, 0.82, 0.88);
        boltOverride = pull * model.boltTravelZ;
        this.supportHand.position.set(-0.036, 0.02, -0.145 + pull * model.boltTravelZ);
        this.supportHand.rotation.set(-0.15, 0.35, -0.4);
      }
    } else if (id === 'm11a1' || id === 'uzi' || id === 'tommy') {
      if (this.reloadAudioStage === 0 && p >= 0.14) {
        this.reloadAudioStage = 1;
        ballisticAudio.playMagOut();
      } else if (this.reloadAudioStage === 1 && p >= 0.62) {
        this.reloadAudioStage = 2;
        ballisticAudio.playMagIn();
      } else if (this.reloadAudioStage === 2 && p >= 0.74) {
        this.reloadAudioStage = 3;
        ballisticAudio.playBoltPull();
      }

      const env = segmentLerp(p, 0.0, 0.15) * (1 - segmentLerp(p, 0.88, 1.0));
      offX = -0.03 * env;
      offY = 0.01 * env;
      offZ = 0.04 * env;
      pitch = 0.28 * env;
      yaw = -0.2 * env;
      roll = 0.44 * env;

      const handZ = id === 'tommy' ? -0.048 : id === 'uzi' ? -0.005 : 0.03;

      if (p < 0.38) {
        const drop = segmentLerp(p, 0.12, 0.35);
        model.magazine.visible = drop < 0.95;
        model.magazine.position.copy(model.magRestPos).addScaledVector(model.magDropOffset, drop);
        this.supportHand.position.set(0, -0.17 - drop * 0.16, handZ);
        this.supportHand.rotation.set(0.2, 0.15, 0.25);
      } else if (p < 0.68) {
        const ins = 1 - segmentLerp(p, 0.4, 0.64);
        model.magazine.visible = p >= 0.39;
        model.magazine.position.copy(model.magRestPos).addScaledVector(model.magDropOffset, ins);
        this.supportHand.position.set(0, -0.17 - ins * 0.16, handZ);
        this.supportHand.rotation.set(0.2, 0.15, 0.25);
        if (p > 0.62 && p < 0.67) offY += 0.014 * Math.sin(((p - 0.62) / 0.05) * Math.PI);
      } else {
        model.magazine.visible = true;
        model.magazine.position.copy(model.magRestPos);
        const pull =
          p < 0.8 ? segmentLerp(p, 0.71, 0.79) : 1 - segmentLerp(p, 0.8, 0.87);
        boltOverride = pull * model.boltTravelZ;
        const knobZ = id === 'tommy' ? -0.01 : id === 'uzi' ? -0.02 : -0.032;
        this.supportHand.position.set(-0.015, 0.068, knobZ + pull * model.boltTravelZ);
        this.supportHand.rotation.set(-0.25, 0.2, -0.35);
      }
    } else if (id === 'kar98k') {
      if (this.reloadAudioStage === 0 && p >= 0.12) {
        this.reloadAudioStage = 1;
        ballisticAudio.playBoltPull();
      } else if (this.reloadAudioStage === 1 && p >= 0.38) {
        this.reloadAudioStage = 2;
        ballisticAudio.playClipLoad();
      } else if (this.reloadAudioStage === 2 && p >= 0.58) {
        this.reloadAudioStage = 3;
        ballisticAudio.playMagIn();
      } else if (this.reloadAudioStage === 3 && p >= 0.78) {
        this.reloadAudioStage = 4;
        ballisticAudio.playBoltRelease();
      }

      const env = segmentLerp(p, 0.0, 0.14) * (1 - segmentLerp(p, 0.9, 1.0));
      offX = -0.022 * env;
      offY = -0.025 * env;
      offZ = 0.055 * env;
      pitch = 0.22 * env;
      yaw = -0.22 * env;
      roll = -0.32 * env;

      if (p < 0.2) {
        handleLift = segmentLerp(p, 0.08, 0.18);
        boltOverride = 0;
      } else if (p < 0.32) {
        handleLift = 1;
        boltOverride = segmentLerp(p, 0.18, 0.3) * model.boltTravelZ;
      } else if (p < 0.74) {
        handleLift = 1;
        boltOverride = model.boltTravelZ;
      } else if (p < 0.86) {
        handleLift = 1;
        boltOverride = (1 - segmentLerp(p, 0.74, 0.84)) * model.boltTravelZ;
      } else {
        handleLift = 1 - segmentLerp(p, 0.84, 0.92);
        boltOverride = 0;
      }

      if (p > 0.3 && p < 0.74) {
        model.magazine.visible = true;
        if (p < 0.48) {
          const drop = 1 - segmentLerp(p, 0.3, 0.46);
          model.magazine.position.set(0, drop * 0.095, 0);
          model.magazine.rotation.set(0, 0, 0);
          this.supportHand.position.set(-0.02, 0.09 + drop * 0.08, 0);
          this.supportHand.rotation.set(-0.3, 0.2, -0.3);
        } else if (p < 0.64) {
          const pushDown = segmentLerp(p, 0.48, 0.62);
          model.magazine.position.set(0, -pushDown * 0.026, 0);
          model.magazine.rotation.set(0, 0, 0);
          this.supportHand.position.set(-0.015, 0.085 - pushDown * 0.025, 0.01);
          this.supportHand.rotation.set(-0.45, 0.25, -0.2);
        } else {
          const flickOut = segmentLerp(p, 0.64, 0.74);
          model.magazine.position.set(flickOut * 0.08, flickOut * 0.12, flickOut * 0.04);
          model.magazine.rotation.set(flickOut * 1.4, 0, -flickOut * 1.8);
          this.supportHand.position.set(0.04, 0.06, 0.06);
          this.supportHand.rotation.set(-0.2, -0.2, -0.5);
        }
      } else {
        model.magazine.visible = false;
        const bz = boltOverride ?? 0;
        this.supportHand.position.set(0.045, 0.055, 0.06 + bz);
        this.supportHand.rotation.set(-0.2, -0.3, -0.6);
      }

      if (p > 0.85 && p < 0.91) {
        offY -= 0.012 * Math.sin(((p - 0.85) / 0.06) * Math.PI);
      }
    } else {
      // Semi-auto pistols: Glock 17 & Beretta M9
      if (this.reloadAudioStage === 0 && p >= 0.12) {
        this.reloadAudioStage = 1;
        ballisticAudio.playMagOut();
      } else if (this.reloadAudioStage === 1 && p >= 0.6) {
        this.reloadAudioStage = 2;
        ballisticAudio.playMagIn();
      } else if (this.reloadAudioStage === 2 && p >= 0.72) {
        this.reloadAudioStage = 3;
        ballisticAudio.playBoltPull();
      } else if (this.reloadAudioStage === 3 && p >= 0.82) {
        this.reloadAudioStage = 4;
        ballisticAudio.playBoltRelease();
      }

      const tiltIn = segmentLerp(p, 0.0, 0.15);
      const levelOut = segmentLerp(p, 0.66, 0.76);
      const endOut = segmentLerp(p, 0.88, 1.0);
      const magPose = tiltIn * (1 - levelOut);
      const rackPose = levelOut * (1 - endOut);

      offX = -0.025 * magPose - 0.01 * rackPose;
      offY = 0.012 * magPose;
      offZ = 0.03 * tiltIn * (1 - endOut);
      pitch = 0.34 * magPose + 0.12 * rackPose;
      yaw = -0.25 * magPose + 0.15 * rackPose;
      roll = 0.56 * magPose - 0.18 * rackPose;

      if (p < 0.38) {
        const drop = segmentLerp(p, 0.1, 0.34);
        model.magazine.visible = drop < 0.95;
        model.magazine.position.copy(model.magRestPos).addScaledVector(model.magDropOffset, drop);
        this.supportHand.position.set(0, -0.14 - drop * 0.14, 0.11 + drop * 0.05);
        this.supportHand.rotation.set(0.3, 0.2, 0.2);
      } else if (p < 0.66) {
        const ins = 1 - segmentLerp(p, 0.38, 0.62);
        model.magazine.visible = p >= 0.37;
        model.magazine.position.copy(model.magRestPos).addScaledVector(model.magDropOffset, ins);
        this.supportHand.position.set(0, -0.14 - ins * 0.14, 0.11 + ins * 0.05);
        this.supportHand.rotation.set(0.3, 0.2, 0.2);
        if (p > 0.6 && p < 0.65) offY += 0.014 * Math.sin(((p - 0.6) / 0.05) * Math.PI);
      } else {
        model.magazine.visible = true;
        model.magazine.position.copy(model.magRestPos);
        const pull =
          p < 0.8 ? segmentLerp(p, 0.7, 0.79) : 1 - segmentLerp(p, 0.8, 0.87);
        boltOverride = pull * model.boltTravelZ;
        this.supportHand.position.set(-0.025, 0.042, 0.02 + pull * model.boltTravelZ);
        this.supportHand.rotation.set(-0.15, 0.35, -0.45);
      }
    }

    return { offX, offY, offZ, pitch, yaw, roll, boltOverride, handleLift, chargePull, pumpPull };
  }

  private applyExplodedOffsets(
    id: WeaponId,
    model: ArticulatedWeapon,
    state: WeaponRuntimeState,
    e: number
  ): void {
    const wave = e > 0.01 ? Math.sin(this.clock.elapsedTime * 2.0) * 0.003 * e : 0;

    model.opticMount.position.set(
      model.opticRestPos.x,
      model.opticRestPos.y + 0.088 * e + wave,
      model.opticRestPos.z
    );
    if (model.carryHandle) {
      model.carryHandle.position.set(0, 0.062 * e + wave, 0);
    }
    model.gripMount.position.set(
      model.gripRestPos.x,
      model.gripRestPos.y - 0.072 * e - wave,
      model.gripRestPos.z
    );
    model.stockMount.position.set(
      model.stockRestPos.x,
      model.stockRestPos.y,
      model.stockRestPos.z + 0.108 * e + wave * 0.7
    );
    model.muzzleMount.position.set(
      model.muzzleRestPos.x,
      model.muzzleRestPos.y,
      model.muzzleRestPos.z - 0.092 * e - wave * 0.7
    );

    if (id === 'kar98k') {
      model.magazine.visible = state.loadout.mag === 'standard' && e > 0.12;
      model.magazine.position.set(0, 0.045 * e + wave, 0);
      if (model.magMeshes) {
        model.magMeshes.extended.position.set(0, -0.028 - 0.062 * e - wave, -0.002);
        model.magMeshes.drum.position.set(0, -0.05 - 0.062 * e - wave, -0.002);
      }
    } else {
      model.magazine.visible = true;
      model.magazine.position
        .copy(model.magRestPos)
        .addScaledVector(model.magDropOffset, 0.44 * e);
      model.magazine.position.y -= wave;
    }
  }

  private updateWeapon(dt: number, isWalking: boolean): void {
    const spec = WEAPONS[this.currentWeaponId];
    const state = this.weaponStates.get(this.currentWeaponId)!;
    const model = this.weaponModels.get(this.currentWeaponId)!;

    if (this.fireCooldown > 0) {
      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    }
    if (this.switchTimer > 0) {
      this.switchTimer = Math.max(0, this.switchTimer - dt);
    }
    if (this.throwWindupTimer > 0) {
      this.throwWindupTimer = Math.max(0, this.throwWindupTimer - dt);
    }
    if (this.tacticalReturnDelay > 0) {
      this.tacticalReturnDelay -= dt;
      if (this.tacticalReturnDelay <= 0) {
        this.tacticalReturnDelay = 0;
        if (this.activeSlotIsTactical && this.tacticalAmmo <= 0) {
          this.selectWeapon(this.currentWeaponId);
        }
      }
    }
    if (!this.roomSnapshot && this.tacticalAmmo < this.tacticalMax) {
      if (this.tacticalSoloRestockTimer > 0) {
        this.tacticalSoloRestockTimer -= dt;
        if (this.tacticalSoloRestockTimer <= 0) {
          this.tacticalSoloRestockTimer = 0;
          this.tacticalAmmo = this.tacticalMax;
          this.emitHud(true);
        }
      }
    }
    if (
      !this.activeSlotIsTactical &&
      this.isFiringHeld &&
      state.fireMode === 'auto' &&
      this.isFpsActive()
    ) {
      this.tryFire();
    }

    const opticSpec = OPTICS[state.loadout.optic];
    const gripSpec = GRIPS[state.loadout.grip];
    const stockSpec = STOCKS[state.loadout.stock];
    const magMax = getEffectiveMagSize(spec, state.loadout.mag);
    const reloadDuration = spec.reloadTime * MAGAZINES[state.loadout.mag].reloadTimeMult;

    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        this.reloadAudioStage = 0;
        const needed = magMax - state.ammo;
        const load = Math.min(needed, state.reserve);
        state.ammo += load;
        state.reserve -= load;
        model.magazine.position.copy(model.magRestPos);
        model.magazine.rotation.set(0, 0, 0);
        model.magazine.visible = this.currentWeaponId !== 'kar98k';
        this.supportHand.visible = false;
        this.emitHud(true);
      }
    }

    if (this.boltCycleTimer > 0) {
      this.boltCycleTimer -= dt;
      const progress = 1 - Math.max(0, this.boltCycleTimer) / spec.boltCycleTime;
      if (!this.boltShellEjected && progress >= 0.36) {
        this.boltShellEjected = true;
        this.spawnEjectedShell();
      }
      if (spec.pumpAction && !this.boltPumpReleased && progress >= 0.56) {
        this.boltPumpReleased = true;
        ballisticAudio.playBoltRelease();
      }
      if (this.boltCycleTimer <= 0) {
        this.boltCycleTimer = 0;
      }
    }

    // Armory 360° Studio + Exploded Attachments
    this.explodeBlend = THREE.MathUtils.damp(
      this.explodeBlend,
      this.viewMode === 'armory' && this.explodedView ? 1 : 0,
      11,
      dt
    );

    if (this.viewMode === 'armory') {
      this.applyExplodedOffsets(this.currentWeaponId, model, state, this.explodeBlend);
      this.showcasePivot.rotation.y = THREE.MathUtils.damp(
        this.showcasePivot.rotation.y,
        this.showcaseYaw,
        10,
        dt
      );
      this.showcasePivot.rotation.x = THREE.MathUtils.damp(
        this.showcasePivot.rotation.x,
        this.showcasePitch,
        10,
        dt
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        this.showcasePivot.position.z + this.showcaseDist,
        10,
        dt
      );
      return;
    }

    // Ensure FPS weapon attachments remain locked at exact combat rest positions
    model.opticMount.position.copy(model.opticRestPos);
    if (model.carryHandle) model.carryHandle.position.set(0, 0, 0);
    model.gripMount.position.copy(model.gripRestPos);
    model.stockMount.position.copy(model.stockRestPos);
    model.muzzleMount.position.copy(model.muzzleRestPos);
    if (this.currentWeaponId === 'kar98k' && model.magMeshes) {
      model.magMeshes.extended.position.set(0, -0.028, -0.002);
      model.magMeshes.drum.position.set(0, -0.05, -0.002);
    }

    // Smooth ADS & Inspect blends (angled grip & lightweight stock boost ADS speed)
    const adsRate = 16 * gripSpec.adsSpeedMult * stockSpec.adsSpeedMult;
    this.adsBlend = THREE.MathUtils.damp(this.adsBlend, this.isAiming ? 1 : 0, adsRate, dt);
    this.inspectBlend = THREE.MathUtils.damp(this.inspectBlend, this.isInspecting ? 1 : 0, 8, dt);

    const targetAdsFov = state.loadout.optic === 'none' ? spec.adsFov : opticSpec.adsFov;
    const slideFovBoost = 9.5 * this.slideBlend * (1 - this.adsBlend);
    const targetFov = THREE.MathUtils.lerp(70 + slideFovBoost, targetAdsFov, this.adsBlend);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 15, dt);
      this.camera.updateProjectionMatrix();
    }
    this.controls.pointerSpeed =
      this.sensitivity * THREE.MathUtils.clamp(this.camera.fov / 70, 0.18, 1.0);

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (isWalking && horizSpeed > 0.4) {
      this.walkBobPhase += dt * (horizSpeed > 6 ? 13.5 : 9.8);
    }
    const bobAmp = isWalking ? (1 - this.adsBlend * 0.85) * 0.0085 : 0.001;
    const bobX = Math.cos(this.walkBobPhase) * bobAmp;
    const bobY = Math.abs(Math.sin(this.walkBobPhase)) * bobAmp * 1.15;

    this.swayX = THREE.MathUtils.damp(this.swayX, 0, 12, dt);
    this.swayY = THREE.MathUtils.damp(this.swayY, 0, 12, dt);
    this.recoilKickZ = THREE.MathUtils.damp(this.recoilKickZ, 0, 18, dt);
    this.recoilPitch = THREE.MathUtils.damp(this.recoilPitch, 0, 17, dt);
    this.recoilYaw = THREE.MathUtils.damp(this.recoilYaw, 0, 17, dt);
    this.spreadBoost = THREE.MathUtils.damp(this.spreadBoost, 0, 9, dt);
    this.triggerPull = THREE.MathUtils.damp(this.triggerPull, 0, 22, dt);
    this.landDip = THREE.MathUtils.damp(this.landDip, 0, 14, dt);

    const slideLocked = Boolean(
      model.lockSlideOnEmpty && state.ammo === 0 && this.reloadTimer === 0
    );
    if (slideLocked) {
      this.boltKick = THREE.MathUtils.damp(this.boltKick, 0.9, 25, dt);
    } else {
      this.boltKick = THREE.MathUtils.damp(this.boltKick, 0, 28, dt);
    }

    let adsY = spec.adsPos[1];
    let adsZ = spec.adsPos[2];
    if (state.loadout.optic !== 'none') {
      if (this.currentWeaponId === 'glock17' && state.loadout.optic === 'reddot') {
        adsY = -(0.043 + 0.015);
        adsZ = spec.adsPos[2] + 0.03;
      } else {
        adsY = -(spec.opticRailY + opticSpec.sightOffsetY);
        adsZ = spec.adsPos[2] + opticSpec.adsZOffset;
      }
    }

    const shakeX = this.explosionShake > 0.005 ? (Math.random() - 0.5) * 0.018 * this.explosionShake : 0;
    const shakeY = this.explosionShake > 0.005 ? (Math.random() - 0.5) * 0.018 * this.explosionShake : 0;

    if (this.activeSlotIsTactical) {
      this.tacticalHandGroup.visible = this.tacticalAmmo > 0 || this.throwWindupTimer > 0;
      const throwP = this.throwWindupTimer > 0 ? 1 - this.throwWindupTimer / 0.24 : 0;
      const swingForward = throwP > 0 ? Math.sin(throwP * Math.PI) : 0;
      const slideOffX = -0.02 * this.slideBlend;
      const slideOffY = -0.018 * this.slideBlend;
      const slideRoll = 0.22 * this.slideBlend;
      const airOffset = this.onGround
        ? 0
        : THREE.MathUtils.clamp(-this.playerVel.y * 0.002, -0.022, 0.022);
      const switchDip = (this.switchTimer / 0.22) * -0.15;

      this.weaponPos.set(
        0.16 + bobX + this.swayX + slideOffX + shakeX - swingForward * 0.06,
        -0.175 - bobY + this.swayY + switchDip + slideOffY + airOffset + this.landDip + shakeY + swingForward * 0.055,
        -0.31 - swingForward * 0.14
      );
      this.weaponRot.set(
        switchDip * 1.2 - swingForward * 0.85,
        0.18 + swingForward * 0.25,
        slideRoll + swingForward * 0.35
      );
      this.weaponPivot.position.copy(this.weaponPos);
      this.weaponPivot.rotation.copy(this.weaponRot);
      return;
    }

    const targetX = THREE.MathUtils.lerp(spec.hipPos[0], spec.adsPos[0], this.adsBlend);
    const targetY = THREE.MathUtils.lerp(spec.hipPos[1], adsY, this.adsBlend);
    const targetZ = THREE.MathUtils.lerp(spec.hipPos[2], adsZ, this.adsBlend);

    let reloadOffX = 0;
    let reloadOffY = 0;
    let reloadOffZ = 0;
    let reloadPitch = 0;
    let reloadYaw = 0;
    let reloadRoll = 0;
    let reloadBoltOverride: number | null = null;
    let reloadHandleLift = 0;
    let reloadChargePull = 0;
    let reloadPumpPull = 0;

    if (this.reloadTimer > 0) {
      const p = THREE.MathUtils.clamp(1 - this.reloadTimer / reloadDuration, 0, 1);
      const r = this.animateReloadChoreography(this.currentWeaponId, p, model);
      reloadOffX = r.offX;
      reloadOffY = r.offY;
      reloadOffZ = r.offZ;
      reloadPitch = r.pitch;
      reloadYaw = r.yaw;
      reloadRoll = r.roll;
      reloadBoltOverride = r.boltOverride;
      reloadHandleLift = r.handleLift;
      reloadChargePull = r.chargePull;
      reloadPumpPull = r.pumpPull;
    } else {
      this.supportHand.visible = false;
      model.magazine.position.copy(model.magRestPos);
      model.magazine.rotation.set(0, 0, 0);
      if (model.chargingHandle) model.chargingHandle.position.set(0, 0, 0);
    }

    const switchDip = (this.switchTimer / 0.24) * -0.18;

    const inspX = -0.12 * this.inspectBlend;
    const inspY = 0.04 * this.inspectBlend;
    const inspZ = 0.07 * this.inspectBlend;
    const inspYaw = -0.78 * this.inspectBlend;
    const inspRoll = 0.28 * this.inspectBlend;

    const hipCant = 0.025 * (1 - this.adsBlend);

    let boltTiltRoll = 0;
    if (this.boltCycleTimer > 0) {
      const bp = 1 - this.boltCycleTimer / spec.boltCycleTime;
      boltTiltRoll = Math.sin(bp * Math.PI) * 0.22;
    }

    const slideOffX = -0.024 * this.slideBlend * (1 - this.adsBlend * 0.75);
    const slideOffY = -0.02 * this.slideBlend * (1 - this.adsBlend * 0.75);
    const slideRoll = 0.28 * this.slideBlend * (1 - this.adsBlend * 0.7);
    const airOffset = this.onGround
      ? 0
      : THREE.MathUtils.clamp(-this.playerVel.y * 0.0022, -0.024, 0.024) * (1 - this.adsBlend * 0.65);

    this.weaponPos.set(
      targetX + bobX + this.swayX * (1 - this.adsBlend * 0.7) + reloadOffX + inspX + slideOffX + shakeX,
      targetY -
        bobY +
        this.swayY * (1 - this.adsBlend * 0.7) +
        reloadOffY +
        switchDip +
        inspY +
        slideOffY +
        airOffset +
        this.landDip +
        shakeY,
      targetZ + this.recoilKickZ + reloadOffZ + inspZ
    );
    this.weaponRot.set(
      this.recoilPitch + reloadPitch + switchDip * 1.4,
      this.recoilYaw + hipCant + reloadYaw + inspYaw,
      reloadRoll + inspRoll + boltTiltRoll + slideRoll
    );

    this.weaponPivot.position.copy(this.weaponPos);
    this.weaponPivot.rotation.copy(this.weaponRot);

    model.trigger.rotation.x = -this.triggerPull * 0.38;

    if (this.currentWeaponId === 'kar98k') {
      if (this.boltCycleTimer > 0) {
        const bp = 1 - this.boltCycleTimer / spec.boltCycleTime;
        let lift = 0;
        let pull = 0;
        if (bp < 0.22) {
          lift = bp / 0.22;
        } else if (bp < 0.48) {
          lift = 1;
          pull = (bp - 0.22) / 0.26;
        } else if (bp < 0.78) {
          lift = 1;
          pull = 1 - (bp - 0.48) / 0.3;
        } else {
          lift = 1 - (bp - 0.78) / 0.22;
        }
        model.bolt.position.z = model.boltRestPos.z + pull * model.boltTravelZ;
        if (model.boltHandle) {
          model.boltHandle.rotation.z = lift * 0.98;
        }
      } else if (reloadBoltOverride !== null) {
        model.bolt.position.z = model.boltRestPos.z + reloadBoltOverride;
        if (model.boltHandle) model.boltHandle.rotation.z = reloadHandleLift * 0.98;
      } else {
        model.bolt.position.z = model.boltRestPos.z;
        if (model.boltHandle) model.boltHandle.rotation.z = 0;
      }
    } else if (this.currentWeaponId === 'm870' && model.pumpForend && model.pumpRestZ !== undefined) {
      let pumpFactor = reloadPumpPull;
      if (this.boltCycleTimer > 0) {
        const bp = 1 - this.boltCycleTimer / spec.boltCycleTime;
        if (bp < 0.45) {
          pumpFactor = bp / 0.45;
        } else if (bp < 0.88) {
          pumpFactor = 1 - (bp - 0.45) / 0.43;
        } else {
          pumpFactor = 0;
        }
      }
      model.pumpForend.position.z = model.pumpRestZ + pumpFactor * 0.082;
      const boltZ =
        reloadBoltOverride !== null
          ? reloadBoltOverride
          : Math.max(pumpFactor, this.boltKick) * model.boltTravelZ;
      model.bolt.position.z = model.boltRestPos.z + boltZ;
    } else {
      const boltZ =
        reloadBoltOverride !== null
          ? reloadBoltOverride
          : this.boltKick * model.boltTravelZ;
      model.bolt.position.z = model.boltRestPos.z + boltZ;
      if (model.chargingHandle) {
        model.chargingHandle.position.z = reloadChargePull;
      }
      if (model.dustCover && (this.boltKick > 0.1 || reloadBoltOverride !== null)) {
        model.dustCover.rotation.z = -Math.PI / 1.1;
      }
    }
  }

  private tryThrowTactical(): void {
    if (this.viewMode !== 'fps' || !this.isCombatAllowed()) return;
    if (this.switchTimer > 0 || this.throwWindupTimer > 0 || this.fireCooldown > 0) return;

    if (this.tacticalAmmo <= 0) {
      ballisticAudio.playDryFire();
      this.fireCooldown = 0.2;
      return;
    }

    const tid = this.equippedTactical;
    this.tacticalAmmo -= 1;
    this.throwWindupTimer = 0.24;
    this.fireCooldown = 0.36;

    if (this.tacticalAmmo <= 0) {
      this.tacticalReturnDelay = 0.34;
      if (!this.roomSnapshot) {
        this.tacticalSoloRestockTimer = 2.6;
      }
    }

    ballisticAudio.playPinPullThrow();

    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();
    const origin = this.camera.position
      .clone()
      .addScaledVector(forward, 0.44)
      .addScaledVector(right, 0.14)
      .addScaledVector(_up, -0.07);

    const velocity = forward
      .clone()
      .multiplyScalar(18.8)
      .addScaledVector(_up, 3.6)
      .addScaledVector(this.playerVel, 0.35);

    this.spawnThrownProjectile(tid, origin, velocity, true);
    this.mpClient?.sendTacticalThrow(
      tid,
      [origin.x, origin.y, origin.z],
      [velocity.x, velocity.y, velocity.z]
    );
    this.emitHud(true);
  }

  private spawnThrownProjectile(
    id: TacticalId,
    origin: THREE.Vector3,
    velocity: THREE.Vector3,
    isLocal: boolean
  ): void {
    let mesh = this.projectileMeshPools[id].pop();
    if (!mesh) {
      mesh = this.tacticalKit.createProjectileMesh(id);
      this.scene.add(mesh);
    }
    mesh.position.copy(origin);
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    mesh.visible = true;

    this.thrownTacticals.push({
      id,
      mesh,
      vel: velocity.clone(),
      angVel: new THREE.Vector3(
        (Math.random() - 0.5) * 14 + 8,
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12
      ),
      fuse: TACTICALS[id].fuseTime,
      isLocal,
      bounceCount: 0,
    });
  }

  private acquireBlastLight(pos: THREE.Vector3, colorHex: number, intensity: number): THREE.PointLight | null {
    let best: THREE.PointLight | null = null;
    let lowest = Infinity;
    for (const l of this.blastLightPool) {
      if (l.intensity <= 0.01) {
        best = l;
        break;
      }
      if (l.intensity < lowest) {
        lowest = l.intensity;
        best = l;
      }
    }
    if (best) {
      best.color.setHex(colorHex);
      best.position.copy(pos);
      best.intensity = intensity;
    }
    return best;
  }

  private spawnBlastFlash(
    pos: THREE.Vector3,
    colorHex: number,
    life: number,
    maxScale: number,
    lightIntensity: number
  ): void {
    let slot = this.blastFlashPool.pop();
    if (!slot) {
      const oldest = this.blastFlashes.shift();
      if (!oldest) return;
      if (oldest.light) oldest.light.intensity = 0;
      slot = { mesh: oldest.mesh, mat: oldest.mat };
    }
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.92;
    slot.mesh.position.copy(pos).addScaledVector(_up, 0.15);
    slot.mesh.scale.setScalar(0.32);
    slot.mesh.visible = true;

    const light = this.acquireBlastLight(slot.mesh.position, colorHex, lightIntensity);
    this.blastFlashes.push({
      mesh: slot.mesh,
      mat: slot.mat,
      light,
      life,
      maxLife: life,
      maxScale,
      maxLightIntensity: lightIntensity,
    });
  }

  private detonateTactical(id: TacticalId, pos: THREE.Vector3, isLocal: boolean): void {
    const distToCam = pos.distanceTo(this.camera.position);

    if (id === 'frag') {
      ballisticAudio.playExplosion(distToCam);
      if (distToCam < 18) {
        this.explosionShake = Math.max(this.explosionShake, Math.min(1.0, (18 - distToCam) / 14));
      }

      this.spawnBlastFlash(pos, 0xff8a2b, 0.36, 3.3, 15);

      // Pooled shrapnel sparks (zero allocations)
      for (let i = 0; i < 14; i++) {
        const sparkPos = _vecC.copy(pos).addScaledVector(_up, 0.15);
        const speed = 5 + Math.random() * 11;
        const theta = Math.random() * Math.PI * 2;
        const elev = 0.2 + Math.random() * 1.1;
        const vel = new THREE.Vector3(
          Math.cos(theta) * Math.cos(elev) * speed,
          Math.sin(elev) * speed + 2.5,
          Math.sin(theta) * Math.cos(elev) * speed
        );
        this.spawnPooledSpark(sparkPos, vel, 0.32 + Math.random() * 0.25);
      }

      if (isLocal) {
        const radius = TACTICALS.frag.radius;
        const visibleShootables = this.roomSnapshot
          ? this.rangeStage.shootables.filter((o) => o.visible)
          : this.rangeStage.shootables;

        // Solo practice: trigger hits on shooting targets within blast radius
        if (!this.roomSnapshot) {
          const hitTargets = new Set<THREE.Object3D>();
          for (const obj of this.rangeStage.shootables) {
            obj.getWorldPosition(_vecA);
            if (_vecA.distanceTo(pos) <= radius) {
              hitTargets.add(obj);
            }
          }
          for (const obj of hitTargets) {
            const meta = this.rangeStage.registerHit(obj);
            if (meta) {
              this.targetsHit += 1;
              this.lastHitDistance = Math.round(distToCam * 10) / 10;
              this.lastHitZone = meta.kind;
            }
          }
        }

        // Multiplayer: blast damage with cover raycast check & friendly-fire skip
        for (const [targetId, avatar] of this.remoteAvatars.entries()) {
          if (!avatar.root.visible || this.isTeammate(targetId)) continue;
          _vecA.set(avatar.root.position.x, avatar.root.position.y + 1.0, avatar.root.position.z);
          const dist = pos.distanceTo(_vecA);
          if (dist > radius) continue;

          _rayOrigin.copy(pos).addScaledVector(_up, 0.25);
          _rayDir.copy(_vecA).sub(_rayOrigin);
          const rayDist = _rayDir.length();
          let blocked = false;
          if (rayDist > 0.2) {
            _rayDir.divideScalar(rayDist);
            this.raycaster.set(_rayOrigin, _rayDir);
            this.raycaster.far = rayDist - 0.3;
            const hits = this.raycaster.intersectObjects(visibleShootables, false);
            blocked = hits.length > 0;
          }
          if (blocked) continue;

          const falloff = Math.pow(Math.max(0, 1 - dist / radius), 1.2);
          const damage = Math.max(10, Math.round(TACTICALS.frag.maxDamage * falloff));
          this.mpClient?.sendTacticalHitClaim(targetId, 'frag', damage);
        }
      }
      return;
    }

    if (id === 'smoke') {
      ballisticAudio.playSmokePop(distToCam);
      const duration = TACTICALS.smoke.duration;
      this.smokeClouds.push({
        pos: pos.clone().addScaledVector(_up, 1.35),
        life: duration,
        maxLife: duration,
        radius: TACTICALS.smoke.radius,
      });

      const puffCount = 9;
      for (let i = 0; i < puffCount; i++) {
        let slot = this.smokeSpritePool.pop();
        if (!slot) {
          const oldest = this.smokePuffs.shift();
          if (!oldest) break;
          slot = { sprite: oldest.sprite, mat: oldest.mat };
        }
        const angle = (i / puffCount) * Math.PI * 2 + Math.random() * 0.4;
        const spreadR = i === 0 ? 0 : 0.75 + Math.random() * 2.1;
        const hOff = 0.85 + Math.random() * 1.95;
        slot.sprite.position.set(
          pos.x + Math.cos(angle) * spreadR,
          pos.y + hOff,
          pos.z + Math.sin(angle) * spreadR
        );
        const startScale = 0.85;
        const peakScale = 3.5 + Math.random() * 1.4;
        slot.sprite.scale.setScalar(startScale);
        slot.mat.opacity = 0.25;
        slot.mat.rotation = Math.random() * Math.PI * 2;
        slot.sprite.visible = true;

        this.smokePuffs.push({
          sprite: slot.sprite,
          mat: slot.mat,
          vel: new THREE.Vector3(
            Math.cos(angle) * (0.24 + Math.random() * 0.22),
            0.12 + Math.random() * 0.14,
            Math.sin(angle) * (0.24 + Math.random() * 0.22)
          ),
          age: 0,
          maxAge: duration * (0.9 + Math.random() * 0.14),
          startScale,
          peakScale,
          rotSpeed: (Math.random() - 0.5) * 0.36,
        });
      }
      return;
    }

    // Flashbang ('flash')
    let flashIntensity = 0;
    if (this.viewMode === 'fps' && distToCam < TACTICALS.flash.radius) {
      const visibleShootables = this.roomSnapshot
        ? this.rangeStage.shootables.filter((o) => o.visible)
        : this.rangeStage.shootables;

      _rayOrigin.copy(pos).addScaledVector(_up, 0.2);
      _rayDir.copy(this.camera.position).sub(_rayOrigin);
      const rayDist = _rayDir.length();
      let blocked = false;
      if (rayDist > 0.25) {
        _rayDir.divideScalar(rayDist);
        this.raycaster.set(_rayOrigin, _rayDir);
        this.raycaster.far = rayDist - 0.25;
        const hits = this.raycaster.intersectObjects(visibleShootables, false);
        blocked = hits.length > 0;
      }

      if (!blocked) {
        const camForward = _vecA.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
        const dirToFlash = _vecB.copy(pos).sub(this.camera.position).normalize();
        const dot = camForward.dot(dirToFlash);
        const facingMult = dot > 0.25 ? 1.0 : dot > -0.15 ? 0.55 : 0.26;
        const distMult = THREE.MathUtils.clamp(1 - distToCam / TACTICALS.flash.radius, 0, 1);
        flashIntensity = THREE.MathUtils.clamp(distMult * 1.38 * facingMult, 0, 1);
      } else if (distToCam < 3.4) {
        flashIntensity = 0.16;
      }
    }

    ballisticAudio.playFlashbang(distToCam, flashIntensity);
    if (flashIntensity > 0.04) {
      this.flashOverlayAlpha = Math.max(this.flashOverlayAlpha, flashIntensity);
      this.emitHud(true);
    }

    this.spawnBlastFlash(pos, 0xffffff, 0.22, 2.2, 20);
  }

  private clearTacticalEffects(): void {
    for (const p of this.thrownTacticals) {
      p.mesh.visible = false;
      this.projectileMeshPools[p.id].push(p.mesh);
    }
    this.thrownTacticals.length = 0;

    for (const b of this.blastFlashes) {
      b.mesh.visible = false;
      if (b.light) b.light.intensity = 0;
      this.blastFlashPool.push({ mesh: b.mesh, mat: b.mat });
    }
    this.blastFlashes.length = 0;

    for (const s of this.smokePuffs) {
      s.sprite.visible = false;
      s.mat.opacity = 0;
      this.smokeSpritePool.push({ sprite: s.sprite, mat: s.mat });
    }
    this.smokePuffs.length = 0;
    this.smokeClouds.length = 0;
    this.flashOverlayAlpha = 0;
    this.smokeBlindAlpha = 0;
    this.explosionShake = 0;
  }

  private updateTacticals(dt: number): void {
    const r = 0.07;
    const bounds = this.rangeStage.bounds;

    for (let i = this.thrownTacticals.length - 1; i >= 0; i--) {
      const t = this.thrownTacticals[i];
      t.fuse -= dt;
      if (t.fuse <= 0) {
        const detPos = t.mesh.position.clone();
        t.mesh.visible = false;
        this.projectileMeshPools[t.id].push(t.mesh);
        this.thrownTacticals.splice(i, 1);
        this.detonateTactical(t.id, detPos, t.isLocal);
        continue;
      }

      t.vel.y -= 21.5 * dt;
      const pos = t.mesh.position;
      pos.addScaledVector(t.vel, dt);
      t.mesh.rotation.x += t.angVel.x * dt;
      t.mesh.rotation.y += t.angVel.y * dt;
      t.mesh.rotation.z += t.angVel.z * dt;

      let bouncedNow = false;
      if (pos.x < bounds.minX + r) {
        pos.x = bounds.minX + r;
        t.vel.x = Math.abs(t.vel.x) * 0.45;
        bouncedNow = true;
      } else if (pos.x > bounds.maxX - r) {
        pos.x = bounds.maxX - r;
        t.vel.x = -Math.abs(t.vel.x) * 0.45;
        bouncedNow = true;
      }
      if (pos.z < bounds.minZ + r) {
        pos.z = bounds.minZ + r;
        t.vel.z = Math.abs(t.vel.z) * 0.45;
        bouncedNow = true;
      } else if (pos.z > bounds.maxZ - r) {
        pos.z = bounds.maxZ - r;
        t.vel.z = -Math.abs(t.vel.z) * 0.45;
        bouncedNow = true;
      }

      for (const box of this.rangeStage.colliders) {
        if (
          pos.x > box.minX - r &&
          pos.x < box.maxX + r &&
          pos.y > box.minY - r &&
          pos.y < box.maxY + r &&
          pos.z > box.minZ - r &&
          pos.z < box.maxZ + r
        ) {
          const px1 = pos.x - (box.minX - r);
          const px2 = box.maxX + r - pos.x;
          const py1 = pos.y - (box.minY - r);
          const py2 = box.maxY + r - pos.y;
          const pz1 = pos.z - (box.minZ - r);
          const pz2 = box.maxZ + r - pos.z;
          const minPen = Math.min(px1, px2, py1, py2, pz1, pz2);

          if (minPen === px1) {
            pos.x = box.minX - r;
            t.vel.x = -Math.abs(t.vel.x) * 0.46;
          } else if (minPen === px2) {
            pos.x = box.maxX + r;
            t.vel.x = Math.abs(t.vel.x) * 0.46;
          } else if (minPen === pz1) {
            pos.z = box.minZ - r;
            t.vel.z = -Math.abs(t.vel.z) * 0.46;
          } else if (minPen === pz2) {
            pos.z = box.maxZ + r;
            t.vel.z = Math.abs(t.vel.z) * 0.46;
          } else if (minPen === py2) {
            pos.y = box.maxY + r;
            t.vel.y = Math.abs(t.vel.y) * 0.4;
            t.vel.x *= 0.78;
            t.vel.z *= 0.78;
          } else {
            pos.y = box.minY - r;
            t.vel.y = -Math.abs(t.vel.y) * 0.4;
          }
          bouncedNow = true;
        }
      }

      const supportY = this.getSupportY(pos.x, pos.z, pos.y + 0.25);
      if (pos.y - r <= supportY) {
        pos.y = supportY + r;
        if (t.vel.y < -0.5) {
          t.vel.y = Math.abs(t.vel.y) * 0.42;
          t.vel.x *= 0.74;
          t.vel.z *= 0.74;
          t.angVel.multiplyScalar(0.62);
          bouncedNow = true;
        } else {
          t.vel.y = 0;
          t.vel.x *= Math.max(0, 1 - dt * 5.5);
          t.vel.z *= Math.max(0, 1 - dt * 5.5);
          t.angVel.multiplyScalar(Math.max(0, 1 - dt * 6));
        }
      }

      if (bouncedNow && t.bounceCount < 5) {
        const speed = t.vel.length();
        if (speed > 1.2) {
          t.bounceCount += 1;
          ballisticAudio.playGrenadeBounce(pos.distanceTo(this.camera.position), speed);
        }
      }
    }

    for (let i = this.blastFlashes.length - 1; i >= 0; i--) {
      const b = this.blastFlashes[i];
      b.life -= dt;
      if (b.life <= 0) {
        b.mesh.visible = false;
        if (b.light) b.light.intensity = 0;
        this.blastFlashPool.push({ mesh: b.mesh, mat: b.mat });
        this.blastFlashes.splice(i, 1);
        continue;
      }
      const prog = 1 - b.life / b.maxLife;
      b.mesh.scale.setScalar(THREE.MathUtils.lerp(0.32, b.maxScale, prog));
      b.mat.opacity = Math.max(0, (1 - prog) * 0.92);
      if (b.light) {
        b.light.intensity = (1 - prog) * b.maxLightIntensity;
      }
    }

    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const s = this.smokePuffs[i];
      s.age += dt;
      if (s.age >= s.maxAge) {
        s.sprite.visible = false;
        s.mat.opacity = 0;
        this.smokeSpritePool.push({ sprite: s.sprite, mat: s.mat });
        this.smokePuffs.splice(i, 1);
        continue;
      }
      const expandT = Math.min(1, s.age / 1.35);
      const easeOut = 1 - Math.pow(1 - expandT, 3);
      s.sprite.position.addScaledVector(s.vel, dt * (1 - expandT * 0.72));
      s.mat.rotation += dt * s.rotSpeed;
      s.sprite.scale.setScalar(THREE.MathUtils.lerp(s.startScale, s.peakScale, easeOut));

      const remaining = s.maxAge - s.age;
      if (remaining < 2.2) {
        s.mat.opacity = Math.max(0, (remaining / 2.2) * 0.84);
      } else {
        s.mat.opacity = Math.min(0.84, 0.25 + expandT * 0.62);
      }
    }

    let maxSmokeCover = 0;
    for (let i = this.smokeClouds.length - 1; i >= 0; i--) {
      const c = this.smokeClouds[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.smokeClouds.splice(i, 1);
        continue;
      }
      const dist = this.camera.position.distanceTo(c.pos);
      if (dist < c.radius * 0.82) {
        const lifeFade = Math.min(1, c.life / 2.2);
        const proximity = 1 - dist / (c.radius * 0.82);
        maxSmokeCover = Math.max(maxSmokeCover, proximity * 0.92 * lifeFade);
      }
    }
    this.smokeBlindAlpha = THREE.MathUtils.damp(this.smokeBlindAlpha, maxSmokeCover, 6, dt);

    if (this.flashOverlayAlpha > 0) {
      this.flashOverlayAlpha = Math.max(0, this.flashOverlayAlpha - dt * 0.34);
    }
    if (this.explosionShake > 0) {
      this.explosionShake = Math.max(0, this.explosionShake - dt * 2.4);
    }
  }

  private updateVFX(dt: number): void {
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) {
        this.muzzleFlashGroup.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }

    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        this.shells.splice(i, 1);
        continue;
      }
      s.vel.y -= 9.8 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.rotation.x += s.angVel.x * dt;
      s.mesh.rotation.y += s.angVel.y * dt;
      s.mesh.rotation.z += s.angVel.z * dt;

      if (s.mesh.position.y <= 0.012) {
        s.mesh.position.y = 0.012;
        if (!s.bounced) {
          s.bounced = true;
          ballisticAudio.playShellTink();
        }
        s.vel.y = Math.abs(s.vel.y) * 0.35;
        s.vel.x *= 0.65;
        s.vel.z *= 0.65;
        s.angVel.multiplyScalar(0.5);
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        this.tracers.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        this.sparkPool.push(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= 9.8 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.scale.setScalar(Math.max(0.1, p.life * 3.5));
    }

    this.updateTacticals(dt);
  }

  private emitHud(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastHudEmit < 50) return;
    this.lastHudEmit = now;

    const spec = WEAPONS[this.currentWeaponId];
    const state = this.weaponStates.get(this.currentWeaponId)!;
    const opticSpec = OPTICS[state.loadout.optic];
    const gripSpec = GRIPS[state.loadout.grip];
    const muzzleSpec = MUZZLES[state.loadout.muzzle];
    const reloadDuration = spec.reloadTime * MAGAZINES[state.loadout.mag].reloadTimeMult;
    const reloadProgress =
      this.reloadTimer > 0 ? 1 - this.reloadTimer / reloadDuration : 0;

    const adsSpread =
      spec.adsSpread * opticSpec.spreadMult * gripSpec.spreadMult * muzzleSpec.spreadMult;
    const hipSpread = spec.hipSpread * gripSpec.spreadMult * muzzleSpec.spreadMult;

    const respawnRemaining =
      !this.localAlive && this.respawnAtMs > 0
        ? Math.max(0, (this.respawnAtMs - Date.now()) / 1000)
        : 0;

    if (this.hitmarker && Date.now() - this.hitmarker.time > 220) {
      this.hitmarker = null;
    }

    this.onHudUpdate({
      weaponId: this.currentWeaponId,
      equippedWeapons: [...this.equippedWeapons] as [WeaponId, WeaponId],
      equippedTactical: this.equippedTactical,
      activeSlotIsTactical: this.activeSlotIsTactical,
      tacticalAmmo: this.tacticalAmmo,
      tacticalMax: this.tacticalMax,
      flashAlpha: this.flashOverlayAlpha,
      smokeBlindAlpha: this.smokeBlindAlpha,
      stageId: this.stageId,
      ammo: state.ammo,
      reserve: state.reserve,
      magSize: getEffectiveMagSize(spec, state.loadout.mag),
      fireMode: state.fireMode,
      loadout: { ...state.loadout },
      isReloading: this.reloadTimer > 0,
      reloadProgress,
      isCyclingBolt: this.boltCycleTimer > 0,
      isAiming: this.isAiming,
      adsBlend: this.adsBlend,
      isInspecting: this.isInspecting,
      isPointerLocked: this.pointerLocked || this.freeAimActive,
      viewMode: this.viewMode,
      explodedView: this.explodedView,
      spreadAngle: (this.isAiming ? adsSpread : hipSpread) + this.spreadBoost,
      lastHitDistance: this.lastHitDistance,
      lastHitZone: this.lastHitZone,
      shotsFired: this.shotsFired,
      targetsHit: this.targetsHit,
      hp: this.localHp,
      alive: this.localAlive,
      respawnRemaining,
      killedBy: this.killedBy,
      hitmarker: this.hitmarker ? { ...this.hitmarker } : null,
      room: this.roomSnapshot,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const isWalking = this.updateMovement(dt);
    this.updateWeapon(dt, isWalking);
    if (this.viewMode === 'fps') {
      this.rangeStage.update(dt);
      for (const avatar of this.remoteAvatars.values()) {
        avatar.update(dt);
      }
    }
    this.updateVFX(dt);

    if (this.mpClient) {
      const now = performance.now();
      if (now - this.lastPoseEmit >= 40) {
        this.lastPoseEmit = now;
        const st = this.weaponStates.get(this.currentWeaponId)!;
        _camEuler.setFromQuaternion(
          this.viewMode === 'fps' ? this.camera.quaternion : this.savedFpsCamQuat,
          'YXZ'
        );
        const posX =
          this.viewMode === 'fps' ? this.camera.position.x : this.savedFpsCamPos.x;
        const posY =
          this.viewMode === 'fps' ? this.playerGroundY : Math.max(0, this.savedFpsCamPos.y - EYE_HEIGHT);
        const posZ =
          this.viewMode === 'fps' ? this.camera.position.z : this.savedFpsCamPos.z;
        this.mpClient.sendPose({
          x: posX,
          y: posY,
          z: posZ,
          yaw: _camEuler.y,
          pitch: _camEuler.x,
          weaponId: this.currentWeaponId,
          suppressed: MUZZLES[st.loadout.muzzle].suppressed,
          sliding: this.slideTimer > 0,
          inArmory: this.viewMode === 'armory',
        });
      }
    }

    if (
      this.reloadTimer > 0 ||
      this.boltCycleTimer > 0 ||
      this.spreadBoost > 0.001 ||
      (this.adsBlend > 0.01 && this.adsBlend < 0.99) ||
      !this.localAlive ||
      this.hitmarker !== null ||
      this.flashOverlayAlpha > 0.002 ||
      this.smokeBlindAlpha > 0.002
    ) {
      this.emitHud(false);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.unbindEvents();
    this.controls.dispose();
    this.clearRemoteAvatars();
    this.clearTacticalEffects();
    this.tacticalKit.dispose();
    for (const st of Object.values(this.stages)) {
      st.dispose();
    }
    this.gunMats.dispose();
    this.shellGeo.dispose();
    this.shellMat.dispose();
    this.shotgunShellMat.dispose();
    this.decalGeo.dispose();
    this.decalMat.dispose();
    this.tracerGeo.dispose();
    this.tracerMat.dispose();
    this.sparkGeo.dispose();
    this.sparkMat.dispose();
    this.blastSphereGeo.dispose();
    this.smokeSpriteTex.dispose();
    for (const b of this.blastFlashPool) b.mat.dispose();
    for (const s of this.smokeSpritePool) s.mat.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
