import {
  Check,
  ChevronsDown,
  ChevronsUp,
  Crosshair,
  Move,
  RotateCcw,
  RotateCw,
  Settings,
  SlidersHorizontal,
  Smartphone,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { HudControlId, HudControlPlacement, HudLayoutMap } from '../game/hudLayout';
import { HUD_CONTROL_LABELS } from '../game/hudLayout';
import type { FireMode } from '../game/types';

interface MobileControlsProps {
  alive?: boolean;
  isAiming: boolean;
  fireMode?: FireMode;
  canToggleFireMode?: boolean;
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
  onMove: (strafe: number, forward: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onFiringChange: (firing: boolean, fromTouch?: boolean) => void;
  onToggleAim: () => void;
  onJump: () => void;
  onSlide: () => void;
  onReload: () => void;
  onToggleFireMode?: () => void;
  onOpenArmory: () => void;
}

const STICK_MAX_RADIUS = 44;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function MobileControls({
  alive = true,
  isAiming,
  fireMode,
  canToggleFireMode = false,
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
  onMove,
  onLookDelta,
  onFiringChange,
  onToggleAim,
  onJump,
  onSlide,
  onReload,
  onToggleFireMode,
  onOpenArmory,
}: MobileControlsProps) {
  const [knobPos, setKnobPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [firingActive, setFiringActive] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const stickRef = useRef<HTMLDivElement | null>(null);
  const stickTouchId = useRef<number | null>(null);
  const lookTouchId = useRef<number | null>(null);
  const lookLastPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const fireTouchId = useRef<number | null>(null);
  const fireLastPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const mouseFiringRef = useRef(false);
  const mouseFireLastPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const mouseLookRef = useRef(false);
  const mouseLookLastPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const mouseStickRef = useRef(false);
  const lastTouchTapRef = useRef<number>(0);

  const dragRef = useRef<{
    id: HudControlId;
    pointerId: number;
    startX: number;
    startY: number;
    origXPct: number;
    origYPct: number;
  } | null>(null);

  const clearAllActiveTouches = () => {
    stickTouchId.current = null;
    lookTouchId.current = null;
    fireTouchId.current = null;
    mouseFiringRef.current = false;
    mouseLookRef.current = false;
    mouseStickRef.current = false;
    dragRef.current = null;
    setKnobPos({ x: 0, y: 0 });
    setFiringActive(false);
    onMove(0, 0);
    onFiringChange(false, false);
  };

  useEffect(() => {
    const handleVisibilityOrBlur = () => {
      stickTouchId.current = null;
      lookTouchId.current = null;
      fireTouchId.current = null;
      mouseFiringRef.current = false;
      mouseLookRef.current = false;
      mouseStickRef.current = false;
      dragRef.current = null;
      setKnobPos({ x: 0, y: 0 });
      setFiringActive(false);
      onMove(0, 0);
      onFiringChange(false, false);
    };
    const handleWindowMouseMove = (e: MouseEvent) => {
      if (mouseFiringRef.current) {
        const dx = e.clientX - mouseFireLastPos.current.x;
        const dy = e.clientY - mouseFireLastPos.current.y;
        mouseFireLastPos.current = { x: e.clientX, y: e.clientY };
        onLookDelta(dx, dy);
      } else if (mouseLookRef.current) {
        const dx = e.clientX - mouseLookLastPos.current.x;
        const dy = e.clientY - mouseLookLastPos.current.y;
        mouseLookLastPos.current = { x: e.clientX, y: e.clientY };
        onLookDelta(dx, dy);
      }
      if (mouseStickRef.current) {
        updateStickFromClient(e.clientX, e.clientY);
      }
    };
    const handleWindowMouseUp = () => {
      if (mouseFiringRef.current) {
        mouseFiringRef.current = false;
        setFiringActive(false);
        onFiringChange(false, false);
      }
      mouseLookRef.current = false;
      if (mouseStickRef.current) {
        mouseStickRef.current = false;
        setKnobPos({ x: 0, y: 0 });
        onMove(0, 0);
      }
    };
    window.addEventListener('blur', handleVisibilityOrBlur);
    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    document.addEventListener('visibilitychange', handleVisibilityOrBlur);
    return () => {
      window.removeEventListener('blur', handleVisibilityOrBlur);
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
      document.removeEventListener('visibilitychange', handleVisibilityOrBlur);
      onMove(0, 0);
      onFiringChange(false, false);
    };
  }, [onMove, onLookDelta, onFiringChange]);

  useEffect(() => {
    if (editingLayout || showSettings) {
      stickTouchId.current = null;
      lookTouchId.current = null;
      fireTouchId.current = null;
      mouseFiringRef.current = false;
      mouseLookRef.current = false;
      mouseStickRef.current = false;
      setKnobPos({ x: 0, y: 0 });
      setFiringActive(false);
      onMove(0, 0);
      onFiringChange(false, false);
    }
  }, [editingLayout, showSettings, onMove, onFiringChange]);

  const uiTapStartRef = useRef<{ id: number; x: number; y: number } | null>(null);

  const makeTapHandlers = (action: () => void) => ({
    onTouchStart: (e: React.TouchEvent<HTMLElement>) => {
      e.stopPropagation();
      lastTouchTapRef.current = performance.now();
      action();
    },
    onClick: (e: React.MouseEvent<HTMLElement>) => {
      e.stopPropagation();
      if (performance.now() - lastTouchTapRef.current < 650) return;
      action();
    },
    onContextMenu: (e: React.MouseEvent<HTMLElement>) => {
      e.preventDefault();
    },
  });

  const makeUiTapHandlers = (action: () => void) => ({
    onTouchStart: (e: React.TouchEvent<HTMLElement>) => {
      e.stopPropagation();
      const t = e.changedTouches[0];
      if (t) {
        uiTapStartRef.current = { id: t.identifier, x: t.clientX, y: t.clientY };
      }
    },
    onTouchEnd: (e: React.TouchEvent<HTMLElement>) => {
      e.stopPropagation();
      const start = uiTapStartRef.current;
      let matched: React.Touch | undefined;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const cand = e.changedTouches[i];
        if (!start || cand.identifier === start.id) {
          matched = cand;
          break;
        }
      }
      uiTapStartRef.current = null;
      if (!matched) return;
      if (!start || Math.hypot(matched.clientX - start.x, matched.clientY - start.y) < 22) {
        e.preventDefault();
        lastTouchTapRef.current = performance.now();
        action();
      }
    },
    onTouchCancel: () => {
      uiTapStartRef.current = null;
    },
    onClick: (e: React.MouseEvent<HTMLElement>) => {
      e.stopPropagation();
      if (performance.now() - lastTouchTapRef.current < 650) return;
      action();
    },
    onContextMenu: (e: React.MouseEvent<HTMLElement>) => {
      e.preventDefault();
    },
  });

  const hasTouchId = (touches: React.TouchList, id: number | null): boolean => {
    if (id === null) return false;
    for (let i = 0; i < touches.length; i++) {
      if (touches[i].identifier === id) return true;
    }
    return false;
  };

  const updateStickFromClient = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const scale = hudLayout.stick.scale || 1;
    const maxR = STICK_MAX_RADIUS * scale;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobPos({ x: dx / scale, y: dy / scale });
    onMove(dx / maxR, -dy / maxR);
  };

  const makeDragHandlers = (id: HudControlId) => {
    if (!editingLayout) return {};
    return {
      onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
        e.stopPropagation();
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        onSelectControlId(id);
        dragRef.current = {
          id,
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          origXPct: hudLayout[id].xPct,
          origYPct: hudLayout[id].yPct,
        };
      },
      onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
        const drag = dragRef.current;
        if (!drag || drag.id !== id || drag.pointerId !== e.pointerId) return;
        e.stopPropagation();
        const w = Math.max(window.innerWidth, 1);
        const h = Math.max(window.innerHeight, 1);
        const dxPct = ((e.clientX - drag.startX) / w) * 100;
        const dyPct = ((e.clientY - drag.startY) / h) * 100;
        onUpdateControlPlacement(id, {
          xPct: clamp(drag.origXPct + dxPct, 5, 95),
          yPct: clamp(drag.origYPct + dyPct, 8, 95),
        });
      },
      onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
        if (dragRef.current?.pointerId === e.pointerId) {
          dragRef.current = null;
        }
      },
      onPointerCancel: () => {
        dragRef.current = null;
      },
    };
  };

  const placementStyle = (id: HudControlId): React.CSSProperties => {
    const p = hudLayout[id];
    return {
      left: `${p.xPct}%`,
      top: `${p.yPct}%`,
      transform: `translate(-50%, -50%) scale(${p.scale})`,
      WebkitTouchCallout: 'none',
      WebkitUserSelect: 'none',
    };
  };

  const editHighlight = (id: HudControlId) =>
    editingLayout
      ? selectedControlId === id
        ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-black/70 cursor-grab active:cursor-grabbing'
        : 'ring-1 ring-dashed ring-[#4fd1c5]/80 cursor-grab active:cursor-grabbing'
      : '';

  const selectedPlacement = hudLayout[selectedControlId];

  return (
    <div className="fixed inset-0 pointer-events-none select-none touch-none z-[15]">
      {/* Top-Left Armory & Quick Settings Buttons (hidden while editing layout) */}
      {!editingLayout && (
        <div className="pointer-events-auto fixed top-3 left-3 flex items-center gap-1.5 z-[28]">
          <button
            type="button"
            {...makeUiTapHandlers(() => {
              clearAllActiveTouches();
              onOpenArmory();
            })}
            className="touch-manipulation flex items-center gap-1 px-2.5 py-2 rounded-lg bg-zinc-950/85 border border-white/20 text-[11px] font-bold text-slate-100 active:bg-white/20 cursor-pointer"
          >
            <Wrench className="w-3.5 h-3.5 text-[#4fd1c5]" />
            <span>武器</span>
          </button>

          <button
            type="button"
            {...makeUiTapHandlers(() => setShowSettings(true))}
            className="touch-manipulation flex items-center gap-1 px-2.5 py-2 rounded-lg bg-zinc-950/85 border border-white/20 text-[11px] font-bold text-slate-100 active:bg-white/20 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-amber-400" />
            <span>感度・配置</span>
          </button>
        </div>
      )}

      {/* Layout Edit Mode Backdrop & Top Floating Toolbar */}
      {editingLayout && (
        <>
          <div className="pointer-events-auto fixed inset-0 z-[14] bg-black/50 backdrop-blur-[1px]" />
          <div className="pointer-events-auto fixed top-3 left-1/2 -translate-x-1/2 z-[35] w-[94vw] max-w-md bg-[#161224]/95 border border-[#4fd1c5]/60 rounded-xl p-3 shadow-2xl">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#4fd1c5]">
                <Move className="w-4 h-4" />
                <span>ボタン配置カスタマイズ</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  {...makeUiTapHandlers(onResetHudLayout)}
                  className="touch-manipulation flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-bold text-slate-200 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>リセット</span>
                </button>
                <button
                  type="button"
                  {...makeUiTapHandlers(() => onSetEditingLayout(false))}
                  className="touch-manipulation flex items-center gap-1 px-3 py-1 rounded-md bg-[#4fd1c5] hover:bg-[#6ae0d5] text-slate-950 text-[11px] font-extrabold cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>完了</span>
                </button>
              </div>
            </div>

            <div className="mt-2 flex items-center justify-between gap-3">
              <div className="text-[11px] text-slate-300 truncate">
                選択中:{' '}
                <span className="font-bold text-amber-300">
                  {HUD_CONTROL_LABELS[selectedControlId]}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[10px] text-slate-400">サイズ</span>
                <input
                  type="range"
                  aria-label="ボタンサイズ"
                  min={0.7}
                  max={1.45}
                  step={0.05}
                  value={selectedPlacement.scale}
                  onChange={(e) =>
                    onUpdateControlPlacement(selectedControlId, {
                      scale: parseFloat(e.target.value),
                    })
                  }
                  className="w-24 accent-amber-400 cursor-pointer"
                />
                <span className="text-[11px] font-mono-tabular text-amber-300 w-9 text-right">
                  {Math.round(selectedPlacement.scale * 100)}%
                </span>
              </div>
            </div>
            <p className="mt-1 text-[10px] text-slate-400">
              各ボタンをドラッグして好きな位置に移動できます（下の武器切替バーも移動できます）
            </p>
          </div>
        </>
      )}

      {/* Right-Half Invisible Look Pad (active only during normal play) */}
      {alive && !editingLayout && !showSettings && (
        <div
          className="pointer-events-auto touch-none select-none fixed inset-y-0 right-0 left-[34%] z-[12]"
          onContextMenu={(e) => e.preventDefault()}
          onTouchStart={(e) => {
            lastTouchTapRef.current = performance.now();
            if (lookTouchId.current !== null && !hasTouchId(e.touches, lookTouchId.current)) {
              lookTouchId.current = null;
            }
            if (lookTouchId.current !== null) return;
            const t = e.changedTouches[0];
            if (!t) return;
            lookTouchId.current = t.identifier;
            lookLastPos.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchMove={(e) => {
            if (lookTouchId.current === null) return;
            for (let i = 0; i < e.changedTouches.length; i++) {
              const t = e.changedTouches[i];
              if (t.identifier === lookTouchId.current) {
                const dx = t.clientX - lookLastPos.current.x;
                const dy = t.clientY - lookLastPos.current.y;
                lookLastPos.current = { x: t.clientX, y: t.clientY };
                onLookDelta(dx, dy);
                break;
              }
            }
          }}
          onTouchEnd={(e) => {
            if (e.touches.length === 0 || !hasTouchId(e.touches, lookTouchId.current)) {
              lookTouchId.current = null;
            }
          }}
          onTouchCancel={() => {
            lookTouchId.current = null;
          }}
          onMouseDown={(e) => {
            if (e.button !== 0 || performance.now() - lastTouchTapRef.current < 700) return;
            e.stopPropagation();
            e.preventDefault();
            mouseLookRef.current = true;
            mouseLookLastPos.current = { x: e.clientX, y: e.clientY };
          }}
        />
      )}

      {/* Combat Controls (stick, fire, ads, jump, slide, reload) */}
      {(alive || editingLayout) && (
        <>
          {/* Virtual Movement Thumbstick */}
          <div
            ref={stickRef}
            style={placementStyle('stick')}
            className={`pointer-events-auto touch-none select-none fixed z-[16] w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-white/10 border-2 border-white/55 flex items-center justify-center backdrop-blur-[2px] ${editHighlight('stick')}`}
            {...makeDragHandlers('stick')}
            onContextMenu={(e) => e.preventDefault()}
            onTouchStart={
              editingLayout
                ? undefined
                : (e) => {
                    e.stopPropagation();
                    lastTouchTapRef.current = performance.now();
                    if (
                      stickTouchId.current !== null &&
                      !hasTouchId(e.touches, stickTouchId.current)
                    ) {
                      stickTouchId.current = null;
                    }
                    if (stickTouchId.current !== null) return;
                    const t = e.changedTouches[0];
                    if (!t) return;
                    stickTouchId.current = t.identifier;
                    updateStickFromClient(t.clientX, t.clientY);
                  }
            }
            onTouchMove={
              editingLayout
                ? undefined
                : (e) => {
                    e.stopPropagation();
                    if (stickTouchId.current === null) return;
                    for (let i = 0; i < e.changedTouches.length; i++) {
                      const t = e.changedTouches[i];
                      if (t.identifier === stickTouchId.current) {
                        updateStickFromClient(t.clientX, t.clientY);
                        break;
                      }
                    }
                  }
            }
            onTouchEnd={
              editingLayout
                ? undefined
                : (e) => {
                    e.stopPropagation();
                    if (
                      e.touches.length === 0 ||
                      !hasTouchId(e.touches, stickTouchId.current)
                    ) {
                      stickTouchId.current = null;
                      setKnobPos({ x: 0, y: 0 });
                      onMove(0, 0);
                    }
                  }
            }
            onTouchCancel={
              editingLayout
                ? undefined
                : () => {
                    stickTouchId.current = null;
                    setKnobPos({ x: 0, y: 0 });
                    onMove(0, 0);
                  }
            }
            onMouseDown={
              editingLayout
                ? undefined
                : (e) => {
                    if (e.button !== 0 || performance.now() - lastTouchTapRef.current < 700) return;
                    e.stopPropagation();
                    e.preventDefault();
                    mouseStickRef.current = true;
                    updateStickFromClient(e.clientX, e.clientY);
                  }
            }
          >
            <div
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-violet-500/90 border-2 border-white/95 shadow-lg pointer-events-none"
              style={{
                transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
              }}
            />
            {editingLayout && (
              <span className="pointer-events-none absolute -bottom-4 text-[9px] font-bold text-white bg-black/75 px-1.5 rounded">
                移動
              </span>
            )}
          </div>

          {/* Fire Button (supports continuous touch/mouse hold + drag-aiming while firing) */}
          <button
            type="button"
            aria-label="射撃"
            style={placementStyle('fire')}
            className={`pointer-events-auto touch-none select-none fixed z-[16] w-[70px] h-[70px] sm:w-[76px] sm:h-[76px] rounded-full border-2 flex flex-col items-center justify-center font-display font-extrabold text-xs shadow-xl transition-transform ${
              firingActive
                ? 'bg-red-500 border-white text-white scale-95'
                : 'bg-red-600/90 border-red-300/60 text-white'
            } ${editHighlight('fire')}`}
            {...makeDragHandlers('fire')}
            onContextMenu={(e) => e.preventDefault()}
            onTouchStart={
              editingLayout
                ? undefined
                : (e) => {
                    e.stopPropagation();
                    lastTouchTapRef.current = performance.now();
                    if (
                      fireTouchId.current !== null &&
                      !hasTouchId(e.touches, fireTouchId.current)
                    ) {
                      fireTouchId.current = null;
                    }
                    const t = e.changedTouches[0];
                    if (t) {
                      fireTouchId.current = t.identifier;
                      fireLastPos.current = { x: t.clientX, y: t.clientY };
                    }
                    setFiringActive(true);
                    onFiringChange(true, true);
                  }
            }
            onTouchMove={
              editingLayout
                ? undefined
                : (e) => {
                    e.stopPropagation();
                    if (fireTouchId.current === null) return;
                    for (let i = 0; i < e.changedTouches.length; i++) {
                      const t = e.changedTouches[i];
                      if (t.identifier === fireTouchId.current) {
                        const dx = t.clientX - fireLastPos.current.x;
                        const dy = t.clientY - fireLastPos.current.y;
                        fireLastPos.current = { x: t.clientX, y: t.clientY };
                        onLookDelta(dx, dy);
                        break;
                      }
                    }
                  }
            }
            onTouchEnd={
              editingLayout
                ? undefined
                : (e) => {
                    e.stopPropagation();
                    if (
                      e.touches.length === 0 ||
                      !hasTouchId(e.touches, fireTouchId.current)
                    ) {
                      fireTouchId.current = null;
                      setFiringActive(false);
                      onFiringChange(false, true);
                    }
                  }
            }
            onTouchCancel={
              editingLayout
                ? undefined
                : () => {
                    fireTouchId.current = null;
                    setFiringActive(false);
                    onFiringChange(false, true);
                  }
            }
            onMouseDown={
              editingLayout
                ? undefined
                : (e) => {
                    if (e.button !== 0 || performance.now() - lastTouchTapRef.current < 700) return;
                    e.stopPropagation();
                    e.preventDefault();
                    mouseFiringRef.current = true;
                    mouseFireLastPos.current = { x: e.clientX, y: e.clientY };
                    setFiringActive(true);
                    onFiringChange(true, false);
                  }
            }
          >
            <svg viewBox="0 0 24 24" className="w-6 h-6 pointer-events-none" aria-hidden="true">
              <path
                d="M15.8 4.8c1.9-1.1 3.7-1.1 4.2-.6s.5 2.3-.6 4.2l-5.7 5.7-3.6-3.6 5.7-5.7zm-6.8 6.8l3.6 3.6-2.4 2.4-3.6-3.6 2.4-2.4zm-3.4 3.4l3.6 3.6-1.4 1.4-3.6-3.6 1.4-1.4z"
                fill="currentColor"
              />
            </svg>
            <span className="text-[9px] leading-none mt-0.5 pointer-events-none opacity-85">FIRE</span>
          </button>

          {/* ADS Toggle */}
          <button
            type="button"
            aria-label="覗く (ADS)"
            style={placementStyle('ads')}
            className={`pointer-events-auto touch-none select-none fixed z-[16] w-[48px] h-[48px] rounded-full border flex flex-col items-center justify-center text-[10px] font-bold shadow-lg ${
              isAiming
                ? 'bg-[#4fd1c5] border-white text-slate-950'
                : 'bg-zinc-900/65 border-white/25 text-white'
            } ${editHighlight('ads')}`}
            {...(editingLayout ? makeDragHandlers('ads') : makeTapHandlers(onToggleAim))}
          >
            <Crosshair className="w-5 h-5 pointer-events-none" />
            {editingLayout && <span className="text-[8px] pointer-events-none">ADS</span>}
          </button>

          {/* Jump */}
          <button
            type="button"
            aria-label="ジャンプ"
            style={placementStyle('jump')}
            className={`pointer-events-auto touch-none select-none fixed z-[16] w-[48px] h-[48px] rounded-full bg-indigo-600/85 border border-indigo-200/55 text-white text-[11px] font-bold active:bg-indigo-400 flex flex-col items-center justify-center shadow-lg ${editHighlight('jump')}`}
            {...(editingLayout ? makeDragHandlers('jump') : makeTapHandlers(onJump))}
          >
            <ChevronsUp className="w-5 h-5 pointer-events-none text-slate-950" strokeWidth={2.8} />
            {editingLayout && <span className="text-[8px] pointer-events-none">JUMP</span>}
          </button>

          {/* Slide */}
          <button
            type="button"
            aria-label="スライド"
            style={placementStyle('slide')}
            className={`pointer-events-auto touch-none select-none fixed z-[16] w-[48px] h-[48px] rounded-full bg-emerald-500/80 border border-emerald-200/55 text-slate-950 text-[10px] font-bold active:bg-emerald-300 flex flex-col items-center justify-center shadow-lg ${editHighlight('slide')}`}
            {...(editingLayout ? makeDragHandlers('slide') : makeTapHandlers(onSlide))}
          >
            <ChevronsDown className="w-5 h-5 pointer-events-none text-slate-950" strokeWidth={2.8} />
            {editingLayout && <span className="text-[8px] pointer-events-none">SLIDE</span>}
          </button>

          {/* Reload */}
          <button
            type="button"
            aria-label="リロード"
            style={placementStyle('reload')}
            className={`pointer-events-auto touch-none select-none fixed z-[16] w-[46px] h-[46px] rounded-full bg-zinc-900/65 border border-white/25 text-white text-[10px] font-bold active:bg-white/20 flex flex-col items-center justify-center shadow-lg ${editHighlight('reload')}`}
            {...(editingLayout ? makeDragHandlers('reload') : makeTapHandlers(onReload))}
          >
            <RotateCw className="w-4 h-4 pointer-events-none text-slate-100" />
            {editingLayout && <span className="text-[8px] pointer-events-none">RELOAD</span>}
          </button>
        </>
      )}

      {/* Quick In-Game Settings Modal (Sensitivity + Layout Editor Trigger) */}
      {showSettings && !editingLayout && (
        <div
          className="pointer-events-auto fixed inset-0 z-[40] flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
          onTouchStart={(e) => {
            if (e.target === e.currentTarget) {
              e.stopPropagation();
              e.preventDefault();
              lastTouchTapRef.current = performance.now();
              setShowSettings(false);
            }
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && performance.now() - lastTouchTapRef.current >= 450) {
              setShowSettings(false);
            }
          }}
        >
          <div
            className="w-full max-w-sm bg-[#161224]/95 border border-white/15 rounded-2xl p-4 sm:p-5 shadow-2xl text-slate-100"
            onTouchStart={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                <SlidersHorizontal className="w-4 h-4 text-[#4fd1c5]" />
                <span>ゲーム内設定</span>
              </div>
              <button
                type="button"
                {...makeUiTapHandlers(() => setShowSettings(false))}
                className="touch-manipulation p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sensitivity Slider */}
            <div className="mt-4 bg-[#100d1b] border border-white/10 rounded-xl p-3">
              <div className="flex items-center justify-between text-xs font-bold mb-2">
                <span className="text-slate-300">視点感度</span>
                <span className="font-mono-tabular text-[#4fd1c5] text-sm">
                  {sensitivity.toFixed(2)}x
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  {...makeUiTapHandlers(() =>
                    onSensitivityChange(Math.max(0.2, Math.round((sensitivity - 0.1) * 100) / 100))
                  )}
                  className="touch-manipulation w-8 h-8 rounded-lg bg-[#1d1730] border border-white/15 text-sm font-bold text-slate-200 active:bg-white/20 cursor-pointer"
                >
                  -
                </button>
                <input
                  type="range"
                  aria-label="視点感度"
                  min={0.2}
                  max={3.0}
                  step={0.05}
                  value={sensitivity}
                  onChange={(e) => onSensitivityChange(parseFloat(e.target.value))}
                  className="touch-pan-x flex-1 accent-[#4fd1c5] cursor-pointer"
                />
                <button
                  type="button"
                  {...makeUiTapHandlers(() =>
                    onSensitivityChange(Math.min(3.0, Math.round((sensitivity + 0.1) * 100) / 100))
                  )}
                  className="touch-manipulation w-8 h-8 rounded-lg bg-[#1d1730] border border-white/15 text-sm font-bold text-slate-200 active:bg-white/20 cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="mt-3 grid grid-cols-1 gap-2">
              {canToggleFireMode && onToggleFireMode && fireMode && (
                <button
                  type="button"
                  {...makeUiTapHandlers(onToggleFireMode)}
                  className="touch-manipulation flex items-center justify-between py-2 px-4 rounded-xl bg-[#211b34] border border-white/15 text-xs font-bold text-slate-100 cursor-pointer"
                >
                  <span>射撃モード切替</span>
                  <span className="font-mono-tabular text-[#4fd1c5]">
                    {fireMode === 'auto' ? 'フルオート (AUTO)' : '単発 (SEMI)'}
                  </span>
                </button>
              )}

              <button
                type="button"
                {...makeUiTapHandlers(() => {
                  setShowSettings(false);
                  onSetEditingLayout(true);
                })}
                className="touch-manipulation flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#4fd1c5] hover:bg-[#6ae0d5] text-slate-950 font-extrabold text-xs cursor-pointer"
              >
                <Move className="w-4 h-4" />
                <span>ボタンの位置・サイズをカスタマイズ</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  {...makeUiTapHandlers(onToggleMute)}
                  className="touch-manipulation flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#211b34] border border-white/15 text-xs font-bold text-slate-200 cursor-pointer"
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{muted ? 'ミュート中' : '音声ON'}</span>
                </button>

                <button
                  type="button"
                  {...makeUiTapHandlers(() => {
                    setShowSettings(false);
                    onToggleMobileControls();
                  })}
                  className="touch-manipulation flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#211b34] border border-white/15 text-xs font-bold text-slate-200 cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5 text-[#4fd1c5]" />
                  <span>タッチ操作 OFF</span>
                </button>
              </div>

              <button
                type="button"
                {...makeUiTapHandlers(() => {
                  clearAllActiveTouches();
                  setShowSettings(false);
                  onOpenArmory();
                })}
                className="touch-manipulation flex items-center justify-center gap-1.5 py-2 px-4 rounded-xl bg-amber-400/15 border border-amber-400/50 text-amber-200 font-bold text-xs cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>武器カスタマイズへ戻る</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
