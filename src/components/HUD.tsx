import { Crown, RotateCcw, Skull, Trophy } from 'lucide-react';
import { useRef } from 'react';
import type { HudControlId, HudControlPlacement, HudLayoutMap } from '../game/hudLayout';
import type { HudSnapshot, WeaponId } from '../game/types';
import { TACTICALS, WEAPONS } from '../game/weaponsData';
import { MobileControls } from './MobileControls';
import { TacticalSilhouette, WeaponSilhouette } from './WeaponSilhouette';

interface HUDProps {
  hud: HudSnapshot;
  mobileControlsEnabled: boolean;
  sensitivity: number;
  muted: boolean;
  hudLayout: HudLayoutMap;
  editingLayout: boolean;
  selectedControlId: HudControlId;
  onSelectControlId: (id: HudControlId) => void;
  onUpdateControlPlacement: (id: HudControlId, patch: Partial<HudControlPlacement>) => void;
  onResetHudLayout: () => void;
  onSetEditingLayout: (editing: boolean) => void;
  onSensitivityChange: (val: number) => void;
  onToggleMute: () => void;
  onToggleMobileControls: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onSelectTacticalSlot: () => void;
  onMobileMove: (strafe: number, forward: number) => void;
  onMobileLookDelta: (dx: number, dy: number) => void;
  onMobileFiringChange: (firing: boolean, fromTouch?: boolean) => void;
  onMobileToggleAim: () => void;
  onMobileJump: () => void;
  onMobileSlide: () => void;
  onMobileReload: () => void;
  onToggleFireMode?: () => void;
  onRematch?: () => void;
  onReturnToArmory?: () => void;
  onLeaveRoom?: () => void;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function HUD({
  hud,
  mobileControlsEnabled,
  sensitivity,
  muted,
  hudLayout,
  editingLayout,
  selectedControlId,
  onSelectControlId,
  onUpdateControlPlacement,
  onResetHudLayout,
  onSetEditingLayout,
  onSensitivityChange,
  onToggleMute,
  onToggleMobileControls,
  onSelectWeapon,
  onSelectTacticalSlot,
  onMobileMove,
  onMobileLookDelta,
  onMobileFiringChange,
  onMobileToggleAim,
  onMobileJump,
  onMobileSlide,
  onMobileReload,
  onToggleFireMode,
  onRematch,
  onReturnToArmory,
  onLeaveRoom,
}: HUDProps) {
  const barDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origXPct: number;
    origYPct: number;
  } | null>(null);
  const barTouchTapRef = useRef<number>(0);

  if (hud.viewMode !== 'fps') {
    return null;
  }

  const spec = WEAPONS[hud.weaponId];
  const fireModeLabel =
    hud.fireMode === 'auto'
      ? 'AUTO'
      : hud.fireMode === 'semi'
        ? 'SEMI'
        : hud.fireMode === 'bolt'
          ? 'BOLT'
          : 'PUMP';
  const gapPx = Math.round(6 + hud.spreadAngle * 420);

  const isHighZoomOptic = hud.loadout.optic === 'acog' || hud.loadout.optic === 'sniper';
  const vignetteStrength =
    isHighZoomOptic && hud.adsBlend > 0.72
      ? Math.min(1, (hud.adsBlend - 0.72) / 0.28)
      : 0;

  const room = hud.room;
  const sortedPlayers = room
    ? [...room.players].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)
    : [];

  const weaponBarPlacement = hudLayout.weaponBar;

  const tacticalSpec = TACTICALS[hud.equippedTactical];

  return (
    <>
      {/* Subtle outer-edge peripheral vignette when scoped in with 4x/8x optics */}
      {vignetteStrength > 0 && (
        <div
          className="pointer-events-none fixed inset-0 z-[5]"
          style={{
            opacity: vignetteStrength,
            background:
              'radial-gradient(circle at center, transparent 36%, rgba(9, 10, 14, 0.58) 62%, rgba(5, 6, 9, 0.94) 88%)',
          }}
        />
      )}

      {/* Inside Smoke Cloud Haze Overlay */}
      {hud.smokeBlindAlpha > 0.005 && (
        <div
          className="pointer-events-none fixed inset-0 z-[17]"
          style={{
            backgroundColor: `rgba(202, 212, 224, ${Math.min(0.92, hud.smokeBlindAlpha)})`,
          }}
        />
      )}

      {/* Flashbang Whiteout Overlay */}
      {hud.flashAlpha > 0.005 && (
        <div
          className="pointer-events-none fixed inset-0 z-[18]"
          style={{
            backgroundColor: `rgba(255, 255, 255, ${Math.min(1, hud.flashAlpha)})`,
          }}
        />
      )}

      {/* Center Dynamic Hip-Fire Crosshair (or Grenade Throw Dot when Slot 3 is active) */}
      {hud.alive &&
        !editingLayout &&
        (hud.isPointerLocked || mobileControlsEnabled) &&
        !hud.isAiming &&
        hud.adsBlend < 0.25 &&
        !hud.isInspecting &&
        (hud.activeSlotIsTactical ? (
          <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
            <div className="w-5 h-5 rounded-full border border-amber-300/80 flex items-center justify-center">
              <div className="w-1 h-1 rounded-full bg-white" />
            </div>
          </div>
        ) : (
          <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
            <div className="relative w-1 h-1">
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1 h-1 bg-white/90 rounded-full" />
              <div
                className="absolute left-1/2 -translate-x-1/2 w-[1.5px] h-2.5 bg-white/85"
                style={{ bottom: `${gapPx}px` }}
              />
              <div
                className="absolute left-1/2 -translate-x-1/2 w-[1.5px] h-2.5 bg-white/85"
                style={{ top: `${gapPx}px` }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 h-[1.5px] w-2.5 bg-white/85"
                style={{ right: `${gapPx}px` }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 h-[1.5px] w-2.5 bg-white/85"
                style={{ left: `${gapPx}px` }}
              />
            </div>
          </div>
        ))}

      {/* Center Hitmarker X when hitting an opponent */}
      {hud.hitmarker && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
          <svg viewBox="0 0 36 36" className="w-9 h-9" aria-hidden="true">
            <g
              stroke={hud.hitmarker.headshot || hud.hitmarker.kill ? '#f43f5e' : '#ffffff'}
              strokeWidth={hud.hitmarker.headshot ? 2.8 : 2.1}
              strokeLinecap="round"
            >
              <line x1="7" y1="7" x2="14" y2="14" />
              <line x1="29" y1="7" x2="22" y2="14" />
              <line x1="7" y1="29" x2="14" y2="22" />
              <line x1="29" y1="29" x2="22" y2="22" />
            </g>
          </svg>
        </div>
      )}

      {/* Multiplayer Combat HUD Elements (only visible inside a multiplayer room) */}
      {room && (
        <>
          {/* Top-Right Compact Scoreboard + Killfeed */}
          <div className="pointer-events-none fixed top-2 right-2 sm:top-4 sm:right-4 z-10 flex flex-col items-end gap-1 w-44 sm:w-64">
            <div className="w-full bg-zinc-950/82 border border-white/12 rounded-lg p-2.5">
              <div className="flex items-center justify-between gap-1.5 text-[10px] font-mono-tabular text-slate-400 pb-1.5 mb-1.5 border-b border-white/10">
                <span className="font-bold text-[#4fd1c5] truncate">{room.roomName}</span>
                <span className="shrink-0">
                  {room.scoreLimit > 0 ? `目標 ${room.scoreLimit}` : room.gameMode === 'team' ? 'TEAM' : 'FFA'}
                </span>
              </div>

              {room.gameMode === 'team' && (
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 mb-2 bg-black/40 border border-white/10 rounded-md px-2 py-1">
                  <div className="flex items-center justify-between text-xs font-extrabold text-rose-400">
                    <span className="text-[10px]">RED</span>
                    <span className="font-mono-tabular text-sm">{room.teamScores.red}</span>
                  </div>
                  <span className="text-[10px] font-mono-tabular text-slate-500">VS</span>
                  <div className="flex items-center justify-between text-xs font-extrabold text-blue-400">
                    <span className="font-mono-tabular text-sm">{room.teamScores.blue}</span>
                    <span className="text-[10px]">BLUE</span>
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-1">
                {sortedPlayers.map((p) => {
                  const isMe = p.id === room.localPlayerId;
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between px-2 py-1 rounded text-xs ${
                        isMe ? 'bg-[#4fd1c5]/15 text-white font-bold' : 'text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: p.color }}
                        />
                        <span className="truncate">{p.name}</span>
                        {p.isHost && <Crown className="w-3 h-3 text-amber-400 shrink-0" />}
                      </div>
                      <span className="font-mono-tabular text-[11px] shrink-0">
                        {p.kills}K / {p.deaths}D
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {room.killFeed.length > 0 && (
              <div className="flex flex-col items-end gap-1 w-full">
                {room.killFeed.slice(0, 4).map((k) => (
                  <div
                    key={k.id}
                    className="bg-zinc-950/80 border border-white/10 rounded px-2.5 py-1 text-[11px] flex items-center gap-1.5 max-w-full"
                  >
                    <span className="font-bold text-slate-100 truncate max-w-[82px]">
                      {k.killerName}
                    </span>
                    <span className="font-mono-tabular text-[10px] text-amber-300 shrink-0">
                      [{k.tacticalId ? TACTICALS[k.tacticalId].shortName : WEAPONS[k.weaponId].japaneseName}]
                    </span>
                    {k.headshot && <span className="text-[10px] font-bold text-rose-400">HS</span>}
                    <span className="text-slate-400 truncate max-w-[82px]">{k.victimName}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Desktop HP Bar (Bottom-left on desktop; mobile HP sits in top-left cluster below) */}
          {!mobileControlsEnabled && (
            <div className="pointer-events-none fixed z-10 bottom-5 left-5">
              <div className="bg-zinc-950/85 border border-white/12 rounded-lg px-3.5 py-2.5 min-w-[168px]">
                <div className="flex items-baseline justify-between">
                  <span className="text-[11px] font-mono-tabular font-bold text-slate-400">HP</span>
                  <span
                    className={`font-display text-2xl font-extrabold font-mono-tabular leading-none ${
                      hud.hp <= 30
                        ? 'text-rose-400'
                        : hud.hp <= 60
                          ? 'text-amber-300'
                          : 'text-emerald-400'
                    }`}
                  >
                    {Math.max(0, Math.ceil(hud.hp))}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full bg-white/10 rounded-sm overflow-hidden">
                  <div
                    className={`h-full transition-all duration-100 ${
                      hud.hp <= 30
                        ? 'bg-rose-500'
                        : hud.hp <= 60
                          ? 'bg-amber-400'
                          : 'bg-emerald-400'
                    }`}
                    style={{ width: `${Math.max(0, Math.min(100, hud.hp))}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Respawn Countdown Overlay */}
          {!hud.alive && !room.winnerId && (
            <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center bg-rose-950/35">
              <div className="bg-zinc-950/90 border border-rose-400/40 rounded-xl px-7 py-5 text-center">
                <div className="flex items-center justify-center gap-2 text-rose-400 text-xs font-bold tracking-wider">
                  <Skull className="w-4 h-4" />
                  <span>撃破された</span>
                </div>
                {hud.killedBy && (
                  <div className="mt-1 text-base font-bold text-white">{hud.killedBy} に倒された</div>
                )}
                <div className="mt-3 font-mono-tabular text-2xl font-extrabold text-amber-300">
                  {hud.respawnRemaining.toFixed(1)}s でリスポーン
                </div>
              </div>
            </div>
          )}

          {/* Match Over Overlay */}
          {room.winnerId && (
            <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
              <div className="w-full max-w-md bg-[#161224] border border-amber-400/40 rounded-2xl p-6 text-center shadow-2xl">
                <div className="flex items-center justify-center gap-2 text-amber-300 text-xs font-extrabold tracking-widest">
                  <Trophy className="w-5 h-5" />
                  <span>MATCH COMPLETE</span>
                </div>
                <h2
                  className={`mt-1.5 font-display text-3xl font-extrabold ${
                    room.winnerTeam === 'red'
                      ? 'text-rose-400'
                      : room.winnerTeam === 'blue'
                        ? 'text-blue-400'
                        : 'text-white'
                  }`}
                >
                  {room.winnerName} の勝利！
                </h2>
                {room.gameMode === 'team' && (
                  <div className="mt-2 inline-flex items-center gap-3 px-4 py-1.5 rounded-lg bg-[#100d1b] border border-white/10 text-sm font-mono-tabular font-extrabold">
                    <span className="text-rose-400">RED {room.teamScores.red}</span>
                    <span className="text-slate-500">-</span>
                    <span className="text-blue-400">{room.teamScores.blue} BLUE</span>
                  </div>
                )}

                <div className="mt-4 bg-[#100d1b] border border-white/10 rounded-xl p-3 flex flex-col gap-1.5">
                  {sortedPlayers.map((p, idx) => (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-sm ${
                        p.id === room.localPlayerId
                          ? 'bg-[#4fd1c5]/15 text-white font-bold'
                          : 'text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono-tabular text-xs text-amber-300 w-5 text-left">
                          #{idx + 1}
                        </span>
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: p.color }}
                        />
                        <span className="truncate">{p.name}</span>
                      </div>
                      <span className="font-mono-tabular text-xs">
                        {p.kills}K / {p.deaths}D
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  {room.isHost && onRematch && (
                    <button
                      type="button"
                      onClick={onRematch}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#4fd1c5] hover:bg-[#6ae0d5] text-slate-950 text-xs font-extrabold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>もう一戦する</span>
                    </button>
                  )}
                  {onReturnToArmory && (
                    <button
                      type="button"
                      onClick={onReturnToArmory}
                      className="px-4 py-2 rounded-lg bg-[#231d37] hover:bg-[#2e2647] border border-white/15 text-xs font-bold text-white cursor-pointer"
                    >
                      武器カスタマイズ
                    </button>
                  )}
                  {onLeaveRoom && (
                    <button
                      type="button"
                      onClick={onLeaveRoom}
                      className="px-4 py-2 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-400/35 text-xs font-bold text-red-200 cursor-pointer"
                    >
                      ロビーへ戻る
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Mobile Touch Controls Overlay */}
      {mobileControlsEnabled && !room?.winnerId && onReturnToArmory && (
        <MobileControls
          alive={hud.alive}
          isAiming={hud.isAiming}
          sensitivity={sensitivity}
          muted={muted}
          hudLayout={hudLayout}
          editingLayout={editingLayout}
          selectedControlId={selectedControlId}
          onSelectControlId={onSelectControlId}
          onUpdateControlPlacement={onUpdateControlPlacement}
          onResetHudLayout={onResetHudLayout}
          onSetEditingLayout={onSetEditingLayout}
          onSensitivityChange={onSensitivityChange}
          onToggleMute={onToggleMute}
          onToggleMobileControls={onToggleMobileControls}
          onMove={onMobileMove}
          onLookDelta={onMobileLookDelta}
          onFiringChange={onMobileFiringChange}
          onToggleAim={onMobileToggleAim}
          onJump={onMobileJump}
          onSlide={onMobileSlide}
          onReload={onMobileReload}
          fireMode={hud.fireMode}
          canToggleFireMode={spec.availableFireModes.length > 1}
          onToggleFireMode={onToggleFireMode}
          onOpenArmory={onReturnToArmory}
        />
      )}

      {/* Mobile Bottom-Left HP (+ 100) and Bottom-Right Ammo (38 / 210) matching screenshot layout */}
      {mobileControlsEnabled && (
        <>
          <div className="pointer-events-none fixed bottom-2.5 left-3 z-[15]">
            <div className="bg-zinc-950/80 border-t-2 border-r-2 border-cyan-400/80 rounded-tr-lg rounded-bl-sm px-2.5 py-1 flex items-baseline gap-1.5 shadow-lg">
              <span className="font-display text-lg font-black text-cyan-400 leading-none">+</span>
              <span
                className={`font-display text-xl font-extrabold font-mono-tabular leading-none ${
                  hud.hp <= 30
                    ? 'text-rose-400'
                    : hud.hp <= 60
                      ? 'text-amber-300'
                      : 'text-white'
                }`}
              >
                {Math.max(0, Math.ceil(hud.hp))}
              </span>
            </div>
          </div>

          <div className="pointer-events-none fixed bottom-2.5 right-3 z-[15]">
            <div className="bg-zinc-950/80 border-t-2 border-l-2 border-violet-400/80 rounded-tl-lg rounded-br-sm px-3 py-1 text-right shadow-lg">
              {hud.activeSlotIsTactical ? (
                <>
                  <div className="text-[9px] font-bold tracking-wider text-slate-300 uppercase leading-none mb-0.5">
                    {tacticalSpec.shortName} · <span className="text-amber-300">THROW</span>
                  </div>
                  <div className="flex items-baseline justify-end gap-1">
                    <span
                      className={`font-display text-xl font-extrabold font-mono-tabular leading-none ${
                        hud.tacticalAmmo === 0 ? 'text-red-400' : 'text-white'
                      }`}
                    >
                      {hud.tacticalAmmo}
                    </span>
                    <span className="text-slate-400 font-mono-tabular text-[11px] font-bold">
                      / {hud.tacticalMax}
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="text-[9px] font-bold tracking-wider text-slate-300 uppercase leading-none mb-0.5">
                    {spec.japaneseName} · <span className="text-[#4fd1c5]">{fireModeLabel}</span>
                  </div>
                  <div className="flex items-baseline justify-end gap-1">
                    <span
                      className={`font-display text-xl font-extrabold font-mono-tabular leading-none ${
                        hud.ammo === 0
                          ? 'text-red-400'
                          : hud.ammo <= Math.ceil(hud.magSize * 0.25)
                            ? 'text-amber-300'
                            : 'text-white'
                      }`}
                    >
                      {hud.ammo}
                    </span>
                    <span className="text-slate-400 font-mono-tabular text-[11px] font-bold">
                      / {hud.reserve}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      )}

      {/* Bottom Weapon Switch Bar (tap or click weapon 1 / weapon 2 to switch, repositionable in layout mode) */}
      {hud.alive && !room?.winnerId && (
        <div
          style={
            mobileControlsEnabled
              ? {
                  left: `${weaponBarPlacement.xPct}%`,
                  top: `${weaponBarPlacement.yPct}%`,
                  transform: `translate(-50%, -50%) scale(${weaponBarPlacement.scale})`,
                }
              : undefined
          }
          className={`pointer-events-auto fixed touch-none flex items-center gap-1.5 bg-zinc-950/85 border border-white/15 rounded-xl p-1 shadow-xl backdrop-blur-xs ${
            mobileControlsEnabled
              ? editingLayout
                ? selectedControlId === 'weaponBar'
                  ? 'z-[24] ring-2 ring-amber-400 ring-offset-2 ring-offset-black/70 cursor-grab active:cursor-grabbing'
                  : 'z-[24] ring-1 ring-dashed ring-[#4fd1c5]/80 cursor-grab active:cursor-grabbing'
                : 'z-[24]'
              : 'z-[24] bottom-4 left-1/2 -translate-x-1/2'
          }`}
          onPointerDown={
            editingLayout
              ? (e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  onSelectControlId('weaponBar');
                  barDragRef.current = {
                    pointerId: e.pointerId,
                    startX: e.clientX,
                    startY: e.clientY,
                    origXPct: weaponBarPlacement.xPct,
                    origYPct: weaponBarPlacement.yPct,
                  };
                }
              : undefined
          }
          onPointerMove={
            editingLayout
              ? (e) => {
                  const drag = barDragRef.current;
                  if (!drag || drag.pointerId !== e.pointerId) return;
                  e.stopPropagation();
                  const w = Math.max(window.innerWidth, 1);
                  const h = Math.max(window.innerHeight, 1);
                  onUpdateControlPlacement('weaponBar', {
                    xPct: clamp(drag.origXPct + ((e.clientX - drag.startX) / w) * 100, 10, 90),
                    yPct: clamp(drag.origYPct + ((e.clientY - drag.startY) / h) * 100, 10, 95),
                  });
                }
              : undefined
          }
          onPointerUp={
            editingLayout
              ? (e) => {
                  if (barDragRef.current?.pointerId === e.pointerId) {
                    barDragRef.current = null;
                  }
                }
              : undefined
          }
          onPointerCancel={
            editingLayout
              ? () => {
                  barDragRef.current = null;
                }
              : undefined
          }
        >
          {hud.equippedWeapons.map((eqId, idx) => {
            const wSpec = WEAPONS[eqId];
            const active = !hud.activeSlotIsTactical && hud.weaponId === eqId;
            return (
              <button
                key={`${eqId}-${idx}`}
                type="button"
                onTouchStart={
                  editingLayout
                    ? undefined
                    : (e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        barTouchTapRef.current = performance.now();
                        onSelectWeapon(eqId);
                      }
                }
                onClick={
                  editingLayout
                    ? undefined
                    : (e) => {
                        e.stopPropagation();
                        if (performance.now() - barTouchTapRef.current < 450) return;
                        onSelectWeapon(eqId);
                      }
                }
                className={`touch-none flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg transition-colors cursor-pointer select-none whitespace-nowrap ${
                  active
                    ? 'bg-[#4fd1c5] text-slate-950 font-extrabold shadow-sm'
                    : 'bg-[#171324] hover:bg-white/10 text-slate-200 font-semibold border border-white/10'
                }`}
              >
                <span
                  className={`font-mono-tabular text-[10px] font-extrabold px-1 rounded ${
                    active ? 'bg-slate-950/20 text-slate-950' : 'bg-white/10 text-amber-300'
                  }`}
                >
                  {idx + 1}
                </span>
                <WeaponSilhouette
                  id={eqId}
                  active={active}
                  className="w-7 h-3 sm:w-10 sm:h-4 shrink-0"
                />
                <span className="text-[10px] sm:text-xs max-w-[58px] sm:max-w-[106px] truncate">
                  {wSpec.japaneseName}
                </span>
              </button>
            );
          })}

          {/* Slot 3: Throwable Tactical Gear */}
          <button
            type="button"
            onTouchStart={
              editingLayout
                ? undefined
                : (e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    barTouchTapRef.current = performance.now();
                    onSelectTacticalSlot();
                  }
            }
            onClick={
              editingLayout
                ? undefined
                : (e) => {
                    e.stopPropagation();
                    if (performance.now() - barTouchTapRef.current < 450) return;
                    onSelectTacticalSlot();
                  }
            }
            className={`touch-none flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg transition-colors cursor-pointer select-none whitespace-nowrap ${
              hud.activeSlotIsTactical
                ? 'bg-[#4fd1c5] text-slate-950 font-extrabold shadow-sm'
                : hud.tacticalAmmo <= 0 && hud.room
                  ? 'bg-[#171324]/70 text-slate-500 border border-white/5 opacity-65'
                  : 'bg-[#171324] hover:bg-white/10 text-slate-200 font-semibold border border-white/10'
            }`}
          >
            <span
              className={`font-mono-tabular text-[10px] font-extrabold px-1 rounded ${
                hud.activeSlotIsTactical
                  ? 'bg-slate-950/20 text-slate-950'
                  : 'bg-white/10 text-amber-300'
              }`}
            >
              3
            </span>
            <TacticalSilhouette
              id={hud.equippedTactical}
              active={hud.activeSlotIsTactical}
              className="w-4 h-4 shrink-0"
            />
            <span className="text-[10px] sm:text-xs max-w-[56px] sm:max-w-[90px] truncate">
              {tacticalSpec.shortName}
            </span>
            <span
              className={`font-mono-tabular text-[10px] font-extrabold px-1 rounded ${
                hud.activeSlotIsTactical
                  ? 'bg-slate-950/20 text-slate-950'
                  : 'bg-white/10 text-[#4fd1c5]'
              }`}
            >
              ×{hud.tacticalAmmo}
            </span>
          </button>
        </div>
      )}

      {/* Desktop Bottom-Right Ammo Counter */}
      {!mobileControlsEnabled && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-end justify-end p-5">
          <div className="bg-zinc-950/85 border border-white/12 rounded-lg text-right px-4 py-2.5 min-w-[148px]">
            {hud.activeSlotIsTactical ? (
              <>
                <div className="flex items-baseline justify-end gap-1.5">
                  <span
                    className={`font-display text-3xl font-bold font-mono-tabular leading-none ${
                      hud.tacticalAmmo === 0 ? 'text-red-400' : 'text-white'
                    }`}
                  >
                    {hud.tacticalAmmo}
                  </span>
                  <span className="text-zinc-500 font-mono-tabular text-sm">
                    / {hud.tacticalMax}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-zinc-400 font-mono-tabular">
                  {tacticalSpec.shortName} · [G] / クリック投擲
                </div>
              </>
            ) : (
              <>
                <div className="flex items-baseline justify-end gap-1.5">
                  <span
                    className={`font-display text-3xl font-bold font-mono-tabular leading-none ${
                      hud.ammo === 0
                        ? 'text-red-400'
                        : hud.ammo <= Math.ceil(hud.magSize * 0.25)
                          ? 'text-amber-400'
                          : 'text-white'
                    }`}
                  >
                    {hud.ammo}
                  </span>
                  <span className="text-zinc-500 font-mono-tabular text-sm">/ {hud.reserve}</span>
                </div>
                <div className="mt-0.5 text-[11px] text-zinc-400 font-mono-tabular">
                  {fireModeLabel} · MAG {hud.magSize} · {spec.country}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
