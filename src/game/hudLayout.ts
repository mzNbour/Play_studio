export type HudControlId =
  | 'stick'
  | 'fire'
  | 'ads'
  | 'jump'
  | 'slide'
  | 'reload'
  | 'weaponBar';

export interface HudControlPlacement {
  xPct: number;
  yPct: number;
  scale: number;
}

export type HudLayoutMap = Record<HudControlId, HudControlPlacement>;

export const HUD_CONTROL_LABELS: Record<HudControlId, string> = {
  stick: '移動スティック',
  fire: '射撃 (FIRE)',
  ads: '覗く (ADS)',
  jump: 'ジャンプ',
  slide: 'スライド',
  reload: 'リロード',
  weaponBar: '武器切替バー',
};

export const HUD_CONTROL_ORDER: HudControlId[] = [
  'stick',
  'fire',
  'ads',
  'jump',
  'slide',
  'reload',
  'weaponBar',
];

export const DEFAULT_HUD_LAYOUT: HudLayoutMap = {
  stick: { xPct: 10, yPct: 68, scale: 1 },
  fire: { xPct: 86, yPct: 57, scale: 1 },
  ads: { xPct: 90.5, yPct: 40, scale: 1 },
  jump: { xPct: 94, yPct: 53, scale: 1 },
  slide: { xPct: 90.5, yPct: 80, scale: 1 },
  reload: { xPct: 82.5, yPct: 76, scale: 1 },
  weaponBar: { xPct: 50, yPct: 91, scale: 1 },
};

const HUD_LAYOUT_STORAGE_KEY = 'tactical_range_hud_layout_v2';
const SENSITIVITY_STORAGE_KEY = 'tactical_range_sensitivity_v1';

export function cloneDefaultHudLayout(): HudLayoutMap {
  return {
    stick: { ...DEFAULT_HUD_LAYOUT.stick },
    fire: { ...DEFAULT_HUD_LAYOUT.fire },
    ads: { ...DEFAULT_HUD_LAYOUT.ads },
    jump: { ...DEFAULT_HUD_LAYOUT.jump },
    slide: { ...DEFAULT_HUD_LAYOUT.slide },
    reload: { ...DEFAULT_HUD_LAYOUT.reload },
    weaponBar: { ...DEFAULT_HUD_LAYOUT.weaponBar },
  };
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function loadHudLayout(): HudLayoutMap {
  const base = cloneDefaultHudLayout();
  try {
    const raw = localStorage.getItem(HUD_LAYOUT_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<Record<HudControlId, Partial<HudControlPlacement>>>;
    for (const id of HUD_CONTROL_ORDER) {
      const item = parsed[id];
      if (!item) continue;
      if (typeof item.xPct === 'number' && Number.isFinite(item.xPct)) {
        base[id].xPct = clamp(item.xPct, 5, 95);
      }
      if (typeof item.yPct === 'number' && Number.isFinite(item.yPct)) {
        base[id].yPct = clamp(item.yPct, 8, 95);
      }
      if (typeof item.scale === 'number' && Number.isFinite(item.scale)) {
        base[id].scale = clamp(item.scale, 0.7, 1.45);
      }
    }
    return base;
  } catch {
    return base;
  }
}

export function saveHudLayout(layout: HudLayoutMap): void {
  try {
    localStorage.setItem(HUD_LAYOUT_STORAGE_KEY, JSON.stringify(layout));
  } catch {
    // ignore storage failure
  }
}

export function loadSavedSensitivity(): number {
  try {
    const raw = localStorage.getItem(SENSITIVITY_STORAGE_KEY);
    if (!raw) return 1.0;
    const parsed = parseFloat(raw);
    if (!Number.isFinite(parsed)) return 1.0;
    return clamp(parsed, 0.2, 3.0);
  } catch {
    return 1.0;
  }
}

export function saveSensitivity(val: number): void {
  try {
    localStorage.setItem(SENSITIVITY_STORAGE_KEY, String(clamp(val, 0.2, 3.0)));
  } catch {
    // ignore storage failure
  }
}
