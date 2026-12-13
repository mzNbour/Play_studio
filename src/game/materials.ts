import * as THREE from 'three';
import type { SkinId } from './types';

function makeBrushedMetalTexture(baseHex: string, streakAlpha = 0.14): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y++) {
    const lum = Math.random() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${lum},${lum},${lum},${Math.random() * streakAlpha})`;
    ctx.fillRect(0, y, 256, 1);
  }
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 10 + Math.random() * 48;
    const lum = Math.random() > 0.5 ? 240 : 12;
    ctx.fillStyle = `rgba(${lum},${lum},${lum},0.055)`;
    ctx.fillRect(x, y, w, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStippleBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 8500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = Math.floor(70 + Math.random() * 155);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function makeKnurlBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#707070';
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = '#d4d4d4';
  ctx.lineWidth = 2;
  for (let i = -128; i < 256; i += 10) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + 128, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  return tex;
}

function makeCarbonWeaveTextures(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const cMap = document.createElement('canvas');
  cMap.width = 128;
  cMap.height = 128;
  const ctxM = cMap.getContext('2d')!;
  ctxM.fillStyle = '#15171c';
  ctxM.fillRect(0, 0, 128, 128);

  const cBump = document.createElement('canvas');
  cBump.width = 128;
  cBump.height = 128;
  const ctxB = cBump.getContext('2d')!;
  ctxB.fillStyle = '#606060';
  ctxB.fillRect(0, 0, 128, 128);

  const cell = 8;
  for (let y = 0; y < 128; y += cell) {
    for (let x = 0; x < 128; x += cell) {
      const diag = ((x + y) / cell) % 2 === 0;
      ctxM.fillStyle = diag ? '#2c313b' : '#181b21';
      ctxM.fillRect(x, y, cell - 1, cell - 1);
      ctxB.fillStyle = diag ? '#c8c8c8' : '#787878';
      ctxB.fillRect(x + 1, y + 1, cell - 2, cell - 2);
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 6);
  map.colorSpace = THREE.SRGBColorSpace;

  const bump = new THREE.CanvasTexture(cBump);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(6, 6);

  return { map, bump };
}

function makeFrostbiteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#7dd3fc');
  grad.addColorStop(0.5, '#0ea5e9');
  grad.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y++) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.08})`;
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWoodGrainTexture(base: string, dark: string, highlight: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 85; i++) {
    const y0 = (i / 85) * 256;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    const freq = 0.012 + Math.random() * 0.012;
    const amp = 3 + Math.random() * 7;
    const phase = Math.random() * Math.PI * 2;
    for (let x = 0; x <= 512; x += 8) {
      const y = y0 + Math.sin(x * freq + phase) * amp;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = i % 3 === 0 ? highlight : dark;
    ctx.globalAlpha = 0.14 + Math.random() * 0.18;
    ctx.lineWidth = 1 + Math.random() * 2.4;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = dark;
    ctx.globalAlpha = 0.12;
    ctx.fillRect(Math.random() * 512, Math.random() * 256, 8 + Math.random() * 18, 1);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBakeliteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#8b3a1c';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 45; i++) {
    ctx.beginPath();
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.ellipse(x, y, 18 + Math.random() * 40, 4 + Math.random() * 10, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(65, 22, 10, 0.25)' : 'rgba(182, 82, 34, 0.22)';
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface SkinMaterialPair {
  body: THREE.MeshPhysicalMaterial;
  accent: THREE.MeshPhysicalMaterial;
}

export interface GunMaterialLibrary {
  parkerizedSteel: THREE.MeshPhysicalMaterial;
  bluedSteel: THREE.MeshPhysicalMaterial;
  anodizedReceiver: THREE.MeshPhysicalMaterial;
  chromeSteel: THREE.MeshPhysicalMaterial;
  knurledSteel: THREE.MeshPhysicalMaterial;
  mattePolymer: THREE.MeshStandardMaterial;
  stippledPolymer: THREE.MeshStandardMaterial;
  darkRubber: THREE.MeshStandardMaterial;
  walnutWood: THREE.MeshStandardMaterial;
  laminatedWood: THREE.MeshStandardMaterial;
  bakelite: THREE.MeshPhysicalMaterial;
  brass: THREE.MeshPhysicalMaterial;
  copperJacket: THREE.MeshPhysicalMaterial;
  tritiumWhite: THREE.MeshStandardMaterial;
  tritiumGreen: THREE.MeshStandardMaterial;
  barrelBore: THREE.MeshStandardMaterial;
  skinPresets: Record<Exclude<SkinId, 'standard'>, SkinMaterialPair>;
  dispose: () => void;
}

export function createGunMaterialLibrary(maxAnisotropy: number): GunMaterialLibrary {
  const gunmetalTex = makeBrushedMetalTexture('#282c31', 0.14);
  gunmetalTex.anisotropy = maxAnisotropy;

  const anodizedTex = makeBrushedMetalTexture('#1c1f24', 0.1);
  anodizedTex.anisotropy = maxAnisotropy;

  const bluedTex = makeBrushedMetalTexture('#1f2630', 0.16);
  bluedTex.anisotropy = maxAnisotropy;

  const stippleTex = makeStippleBumpTexture();
  stippleTex.anisotropy = maxAnisotropy;

  const knurlTex = makeKnurlBumpTexture();
  knurlTex.anisotropy = maxAnisotropy;

  const carbon = makeCarbonWeaveTextures();
  carbon.map.anisotropy = maxAnisotropy;
  carbon.bump.anisotropy = maxAnisotropy;

  const frostTex = makeFrostbiteTexture();
  frostTex.anisotropy = maxAnisotropy;

  const goldTex = makeBrushedMetalTexture('#d4a63a', 0.18);
  goldTex.anisotropy = maxAnisotropy;

  const walnutTex = makeWoodGrainTexture('#5a341c', '#2e1609', '#774829');
  walnutTex.anisotropy = maxAnisotropy;

  const laminatedTex = makeWoodGrainTexture('#85431e', '#461e09', '#a65c2c');
  laminatedTex.anisotropy = maxAnisotropy;

  const bakeliteTex = makeBakeliteTexture();
  bakeliteTex.anisotropy = maxAnisotropy;

  const parkerizedSteel = new THREE.MeshPhysicalMaterial({
    map: gunmetalTex,
    color: 0xb8bec6,
    metalness: 0.86,
    roughness: 0.34,
    clearcoat: 0.1,
    clearcoatRoughness: 0.45,
  });

  const bluedSteel = new THREE.MeshPhysicalMaterial({
    map: bluedTex,
    color: 0xa4b0bf,
    metalness: 0.92,
    roughness: 0.22,
    anisotropy: 0.7,
    clearcoat: 0.2,
    clearcoatRoughness: 0.25,
  });

  const anodizedReceiver = new THREE.MeshPhysicalMaterial({
    map: anodizedTex,
    color: 0xc2c6cc,
    metalness: 0.78,
    roughness: 0.38,
    anisotropy: 0.45,
  });

  const chromeSteel = new THREE.MeshPhysicalMaterial({
    color: 0xd9dde2,
    metalness: 0.96,
    roughness: 0.14,
    anisotropy: 0.85,
  });

  const knurledSteel = new THREE.MeshPhysicalMaterial({
    map: gunmetalTex,
    color: 0x9aa2ad,
    metalness: 0.84,
    roughness: 0.36,
    bumpMap: knurlTex,
    bumpScale: 0.0035,
  });

  const mattePolymer = new THREE.MeshStandardMaterial({
    color: 0x1e2024,
    metalness: 0.06,
    roughness: 0.78,
  });

  const stippledPolymer = new THREE.MeshStandardMaterial({
    color: 0x191b1f,
    metalness: 0.05,
    roughness: 0.86,
    bumpMap: stippleTex,
    bumpScale: 0.0025,
  });

  const darkRubber = new THREE.MeshStandardMaterial({
    color: 0x141517,
    metalness: 0.02,
    roughness: 0.92,
  });

  const walnutWood = new THREE.MeshStandardMaterial({
    map: walnutTex,
    color: 0xffffff,
    metalness: 0.04,
    roughness: 0.56,
  });

  const laminatedWood = new THREE.MeshStandardMaterial({
    map: laminatedTex,
    color: 0xffffff,
    metalness: 0.04,
    roughness: 0.48,
  });

  const bakelite = new THREE.MeshPhysicalMaterial({
    map: bakeliteTex,
    color: 0xffffff,
    metalness: 0.08,
    roughness: 0.34,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
  });

  const brass = new THREE.MeshPhysicalMaterial({
    color: 0xd9b14c,
    metalness: 0.94,
    roughness: 0.2,
    anisotropy: 0.6,
  });

  const copperJacket = new THREE.MeshPhysicalMaterial({
    color: 0xc87442,
    metalness: 0.92,
    roughness: 0.24,
  });

  const tritiumWhite = new THREE.MeshStandardMaterial({
    color: 0xf4f4f5,
    emissive: 0xd4d4d8,
    emissiveIntensity: 0.5,
    roughness: 0.3,
    metalness: 0.0,
  });

  const tritiumGreen = new THREE.MeshStandardMaterial({
    color: 0xa3e635,
    emissive: 0x65a30d,
    emissiveIntensity: 1.1,
    roughness: 0.2,
    metalness: 0.0,
  });

  const barrelBore = new THREE.MeshStandardMaterial({
    color: 0x050506,
    metalness: 0.4,
    roughness: 0.9,
  });

  // Procedural Weapon Skin Material Presets
  const skinPresets: Record<Exclude<SkinId, 'standard'>, SkinMaterialPair> = {
    tactical_od: {
      body: new THREE.MeshPhysicalMaterial({
        color: 0x4b6043,
        metalness: 0.25,
        roughness: 0.52,
        bumpMap: stippleTex,
        bumpScale: 0.0012,
      }),
      accent: new THREE.MeshPhysicalMaterial({
        color: 0x262d24,
        metalness: 0.55,
        roughness: 0.42,
      }),
    },
    desert_fde: {
      body: new THREE.MeshPhysicalMaterial({
        color: 0xa88c66,
        metalness: 0.22,
        roughness: 0.5,
        bumpMap: stippleTex,
        bumpScale: 0.0012,
      }),
      accent: new THREE.MeshPhysicalMaterial({
        color: 0x4a3d2c,
        metalness: 0.55,
        roughness: 0.4,
      }),
    },
    frostbite: {
      body: new THREE.MeshPhysicalMaterial({
        map: frostTex,
        color: 0xffffff,
        metalness: 0.72,
        roughness: 0.22,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
        anisotropy: 0.5,
      }),
      accent: new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        metalness: 0.88,
        roughness: 0.18,
      }),
    },
    carbon: {
      body: new THREE.MeshPhysicalMaterial({
        map: carbon.map,
        bumpMap: carbon.bump,
        bumpScale: 0.0025,
        color: 0xffffff,
        metalness: 0.38,
        roughness: 0.28,
        clearcoat: 0.75,
        clearcoatRoughness: 0.16,
      }),
      accent: new THREE.MeshPhysicalMaterial({
        color: 0x2a2f38,
        metalness: 0.85,
        roughness: 0.25,
      }),
    },
    voltage: {
      body: new THREE.MeshPhysicalMaterial({
        map: goldTex,
        color: 0xfacc15,
        metalness: 0.94,
        roughness: 0.18,
        anisotropy: 0.85,
        clearcoat: 0.4,
        clearcoatRoughness: 0.15,
      }),
      accent: new THREE.MeshPhysicalMaterial({
        color: 0x15171c,
        metalness: 0.9,
        roughness: 0.2,
      }),
    },
  };

  const textures = [
    gunmetalTex,
    anodizedTex,
    bluedTex,
    stippleTex,
    knurlTex,
    carbon.map,
    carbon.bump,
    frostTex,
    goldTex,
    walnutTex,
    laminatedTex,
    bakeliteTex,
  ];

  const materials: THREE.Material[] = [
    parkerizedSteel,
    bluedSteel,
    anodizedReceiver,
    chromeSteel,
    knurledSteel,
    mattePolymer,
    stippledPolymer,
    darkRubber,
    walnutWood,
    laminatedWood,
    bakelite,
    brass,
    copperJacket,
    tritiumWhite,
    tritiumGreen,
    barrelBore,
    ...Object.values(skinPresets).flatMap((p) => [p.body, p.accent]),
  ];

  return {
    parkerizedSteel,
    bluedSteel,
    anodizedReceiver,
    chromeSteel,
    knurledSteel,
    mattePolymer,
    stippledPolymer,
    darkRubber,
    walnutWood,
    laminatedWood,
    bakelite,
    brass,
    copperJacket,
    tritiumWhite,
    tritiumGreen,
    barrelBore,
    skinPresets,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
