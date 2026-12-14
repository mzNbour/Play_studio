import Peer, { type DataConnection } from 'peerjs';
import type {
  GameMode,
  KillFeedEntry,
  PlayerMatchState,
  PublicRoomListing,
  RoomSnapshot,
  SpawnPoint,
  StageId,
  TacticalId,
  TeamId,
  WeaponId,
} from './types';
import { STAGE_SPAWNS, WEAPON_DAMAGE, WEAPONS } from './weaponsData';

const PEER_PREFIX = 'fps-arena-v1-';
const LOBBY_CHANNEL_NAME = 'tactical-range-3d-mzn-lobby';
const LOBBY_STORAGE_KEY = 'tactical_range_rooms_v1';
const LOBBY_HUB_PEER_ID = 'tactical-range-3d-mzn-hub-0';
const ROOM_TTL_MS = 10000;

const PLAYER_COLORS = ['#38bdf8', '#fb7185', '#facc15', '#4ade80', '#c084fc', '#fb923c'];
const TEAM_COLORS: Record<TeamId, string> = {
  red: '#ef4444',
  blue: '#3b82f6',
};
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

type DirectoryMessage =
  | { type: 'announce_room'; room: PublicRoomListing }
  | { type: 'remove_room'; roomCode: string }
  | { type: 'rooms_sync'; rooms: PublicRoomListing[] };

function createSharedPeer(peerId?: string): Peer {
  const opts = {
    debug: 0,
    config: {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
      ],
    },
  };
  return peerId ? new Peer(peerId, opts) : new Peer(opts);
}

class RoomDirectoryService {
  private rooms = new Map<string, PublicRoomListing>();
  private listeners = new Set<(rooms: PublicRoomListing[]) => void>();
  private bc: BroadcastChannel | null = null;

  private hostedRoom: PublicRoomListing | null = null;
  private hostHeartbeatTimer: number | null = null;

  private peer: Peer | null = null;
  private isHub = false;
  private hubConn: DataConnection | null = null;
  private hubGuestConns = new Set<DataConnection>();
  private reconnectTimer: number | null = null;
  private pruneTimer: number | null = null;
  private connectingHub = false;

  public subscribe(listener: (rooms: PublicRoomListing[]) => void): () => void {
    this.listeners.add(listener);
    this.loadFromLocalStorage();
    this.ensureStarted();
    listener(this.getSortedRooms());

    return () => {
      this.listeners.delete(listener);
      this.stopIfIdle();
    };
  }

  public publishHostRoom(listing: PublicRoomListing): void {
    this.hostedRoom = { ...listing, updatedAt: Date.now() };
    this.ensureStarted();
    this.upsertRoom(this.hostedRoom);
    this.broadcastLocal({ type: 'announce_room', room: this.hostedRoom });
    this.sendToHub({ type: 'announce_room', room: this.hostedRoom });

    if (this.hostHeartbeatTimer === null) {
      this.hostHeartbeatTimer = window.setInterval(() => {
        if (!this.hostedRoom) return;
        this.hostedRoom = { ...this.hostedRoom, updatedAt: Date.now() };
        this.upsertRoom(this.hostedRoom);
        this.broadcastLocal({ type: 'announce_room', room: this.hostedRoom });
        this.sendToHub({ type: 'announce_room', room: this.hostedRoom });
      }, 2500);
    }
  }

  public unpublishHostRoom(roomCode: string): void {
    if (this.hostedRoom?.roomCode === roomCode) {
      this.hostedRoom = null;
    }
    if (this.hostHeartbeatTimer !== null) {
      clearInterval(this.hostHeartbeatTimer);
      this.hostHeartbeatTimer = null;
    }
    this.removeRoom(roomCode);
    this.broadcastLocal({ type: 'remove_room', roomCode });
    this.sendToHub({ type: 'remove_room', roomCode });
    this.stopIfIdle();
  }

  public reportStaleRoom(roomCode: string): void {
    this.removeRoom(roomCode);
    this.broadcastLocal({ type: 'remove_room', roomCode });
    this.sendToHub({ type: 'remove_room', roomCode });
  }

  public refreshNow(): void {
    this.loadFromLocalStorage();
    this.pruneExpired();
    if (this.hubConn?.open && this.hostedRoom) {
      this.hubConn.send({ type: 'announce_room', room: this.hostedRoom } satisfies DirectoryMessage);
    }
    if (!this.isHub && (!this.hubConn || !this.hubConn.open)) {
      this.scheduleConnect(50);
    }
    this.notifyListeners();
  }

  private getSortedRooms(): PublicRoomListing[] {
    const now = Date.now();
    return Array.from(this.rooms.values())
      .filter((r) => now - r.updatedAt <= ROOM_TTL_MS)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  private notifyListeners(): void {
    const list = this.getSortedRooms();
    for (const cb of this.listeners) {
      cb(list);
    }
  }

  private loadFromLocalStorage(): void {
    try {
      const raw = localStorage.getItem(LOBBY_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, PublicRoomListing>;
      const now = Date.now();
      for (const [code, r] of Object.entries(parsed)) {
        if (r && now - r.updatedAt <= ROOM_TTL_MS) {
          const existing = this.rooms.get(code);
          if (!existing || r.updatedAt >= existing.updatedAt) {
            this.rooms.set(code, r);
          }
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  private saveToLocalStorage(): void {
    try {
      const obj: Record<string, PublicRoomListing> = {};
      const now = Date.now();
      for (const [code, r] of this.rooms.entries()) {
        if (now - r.updatedAt <= ROOM_TTL_MS) {
          obj[code] = r;
        }
      }
      localStorage.setItem(LOBBY_STORAGE_KEY, JSON.stringify(obj));
    } catch {
      // ignore storage errors
    }
  }

  private upsertRoom(room: PublicRoomListing): void {
    const prev = this.rooms.get(room.roomCode);
    if (!prev || room.updatedAt >= prev.updatedAt) {
      this.rooms.set(room.roomCode, room);
      this.saveToLocalStorage();
      this.notifyListeners();
    }
  }

  private removeRoom(roomCode: string): void {
    if (this.rooms.delete(roomCode)) {
      this.saveToLocalStorage();
      this.notifyListeners();
    }
  }

  private pruneExpired(): boolean {
    const now = Date.now();
    let changed = false;
    for (const [code, r] of this.rooms.entries()) {
      if (this.hostedRoom?.roomCode === code) continue;
      if (now - r.updatedAt > ROOM_TTL_MS) {
        this.rooms.delete(code);
        changed = true;
      }
    }
    if (changed) {
      this.saveToLocalStorage();
      this.notifyListeners();
    }
    return changed;
  }

  private broadcastLocal(msg: DirectoryMessage): void {
    if (this.bc) {
      try {
        this.bc.postMessage(msg);
      } catch {
        // ignore closed channel
      }
    }
  }

  private sendToHub(msg: DirectoryMessage): void {
    if (this.isHub) {
      if (msg.type === 'announce_room') {
        this.upsertRoom(msg.room);
      } else if (msg.type === 'remove_room') {
        this.removeRoom(msg.roomCode);
      }
      this.broadcastHubSync();
      return;
    }
    if (this.hubConn && this.hubConn.open) {
      this.hubConn.send(msg);
    }
  }

  private broadcastHubSync(): void {
    if (!this.isHub) return;
    const msg: DirectoryMessage = { type: 'rooms_sync', rooms: this.getSortedRooms() };
    for (const c of this.hubGuestConns) {
      if (c.open) {
        c.send(msg);
      }
    }
  }

  private ensureStarted(): void {
    if (!this.bc && typeof BroadcastChannel !== 'undefined') {
      this.bc = new BroadcastChannel(LOBBY_CHANNEL_NAME);
      this.bc.onmessage = (ev: MessageEvent) => {
        const msg = ev.data as DirectoryMessage;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'announce_room') {
          this.upsertRoom(msg.room);
          if (this.isHub) this.broadcastHubSync();
        } else if (msg.type === 'remove_room') {
          this.removeRoom(msg.roomCode);
          if (this.isHub) this.broadcastHubSync();
        } else if (msg.type === 'rooms_sync') {
          for (const r of msg.rooms) this.upsertRoom(r);
        }
      };
    }

    if (this.pruneTimer === null) {
      this.pruneTimer = window.setInterval(() => {
        const changed = this.pruneExpired();
        if (changed && this.isHub) {
          this.broadcastHubSync();
        }
      }, 3000);
    }

    if (!this.peer && !this.connectingHub) {
      this.connectToHub();
    }
  }

  private stopIfIdle(): void {
    if (this.listeners.size > 0 || this.hostedRoom !== null) return;

    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pruneTimer !== null) {
      clearInterval(this.pruneTimer);
      this.pruneTimer = null;
    }
    if (this.bc) {
      this.bc.close();
      this.bc = null;
    }
    this.teardownPeer();
  }

  private teardownPeer(): void {
    this.connectingHub = false;
    this.isHub = false;
    if (this.hubConn) {
      this.hubConn.close();
      this.hubConn = null;
    }
    for (const c of this.hubGuestConns) {
      c.close();
    }
    this.hubGuestConns.clear();
    if (this.peer) {
      this.peer.destroy();
      this.peer = null;
    }
  }

  private scheduleConnect(delayMs: number): void {
    if (this.listeners.size === 0 && this.hostedRoom === null) return;
    if (this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connectToHub();
    }, delayMs);
  }

  private connectToHub(): void {
    if (this.listeners.size === 0 && this.hostedRoom === null) return;
    if (this.connectingHub || this.isHub || this.hubConn?.open) return;

    this.teardownPeer();
    this.connectingHub = true;

    const peer = createSharedPeer();
    this.peer = peer;

    let settled = false;
    const timeout = window.setTimeout(() => {
      if (!settled && !this.hubConn?.open && !this.isHub) {
        settled = true;
        this.connectingHub = false;
        this.scheduleConnect(2500);
      }
    }, 5500);

    peer.on('open', () => {
      if (this.peer !== peer) return;
      const conn = peer.connect(LOBBY_HUB_PEER_ID, { reliable: true });
      this.hubConn = conn;

      conn.on('open', () => {
        if (this.peer !== peer) return;
        settled = true;
        clearTimeout(timeout);
        this.connectingHub = false;
        if (this.hostedRoom) {
          this.hostedRoom = { ...this.hostedRoom, updatedAt: Date.now() };
          conn.send({ type: 'announce_room', room: this.hostedRoom } satisfies DirectoryMessage);
        }
      });

      conn.on('data', (raw) => {
        const msg = raw as DirectoryMessage;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'rooms_sync') {
          const incomingCodes = new Set(msg.rooms.map((r) => r.roomCode));
          for (const existingCode of Array.from(this.rooms.keys())) {
            if (this.hostedRoom?.roomCode !== existingCode && !incomingCodes.has(existingCode)) {
              this.rooms.delete(existingCode);
            }
          }
          for (const r of msg.rooms) {
            this.upsertRoom(r);
          }
          this.saveToLocalStorage();
          this.notifyListeners();
        }
      });

      conn.on('close', () => {
        if (this.peer !== peer) return;
        this.hubConn = null;
        this.connectingHub = false;
        this.scheduleConnect(300 + Math.random() * 650);
      });

      conn.on('error', () => {
        if (this.peer !== peer) return;
        this.hubConn = null;
        this.connectingHub = false;
        this.scheduleConnect(450 + Math.random() * 650);
      });
    });

    peer.on('error', (err) => {
      if (this.peer !== peer) return;
      clearTimeout(timeout);
      this.connectingHub = false;
      if (err.type === 'peer-unavailable') {
        // No hub currently online: claim the well-known Hub Peer ID
        this.becomeHub();
      } else {
        this.scheduleConnect(2200);
      }
    });
  }

  private becomeHub(): void {
    if (this.listeners.size === 0 && this.hostedRoom === null) return;
    this.teardownPeer();
    this.connectingHub = true;

    const hubPeer = createSharedPeer(LOBBY_HUB_PEER_ID);
    this.peer = hubPeer;

    hubPeer.on('open', () => {
      if (this.peer !== hubPeer) return;
      this.connectingHub = false;
      this.isHub = true;
      if (this.hostedRoom) {
        this.upsertRoom({ ...this.hostedRoom, updatedAt: Date.now() });
      }
      this.broadcastHubSync();
    });

    hubPeer.on('connection', (conn) => {
      if (this.peer !== hubPeer) return;
      this.hubGuestConns.add(conn);

      conn.on('open', () => {
        conn.send({ type: 'rooms_sync', rooms: this.getSortedRooms() } satisfies DirectoryMessage);
      });

      conn.on('data', (raw) => {
        const msg = raw as DirectoryMessage;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'announce_room') {
          this.upsertRoom({ ...msg.room, updatedAt: Date.now() });
          this.broadcastHubSync();
        } else if (msg.type === 'remove_room') {
          this.removeRoom(msg.roomCode);
          this.broadcastHubSync();
        }
      });

      const drop = () => {
        this.hubGuestConns.delete(conn);
      };
      conn.on('close', drop);
      conn.on('error', drop);
    });

    hubPeer.on('error', (err) => {
      if (this.peer !== hubPeer) return;
      this.connectingHub = false;
      this.isHub = false;
      if (err.type === 'unavailable-id') {
        // Another peer claimed Hub right before us; connect as a client
        this.scheduleConnect(220 + Math.random() * 250);
      } else {
        this.scheduleConnect(1800);
      }
    });
  }
}

export const roomDirectory = new RoomDirectoryService();

export interface LocalPoseUpdate {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  weaponId: WeaponId;
  suppressed: boolean;
  sliding: boolean;
  inArmory: boolean;
}

export interface RemoteShotEvent {
  shooterId: string;
  weaponId: WeaponId;
  suppressed: boolean;
  hitPoint: [number, number, number];
}

export interface HitFeedbackEvent {
  targetId: string;
  headshot: boolean;
  kill: boolean;
}

export interface RemoteTacticalEvent {
  throwerId: string;
  tacticalId: TacticalId;
  origin: [number, number, number];
  velocity: [number, number, number];
}

type WireMessage =
  | { type: 'join_req'; playerId: string; name: string }
  | {
      type: 'join_ack';
      ok: boolean;
      error?: string;
      assignedSpawn?: SpawnPoint;
      snapshot?: RoomSnapshot;
    }
  | { type: 'pose'; playerId: string; pose: LocalPoseUpdate }
  | { type: 'switch_team'; playerId: string }
  | {
      type: 'shot';
      playerId: string;
      weaponId: WeaponId;
      suppressed: boolean;
      hitPoint: [number, number, number];
    }
  | {
      type: 'throw_tactical';
      playerId: string;
      tacticalId: TacticalId;
      origin: [number, number, number];
      velocity: [number, number, number];
    }
  | {
      type: 'hit_claim';
      attackerId: string;
      targetId: string;
      weaponId: WeaponId;
      headshot: boolean;
      bodyHits?: number;
      headHits?: number;
    }
  | {
      type: 'tactical_hit_claim';
      attackerId: string;
      targetId: string;
      tacticalId: TacticalId;
      damage: number;
    }
  | { type: 'hit_feedback'; attackerId: string; targetId: string; headshot: boolean; kill: boolean }
  | { type: 'damage_taken'; targetId: string; attackerName: string; hp: number }
  | { type: 'respawn'; playerId: string; spawn: SpawnPoint }
  | { type: 'rematch'; spawns: Record<string, SpawnPoint> }
  | { type: 'snapshot'; snapshot: RoomSnapshot }
  | { type: 'leave'; playerId: string };

interface HostInternalPlayer extends PlayerMatchState {
  respawnAt: number | null;
}

export interface MultiplayerCallbacks {
  onSnapshot: (snapshot: RoomSnapshot) => void;
  onSpawn: (spawn: SpawnPoint) => void;
  onRemoteShot: (ev: RemoteShotEvent) => void;
  onRemoteTactical?: (ev: RemoteTacticalEvent) => void;
  onHitFeedback: (ev: HitFeedbackEvent) => void;
  onDamageTaken: (hp: number, attackerName: string) => void;
  onKilled: (killerName: string, respawnAtMs: number) => void;
  onError: (msg: string) => void;
}

export class MultiplayerClient {
  public readonly localPlayerId: string;
  public readonly username: string;
  public readonly roomCode: string;
  public readonly roomName: string;
  public readonly gameMode: GameMode;
  public readonly isHost: boolean;

  private callbacks: MultiplayerCallbacks;
  private peer: Peer | null = null;
  private bc: BroadcastChannel | null = null;
  private hostConnections = new Map<string, DataConnection>(); // playerId -> conn (Host side)
  private connToPlayerId = new Map<DataConnection, string>();
  private guestConn: DataConnection | null = null; // Guest side
  private transport: 'webrtc' | 'local' = 'webrtc';
  private guestConnected = false;

  // Host authoritative state
  private stageId: StageId = 'factory';
  private maxPlayers = 4;
  private scoreLimit = 15;
  private teamScores: { red: number; blue: number } = { red: 0, blue: 0 };
  private winnerTeam: TeamId | null = null;
  private hostPlayers = new Map<string, HostInternalPlayer>();
  private killFeed: KillFeedEntry[] = [];
  private winnerId: string | null = null;
  private winnerName: string | null = null;
  private tickHandle: number | null = null;

  // Shared latest snapshot
  private latestSnapshot: RoomSnapshot | null = null;
  private disposed = false;

  private constructor(
    username: string,
    roomCode: string,
    roomName: string,
    gameMode: GameMode,
    isHost: boolean,
    callbacks: MultiplayerCallbacks
  ) {
    this.localPlayerId =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID().slice(0, 8)
        : Math.random().toString(36).slice(2, 10);
    this.username = username.trim().slice(0, 16) || 'Player';
    this.roomCode = normalizeRoomCode(roomCode);
    this.roomName = roomName.trim().slice(0, 24) || `${this.username}のルーム`;
    this.gameMode = gameMode;
    this.isHost = isHost;
    this.callbacks = callbacks;
  }

  public static async createRoom(params: {
    username: string;
    roomName?: string;
    gameMode?: GameMode;
    stageId: StageId;
    maxPlayers: number;
    scoreLimit: number;
    callbacks: MultiplayerCallbacks;
  }): Promise<MultiplayerClient> {
    const code = generateRoomCode();
    const safeName =
      params.roomName?.trim().slice(0, 24) || `${params.username.trim() || 'Player'}のルーム`;
    const mode: GameMode = params.gameMode ?? 'ffa';
    const client = new MultiplayerClient(params.username, code, safeName, mode, true, params.callbacks);
    client.stageId = params.stageId;
    client.maxPlayers = Math.max(2, Math.min(6, params.maxPlayers));
    client.scoreLimit = params.scoreLimit;

    await client.initHost();
    return client;
  }

  public static async joinRoom(params: {
    username: string;
    roomCode: string;
    callbacks: MultiplayerCallbacks;
  }): Promise<MultiplayerClient> {
    const code = normalizeRoomCode(params.roomCode);
    if (code.length < 4) {
      throw new Error('ルームコードが短すぎます。');
    }
    const client = new MultiplayerClient(params.username, code, code, 'ffa', false, params.callbacks);
    await client.initGuest();
    return client;
  }

  public getSnapshot(): RoomSnapshot | null {
    return this.latestSnapshot;
  }

  private pickBalancedTeam(): TeamId {
    let red = 0;
    let blue = 0;
    for (const p of this.hostPlayers.values()) {
      if (p.team === 'red') red += 1;
      else if (p.team === 'blue') blue += 1;
    }
    return red > blue ? 'blue' : red < blue ? 'red' : 'blue';
  }

  private pickSpawnForPlayer(excludeId?: string, teamOverride?: TeamId | null): SpawnPoint {
    const spawns = STAGE_SPAWNS[this.stageId];
    const targetTeam =
      teamOverride !== undefined ? teamOverride : excludeId ? this.hostPlayers.get(excludeId)?.team : null;
    const others = Array.from(this.hostPlayers.values()).filter((p) => {
      if (p.id === excludeId || !p.alive || p.inArmory) return false;
      if (this.gameMode === 'team' && targetTeam && p.team === targetTeam) return false;
      return true;
    });
    if (others.length === 0) {
      if (this.gameMode === 'team' && targetTeam) {
        return targetTeam === 'red' ? spawns[0] : spawns[spawns.length - 1];
      }
      return spawns[Math.floor(Math.random() * spawns.length)];
    }

    let best = spawns[0];
    let bestMinDist = -1;
    for (const sp of spawns) {
      let minDist = Infinity;
      for (const op of others) {
        const d = Math.hypot(sp.x - op.x, sp.z - op.z);
        if (d < minDist) minDist = d;
      }
      if (minDist > bestMinDist) {
        bestMinDist = minDist;
        best = sp;
      }
    }
    return best;
  }

  private publishListing(): void {
    if (!this.isHost || this.disposed) return;
    roomDirectory.publishHostRoom({
      roomCode: this.roomCode,
      roomName: this.roomName,
      hostName: this.username,
      stageId: this.stageId,
      gameMode: this.gameMode,
      playerCount: this.hostPlayers.size,
      maxPlayers: this.maxPlayers,
      scoreLimit: this.scoreLimit,
      updatedAt: Date.now(),
    });
  }

  private async initHost(): Promise<void> {
    const firstSpawn = STAGE_SPAWNS[this.stageId][0];
    const hostTeam: TeamId | null = this.gameMode === 'team' ? 'red' : null;
    const hostPlayer: HostInternalPlayer = {
      id: this.localPlayerId,
      name: this.username,
      color: hostTeam ? TEAM_COLORS[hostTeam] : PLAYER_COLORS[0],
      team: hostTeam,
      isHost: true,
      kills: 0,
      deaths: 0,
      hp: 100,
      alive: true,
      inArmory: true,
      weaponId: 'm4',
      suppressed: false,
      sliding: false,
      x: firstSpawn.x,
      y: firstSpawn.y,
      z: firstSpawn.z,
      yaw: firstSpawn.yaw,
      pitch: 0,
      respawnAt: null,
    };
    this.hostPlayers.set(this.localPlayerId, hostPlayer);

    // Same-origin BroadcastChannel (works instantly across browser tabs & offline)
    if (typeof BroadcastChannel !== 'undefined') {
      this.bc = new BroadcastChannel(PEER_PREFIX + this.roomCode);
      this.bc.onmessage = (ev: MessageEvent) => {
        const packet = ev.data as { target?: string; fromId?: string; msg?: WireMessage };
        if (!packet || packet.fromId === this.localPlayerId || !packet.msg) return;
        if (packet.target && packet.target !== 'host' && packet.target !== this.localPlayerId) {
          return;
        }
        this.handleHostMessage(packet.msg, 'local');
      };
    }

    // PeerJS WebRTC Host
    await new Promise<void>((resolve) => {
      let settled = false;
      const peer = createSharedPeer(PEER_PREFIX + this.roomCode);
      this.peer = peer;

      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          this.transport = 'local';
          resolve();
        }
      }, 4500);

      peer.on('open', () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          this.transport = 'webrtc';
          resolve();
        }
      });

      peer.on('connection', (conn) => {
        this.setupHostPeerConn(conn);
      });

      peer.on('error', () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          this.transport = 'local';
          resolve();
        }
      });
    });

    this.callbacks.onSpawn(firstSpawn);
    this.broadcastSnapshot();
    this.publishListing();

    this.tickHandle = window.setInterval(() => {
      if (this.disposed) return;
      const now = Date.now();
      let changed = false;

      const beforeLen = this.killFeed.length;
      this.killFeed = this.killFeed.filter((k) => now - k.timestamp < 12000);
      if (this.killFeed.length !== beforeLen) changed = true;

      for (const p of this.hostPlayers.values()) {
        if (!p.alive && p.respawnAt !== null && now >= p.respawnAt && this.winnerId === null) {
          p.alive = true;
          p.hp = 100;
          p.respawnAt = null;
          const sp = this.pickSpawnForPlayer(p.id, p.team);
          p.x = sp.x;
          p.y = sp.y;
          p.z = sp.z;
          p.yaw = sp.yaw;
          changed = true;
          this.sendToPlayer(p.id, { type: 'respawn', playerId: p.id, spawn: sp });
        }
      }

      if (changed || this.hostPlayers.size > 1) {
        this.broadcastSnapshot();
      }
    }, 45);
  }

  private setupHostPeerConn(conn: DataConnection): void {
    conn.on('data', (raw) => {
      const msg = raw as WireMessage;
      if (!msg || typeof msg !== 'object') return;
      this.handleHostMessage(msg, 'webrtc', conn);
    });

    const cleanup = () => {
      const pid = this.connToPlayerId.get(conn);
      this.connToPlayerId.delete(conn);
      if (pid) {
        this.hostConnections.delete(pid);
        this.hostPlayers.delete(pid);
        this.broadcastSnapshot();
        this.publishListing();
      }
    };
    conn.on('close', cleanup);
    conn.on('error', cleanup);
  }

  private sendToPlayer(playerId: string, msg: WireMessage): void {
    if (playerId === this.localPlayerId) {
      this.handleLocalMessage(msg);
      return;
    }
    const conn = this.hostConnections.get(playerId);
    if (conn && conn.open) {
      conn.send(msg);
    }
    if (this.bc) {
      this.bc.postMessage({ target: playerId, fromId: this.localPlayerId, msg });
    }
  }

  private broadcastMessage(msg: WireMessage, exceptPlayerId?: string): void {
    for (const [pid, conn] of this.hostConnections.entries()) {
      if (pid !== exceptPlayerId && conn.open) {
        conn.send(msg);
      }
    }
    if (this.bc) {
      this.bc.postMessage({ target: 'all', fromId: this.localPlayerId, msg });
    }
  }

  private buildHostSnapshot(): RoomSnapshot {
    const players: PlayerMatchState[] = Array.from(this.hostPlayers.values()).map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      team: p.team,
      isHost: p.isHost,
      kills: p.kills,
      deaths: p.deaths,
      hp: p.hp,
      alive: p.alive,
      inArmory: p.inArmory,
      weaponId: p.weaponId,
      suppressed: p.suppressed,
      sliding: p.sliding,
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.yaw,
      pitch: p.pitch,
    }));
    return {
      roomCode: this.roomCode,
      roomName: this.roomName,
      gameMode: this.gameMode,
      teamScores: { ...this.teamScores },
      winnerTeam: this.winnerTeam,
      isHost: true,
      localPlayerId: this.localPlayerId,
      stageId: this.stageId,
      maxPlayers: this.maxPlayers,
      scoreLimit: this.scoreLimit,
      players,
      killFeed: [...this.killFeed],
      winnerId: this.winnerId,
      winnerName: this.winnerName,
      transport: this.transport,
    };
  }

  private broadcastSnapshot(): void {
    const snapshot = this.buildHostSnapshot();
    this.latestSnapshot = snapshot;
    this.callbacks.onSnapshot(snapshot);
    this.broadcastMessage({ type: 'snapshot', snapshot }, this.localPlayerId);
  }

  private applyKillScoring(
    attacker: HostInternalPlayer,
    target: HostInternalPlayer,
    weaponId: WeaponId,
    headshot: boolean,
    tacticalId?: TacticalId
  ): void {
    target.alive = false;
    target.deaths += 1;
    target.respawnAt = Date.now() + 3000;

    if (attacker.id !== target.id) {
      attacker.kills += 1;
      if (this.gameMode === 'team' && attacker.team) {
        this.teamScores[attacker.team] += 1;
      }
    }

    this.killFeed.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      killerId: attacker.id,
      killerName: attacker.name,
      victimId: target.id,
      victimName: target.name,
      weaponId,
      tacticalId,
      headshot,
      timestamp: Date.now(),
    });
    if (this.killFeed.length > 5) this.killFeed.length = 5;

    if (this.scoreLimit > 0) {
      if (this.gameMode === 'team') {
        if (attacker.team && this.teamScores[attacker.team] >= this.scoreLimit) {
          this.winnerTeam = attacker.team;
          this.winnerId = `team:${attacker.team}`;
          this.winnerName = attacker.team === 'red' ? 'RED TEAM' : 'BLUE TEAM';
        }
      } else if (attacker.kills >= this.scoreLimit) {
        this.winnerTeam = null;
        this.winnerId = attacker.id;
        this.winnerName = attacker.name;
      }
    }
  }

  private handleHostMessage(
    msg: WireMessage,
    via: 'webrtc' | 'local',
    conn?: DataConnection
  ): void {
    if (this.disposed) return;

    if (msg.type === 'join_req') {
      if (this.hostPlayers.size >= this.maxPlayers && !this.hostPlayers.has(msg.playerId)) {
        const rej: WireMessage = {
          type: 'join_ack',
          ok: false,
          error: 'ルームが満員です。',
        };
        if (via === 'webrtc' && conn?.open) conn.send(rej);
        else if (this.bc) this.bc.postMessage({ target: msg.playerId, fromId: this.localPlayerId, msg: rej });
        return;
      }

      if (via === 'webrtc' && conn) {
        this.hostConnections.set(msg.playerId, conn);
        this.connToPlayerId.set(conn, msg.playerId);
      }

      const assignedTeam: TeamId | null =
        this.gameMode === 'team' ? this.pickBalancedTeam() : null;
      const colorIdx = this.hostPlayers.size % PLAYER_COLORS.length;
      const spawn = this.pickSpawnForPlayer(msg.playerId, assignedTeam);
      const newPlayer: HostInternalPlayer = {
        id: msg.playerId,
        name: msg.name.trim().slice(0, 16) || 'Player',
        color: assignedTeam ? TEAM_COLORS[assignedTeam] : PLAYER_COLORS[colorIdx],
        team: assignedTeam,
        isHost: false,
        kills: 0,
        deaths: 0,
        hp: 100,
        alive: true,
        inArmory: true,
        weaponId: 'm4',
        suppressed: false,
        sliding: false,
        x: spawn.x,
        y: spawn.y,
        z: spawn.z,
        yaw: spawn.yaw,
        pitch: 0,
        respawnAt: null,
      };
      this.hostPlayers.set(msg.playerId, newPlayer);

      const snapshot = this.buildHostSnapshot();
      const ack: WireMessage = {
        type: 'join_ack',
        ok: true,
        assignedSpawn: spawn,
        snapshot,
      };
      if (via === 'webrtc' && conn?.open) conn.send(ack);
      else if (this.bc) {
        this.bc.postMessage({ target: msg.playerId, fromId: this.localPlayerId, msg: ack });
      }
      this.broadcastSnapshot();
      this.publishListing();
      return;
    }

    if (msg.type === 'switch_team') {
      if (this.gameMode !== 'team') return;
      const p = this.hostPlayers.get(msg.playerId);
      if (!p) return;
      const nextTeam: TeamId = p.team === 'red' ? 'blue' : 'red';
      p.team = nextTeam;
      p.color = TEAM_COLORS[nextTeam];
      const sp = this.pickSpawnForPlayer(p.id, nextTeam);
      p.x = sp.x;
      p.y = sp.y;
      p.z = sp.z;
      p.yaw = sp.yaw;
      this.sendToPlayer(p.id, { type: 'respawn', playerId: p.id, spawn: sp });
      this.broadcastSnapshot();
      return;
    }

    if (msg.type === 'pose') {
      const p = this.hostPlayers.get(msg.playerId);
      if (!p) return;
      p.x = msg.pose.x;
      p.y = msg.pose.y;
      p.z = msg.pose.z;
      p.yaw = msg.pose.yaw;
      p.pitch = msg.pose.pitch;
      p.weaponId = msg.pose.weaponId;
      p.suppressed = msg.pose.suppressed;
      p.sliding = msg.pose.sliding;
      p.inArmory = msg.pose.inArmory;
      return;
    }

    if (msg.type === 'shot') {
      this.broadcastMessage(msg, msg.playerId);
      if (msg.playerId !== this.localPlayerId) {
        this.callbacks.onRemoteShot({
          shooterId: msg.playerId,
          weaponId: msg.weaponId,
          suppressed: msg.suppressed,
          hitPoint: msg.hitPoint,
        });
      }
      return;
    }

    if (msg.type === 'throw_tactical') {
      this.broadcastMessage(msg, msg.playerId);
      if (msg.playerId !== this.localPlayerId) {
        this.callbacks.onRemoteTactical?.({
          throwerId: msg.playerId,
          tacticalId: msg.tacticalId,
          origin: msg.origin,
          velocity: msg.velocity,
        });
      }
      return;
    }

    if (msg.type === 'tactical_hit_claim') {
      if (this.winnerId !== null) return;
      const attacker = this.hostPlayers.get(msg.attackerId);
      const target = this.hostPlayers.get(msg.targetId);
      if (!attacker || !target || !target.alive || target.inArmory) return;
      if (
        this.gameMode === 'team' &&
        attacker.team &&
        attacker.team === target.team &&
        attacker.id !== target.id
      ) {
        return;
      }

      const dmg = Math.max(1, Math.min(82, Math.round(msg.damage)));
      target.hp = Math.max(0, target.hp - dmg);
      const isKill = target.hp <= 0;

      this.sendToPlayer(attacker.id, {
        type: 'hit_feedback',
        attackerId: attacker.id,
        targetId: target.id,
        headshot: false,
        kill: isKill,
      });

      this.sendToPlayer(target.id, {
        type: 'damage_taken',
        targetId: target.id,
        attackerName: attacker.name,
        hp: target.hp,
      });

      if (isKill) {
        this.applyKillScoring(attacker, target, attacker.weaponId, false, msg.tacticalId);
      }

      this.broadcastSnapshot();
      return;
    }

    if (msg.type === 'hit_claim') {
      if (this.winnerId !== null) return;
      const attacker = this.hostPlayers.get(msg.attackerId);
      const target = this.hostPlayers.get(msg.targetId);
      if (!attacker || !target || !attacker.alive || !target.alive || target.inArmory) return;
      if (
        this.gameMode === 'team' &&
        attacker.team &&
        attacker.team === target.team &&
        attacker.id !== target.id
      ) {
        return;
      }

      const dmgSpec = WEAPON_DAMAGE[msg.weaponId];
      const maxPellets = WEAPONS[msg.weaponId]?.pellets ?? 1;
      const bodyHits = Math.max(0, Math.min(maxPellets, msg.bodyHits ?? (msg.headshot ? 0 : 1)));
      const headHits = Math.max(
        0,
        Math.min(maxPellets - bodyHits, msg.headHits ?? (msg.headshot ? 1 : 0))
      );
      const dmg = bodyHits * dmgSpec.body + headHits * dmgSpec.head;
      if (dmg <= 0) return;
      target.hp = Math.max(0, target.hp - dmg);
      const isKill = target.hp <= 0;

      this.sendToPlayer(attacker.id, {
        type: 'hit_feedback',
        attackerId: attacker.id,
        targetId: target.id,
        headshot: msg.headshot,
        kill: isKill,
      });

      this.sendToPlayer(target.id, {
        type: 'damage_taken',
        targetId: target.id,
        attackerName: attacker.name,
        hp: target.hp,
      });

      if (isKill) {
        this.applyKillScoring(attacker, target, msg.weaponId, msg.headshot);
      }

      this.broadcastSnapshot();
      return;
    }

    if (msg.type === 'leave') {
      this.hostPlayers.delete(msg.playerId);
      const connToDrop = this.hostConnections.get(msg.playerId);
      if (connToDrop) {
        this.hostConnections.delete(msg.playerId);
        this.connToPlayerId.delete(connToDrop);
        connToDrop.close();
      }
      this.broadcastSnapshot();
      this.publishListing();
    }
  }

  private async initGuest(): Promise<void> {
    if (typeof BroadcastChannel !== 'undefined') {
      this.bc = new BroadcastChannel(PEER_PREFIX + this.roomCode);
    }

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const fail = (message: string) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        roomDirectory.reportStaleRoom(this.roomCode);
        this.dispose();
        reject(new Error(message));
      };
      const succeed = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        resolve();
      };

      const timeout = window.setTimeout(() => {
        fail('ルームが見つかりません。ホストが終了したか、接続を確認してください。');
      }, 9000);

      // 1. Try local BroadcastChannel first / in parallel for same-origin tabs
      if (this.bc) {
        this.bc.onmessage = (ev: MessageEvent) => {
          const packet = ev.data as { target?: string; fromId?: string; msg?: WireMessage };
          if (!packet || packet.fromId === this.localPlayerId || !packet.msg) return;
          if (
            packet.target &&
            packet.target !== 'all' &&
            packet.target !== this.localPlayerId
          ) {
            return;
          }
          if (packet.msg.type === 'join_ack') {
            if (!packet.msg.ok) {
              fail(packet.msg.error || 'ルームへの参加に失敗しました。');
              return;
            }
            if (!this.guestConnected) {
              this.guestConnected = true;
              this.transport = 'local';
              if (this.guestConn) {
                this.guestConn.close();
                this.guestConn = null;
              }
              if (packet.msg.snapshot) {
                const snap: RoomSnapshot = {
                  ...packet.msg.snapshot,
                  isHost: false,
                  localPlayerId: this.localPlayerId,
                  transport: 'local',
                };
                this.latestSnapshot = snap;
                this.callbacks.onSnapshot(snap);
              }
              if (packet.msg.assignedSpawn) {
                this.callbacks.onSpawn(packet.msg.assignedSpawn);
              }
              succeed();
            }
            return;
          }
          if (this.transport === 'local') {
            this.handleGuestWireMessage(packet.msg);
          }
        };

        this.bc.postMessage({
          target: 'host',
          fromId: this.localPlayerId,
          msg: { type: 'join_req', playerId: this.localPlayerId, name: this.username } satisfies WireMessage,
        });
      }

      // 2. PeerJS WebRTC Guest connection
      const peer = createSharedPeer();
      this.peer = peer;

      peer.on('open', () => {
        if (this.guestConnected || this.disposed) return;
        const conn = peer.connect(PEER_PREFIX + this.roomCode, { reliable: true });
        this.guestConn = conn;

        conn.on('open', () => {
          if (this.guestConnected) {
            conn.close();
            return;
          }
          conn.send({
            type: 'join_req',
            playerId: this.localPlayerId,
            name: this.username,
          } satisfies WireMessage);
        });

        conn.on('data', (raw) => {
          const msg = raw as WireMessage;
          if (!msg || typeof msg !== 'object') return;
          if (msg.type === 'join_ack') {
            if (!msg.ok) {
              fail(msg.error || 'ルームへの参加に失敗しました。');
              return;
            }
            this.guestConnected = true;
            this.transport = 'webrtc';
            if (msg.snapshot) {
              const snap: RoomSnapshot = {
                ...msg.snapshot,
                isHost: false,
                localPlayerId: this.localPlayerId,
                transport: 'webrtc',
              };
              this.latestSnapshot = snap;
              this.callbacks.onSnapshot(snap);
            }
            if (msg.assignedSpawn) {
              this.callbacks.onSpawn(msg.assignedSpawn);
            }
            succeed();
            return;
          }
          this.handleGuestWireMessage(msg);
        });

        conn.on('close', () => {
          if (!this.disposed && settled) {
            this.callbacks.onError('ホストとの接続が切断されました。');
          }
        });
      });

      peer.on('error', (err) => {
        if (err.type === 'peer-unavailable') {
          window.setTimeout(() => {
            if (!this.guestConnected) {
              fail('指定されたルームが見つかりません。ホストが終了した可能性があります。');
            }
          }, 600);
        }
      });
    });
  }

  private handleLocalMessage(msg: WireMessage): void {
    if (msg.type === 'hit_feedback' && msg.attackerId === this.localPlayerId) {
      this.callbacks.onHitFeedback({
        targetId: msg.targetId,
        headshot: msg.headshot,
        kill: msg.kill,
      });
    } else if (msg.type === 'damage_taken' && msg.targetId === this.localPlayerId) {
      this.callbacks.onDamageTaken(msg.hp, msg.attackerName);
      if (msg.hp <= 0) {
        this.callbacks.onKilled(msg.attackerName, Date.now() + 3000);
      }
    } else if (msg.type === 'respawn' && msg.playerId === this.localPlayerId) {
      this.callbacks.onSpawn(msg.spawn);
    }
  }

  private handleGuestWireMessage(msg: WireMessage): void {
    if (this.disposed) return;

    if (msg.type === 'snapshot') {
      const snap: RoomSnapshot = {
        ...msg.snapshot,
        isHost: false,
        localPlayerId: this.localPlayerId,
        transport: this.transport,
      };
      this.latestSnapshot = snap;
      this.callbacks.onSnapshot(snap);
      return;
    }

    if (msg.type === 'shot' && msg.playerId !== this.localPlayerId) {
      this.callbacks.onRemoteShot({
        shooterId: msg.playerId,
        weaponId: msg.weaponId,
        suppressed: msg.suppressed,
        hitPoint: msg.hitPoint,
      });
      return;
    }

    if (msg.type === 'throw_tactical' && msg.playerId !== this.localPlayerId) {
      this.callbacks.onRemoteTactical?.({
        throwerId: msg.playerId,
        tacticalId: msg.tacticalId,
        origin: msg.origin,
        velocity: msg.velocity,
      });
      return;
    }

    if (msg.type === 'rematch') {
      const sp = msg.spawns[this.localPlayerId];
      if (sp) this.callbacks.onSpawn(sp);
      return;
    }

    this.handleLocalMessage(msg);
  }

  private sendToHost(msg: WireMessage): void {
    if (this.isHost) {
      this.handleHostMessage(msg, 'local');
      return;
    }
    if (this.transport === 'webrtc' && this.guestConn?.open) {
      this.guestConn.send(msg);
    } else if (this.transport === 'local' && this.bc) {
      this.bc.postMessage({ target: 'host', fromId: this.localPlayerId, msg });
    }
  }

  public sendPose(pose: LocalPoseUpdate): void {
    this.sendToHost({ type: 'pose', playerId: this.localPlayerId, pose });
  }

  public sendSwitchTeam(): void {
    this.sendToHost({ type: 'switch_team', playerId: this.localPlayerId });
  }

  public sendShot(weaponId: WeaponId, suppressed: boolean, hitPoint: [number, number, number]): void {
    this.sendToHost({
      type: 'shot',
      playerId: this.localPlayerId,
      weaponId,
      suppressed,
      hitPoint,
    });
  }

  public sendHitClaim(
    targetId: string,
    weaponId: WeaponId,
    headshot: boolean,
    bodyHits = headshot ? 0 : 1,
    headHits = headshot ? 1 : 0
  ): void {
    this.sendToHost({
      type: 'hit_claim',
      attackerId: this.localPlayerId,
      targetId,
      weaponId,
      headshot,
      bodyHits,
      headHits,
    });
  }

  public sendTacticalThrow(
    tacticalId: TacticalId,
    origin: [number, number, number],
    velocity: [number, number, number]
  ): void {
    this.sendToHost({
      type: 'throw_tactical',
      playerId: this.localPlayerId,
      tacticalId,
      origin,
      velocity,
    });
  }

  public sendTacticalHitClaim(targetId: string, tacticalId: TacticalId, damage: number): void {
    this.sendToHost({
      type: 'tactical_hit_claim',
      attackerId: this.localPlayerId,
      targetId,
      tacticalId,
      damage,
    });
  }

  public setStageAsHost(stageId: StageId): void {
    if (!this.isHost || this.stageId === stageId) return;
    this.stageId = stageId;
    const spawns: Record<string, SpawnPoint> = {};
    for (const p of this.hostPlayers.values()) {
      const sp = this.pickSpawnForPlayer(p.id, p.team);
      p.x = sp.x;
      p.y = sp.y;
      p.z = sp.z;
      p.yaw = sp.yaw;
      p.hp = 100;
      p.alive = true;
      p.respawnAt = null;
      spawns[p.id] = sp;
    }
    this.broadcastMessage({ type: 'rematch', spawns }, this.localPlayerId);
    const localSp = spawns[this.localPlayerId];
    if (localSp) this.callbacks.onSpawn(localSp);
    this.broadcastSnapshot();
    this.publishListing();
  }

  public requestRematchAsHost(): void {
    if (!this.isHost) return;
    this.winnerId = null;
    this.winnerName = null;
    this.winnerTeam = null;
    this.teamScores = { red: 0, blue: 0 };
    this.killFeed = [];
    const spawns: Record<string, SpawnPoint> = {};
    for (const p of this.hostPlayers.values()) {
      p.kills = 0;
      p.deaths = 0;
      p.hp = 100;
      p.alive = true;
      p.respawnAt = null;
      const sp = this.pickSpawnForPlayer(p.id, p.team);
      p.x = sp.x;
      p.y = sp.y;
      p.z = sp.z;
      p.yaw = sp.yaw;
      spawns[p.id] = sp;
    }
    this.broadcastMessage({ type: 'rematch', spawns }, this.localPlayerId);
    const localSp = spawns[this.localPlayerId];
    if (localSp) this.callbacks.onSpawn(localSp);
    this.broadcastSnapshot();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.tickHandle !== null) {
      clearInterval(this.tickHandle);
      this.tickHandle = null;
    }
    if (this.isHost) {
      roomDirectory.unpublishHostRoom(this.roomCode);
    } else {
      this.sendToHost({ type: 'leave', playerId: this.localPlayerId });
    }
    if (this.guestConn) {
      this.guestConn.close();
      this.guestConn = null;
    }
    for (const conn of this.hostConnections.values()) {
      conn.close();
    }
    this.hostConnections.clear();
    this.connToPlayerId.clear();
    if (this.bc) {
      this.bc.close();
      this.bc = null;
    }
    if (this.peer) {
      this.peer.destroy();
      this.peer = null;
    }
  }
}
