import Peer, { type DataConnection } from 'peerjs';
import type {
  KillFeedEntry,
  PlayerMatchState,
  RoomSnapshot,
  SpawnPoint,
  StageId,
  TacticalId,
  WeaponId,
} from './types';
import { STAGE_SPAWNS, WEAPON_DAMAGE, WEAPONS } from './weaponsData';

const PEER_PREFIX = 'fps-arena-v1-';
const PLAYER_COLORS = ['#38bdf8', '#fb7185', '#facc15', '#4ade80', '#c084fc', '#fb923c'];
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
    isHost: boolean,
    callbacks: MultiplayerCallbacks
  ) {
    this.localPlayerId =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID().slice(0, 8)
        : Math.random().toString(36).slice(2, 10);
    this.username = username.trim().slice(0, 16) || 'Player';
    this.roomCode = normalizeRoomCode(roomCode);
    this.isHost = isHost;
    this.callbacks = callbacks;
  }

  public static async createRoom(params: {
    username: string;
    stageId: StageId;
    maxPlayers: number;
    scoreLimit: number;
    callbacks: MultiplayerCallbacks;
  }): Promise<MultiplayerClient> {
    const code = generateRoomCode();
    const client = new MultiplayerClient(params.username, code, true, params.callbacks);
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
    const client = new MultiplayerClient(params.username, code, false, params.callbacks);
    await client.initGuest();
    return client;
  }

  public getSnapshot(): RoomSnapshot | null {
    return this.latestSnapshot;
  }

  private createPeerInstance(peerId?: string): Peer {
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

  private pickSpawnForPlayer(excludeId?: string): SpawnPoint {
    const spawns = STAGE_SPAWNS[this.stageId];
    const others = Array.from(this.hostPlayers.values()).filter(
      (p) => p.id !== excludeId && p.alive && !p.inArmory
    );
    if (others.length === 0) {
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

  private async initHost(): Promise<void> {
    const firstSpawn = STAGE_SPAWNS[this.stageId][0];
    const hostPlayer: HostInternalPlayer = {
      id: this.localPlayerId,
      name: this.username,
      color: PLAYER_COLORS[0],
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
      const peer = this.createPeerInstance(PEER_PREFIX + this.roomCode);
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

    this.tickHandle = window.setInterval(() => {
      if (this.disposed) return;
      const now = Date.now();
      let changed = false;

      // Prune killfeed older than 12s
      const beforeLen = this.killFeed.length;
      this.killFeed = this.killFeed.filter((k) => now - k.timestamp < 12000);
      if (this.killFeed.length !== beforeLen) changed = true;

      // Check respawns
      for (const p of this.hostPlayers.values()) {
        if (!p.alive && p.respawnAt !== null && now >= p.respawnAt && this.winnerId === null) {
          p.alive = true;
          p.hp = 100;
          p.respawnAt = null;
          const sp = this.pickSpawnForPlayer(p.id);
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

      const colorIdx = this.hostPlayers.size % PLAYER_COLORS.length;
      const spawn = this.pickSpawnForPlayer(msg.playerId);
      const newPlayer: HostInternalPlayer = {
        id: msg.playerId,
        name: msg.name.trim().slice(0, 16) || 'Player',
        color: PLAYER_COLORS[colorIdx],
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
        target.alive = false;
        target.deaths += 1;
        target.respawnAt = Date.now() + 3000;
        if (attacker.id !== target.id) {
          attacker.kills += 1;
        }

        this.killFeed.unshift({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          killerId: attacker.id,
          killerName: attacker.name,
          victimId: target.id,
          victimName: target.name,
          weaponId: attacker.weaponId,
          tacticalId: msg.tacticalId,
          headshot: false,
          timestamp: Date.now(),
        });
        if (this.killFeed.length > 5) this.killFeed.length = 5;

        if (this.scoreLimit > 0 && attacker.kills >= this.scoreLimit) {
          this.winnerId = attacker.id;
          this.winnerName = attacker.name;
        }
      }

      this.broadcastSnapshot();
      return;
    }

    if (msg.type === 'hit_claim') {
      if (this.winnerId !== null) return;
      const attacker = this.hostPlayers.get(msg.attackerId);
      const target = this.hostPlayers.get(msg.targetId);
      if (!attacker || !target || !attacker.alive || !target.alive || target.inArmory) return;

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
        target.alive = false;
        target.deaths += 1;
        target.respawnAt = Date.now() + 3000;
        attacker.kills += 1;

        this.killFeed.unshift({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          killerId: attacker.id,
          killerName: attacker.name,
          victimId: target.id,
          victimName: target.name,
          weaponId: msg.weaponId,
          headshot: msg.headshot,
          timestamp: Date.now(),
        });
        if (this.killFeed.length > 5) this.killFeed.length = 5;

        if (this.scoreLimit > 0 && attacker.kills >= this.scoreLimit) {
          this.winnerId = attacker.id;
          this.winnerName = attacker.name;
        }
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
        fail('ルームが見つかりません。コードまたはホスト接続を確認してください。');
      }, 9000);

      // 1. Try local BroadcastChannel first / in parallel for same-origin testing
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
      const peer = this.createPeerInstance();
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
        // Wait briefly in case BroadcastChannel succeeds
        if (err.type === 'peer-unavailable') {
          window.setTimeout(() => {
            if (!this.guestConnected) {
              fail('指定されたルームが見つかりません。コードを確認してください。');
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
      const sp = this.pickSpawnForPlayer(p.id);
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
  }

  public requestRematchAsHost(): void {
    if (!this.isHost) return;
    this.winnerId = null;
    this.winnerName = null;
    this.killFeed = [];
    const spawns: Record<string, SpawnPoint> = {};
    for (const p of this.hostPlayers.values()) {
      p.kills = 0;
      p.deaths = 0;
      p.hp = 100;
      p.alive = true;
      p.respawnAt = null;
      const sp = this.pickSpawnForPlayer(p.id);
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
    if (!this.isHost) {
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
