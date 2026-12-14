import type * as THREE from 'three';

export type WeaponId =
  | 'm4'
  | 'ak74'
  | 'm11a1'
  | 'kar98k'
  | 'glock17'
  | 'm870'
  | 'stg44'
  | 'uzi'
  | 'tommy'
  | 'm9'
  | 'p90';

export type FireMode = 'auto' | 'semi' | 'bolt' | 'pump';

export type SkinId = 'standard' | 'tactical_od' | 'desert_fde' | 'frostbite' | 'carbon' | 'voltage';
export type OpticId = 'none' | 'reddot' | 'acog' | 'sniper';
export type StockId = 'standard' | 'lightweight' | 'heavy';
export type GripId = 'none' | 'vertical' | 'angled';
export type MagId = 'standard' | 'extended' | 'drum';
export type MuzzleId = 'standard' | 'compensator' | 'suppressor';
export type TacticalId = 'frag' | 'smoke' | 'flash';

export type AttachmentSlot = 'skin' | 'optic' | 'stock' | 'grip' | 'mag' | 'muzzle';

export interface TacticalSpec {
  id: TacticalId;
  name: string;
  shortName: string;
  englishName: string;
  fuseTime: number;
  maxCount: number;
  radius: number;
  maxDamage: number;
  duration: number;
  description: string;
}

export interface WeaponLoadout {
  skin: SkinId;
  optic: OpticId;
  stock: StockId;
  grip: GripId;
  mag: MagId;
  muzzle: MuzzleId;
}

export interface SkinSpec {
  id: SkinId;
  name: string;
  englishName: string;
  swatchCss: string;
  description: string;
}

export interface OpticSpec {
  id: OpticId;
  name: string;
  zoomLabel: string;
  adsFov: number;
  spreadMult: number;
  sightOffsetY: number;
  adsZOffset: number;
  description: string;
}

export interface StockSpec {
  id: StockId;
  name: string;
  recoilMult: number;
  adsSpeedMult: number;
  moveSpeedMult: number;
  description: string;
}

export interface GripSpec {
  id: GripId;
  name: string;
  recoilMult: number;
  spreadMult: number;
  adsSpeedMult: number;
  description: string;
}

export interface MagOptionSpec {
  id: MagId;
  name: string;
  reloadTimeMult: number;
  description: string;
}

export interface MuzzleSpec {
  id: MuzzleId;
  name: string;
  recoilMult: number;
  spreadMult: number;
  suppressed: boolean;
  flashScale: number;
  lengthOffsetZ: number;
  description: string;
}

export interface WeaponSpec {
  id: WeaponId;
  slot: number;
  name: string;
  japaneseName: string;
  category: string;
  caliber: string;
  country: string;
  rpm: number;
  magSize: number;
  extendedMagSize: number;
  drumMagSize: number;
  reserveMax: number;
  reloadTime: number;
  boltCycleTime: number;
  defaultFireMode: FireMode;
  availableFireModes: FireMode[];
  muzzleVelocity: number;
  hipPos: [number, number, number];
  adsPos: [number, number, number];
  adsFov: number;
  opticRailY: number;
  opticRailZ: number;
  recoilKickZ: number;
  recoilPitch: number;
  recoilYaw: number;
  cameraRecoilPitch: number;
  cameraRecoilYaw: number;
  hipSpread: number;
  adsSpread: number;
  pellets?: number;
  pumpAction?: boolean;
  shellType: '556' | '545' | '380' | '792' | '9mm' | '12ga' | '792k' | '45acp' | '57';
  description: string;
}

export interface ArticulatedWeapon {
  root: THREE.Group;
  bolt: THREE.Object3D;
  boltRestPos: THREE.Vector3;
  boltTravelZ: number;
  boltHandle?: THREE.Object3D;
  trigger: THREE.Object3D;
  magazine: THREE.Object3D;
  magRestPos: THREE.Vector3;
  magDropOffset: THREE.Vector3;
  magMeshes?: {
    standard: THREE.Object3D;
    extended: THREE.Object3D;
    drum: THREE.Object3D;
  };
  opticMount: THREE.Group;
  opticRestPos: THREE.Vector3;
  opticRailBridge?: THREE.Object3D;
  carryHandle?: THREE.Object3D;
  gripMount: THREE.Group;
  gripRestPos: THREE.Vector3;
  stockMount: THREE.Group;
  stockRestPos: THREE.Vector3;
  stockStandardMesh?: THREE.Object3D;
  muzzleMount: THREE.Group;
  muzzleRestPos: THREE.Vector3;
  muzzleStandardMesh?: THREE.Object3D;
  dustCover?: THREE.Object3D;
  chargingHandle?: THREE.Object3D;
  pumpForend?: THREE.Object3D;
  pumpRestZ?: number;
  muzzlePoint: THREE.Object3D;
  ejectionPoint: THREE.Object3D;
  chamberRound?: THREE.Object3D;
  lockSlideOnEmpty?: boolean;
}

export type StageId =
  | 'factory'
  | 'urban'
  | 'flat'
  | 'abandoned_factory'
  | 'ruined_city'
  | 'military_base';

export type GameMode = 'ffa' | 'team';
export type TeamId = 'red' | 'blue';

export interface PublicRoomListing {
  roomCode: string;
  roomName: string;
  hostName: string;
  stageId: StageId;
  gameMode: GameMode;
  playerCount: number;
  maxPlayers: number;
  scoreLimit: number;
  updatedAt: number;
}

export interface SpawnPoint {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface PlayerMatchState {
  id: string;
  name: string;
  color: string;
  team: TeamId | null;
  isHost: boolean;
  kills: number;
  deaths: number;
  hp: number;
  alive: boolean;
  inArmory: boolean;
  weaponId: WeaponId;
  suppressed: boolean;
  sliding: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

export interface KillFeedEntry {
  id: string;
  killerId: string;
  killerName: string;
  victimId: string;
  victimName: string;
  weaponId: WeaponId;
  tacticalId?: TacticalId;
  headshot: boolean;
  timestamp: number;
}

export interface RoomSnapshot {
  roomCode: string;
  roomName: string;
  gameMode: GameMode;
  teamScores: { red: number; blue: number };
  winnerTeam: TeamId | null;
  isHost: boolean;
  localPlayerId: string;
  stageId: StageId;
  maxPlayers: number;
  scoreLimit: number;
  players: PlayerMatchState[];
  killFeed: KillFeedEntry[];
  winnerId: string | null;
  winnerName: string | null;
  transport: 'webrtc' | 'local';
}

export interface HitmarkerSnapshot {
  headshot: boolean;
  kill: boolean;
  time: number;
}

export interface HudSnapshot {
  weaponId: WeaponId;
  equippedWeapons: [WeaponId, WeaponId];
  equippedTactical: TacticalId;
  activeSlotIsTactical: boolean;
  tacticalAmmo: number;
  tacticalMax: number;
  flashAlpha: number;
  smokeBlindAlpha: number;
  stageId: StageId;
  ammo: number;
  reserve: number;
  magSize: number;
  fireMode: FireMode;
  loadout: WeaponLoadout;
  isReloading: boolean;
  reloadProgress: number;
  isCyclingBolt: boolean;
  isAiming: boolean;
  adsBlend: number;
  isInspecting: boolean;
  isPointerLocked: boolean;
  viewMode: 'fps' | 'armory';
  explodedView: boolean;
  spreadAngle: number;
  lastHitDistance: number | null;
  lastHitZone: 'bullseye' | 'plate' | 'target' | null;
  shotsFired: number;
  targetsHit: number;
  hp: number;
  alive: boolean;
  respawnRemaining: number;
  killedBy: string | null;
  hitmarker: HitmarkerSnapshot | null;
  room: RoomSnapshot | null;
}

