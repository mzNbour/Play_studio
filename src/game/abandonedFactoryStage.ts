import * as THREE from 'three';
import {
  makeBullseyeTexture,
  makeDistanceLineTexture,
  type RangeStage,
  type ShootableTarget,
  type StageBounds,
  type StageCollider,
  type WalkableSurface,
} from './rangeStage';

function makeAgedConcreteTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 12000; i++) {
    const v = 38 + Math.floor(Math.random() * 42);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 2})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  for (let i = 0; i < 24; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * 512, Math.random() * 512, 12 + Math.random() * 34, 0, Math.PI * 2);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(68, 36, 20, 0.16)' : 'rgba(12, 14, 18, 0.24)';
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(16, 18, 22, 0.8)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, 509, 509);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 28);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeRustCorrugatedTexture(baseHex: string, rustHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x, 0, 6, 256);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(x + 8, 0, 6, 256);
  }
  for (let i = 0; i < 34; i++) {
    ctx.fillStyle = rustHex;
    ctx.globalAlpha = 0.14 + Math.random() * 0.24;
    ctx.fillRect(Math.random() * 230, Math.random() * 220, 10 + Math.random() * 34, 8 + Math.random() * 36);
  }
  ctx.globalAlpha = 1;
  for (let y = 0; y < 256; y += 64) {
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(0, y, 256, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeWeatheredBrickTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3b3633';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 16;
  const cols = 8;
  const rh = 256 / rows;
  const cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      ctx.fillStyle = (r + c) % 5 === 0 ? '#573429' : (r + c) % 3 === 0 ? '#653e31' : '#6f4436';
      ctx.globalAlpha = 0.72 + Math.random() * 0.28;
      ctx.fillRect(c * cw + off + 2, r * rh + 2, cw - 4, rh - 4);
    }
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = 'rgba(18, 16, 15, 0.22)';
    ctx.fillRect(Math.random() * 230, Math.random() * 230, 14 + Math.random() * 36, 10 + Math.random() * 26);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeWornHazardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#b98816';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#1b1d21';
  for (let i = -256; i < 512; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 24, 0);
    ctx.lineTo(i + 280, 256);
    ctx.lineTo(i + 256, 256);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = 'rgba(28,30,34,0.22)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 24);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeSteelGrateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#252930';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#474f5c';
  ctx.lineWidth = 3;
  for (let i = -256; i < 512; i += 24) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.moveTo(i + 256, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
  }
  ctx.strokeStyle = '#181b20';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 252);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeFactorySignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 192);

  ctx.fillStyle = accentHex;
  ctx.fillRect(10, 10, 492, 34);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 176);

  ctx.fillStyle = '#111317';
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(subtitle, 256, 35);

  ctx.fillStyle = '#e5e7eb';
  ctx.font = 'bold 46px monospace';
  ctx.fillText(title, 256, 122);

  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = 'rgba(20, 18, 16, 0.22)';
    ctx.fillRect(Math.random() * 512, Math.random() * 192, 4, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeConsoleGaugeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#15191e';
  ctx.fillRect(0, 0, 256, 128);

  // CRT waveform
  ctx.fillStyle = '#0d2621';
  ctx.fillRect(12, 14, 112, 72);
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 16; x < 120; x += 6) {
    const y = 50 + Math.sin(x * 0.22) * 16 + (Math.random() - 0.5) * 6;
    if (x === 16) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Analog dials
  for (const cx of [162, 216]) {
    ctx.fillStyle = '#d1d5db';
    ctx.beginPath();
    ctx.arc(cx, 44, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, 44);
    ctx.lineTo(cx + 12, 33);
    ctx.stroke();
  }

  // Indicator lamps
  const colors = ['#22c55e', '#f59e0b', '#ef4444', '#22c55e', '#ef4444'];
  colors.forEach((c, idx) => {
    ctx.fillStyle = c;
    ctx.fillRect(18 + idx * 44, 100, 22, 12);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createAbandonedFactoryStage(maxAnisotropy: number): RangeStage {
  const group = new THREE.Group();
  const shootables: THREE.Object3D[] = [];
  const colliders: StageCollider[] = [];
  const surfaces: WalkableSurface[] = [];
  const bounds: StageBounds = { minX: -46, maxX: 46, minZ: -98, maxZ: 18 };
  const targetMeta = new Map<THREE.Object3D, ShootableTarget>();
  const animatedPlates: ShootableTarget[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const addColliderBox = (cx: number, minY: number, maxY: number, cz: number, w: number, d: number) => {
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minY,
      maxY,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
    });
  };

  const addFlatSurface = (minX: number, maxX: number, minZ: number, maxZ: number, y: number) => {
    surfaces.push({ minX, maxX, minZ, maxZ, maxY: y, yAt: () => y });
  };

  const addRampSurfaceZ = (
    minX: number,
    maxX: number,
    zBottom: number,
    zTop: number,
    yBottom: number,
    yTop: number
  ) => {
    surfaces.push({
      minX,
      maxX,
      minZ: Math.min(zBottom, zTop),
      maxZ: Math.max(zBottom, zTop),
      maxY: Math.max(yBottom, yTop),
      yAt: (_x, z) => {
        const t = THREE.MathUtils.clamp((z - zBottom) / (zTop - zBottom), 0, 1);
        return THREE.MathUtils.lerp(yBottom, yTop, t);
      },
    });
  };

  // Materials
  const floorTex = track(makeAgedConcreteTexture(maxAnisotropy));
  const rustWallTex = track(makeRustCorrugatedTexture('#3c444d', '#6e3b24', maxAnisotropy));
  rustWallTex.repeat.set(16, 2);
  const cargoRustTex = track(makeRustCorrugatedTexture('#7e3a22', '#4c2618', maxAnisotropy));
  cargoRustTex.repeat.set(4, 1);
  const cargoBlueTex = track(makeRustCorrugatedTexture('#2a3b4c', '#573321', maxAnisotropy));
  cargoBlueTex.repeat.set(4, 1);
  const cargoOliveTex = track(makeRustCorrugatedTexture('#3d4736', '#5c3823', maxAnisotropy));
  cargoOliveTex.repeat.set(4, 1);
  const brickTex = track(makeWeatheredBrickTexture(maxAnisotropy));
  const hazardTex = track(makeWornHazardTexture(maxAnisotropy));
  const grateTex = track(makeSteelGrateTexture(maxAnisotropy));
  const sectorSignTex = track(
    makeFactorySignTexture('SECTOR 04 // BAY B', 'CAUTION // OVERHEAD CRANE', '#1d222a', '#d97706', maxAnisotropy)
  );
  const dangerSignTex = track(
    makeFactorySignTexture('HIGH VOLTAGE', 'DANGER // KEEP CLEAR', '#1c1917', '#dc2626', maxAnisotropy)
  );
  const gaugeTex = track(makeConsoleGaugeTexture(maxAnisotropy));

  const floorMat = track(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.88, metalness: 0.08 }));
  const outerGroundMat = track(new THREE.MeshStandardMaterial({ color: 0x262b32, roughness: 0.96, metalness: 0.02 }));
  const wallMat = track(new THREE.MeshStandardMaterial({ map: rustWallTex, roughness: 0.72, metalness: 0.45 }));
  const brickMat = track(new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.9, metalness: 0.04 }));
  const concreteMat = track(new THREE.MeshStandardMaterial({ color: 0x525760, roughness: 0.92, metalness: 0.05 }));
  const darkConcreteMat = track(new THREE.MeshStandardMaterial({ color: 0x32363d, roughness: 0.94, metalness: 0.05 }));
  const rustSteelMat = track(new THREE.MeshStandardMaterial({ color: 0x5e3b2d, roughness: 0.76, metalness: 0.56 }));
  const beamMat = track(new THREE.MeshStandardMaterial({ color: 0x22262d, roughness: 0.52, metalness: 0.76 }));
  const bareSteelMat = track(new THREE.MeshStandardMaterial({ color: 0x6c7582, roughness: 0.42, metalness: 0.82 }));
  const craneYellowMat = track(new THREE.MeshStandardMaterial({ color: 0xa6771b, roughness: 0.55, metalness: 0.35 }));
  const pipeYellowMat = track(new THREE.MeshStandardMaterial({ color: 0x997422, roughness: 0.52, metalness: 0.48 }));
  const valveRedMat = track(new THREE.MeshStandardMaterial({ color: 0x9b2c2c, roughness: 0.48, metalness: 0.42 }));
  const machineGreenMat = track(new THREE.MeshStandardMaterial({ color: 0x2e453b, roughness: 0.62, metalness: 0.45 }));
  const catwalkDeckMat = track(
    new THREE.MeshStandardMaterial({ map: grateTex, roughness: 0.64, metalness: 0.65 })
  );
  const cargoRustMat = track(new THREE.MeshStandardMaterial({ map: cargoRustTex, roughness: 0.66, metalness: 0.48 }));
  const cargoBlueMat = track(new THREE.MeshStandardMaterial({ map: cargoBlueTex, roughness: 0.66, metalness: 0.48 }));
  const cargoOliveMat = track(new THREE.MeshStandardMaterial({ map: cargoOliveTex, roughness: 0.68, metalness: 0.45 }));
  const woodPalletMat = track(new THREE.MeshStandardMaterial({ color: 0x6b5038, roughness: 0.9, metalness: 0.02 }));
  const tarpOliveMat = track(new THREE.MeshStandardMaterial({ color: 0x454c38, roughness: 0.86, metalness: 0.04 }));
  const sectorSignMat = track(new THREE.MeshStandardMaterial({ map: sectorSignTex, roughness: 0.6, metalness: 0.25 }));
  const dangerSignMat = track(new THREE.MeshStandardMaterial({ map: dangerSignTex, roughness: 0.6, metalness: 0.25 }));
  const gaugeMat = track(
    new THREE.MeshStandardMaterial({
      map: gaugeTex,
      emissive: 0x164e3a,
      emissiveMap: gaugeTex,
      emissiveIntensity: 0.55,
      roughness: 0.35,
    })
  );
  const lampGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    })
  );
  const hazardMat = track(
    new THREE.MeshStandardMaterial({
      map: hazardTex,
      roughness: 0.75,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const brokenGlassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x708496,
      roughness: 0.22,
      metalness: 0.25,
      transparent: true,
      opacity: 0.44,
    })
  );

  // 1. Ground Floor & Vast Industrial Exterior Yard
  const outerGround = new THREE.Mesh(track(new THREE.PlaneGeometry(340, 360)), outerGroundMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.set(0, -0.05, -45);
  outerGround.receiveShadow = true;
  group.add(outerGround);

  const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(98, 122)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -40);
  floor.receiveShadow = true;
  group.add(floor);
  shootables.push(floor);

  for (const sx of [-9.5, 9.5]) {
    const strip = new THREE.Mesh(track(new THREE.PlaneGeometry(0.45, 94)), hazardMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(sx, 0.015, -42);
    strip.receiveShadow = true;
    group.add(strip);
  }

  for (const dist of [10, 25, 50]) {
    const dTex = track(makeDistanceLineTexture(`${dist}M`, maxAnisotropy));
    const dMat = track(
      new THREE.MeshBasicMaterial({
        map: dTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const dMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(6.5, 1.2)), dMat);
    dMesh.rotation.x = -Math.PI / 2;
    dMesh.position.set(0, 0.02, -dist);
    group.add(dMesh);
  }

  // 2. Perimeter Factory Walls, Brick Pilasters, Roll-Up Bay Doors & Clerestory Windows
  const WALL_H = 12.0;
  const perimeterSpecs: Array<[number, number, number, number, THREE.Material]> = [
    [0, WALL_H / 2, 19.2, 96, wallMat],
    [0, WALL_H / 2, -99.2, 96, wallMat],
    [-47.2, WALL_H / 2, -40, 120, brickMat],
    [47.2, WALL_H / 2, -40, 120, brickMat],
  ];
  for (const [x, y, z, len, mat] of perimeterSpecs) {
    const isNS = Math.abs(z) > 15 && Math.abs(x) < 1;
    const w = isNS ? len : 1.2;
    const d = isNS ? 1.2 : len;
    const wall = new THREE.Mesh(track(new THREE.BoxGeometry(w, WALL_H, d)), mat);
    wall.position.set(x, y, z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);
    shootables.push(wall);
  }

  // Large Roll-Up Shutter Bay Doors & Industrial Signage on South & North End Walls
  for (const [ez, facing] of [
    [18.55, -1],
    [-98.55, 1],
  ] as Array<[number, number]>) {
    const doorFrame = new THREE.Mesh(track(new THREE.BoxGeometry(12.8, 6.6, 0.36)), beamMat);
    doorFrame.position.set(0, 3.3, ez);
    group.add(doorFrame);
    shootables.push(doorFrame);

    const doorLeaf = new THREE.Mesh(track(new THREE.BoxGeometry(11.6, 6.0, 0.2)), rustSteelMat);
    doorLeaf.position.set(0, 3.0, ez + facing * 0.06);
    group.add(doorLeaf);
    shootables.push(doorLeaf);

    // Horizontal shutter ribs
    for (let ry = 0.7; ry <= 5.6; ry += 0.7) {
      const rib = new THREE.Mesh(track(new THREE.BoxGeometry(11.5, 0.09, 0.28)), beamMat);
      rib.position.set(0, ry, ez + facing * 0.1);
      group.add(rib);
    }

    // Hazard side jambs
    for (const jx of [-6.1, 6.1]) {
      const jamb = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 6.4, 0.42)), craneYellowMat);
      jamb.position.set(jx, 3.2, ez + facing * 0.05);
      group.add(jamb);
    }

    const sign = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 2.1, 0.14)), sectorSignMat);
    sign.position.set(0, 8.2, ez + facing * 0.14);
    if (facing < 0) sign.rotation.y = Math.PI;
    group.add(sign);
  }

  // East & West Brick Wall Pilasters + Tall Industrial Mullion Windows with Shattered Glass
  const pilasterGeo = track(new THREE.BoxGeometry(0.75, WALL_H, 1.3));
  const winFrameGeo = track(new THREE.BoxGeometry(0.24, 4.4, 7.6));
  const winPaneGeo = track(new THREE.BoxGeometry(0.08, 4.0, 7.2));
  for (const wallX of [-46.5, 46.5]) {
    const inward = wallX < 0 ? 1 : -1;
    for (let wz = -90; wz <= 10; wz += 16) {
      const pilaster = new THREE.Mesh(pilasterGeo, concreteMat);
      pilaster.position.set(wallX, WALL_H / 2, wz);
      pilaster.castShadow = true;
      group.add(pilaster);
      shootables.push(pilaster);
    }
    for (const wz of [-82, -66, -50, -34, -18, -2]) {
      const wFrame = new THREE.Mesh(winFrameGeo, beamMat);
      wFrame.position.set(wallX + inward * 0.05, 8.0, wz);
      group.add(wFrame);

      const pane = new THREE.Mesh(winPaneGeo, brokenGlassMat);
      pane.position.set(wallX + inward * 0.08, 8.0, wz);
      group.add(pane);

      // Vertical & horizontal steel window mullions
      for (const moz of [-2.4, 0, 2.4]) {
        const mullionV = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 4.2, 0.12)), beamMat);
        mullionV.position.set(wallX + inward * 0.1, 8.0, wz + moz);
        group.add(mullionV);
      }
      for (const moy of [6.9, 8.0, 9.1]) {
        const mullionH = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.12, 7.4)), beamMat);
        mullionH.position.set(wallX + inward * 0.1, moy, wz);
        group.add(mullionH);
      }
    }
  }

  // Overhead Steam & Gas Pipe Runs along walls and across high spans
  const sidePipeGeo = track(new THREE.CylinderGeometry(0.22, 0.22, 112, 10));
  sidePipeGeo.rotateX(Math.PI / 2);
  const flangeGeo = track(new THREE.CylinderGeometry(0.32, 0.32, 0.16, 10));
  flangeGeo.rotateX(Math.PI / 2);
  for (const wallX of [-45.5, 45.5]) {
    const p1 = new THREE.Mesh(sidePipeGeo, pipeYellowMat);
    p1.position.set(wallX, 5.6, -40);
    group.add(p1);
    const p2 = new THREE.Mesh(sidePipeGeo, rustSteelMat);
    p2.position.set(wallX, 4.7, -40);
    group.add(p2);
    for (let fz = -88; fz <= 8; fz += 12) {
      const fl1 = new THREE.Mesh(flangeGeo, beamMat);
      fl1.position.set(wallX, 5.6, fz);
      group.add(fl1);
    }
  }
  const crossPipeGeo = track(new THREE.CylinderGeometry(0.24, 0.24, 92, 10));
  crossPipeGeo.rotateZ(Math.PI / 2);
  for (const pz of [-74, -50, -18]) {
    const cp = new THREE.Mesh(crossPipeGeo, rustSteelMat);
    cp.position.set(0, 9.8, pz);
    group.add(cp);
  }

  // Distant industrial smokestacks & adjacent factory shells beyond bounds
  const stackGeo = track(new THREE.CylinderGeometry(2.1, 2.8, 34, 16));
  const stackRingGeo = track(new THREE.TorusGeometry(2.35, 0.2, 8, 16));
  stackRingGeo.rotateX(Math.PI / 2);
  const distantShedGeo = track(new THREE.BoxGeometry(36, 16, 28));
  for (const [sx, sz] of [
    [-68, -72],
    [-76, -24],
    [72, -88],
    [66, -12],
    [-28, -128],
    [32, -132],
  ]) {
    const stack = new THREE.Mesh(stackGeo, darkConcreteMat);
    stack.position.set(sx, 17, sz);
    group.add(stack);

    for (const ry of [14, 24, 32]) {
      const sRing = new THREE.Mesh(stackRingGeo, rustSteelMat);
      sRing.position.set(sx, ry, sz);
      group.add(sRing);
    }

    const shed = new THREE.Mesh(distantShedGeo, beamMat);
    shed.position.set(sx + (sx < 0 ? -18 : 18), 8, sz + 14);
    group.add(shed);
  }

  // 3. Structural Steel Columns, Open-Web Roof Trusses & Hanging Factory Pendant Lamps
  const colGeo = track(new THREE.BoxGeometry(0.9, WALL_H, 0.9));
  const colFlangeGeo = track(new THREE.BoxGeometry(1.12, WALL_H, 0.22));
  const plinthGeo = track(new THREE.BoxGeometry(1.45, 0.55, 1.45));
  const roofTrussChordGeo = track(new THREE.BoxGeometry(92, 0.35, 0.55));
  const trussWebGeo = track(new THREE.BoxGeometry(0.18, 1.85, 0.18));
  const skylightRoofGeo = track(new THREE.BoxGeometry(24, 0.25, 16));
  const lampCordGeo = track(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6));
  const lampShadeGeo = track(new THREE.ConeGeometry(0.55, 0.45, 12, 1, true));
  const lampBulbGeo = track(new THREE.SphereGeometry(0.18, 10, 8));

  for (const cz of [-86, -66, -46, -26, -6]) {
    // Upper & lower truss chords + diagonal Warren web struts
    const lowerChord = new THREE.Mesh(roofTrussChordGeo, beamMat);
    lowerChord.position.set(0, WALL_H - 1.25, cz);
    lowerChord.castShadow = true;
    group.add(lowerChord);

    const upperChord = new THREE.Mesh(roofTrussChordGeo, beamMat);
    upperChord.position.set(0, WALL_H - 0.15, cz);
    upperChord.castShadow = true;
    group.add(upperChord);

    for (let tx = -42; tx <= 42; tx += 6) {
      const strut = new THREE.Mesh(trussWebGeo, beamMat);
      strut.position.set(tx, WALL_H - 0.7, cz);
      strut.rotation.z = tx % 12 === 0 ? 0.52 : -0.52;
      group.add(strut);
    }

    // Hanging caged pendant lamps along every truss
    for (const lx of [-18, 0, 18]) {
      const cord = new THREE.Mesh(lampCordGeo, beamMat);
      cord.position.set(lx, WALL_H - 2.0, cz);
      group.add(cord);

      const shade = new THREE.Mesh(lampShadeGeo, beamMat);
      shade.position.set(lx, WALL_H - 2.75, cz);
      group.add(shade);

      const bulb = new THREE.Mesh(lampBulbGeo, lampGlowMat);
      bulb.position.set(lx, WALL_H - 2.88, cz);
      group.add(bulb);
    }

    for (const rx of [-34, 34]) {
      const roofPanel = new THREE.Mesh(skylightRoofGeo, wallMat);
      roofPanel.position.set(rx, WALL_H + 0.1, cz);
      roofPanel.castShadow = true;
      roofPanel.receiveShadow = true;
      group.add(roofPanel);
    }

    if (cz === -66 || cz === -26) {
      const centerBroken = new THREE.Mesh(track(new THREE.BoxGeometry(18, 0.22, 12)), rustSteelMat);
      centerBroken.position.set(cz === -66 ? -5 : 6, WALL_H - 0.1, cz + 2);
      centerBroken.rotation.z = cz === -66 ? 0.08 : -0.09;
      centerBroken.castShadow = true;
      group.add(centerBroken);
    }

    for (const cx of [-38, -22, 22, 38]) {
      const col = new THREE.Mesh(colGeo, beamMat);
      col.position.set(cx, WALL_H / 2, cz);
      col.castShadow = true;
      col.receiveShadow = true;
      group.add(col);
      shootables.push(col);
      addColliderBox(cx, 0, WALL_H, cz, 0.9, 0.9);

      const flange = new THREE.Mesh(colFlangeGeo, rustSteelMat);
      flange.position.set(cx, WALL_H / 2, cz);
      group.add(flange);

      const plinth = new THREE.Mesh(plinthGeo, craneYellowMat);
      plinth.position.set(cx, 0.275, cz);
      plinth.receiveShadow = true;
      group.add(plinth);
    }
  }

  // Longitudinal Overhead Crane Runway I-Beams (x = +-33.0, y = 8.1)
  const runwayBeamGeo = track(new THREE.BoxGeometry(0.6, 0.85, 92));
  for (const rx of [-33.0, 33.0]) {
    const runway = new THREE.Mesh(runwayBeamGeo, rustSteelMat);
    runway.position.set(rx, 8.1, -46);
    runway.castShadow = true;
    group.add(runway);
  }

  // Detailed Corrugated Shipping Container Helper
  const buildDetailedContainer = (
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    yaw = 0,
    withCollider = true,
    walkableTop = false
  ) => {
    const cont = new THREE.Group();
    cont.position.set(cx, cy, cz);
    cont.rotation.y = yaw;

    const body = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
    body.castShadow = true;
    body.receiveShadow = true;
    cont.add(body);
    shootables.push(body);

    // Structural corner posts & corner casting blocks
    const postGeo = track(new THREE.BoxGeometry(0.24, h + 0.04, 0.24));
    const castingGeo = track(new THREE.BoxGeometry(0.32, 0.28, 0.32));
    for (const px of [-w / 2 + 0.1, w / 2 - 0.1]) {
      for (const pz of [-d / 2 + 0.1, d / 2 - 0.1]) {
        const post = new THREE.Mesh(postGeo, beamMat);
        post.position.set(px, 0, pz);
        cont.add(post);
        for (const py of [-h / 2 + 0.14, h / 2 - 0.14]) {
          const cast = new THREE.Mesh(castingGeo, bareSteelMat);
          cast.position.set(px, py, pz);
          cont.add(cast);
        }
      }
    }

    // Top & bottom perimeter steel rails along length
    const railLongX = w > d ? w : 0.18;
    const railLongZ = w > d ? 0.18 : d;
    const railGeo = track(new THREE.BoxGeometry(railLongX, 0.2, railLongZ));
    for (const py of [-h / 2 + 0.1, h / 2 - 0.1]) {
      if (w > d) {
        for (const pz of [-d / 2 + 0.09, d / 2 - 0.09]) {
          const r = new THREE.Mesh(railGeo, beamMat);
          r.position.set(0, py, pz);
          cont.add(r);
        }
      } else {
        for (const px of [-w / 2 + 0.09, w / 2 - 0.09]) {
          const r = new THREE.Mesh(railGeo, beamMat);
          r.position.set(px, py, 0);
          cont.add(r);
        }
      }
    }

    // Locking bars on front cargo door face (end along longer axis)
    const lockBarGeo = track(new THREE.CylinderGeometry(0.035, 0.035, h - 0.35, 6));
    if (d >= w) {
      for (const ox of [-0.55, -0.22, 0.22, 0.55]) {
        const bar = new THREE.Mesh(lockBarGeo, bareSteelMat);
        bar.position.set(ox, 0, d / 2 + 0.04);
        cont.add(bar);
      }
    } else {
      for (const oz of [-0.55, -0.22, 0.22, 0.55]) {
        const bar = new THREE.Mesh(lockBarGeo, bareSteelMat);
        bar.position.set(w / 2 + 0.04, 0, oz);
        cont.add(bar);
      }
    }

    group.add(cont);
    if (withCollider) {
      addColliderBox(cx, cy - h / 2, cy + h / 2, cz, w, d);
    }
    if (walkableTop) {
      addFlatSurface(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, cy + h / 2);
    }
  };

  // 4. Overhead Rusted Gantry Crane & Suspended Detailed Container (z = -40)
  for (const gz of [-40.75, -39.25]) {
    const craneGirder = new THREE.Mesh(track(new THREE.BoxGeometry(66.5, 1.15, 0.55)), craneYellowMat);
    craneGirder.position.set(0, 8.9, gz);
    craneGirder.castShadow = true;
    craneGirder.receiveShadow = true;
    group.add(craneGirder);
    shootables.push(craneGirder);
  }
  const craneCatwalk = new THREE.Mesh(track(new THREE.BoxGeometry(65, 0.18, 1.4)), catwalkDeckMat);
  craneCatwalk.position.set(0, 9.52, -40);
  group.add(craneCatwalk);

  // Crane End-Trucks resting on runway rails at x = +-33.0
  for (const ex of [-33.0, 33.0]) {
    const endTruck = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 0.85, 4.2)), craneYellowMat);
    endTruck.position.set(ex, 8.8, -40);
    group.add(endTruck);
  }

  // Suspended Crane Operator Cab with windows
  const craneCab = new THREE.Group();
  craneCab.position.set(-18, 7.1, -39.0);
  const cabShell = new THREE.Mesh(track(new THREE.BoxGeometry(2.5, 2.2, 2.3)), craneYellowMat);
  cabShell.castShadow = true;
  const cabGlass = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 1.1, 2.36)), brokenGlassMat);
  cabGlass.position.set(0, 0.3, 0);
  craneCab.add(cabShell, cabGlass);
  group.add(craneCab);

  // Trolley, Winch Drum & Pulley Hook Block
  const trolley = new THREE.Mesh(track(new THREE.BoxGeometry(3.8, 0.8, 2.6)), rustSteelMat);
  trolley.position.set(0, 8.35, -40);
  group.add(trolley);
  const winchDrum = new THREE.Mesh(track(new THREE.CylinderGeometry(0.45, 0.45, 1.8, 12)), bareSteelMat);
  winchDrum.rotation.z = Math.PI / 2;
  winchDrum.position.set(0, 8.15, -40);
  group.add(winchDrum);
  const spreaderFrame = new THREE.Mesh(track(new THREE.BoxGeometry(6.3, 0.25, 2.5)), craneYellowMat);
  spreaderFrame.position.set(0, 6.15, -40);
  spreaderFrame.rotation.y = 0.14;
  group.add(spreaderFrame);

  const cableGeo = track(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8));
  for (const [kx, kz] of [
    [-1.4, -39.2],
    [1.4, -39.2],
    [-1.4, -40.8],
    [1.4, -40.8],
  ]) {
    const cable = new THREE.Mesh(cableGeo, beamMat);
    cable.position.set(kx, 7.2, kz);
    group.add(cable);
  }
  buildDetailedContainer(0, 4.75, -40, 6.4, 2.5, 2.6, cargoRustMat, 0.14, false, false);
  addColliderBox(0, 3.5, 6.0, -40, 6.4, 2.7);

  // 5. Elevated Catwalk Network (West & East Upper Decks + Dual Skybridges + 4 Broad Stairs)
  const DECK_Y = 4.2;
  const buildCatwalkDeck = (cx: number, cz: number, w: number, d: number) => {
    const slab = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.28, d)), catwalkDeckMat);
    slab.position.set(cx, DECK_Y - 0.14, cz);
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);
    shootables.push(slab);
    addColliderBox(cx, DECK_Y - 0.28, DECK_Y, cz, w, d);
    addFlatSurface(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, DECK_Y);

    // Underside steel stringer rim
    const trim = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.12, 0.14, d + 0.12)), beamMat);
    trim.position.set(cx, DECK_Y - 0.26, cz);
    group.add(trim);
  };

  buildCatwalkDeck(-32.5, -40, 9.0, 80);
  buildCatwalkDeck(32.5, -40, 9.0, 80);
  buildCatwalkDeck(0, -24, 56, 5.4);
  buildCatwalkDeck(0, -60, 56, 5.4);

  const railPostGeo = track(new THREE.BoxGeometry(0.08, 1.0, 0.08));
  const buildRail = (cx: number, cz: number, w: number, d: number) => {
    const topBar = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.08, d)), craneYellowMat);
    topBar.position.set(cx, DECK_Y + 0.95, cz);
    topBar.castShadow = true;
    group.add(topBar);
    const midBar = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.06, d)), craneYellowMat);
    midBar.position.set(cx, DECK_Y + 0.5, cz);
    group.add(midBar);
    const kickBar = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.12, d)), beamMat);
    kickBar.position.set(cx, DECK_Y + 0.06, cz);
    group.add(kickBar);

    const span = Math.max(w, d);
    const alongX = w > d;
    const count = Math.max(2, Math.floor(span / 3.5) + 1);
    for (let i = 0; i < count; i++) {
      const offset = -span / 2 + (span * i) / (count - 1);
      const post = new THREE.Mesh(railPostGeo, craneYellowMat);
      post.position.set(alongX ? cx + offset : cx, DECK_Y + 0.5, alongX ? cz : cz + offset);
      group.add(post);
    }

    addColliderBox(cx, DECK_Y, DECK_Y + 1.0, cz, Math.max(w, 0.16), Math.max(d, 0.16));
  };

  for (const bz of [-24, -60]) {
    buildRail(-14, bz - 2.6, 20, 0.1);
    buildRail(14, bz - 2.6, 20, 0.1);
    buildRail(-14, bz + 2.6, 20, 0.1);
    buildRail(14, bz + 2.6, 20, 0.1);
  }
  for (const sideX of [-28.1, 28.1]) {
    buildRail(sideX, -12, 0.1, 18);
    buildRail(sideX, -42, 0.1, 22);
    buildRail(sideX, -72, 0.1, 14);
  }

  // 4 Wide Walkable Steel Stairways leading onto West & East Catwalks
  const buildStairsZ = (cx: number, width: number, zBottom: number, zTop: number) => {
    const steps = 14;
    const minZ = Math.min(zBottom, zTop);
    const maxZ = Math.max(zBottom, zTop);
    const len = maxZ - minZ;
    const stepD = len / steps;
    const stepH = DECK_Y / steps;
    const dir = zTop < zBottom ? -1 : 1;

    for (let i = 0; i < steps; i++) {
      const sy = (i + 0.5) * stepH;
      const sz = zBottom + dir * ((i + 0.5) * stepD);
      const step = new THREE.Mesh(track(new THREE.BoxGeometry(width, stepH, stepD * 1.15)), catwalkDeckMat);
      step.position.set(cx, sy, sz);
      step.castShadow = true;
      step.receiveShadow = true;
      group.add(step);
      shootables.push(step);
    }

    const slopeLen = Math.hypot(len, DECK_Y);
    const slopeAngle = Math.atan2(DECK_Y, len) * (zTop < zBottom ? 1 : -1);
    for (const ox of [-width / 2 - 0.1, width / 2 + 0.1]) {
      const stringer = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.28, slopeLen)), craneYellowMat);
      stringer.position.set(cx + ox, DECK_Y / 2, (zBottom + zTop) / 2);
      stringer.rotation.x = slopeAngle;
      group.add(stringer);

      const handrail = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.08, slopeLen)), craneYellowMat);
      handrail.position.set(cx + ox, DECK_Y / 2 + 0.92, (zBottom + zTop) / 2);
      handrail.rotation.x = slopeAngle;
      group.add(handrail);
    }

    addRampSurfaceZ(cx - width / 2, cx + width / 2, zBottom, zTop, 0, DECK_Y);
  };

  buildStairsZ(-32.5, 4.2, 12, -0.2);
  buildStairsZ(32.5, 4.2, 12, -0.2);
  buildStairsZ(-32.5, 4.2, -92, -79.8);
  buildStairsZ(32.5, 4.2, -92, -79.8);

  // 6. West Wing: Turbine & Boiler Hall + Detailed Control Booth
  const boilerGeo = track(new THREE.CylinderGeometry(2.3, 2.3, 12, 20));
  boilerGeo.rotateX(Math.PI / 2);
  const boilerCapGeo = track(new THREE.SphereGeometry(2.28, 16, 12));
  const boilerRingGeo = track(new THREE.TorusGeometry(2.36, 0.12, 8, 20));
  const boilerStackGeo = track(new THREE.CylinderGeometry(0.62, 0.72, 7.6, 14));
  const gaugeDialGeo = track(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 14));
  gaugeDialGeo.rotateZ(Math.PI / 2);
  for (const bz of [-30, -52]) {
    const boiler = new THREE.Mesh(boilerGeo, rustSteelMat);
    boiler.position.set(-34, 2.55, bz);
    boiler.castShadow = true;
    boiler.receiveShadow = true;
    group.add(boiler);
    shootables.push(boiler);
    addColliderBox(-34, 0, 4.85, bz, 4.7, 12.0);

    // Domed end caps
    for (const capZ of [-6.0, 6.0]) {
      const cap = new THREE.Mesh(boilerCapGeo, rustSteelMat);
      cap.scale.set(1, 1, 0.45);
      cap.position.set(-34, 2.55, bz + capZ);
      group.add(cap);
    }

    // Vertical exhaust flue stack rising to roof trusses
    const stack = new THREE.Mesh(boilerStackGeo, beamMat);
    stack.position.set(-34, 8.2, bz - 2.2);
    stack.castShadow = true;
    group.add(stack);

    // Side pressure dials
    for (const gz of [-2.5, 2.5]) {
      const dial = new THREE.Mesh(gaugeDialGeo, bareSteelMat);
      dial.position.set(-31.65, 2.8, bz + gz);
      group.add(dial);
    }

    for (const rz of [-4, 0, 4]) {
      const ring = new THREE.Mesh(boilerRingGeo, beamMat);
      ring.position.set(-34, 2.55, bz + rz);
      group.add(ring);
    }

    for (const cz of [-4.2, 4.2]) {
      const cradle = new THREE.Mesh(track(new THREE.BoxGeometry(4.6, 1.3, 1.1)), concreteMat);
      cradle.position.set(-34, 0.65, bz + cz);
      group.add(cradle);
    }
  }
  // Overhead pipe bridge linking the twin boilers
  const boilerLinkPipe = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.28, 22, 10)), pipeYellowMat);
  boilerLinkPipe.rotation.x = Math.PI / 2;
  boilerLinkPipe.position.set(-34, 5.2, -41);
  group.add(boilerLinkPipe);

  // Control Booth with Window Sash, Awning, CRT Console Desk & Breaker Cabinet (-19.5, z = -41)
  const boothFloor = new THREE.Mesh(track(new THREE.BoxGeometry(7.2, 0.25, 9.6)), concreteMat);
  boothFloor.position.set(-19.5, 0.125, -41);
  boothFloor.receiveShadow = true;
  group.add(boothFloor);
  addFlatSurface(-23.1, -15.9, -45.8, -36.2, 0.25);

  const boothRoof = new THREE.Mesh(track(new THREE.BoxGeometry(7.6, 0.35, 10.0)), darkConcreteMat);
  boothRoof.position.set(-19.5, 3.65, -41);
  boothRoof.castShadow = true;
  boothRoof.receiveShadow = true;
  group.add(boothRoof);
  shootables.push(boothRoof);
  addColliderBox(-19.5, 3.45, 3.85, -41, 7.6, 10.0);

  // Booth East wall with window sill, mullion frame & doorway awning
  const boothWallE1 = new THREE.Mesh(track(new THREE.BoxGeometry(0.4, 1.1, 6.2)), brickMat);
  boothWallE1.position.set(-15.9, 0.65, -42.5);
  group.add(boothWallE1);
  shootables.push(boothWallE1);
  addColliderBox(-15.9, 0, 1.2, -42.5, 0.45, 6.2);

  const boothWindowGlass = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 1.4, 4.6)), brokenGlassMat);
  boothWindowGlass.position.set(-15.9, 1.9, -42.5);
  group.add(boothWindowGlass);
  for (const wz of [-44.0, -42.5, -41.0]) {
    const mullion = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 1.45, 0.1)), beamMat);
    mullion.position.set(-15.9, 1.9, wz);
    group.add(mullion);
  }

  const boothHeader = new THREE.Mesh(track(new THREE.BoxGeometry(0.4, 0.9, 9.6)), darkConcreteMat);
  boothHeader.position.set(-15.9, 3.05, -41);
  group.add(boothHeader);
  shootables.push(boothHeader);
  addColliderBox(-15.9, 2.6, 3.5, -41, 0.45, 9.6);

  const boothAwning = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 0.14, 3.4)), rustSteelMat);
  boothAwning.position.set(-15.1, 2.85, -37.8);
  boothAwning.rotation.z = -0.22;
  group.add(boothAwning);

  const boothSign = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.85, 2.4)), dangerSignMat);
  boothSign.position.set(-15.65, 3.08, -37.8);
  boothSign.rotation.y = Math.PI / 2;
  group.add(boothSign);

  // Interior Steel Console Desk with glowing CRT monitor & breaker panel inside Control Booth
  const consoleDesk = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.95, 4.8)), beamMat);
  consoleDesk.position.set(-21.8, 0.72, -41.6);
  group.add(consoleDesk);
  shootables.push(consoleDesk);
  addColliderBox(-21.8, 0.25, 1.4, -41.6, 1.1, 4.8);

  const consolePanel = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.65, 2.2)), gaugeMat);
  consolePanel.position.set(-21.6, 1.5, -41.6);
  consolePanel.rotation.z = -0.35;
  group.add(consolePanel);

  const breakerBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 1.6, 1.4)), machineGreenMat);
  breakerBox.position.set(-22.7, 1.65, -37.8);
  group.add(breakerBox);

  // 7. East Wing & Outer Side Alcoves: Detailed Containers, Machinery & Forklifts
  const containers: Array<{ x: number; y: number; z: number; w: number; h: number; d: number; mat: THREE.Material }> = [
    { x: 20.5, y: 1.45, z: -15, w: 3.0, h: 2.9, d: 8.4, mat: cargoRustMat },
    { x: 20.5, y: 1.45, z: -34, w: 3.0, h: 2.9, d: 8.4, mat: cargoBlueMat },
    { x: 20.5, y: 4.35, z: -34, w: 3.0, h: 2.9, d: 8.4, mat: cargoOliveMat },
    { x: 21.0, y: 1.45, z: -52, w: 8.2, h: 2.9, d: 3.0, mat: cargoRustMat },
    { x: 35.5, y: 1.45, z: -26, w: 3.0, h: 2.9, d: 9.0, mat: cargoOliveMat },
    { x: 35.5, y: 1.45, z: -50, w: 3.0, h: 2.9, d: 9.0, mat: cargoBlueMat },
    { x: 25.0, y: 1.45, z: -74, w: 8.6, h: 2.9, d: 3.0, mat: cargoBlueMat },
    { x: -16.5, y: 1.45, z: -18, w: 3.0, h: 2.9, d: 8.0, mat: cargoBlueMat },
    { x: -16.5, y: 1.45, z: -68, w: 8.0, h: 2.9, d: 3.0, mat: cargoOliveMat },
  ];
  for (const c of containers) {
    buildDetailedContainer(c.x, c.y, c.z, c.w, c.h, c.d, c.mat, 0, true, c.y < 2.0);
  }

  // Ramp up onto South-East container roof (x: 20.5, z: -15)
  const containerRamp = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 0.2, 6.2)), rustSteelMat);
  containerRamp.position.set(20.5, 1.45, -7.8);
  containerRamp.rotation.x = Math.atan2(2.9, 5.6);
  containerRamp.castShadow = true;
  containerRamp.receiveShadow = true;
  group.add(containerRamp);
  shootables.push(containerRamp);
  addRampSurfaceZ(19.2, 21.8, -4.8, -10.8, 0, 2.9);

  // Heavy Industrial Stamping Presses tucked along side walls (x = +-42.5)
  const buildStampingPress = (px: number, pz: number, yaw: number) => {
    const press = new THREE.Group();
    press.position.set(px, 0, pz);
    press.rotation.y = yaw;

    const base = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 1.1, 2.6)), machineGreenMat);
    base.position.set(0, 0.55, 0);
    base.castShadow = true;
    press.add(base);
    shootables.push(base);

    for (const ox of [-1.2, 1.2]) {
      const col = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 3.4, 1.6)), machineGreenMat);
      col.position.set(ox, 2.2, 0);
      col.castShadow = true;
      press.add(col);
      shootables.push(col);
    }

    const crown = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 1.0, 2.4)), craneYellowMat);
    crown.position.set(0, 4.1, 0);
    crown.castShadow = true;
    press.add(crown);

    const ram = new THREE.Mesh(track(new THREE.CylinderGeometry(0.45, 0.45, 1.4, 12)), bareSteelMat);
    ram.position.set(0, 2.4, 0);
    press.add(ram);

    const motor = new THREE.Mesh(track(new THREE.CylinderGeometry(0.5, 0.5, 1.4, 12)), beamMat);
    motor.rotation.z = Math.PI / 2;
    motor.position.set(0.8, 4.85, 0);
    press.add(motor);

    group.add(press);
    addColliderBox(px, 0, 4.6, pz, 3.0, 3.4);
  };
  buildStampingPress(-42.5, -14, Math.PI / 2);
  buildStampingPress(42.5, -76, -Math.PI / 2);

  // Detailed Composite Forklift Trucks (open 4-pillar ROPS cage, counterweight, mast cylinders, beacon)
  const buildForklift = (fx: number, fz: number, yaw: number) => {
    const fl = new THREE.Group();
    fl.position.set(fx, 0, fz);
    fl.rotation.y = yaw;

    const chassis = new THREE.Mesh(track(new THREE.BoxGeometry(1.36, 0.72, 2.0)), craneYellowMat);
    chassis.position.set(0, 0.58, -0.05);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    fl.add(chassis);
    shootables.push(chassis);

    const counterweight = new THREE.Mesh(track(new THREE.BoxGeometry(1.42, 0.85, 0.65)), darkConcreteMat);
    counterweight.position.set(0, 0.7, 0.92);
    counterweight.castShadow = true;
    fl.add(counterweight);
    shootables.push(counterweight);

    const seat = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.48, 0.52)), beamMat);
    seat.position.set(0, 1.15, 0.25);
    fl.add(seat);

    const steerCol = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.06, 0.65, 8)), beamMat);
    steerCol.position.set(0, 1.22, -0.42);
    steerCol.rotation.x = 0.4;
    fl.add(steerCol);

    // 4-pillar open roll cage + roof bars
    const pillarGeo = track(new THREE.BoxGeometry(0.08, 1.05, 0.08));
    for (const [px, pz] of [
      [-0.56, -0.45],
      [0.56, -0.45],
      [-0.56, 0.72],
      [0.56, 0.72],
    ]) {
      const p = new THREE.Mesh(pillarGeo, beamMat);
      p.position.set(px, 1.48, pz);
      fl.add(p);
    }
    const cageRoof = new THREE.Mesh(track(new THREE.BoxGeometry(1.2, 0.07, 1.24)), beamMat);
    cageRoof.position.set(0, 2.02, 0.14);
    fl.add(cageRoof);

    const strobe = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 10)), lampGlowMat);
    strobe.position.set(0, 2.12, 0.58);
    fl.add(strobe);

    // Twin hydraulic mast uprights
    for (const mx of [-0.42, 0.42]) {
      const mastRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 2.35, 0.18)), beamMat);
      mastRail.position.set(mx, 1.24, -1.16);
      mastRail.castShadow = true;
      fl.add(mastRail);
    }
    const centerCylinder = new THREE.Mesh(track(new THREE.CylinderGeometry(0.07, 0.07, 2.0, 8)), bareSteelMat);
    centerCylinder.position.set(0, 1.15, -1.14);
    fl.add(centerCylinder);

    const forkGeo = track(new THREE.BoxGeometry(0.14, 0.08, 1.15));
    for (const ox of [-0.36, 0.36]) {
      const fork = new THREE.Mesh(forkGeo, bareSteelMat);
      fork.position.set(ox, 0.18, -1.72);
      fl.add(fork);
    }

    const wheelGeo = track(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14));
    wheelGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [
      [-0.72, -0.75],
      [0.72, -0.75],
      [-0.72, 0.78],
      [0.72, 0.78],
    ]) {
      const w = new THREE.Mesh(wheelGeo, darkConcreteMat);
      w.position.set(wx, 0.32, wz);
      fl.add(w);
    }

    group.add(fl);
    addColliderBox(fx, 0, 2.1, fz, 1.8, 2.6);
  };
  buildForklift(11.5, -20, 0.35);
  buildForklift(-11.5, -48, -0.5);
  buildForklift(27.5, -62, 1.1);

  // Stacked Wooden Pallets & Tarped Crates + Cable Drums
  const buildCrateStack = (px: number, pz: number, yaw: number) => {
    const stack = new THREE.Group();
    stack.position.set(px, 0, pz);
    stack.rotation.y = yaw;

    const pallet = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.18, 1.8)), woodPalletMat);
    pallet.position.set(0, 0.09, 0);
    pallet.receiveShadow = true;
    stack.add(pallet);

    const c1 = new THREE.Mesh(track(new THREE.BoxGeometry(1.15, 0.95, 1.1)), tarpOliveMat);
    c1.position.set(-0.35, 0.65, -0.2);
    c1.castShadow = true;
    stack.add(c1);
    shootables.push(c1);

    const c2 = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.75, 0.95)), woodPalletMat);
    c2.position.set(0.45, 0.55, 0.25);
    c2.rotation.y = 0.2;
    c2.castShadow = true;
    stack.add(c2);
    shootables.push(c2);

    group.add(stack);
    addColliderBox(px, 0, 1.2, pz, 2.1, 1.8);
  };
  buildCrateStack(-12.5, -18, 0.22);
  buildCrateStack(13.2, -38, -0.35);
  buildCrateStack(-11.8, -74, 0.48);
  buildCrateStack(28.5, -18, -0.25);

  // 8. North Twin Silos with Access Ladders, Hopper Chutes & Skybridge + Concrete Cover Blocks
  const siloGeo = track(new THREE.CylinderGeometry(3.6, 3.6, 13.5, 22));
  const siloConeGeo = track(new THREE.ConeGeometry(3.9, 2.4, 22));
  const siloCollarGeo = track(new THREE.TorusGeometry(3.78, 0.14, 8, 22));
  siloCollarGeo.rotateX(Math.PI / 2);
  for (const sx of [-18, 18]) {
    const silo = new THREE.Mesh(siloGeo, rustSteelMat);
    silo.position.set(sx, 6.75, -86);
    silo.castShadow = true;
    silo.receiveShadow = true;
    group.add(silo);
    shootables.push(silo);
    addColliderBox(sx, 0, 13.5, -86, 6.6, 6.6);

    const cone = new THREE.Mesh(siloConeGeo, beamMat);
    cone.position.set(sx, 14.7, -86);
    group.add(cone);

    for (const cy of [4.2, 8.8, 13.2]) {
      const collar = new THREE.Mesh(siloCollarGeo, craneYellowMat);
      collar.position.set(sx, cy, -86);
      group.add(collar);
    }

    // Silo vertical ladder facing south
    for (const rx of [-0.28, 0.28]) {
      const rail = new THREE.Mesh(track(new THREE.BoxGeometry(0.07, 12.2, 0.07)), bareSteelMat);
      rail.position.set(sx + rx, 6.6, -82.22);
      group.add(rail);
    }
  }
  const siloBridge = new THREE.Mesh(track(new THREE.BoxGeometry(31, 0.5, 2.2)), catwalkDeckMat);
  siloBridge.position.set(0, 10.6, -86);
  group.add(siloBridge);

  const coverBlocks: Array<[number, number, number, number, number]> = [
    [-7.5, -14, 3.8, 1.4, 1.4],
    [7.5, -14, 3.8, 1.4, 1.4],
    [-6.2, -32, 3.2, 2.2, 1.8],
    [6.2, -32, 3.2, 2.2, 1.8],
    [0, -48, 5.4, 1.35, 1.5],
    [-8.5, -70, 3.6, 1.8, 1.6],
    [8.5, -70, 3.6, 1.8, 1.6],
    [0, -82, 6.2, 1.5, 1.6],
  ];
  for (const [bx, bz, bw, bh, bd] of coverBlocks) {
    const blk = new THREE.Mesh(track(new THREE.BoxGeometry(bw, bh, bd)), concreteMat);
    blk.position.set(bx, bh / 2, bz);
    blk.castShadow = true;
    blk.receiveShadow = true;
    group.add(blk);
    shootables.push(blk);
    addColliderBox(bx, 0, bh, bz, bw, bd);
    addFlatSurface(bx - bw / 2, bx + bw / 2, bz - bd / 2, bz + bd / 2, bh);

    // Chamfered steel edge bumper on cover block
    const edge = new THREE.Mesh(track(new THREE.BoxGeometry(bw + 0.08, 0.16, bd + 0.08)), craneYellowMat);
    edge.position.set(bx, bh - 0.08, bz);
    group.add(edge);
  }

  // 9. Instanced Rusted Barrels & Floor Debris Chunks
  const drumPlacements: Array<[number, number]> = [
    [-11.5, -8],
    [-12.3, -8.6],
    [11.5, -8],
    [-10.2, -26],
    [10.2, -26],
    [11.0, -26.5],
    [-13.5, -56],
    [13.5, -56],
    [-25.5, -22],
    [25.5, -22],
    [-26.5, -62],
    [26.5, -42],
    [-4.5, -76],
    [4.5, -76],
    [-12.5, -88],
    [12.5, -88],
    [27.5, -84],
    [-27.5, -84],
    [-39, -18],
    [39, -18],
    [-39, -48],
    [39, -48],
    [-39, -76],
    [39, -76],
  ];
  const drumGeo = track(new THREE.CylinderGeometry(0.35, 0.35, 0.96, 14));
  const drumInst = new THREE.InstancedMesh(drumGeo, rustSteelMat, drumPlacements.length);
  drumInst.castShadow = true;
  drumInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  drumPlacements.forEach(([dx, dz], idx) => {
    dummy.position.set(dx, 0.48, dz);
    dummy.rotation.set(0, idx * 0.7, 0);
    dummy.scale.set(1, 0.94 + (idx % 3) * 0.06, 1);
    dummy.updateMatrix();
    drumInst.setMatrixAt(idx, dummy.matrix);
    tint.setHex(idx % 3 === 0 ? 0x7c3624 : idx % 3 === 1 ? 0x2d4459 : 0x51583e);
    drumInst.setColorAt(idx, tint);
    addColliderBox(dx, 0, 0.96, dz, 0.74, 0.74);
  });
  drumInst.instanceMatrix.needsUpdate = true;
  if (drumInst.instanceColor) drumInst.instanceColor.needsUpdate = true;
  drumInst.computeBoundingSphere();
  group.add(drumInst);
  shootables.push(drumInst);

  // Scattered concrete chunks & broken skylight debris along perimeter/cover (InstancedMesh)
  const chunkCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 42; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const cx = side * (7.5 + ((i * 7) % 33));
    const cz = -6 - ((i * 11) % 86);
    if (Math.abs(cx) < 5 && cz > -14) continue;
    chunkCoords.push([cx, 0.14, cz]);
  }
  const chunkGeo = track(new THREE.DodecahedronGeometry(0.28, 0));
  const chunkInst = new THREE.InstancedMesh(chunkGeo, concreteMat, chunkCoords.length);
  chunkInst.castShadow = true;
  chunkInst.receiveShadow = true;
  chunkCoords.forEach(([cx, cy, cz], idx) => {
    dummy.position.set(cx, cy, cz);
    dummy.rotation.set(idx * 0.5, idx * 1.1, idx * 0.3);
    dummy.scale.set(1.2, 0.55 + (idx % 3) * 0.15, 0.9 + (idx % 2) * 0.3);
    dummy.updateMatrix();
    chunkInst.setMatrixAt(idx, dummy.matrix);
  });
  chunkInst.instanceMatrix.needsUpdate = true;
  chunkInst.computeBoundingSphere();
  group.add(chunkInst);

  // 10. Solo-Only Shooting Targets
  const targetsGroup = new THREE.Group();
  group.add(targetsGroup);
  const woodMat = track(new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.85, metalness: 0.02 }));
  const steelTargetMat = track(new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.35, metalness: 0.85 }));
  const bullseyeTex = track(makeBullseyeTexture(maxAnisotropy));
  const bullseyeMat = track(new THREE.MeshStandardMaterial({ map: bullseyeTex, roughness: 0.78, metalness: 0.02 }));

  const legGeo = track(new THREE.BoxGeometry(0.08, 1.85, 0.08));
  const footGeo = track(new THREE.BoxGeometry(1.15, 0.06, 0.55));
  const boardGeo = track(new THREE.BoxGeometry(0.95, 0.95, 0.04));

  for (const [tx, ty, tz] of [
    [-3.2, 0, -10],
    [3.2, 0, -10],
    [-4.8, 0, -25],
    [4.8, 0, -25],
    [0, 0, -54],
    [-12, 0, -76],
    [12, 0, -76],
  ] as Array<[number, number, number]>) {
    const stand = new THREE.Group();
    stand.position.set(tx, ty, tz);

    const leftLeg = new THREE.Mesh(legGeo, woodMat);
    leftLeg.position.set(-0.48, 0.925, 0);
    leftLeg.castShadow = true;
    const rightLeg = new THREE.Mesh(legGeo, woodMat);
    rightLeg.position.set(0.48, 0.925, 0);
    rightLeg.castShadow = true;
    const foot = new THREE.Mesh(footGeo, woodMat);
    foot.position.set(0, 0.03, 0);
    const board = new THREE.Mesh(boardGeo, bullseyeMat);
    board.position.set(0, 1.48, 0);
    board.castShadow = true;

    stand.add(leftLeg, rightLeg, foot, board);
    targetsGroup.add(stand);
    shootables.push(board, leftLeg, rightLeg);
    targetMeta.set(board, { mesh: board, kind: 'bullseye', distanceM: Math.abs(tz), baseRotX: 0, hitTilt: 0 });
  }

  const postGeo = track(new THREE.CylinderGeometry(0.035, 0.045, 1.35, 12));
  const basePlateGeo = track(new THREE.BoxGeometry(0.45, 0.05, 0.45));
  const discGeo = track(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 24));
  discGeo.rotateX(Math.PI / 2);

  for (const [px, py, pz] of [
    [-1.6, 0, -18],
    [1.6, 0, -18],
    [-3.6, 0, -39],
    [3.6, 0, -39],
    [0, DECK_Y, -60],
    [-32.5, DECK_Y, -40],
    [32.5, DECK_Y, -40],
  ] as Array<[number, number, number]>) {
    const postGroup = new THREE.Group();
    postGroup.position.set(px, py, pz);
    const post = new THREE.Mesh(postGeo, steelTargetMat);
    post.position.set(0, 0.675, 0);
    const base = new THREE.Mesh(basePlateGeo, steelTargetMat);
    base.position.set(0, 0.025, 0);
    const pivot = new THREE.Group();
    pivot.position.set(0, 1.35, 0);
    const plate = new THREE.Mesh(discGeo, steelTargetMat);
    plate.position.set(0, 0.22, 0);
    plate.castShadow = true;
    pivot.add(plate);
    postGroup.add(post, base, pivot);
    targetsGroup.add(postGroup);

    shootables.push(plate);
    const meta: ShootableTarget = {
      mesh: pivot,
      kind: 'plate',
      distanceM: Math.abs(pz),
      baseRotX: 0,
      hitTilt: 0,
    };
    targetMeta.set(plate, meta);
    animatedPlates.push(meta);
  }

  return {
    group,
    shootables,
    colliders,
    surfaces,
    bounds,
    targetMeta,
    setTargetsVisible: (visible: boolean) => {
      targetsGroup.visible = visible;
      targetsGroup.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.visible = visible;
        }
      });
    },
    update: (dt: number) => {
      for (const p of animatedPlates) {
        if (Math.abs(p.hitTilt) > 0.001) {
          p.hitTilt = THREE.MathUtils.damp(p.hitTilt, 0, 9, dt);
          p.mesh.rotation.x = p.baseRotX + p.hitTilt;
        }
      }
    },
    registerHit: (obj: THREE.Object3D) => {
      const meta = targetMeta.get(obj) ?? null;
      if (meta && meta.kind === 'plate') {
        meta.hitTilt = -0.58;
      }
      return meta;
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
