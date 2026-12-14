import { useCallback, useEffect, useRef, useState } from 'react';
import { ArmoryMenu } from './components/ArmoryMenu';
import { HUD } from './components/HUD';
import { LobbyOverlay } from './components/LobbyOverlay';
import { ballisticAudio } from './game/audio';
import { FPSEngine } from './game/FPSEngine';
import {
  cloneDefaultHudLayout,
  loadHudLayout,
  loadSavedSensitivity,
  saveHudLayout,
  saveSensitivity,
  type HudControlId,
  type HudControlPlacement,
  type HudLayoutMap,
} from './game/hudLayout';
import { MultiplayerClient, normalizeRoomCode } from './game/network';
import type {
  AttachmentSlot,
  GameMode,
  GripId,
  HudSnapshot,
  MagId,
  MuzzleId,
  OpticId,
  SkinId,
  StageId,
  StockId,
  TacticalId,
  WeaponId,
  WeaponLoadout,
} from './game/types';
import { DEFAULT_LOADOUT } from './game/weaponsData';

const USERNAME_STORAGE_KEY = 'tactical_range_username_v1';

const INITIAL_HUD: HudSnapshot = {
  weaponId: 'm4',
  equippedWeapons: ['m4', 'glock17'],
  equippedTactical: 'frag',
  activeSlotIsTactical: false,
  tacticalAmmo: 10,
  tacticalMax: 10,
  flashAlpha: 0,
  smokeBlindAlpha: 0,
  ammo: 30,
  reserve: 240,
  magSize: 30,
  fireMode: 'auto',
  loadout: { ...DEFAULT_LOADOUT },
  isReloading: false,
  reloadProgress: 0,
  isCyclingBolt: false,
  isAiming: false,
  adsBlend: 0,
  isInspecting: false,
  isPointerLocked: false,
  viewMode: 'armory',
  stageId: 'factory',
  explodedView: true,
  spreadAngle: 0.018,
  lastHitDistance: null,
  lastHitZone: null,
  shotsFired: 0,
  targetsHit: 0,
  hp: 100,
  alive: true,
  respawnRemaining: 0,
  killedBy: null,
  hitmarker: null,
  room: null,
};

function getInitialRoomCodeFromUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    return normalizeRoomCode(params.get('room') ?? '');
  } catch {
    return '';
  }
}

function getInitialUsername(): string {
  try {
    return localStorage.getItem(USERNAME_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

function detectInitialMobileControls(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const hasTouch = 'ontouchstart' in window && navigator.maxTouchPoints > 0;
  return coarse || (hasTouch && window.innerWidth <= 1024);
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FPSEngine | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [activeSlot, setActiveSlot] = useState<AttachmentSlot>('skin');
  const [muted, setMuted] = useState(false);
  const [sensitivity, setSensitivity] = useState<number>(loadSavedSensitivity);
  const [mobileControlsEnabled, setMobileControlsEnabled] = useState<boolean>(
    detectInitialMobileControls
  );
  const [hudLayout, setHudLayout] = useState<HudLayoutMap>(loadHudLayout);
  const [editingLayout, setEditingLayout] = useState<boolean>(false);
  const [selectedControlId, setSelectedControlId] = useState<HudControlId>('fire');
  const [webglError, setWebglError] = useState(false);

  const [username, setUsername] = useState<string>(getInitialUsername);
  const [initialRoomCode] = useState<string>(getInitialRoomCodeFromUrl);
  const [showLobby, setShowLobby] = useState<boolean>(true);
  const [connecting, setConnecting] = useState<boolean>(false);
  const [lobbyError, setLobbyError] = useState<string | null>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    try {
      const engine = new FPSEngine(el, (snapshot) => {
        setHud(snapshot);
      });
      engine.setSensitivity(loadSavedSensitivity());
      engine.setPreferTouchMode(mobileControlsEnabled);
      engine.setOnArmorySlotSelect((slot) => {
        setActiveSlot(slot);
      });
      engineRef.current = engine;
      return () => {
        mpClientRef.current?.dispose();
        mpClientRef.current = null;
        engine.dispose();
        engineRef.current = null;
      };
    } catch {
      setWebglError(true);
    }
  }, []);

  useEffect(() => {
    engineRef.current?.setPreferTouchMode(mobileControlsEnabled);
  }, [mobileControlsEnabled]);

  const handleUsernameChange = useCallback((name: string) => {
    setUsername(name);
    try {
      localStorage.setItem(USERNAME_STORAGE_KEY, name);
    } catch {
      // ignore storage failure
    }
  }, []);

  const makeCallbacks = useCallback(
    () => ({
      onSnapshot: (snap: NonNullable<HudSnapshot['room']>) => {
        engineRef.current?.applyRoomSnapshot(snap);
      },
      onSpawn: (spawn: Parameters<FPSEngine['spawnAt']>[0]) => {
        engineRef.current?.spawnAt(spawn);
      },
      onRemoteShot: (ev: Parameters<FPSEngine['handleRemoteShot']>[0]) => {
        engineRef.current?.handleRemoteShot(ev);
      },
      onRemoteTactical: (ev: Parameters<FPSEngine['handleRemoteTactical']>[0]) => {
        engineRef.current?.handleRemoteTactical(ev);
      },
      onHitFeedback: (ev: Parameters<FPSEngine['handleHitFeedback']>[0]) => {
        engineRef.current?.handleHitFeedback(ev);
      },
      onDamageTaken: (hp: number, attackerName: string) => {
        engineRef.current?.handleDamageTaken(hp, attackerName);
      },
      onKilled: (killerName: string, respawnAtMs: number) => {
        engineRef.current?.handleKilled(killerName, respawnAtMs);
      },
      onError: (msg: string) => {
        mpClientRef.current?.dispose();
        mpClientRef.current = null;
        engineRef.current?.setMultiplayerClient(null);
        engineRef.current?.setViewMode('armory');
        setLobbyError(msg);
        setShowLobby(true);
      },
    }),
    []
  );

  const handleCreateRoom = useCallback(
    async (opts: {
      roomName: string;
      gameMode: GameMode;
      stageId: StageId;
      maxPlayers: number;
      scoreLimit: number;
    }) => {
      if (connecting) return;
      setConnecting(true);
      setLobbyError(null);
      try {
        mpClientRef.current?.dispose();
        const client = await MultiplayerClient.createRoom({
          username,
          roomName: opts.roomName,
          gameMode: opts.gameMode,
          stageId: opts.stageId,
          maxPlayers: opts.maxPlayers,
          scoreLimit: opts.scoreLimit,
          callbacks: makeCallbacks(),
        });
        mpClientRef.current = client;
        engineRef.current?.setStage(opts.stageId);
        engineRef.current?.setMultiplayerClient(client);
        setShowLobby(false);
      } catch (err) {
        setLobbyError(err instanceof Error ? err.message : 'ルームの作成に失敗しました。');
      } finally {
        setConnecting(false);
      }
    },
    [connecting, makeCallbacks, username]
  );

  const handleJoinRoom = useCallback(
    async (roomCode: string) => {
      if (connecting) return;
      setConnecting(true);
      setLobbyError(null);
      try {
        mpClientRef.current?.dispose();
        const client = await MultiplayerClient.joinRoom({
          username,
          roomCode,
          callbacks: makeCallbacks(),
        });
        mpClientRef.current = client;
        engineRef.current?.setMultiplayerClient(client);
        setShowLobby(false);
      } catch (err) {
        setLobbyError(err instanceof Error ? err.message : 'ルームへの参加に失敗しました。');
      } finally {
        setConnecting(false);
      }
    },
    [connecting, makeCallbacks, username]
  );

  const handleSoloPractice = useCallback(() => {
    mpClientRef.current?.dispose();
    mpClientRef.current = null;
    engineRef.current?.setMultiplayerClient(null);
    setLobbyError(null);
    setShowLobby(false);
  }, []);

  const handleLeaveRoom = useCallback(() => {
    mpClientRef.current?.dispose();
    mpClientRef.current = null;
    engineRef.current?.setMultiplayerClient(null);
    engineRef.current?.setViewMode('armory');
    setLobbyError(null);
    setShowLobby(true);
  }, []);

  const handleRematch = useCallback(() => {
    mpClientRef.current?.requestRematchAsHost();
    engineRef.current?.setViewMode('fps');
    engineRef.current?.lockPointer(mobileControlsEnabled);
  }, [mobileControlsEnabled]);

  const handleSwitchTeam = useCallback(() => {
    mpClientRef.current?.sendSwitchTeam();
  }, []);

  const handleReturnToArmory = useCallback(() => {
    setEditingLayout(false);
    engineRef.current?.setMobileMove(0, 0);
    engineRef.current?.setMobileFiring(false);
    engineRef.current?.setViewMode('armory');
  }, []);

  const handleSelectWeapon = useCallback((id: WeaponId) => {
    engineRef.current?.selectWeapon(id);
  }, []);

  const handleSetEquippedSlot = useCallback((slotIndex: 0 | 1, weaponId: WeaponId) => {
    engineRef.current?.setEquippedSlot(slotIndex, weaponId);
  }, []);

  const handleSelectTactical = useCallback((id: TacticalId) => {
    engineRef.current?.setEquippedTactical(id);
  }, []);

  const handleSelectTacticalSlot = useCallback(() => {
    engineRef.current?.selectTacticalSlot();
  }, []);

  const handleSetAttachment = useCallback(
    (
      weaponId: WeaponId,
      slot: keyof WeaponLoadout,
      value: SkinId | OpticId | StockId | GripId | MagId | MuzzleId
    ) => {
      engineRef.current?.setAttachment(weaponId, slot, value);
    },
    []
  );

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      ballisticAudio.setMuted(next);
      return next;
    });
  }, []);

  const handleSensitivityChange = useCallback((val: number) => {
    setSensitivity(val);
    saveSensitivity(val);
    engineRef.current?.setSensitivity(val);
  }, []);

  const handleToggleExplodedView = useCallback(() => {
    const next = !hud.explodedView;
    engineRef.current?.setExplodedView(next);
  }, [hud.explodedView]);

  const handleSelectStage = useCallback((stageId: StageId) => {
    if (mpClientRef.current) {
      if (mpClientRef.current.isHost) {
        mpClientRef.current.setStageAsHost(stageId);
        engineRef.current?.setStage(stageId);
      }
      return;
    }
    engineRef.current?.setStage(stageId);
  }, []);

  const handleEnterRange = useCallback(() => {
    setEditingLayout(false);
    engineRef.current?.setViewMode('fps');
    engineRef.current?.lockPointer(mobileControlsEnabled);
  }, [mobileControlsEnabled]);

  const handleOpenHudCustomizer = useCallback(() => {
    setMobileControlsEnabled(true);
    setEditingLayout(true);
    engineRef.current?.setViewMode('fps');
    engineRef.current?.lockPointer(true);
  }, []);

  const handleUpdateControlPlacement = useCallback(
    (id: HudControlId, patch: Partial<HudControlPlacement>) => {
      setHudLayout((prev) => {
        const next: HudLayoutMap = {
          ...prev,
          [id]: { ...prev[id], ...patch },
        };
        saveHudLayout(next);
        return next;
      });
    },
    []
  );

  const handleResetHudLayout = useCallback(() => {
    const fresh = cloneDefaultHudLayout();
    setHudLayout(fresh);
    saveHudLayout(fresh);
  }, []);

  const handleToggleMobileControls = useCallback(() => {
    setMobileControlsEnabled((prev) => {
      const next = !prev;
      if (!next) setEditingLayout(false);
      return next;
    });
  }, []);

  const handleMobileMove = useCallback((strafe: number, forward: number) => {
    engineRef.current?.setMobileMove(strafe, forward);
  }, []);

  const handleMobileLookDelta = useCallback((dx: number, dy: number) => {
    engineRef.current?.addLookDelta(dx, dy);
  }, []);

  const handleMobileFiringChange = useCallback((firing: boolean, fromTouch = false) => {
    engineRef.current?.setMobileFiring(firing, fromTouch);
  }, []);

  const handleMobileToggleAim = useCallback(() => {
    engineRef.current?.toggleMobileAiming();
  }, []);

  const handleMobileJump = useCallback(() => {
    engineRef.current?.triggerMobileJump();
  }, []);

  const handleMobileSlide = useCallback(() => {
    engineRef.current?.triggerMobileSlide();
  }, []);

  const handleMobileReload = useCallback(() => {
    engineRef.current?.startReload();
  }, []);

  const handleToggleFireMode = useCallback(() => {
    engineRef.current?.toggleFireMode();
  }, []);

  if (webglError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-zinc-950 text-zinc-200 p-6">
        <div className="max-w-md bg-zinc-900 border border-white/15 rounded-xl p-6 text-center">
          <h1 className="font-display text-xl font-bold text-white">WebGLが利用できません</h1>
          <p className="mt-2 text-sm text-zinc-400">
            この3D FPS射撃場を表示するには、WebGL2に対応したブラウザおよびハードウェアアクセラレーションが必要です。
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-[#130f1e] overflow-hidden">
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Initial Username + Room Creation/Join Lobby */}
      {showLobby && (
        <LobbyOverlay
          username={username}
          onUsernameChange={handleUsernameChange}
          initialRoomCode={initialRoomCode}
          connecting={connecting}
          error={lobbyError}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onSoloPractice={handleSoloPractice}
        />
      )}

      {/* Armory 3D Customization Studio */}
      {!showLobby && hud.viewMode === 'armory' && (
        <ArmoryMenu
          hud={hud}
          activeSlot={activeSlot}
          onSelectSlot={setActiveSlot}
          sensitivity={sensitivity}
          muted={muted}
          onToggleMute={handleToggleMute}
          onSensitivityChange={handleSensitivityChange}
          onSelectWeapon={handleSelectWeapon}
          onSetEquippedSlot={handleSetEquippedSlot}
          onSelectTactical={handleSelectTactical}
          onSelectStage={handleSelectStage}
          onSetAttachment={handleSetAttachment}
          onToggleExplodedView={handleToggleExplodedView}
          onEnterRange={handleEnterRange}
          onLeaveRoom={hud.room ? handleLeaveRoom : undefined}
          onOpenLobby={!hud.room ? () => setShowLobby(true) : undefined}
          onSwitchTeam={hud.room?.gameMode === 'team' ? handleSwitchTeam : undefined}
          mobileControlsEnabled={mobileControlsEnabled}
          onToggleMobileControls={handleToggleMobileControls}
          onOpenHudCustomizer={handleOpenHudCustomizer}
        />
      )}

      {/* Tactical Range / FFA Combat HUD */}
      {!showLobby && (
        <HUD
          hud={hud}
          mobileControlsEnabled={mobileControlsEnabled}
          sensitivity={sensitivity}
          muted={muted}
          hudLayout={hudLayout}
          editingLayout={editingLayout}
          selectedControlId={selectedControlId}
          onSelectControlId={setSelectedControlId}
          onUpdateControlPlacement={handleUpdateControlPlacement}
          onResetHudLayout={handleResetHudLayout}
          onSetEditingLayout={setEditingLayout}
          onSensitivityChange={handleSensitivityChange}
          onToggleMute={handleToggleMute}
          onToggleMobileControls={handleToggleMobileControls}
          onSelectWeapon={handleSelectWeapon}
          onSelectTacticalSlot={handleSelectTacticalSlot}
          onMobileMove={handleMobileMove}
          onMobileLookDelta={handleMobileLookDelta}
          onMobileFiringChange={handleMobileFiringChange}
          onMobileToggleAim={handleMobileToggleAim}
          onMobileJump={handleMobileJump}
          onMobileSlide={handleMobileSlide}
          onMobileReload={handleMobileReload}
          onToggleFireMode={handleToggleFireMode}
          onRematch={handleRematch}
          onReturnToArmory={handleReturnToArmory}
          onLeaveRoom={handleLeaveRoom}
        />
      )}
    </div>
  );
}
