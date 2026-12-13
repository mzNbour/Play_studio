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

function makeFactoryFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3b4048';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 8500; i++) {
    const v = 46 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  for (let i = 0; i < 24; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * 512, Math.random() * 512, 10 + Math.random() * 28, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20, 22, 26, 0.16)';
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(18, 20, 24, 0.72)';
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
  tex.repeat.set(16, 28);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeHazardStripeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#18181b';
  for (let i = -256; i < 512; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 24, 0);
    ctx.lineTo(i + 280, 256);
    ctx.lineTo(i + 256, 256);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 32);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeCorrugatedTexture(baseHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x, 0, 6, 256);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(x + 8, 0, 6, 256);
  }
  for (let y = 0; y < 256; y += 64) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, y, 256, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeCrateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8b633c';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? 'rgba(60,36,16,0.18)' : 'rgba(190,145,95,0.12)';
    ctx.fillRect(0, y, 256, 30);
    ctx.fillStyle = '#3b2412';
    ctx.fillRect(0, y + 30, 256, 2);
  }

  ctx.strokeStyle = '#5c3d21';
  ctx.lineWidth = 24;
  ctx.strokeRect(12, 12, 232, 232);

  ctx.beginPath();
  ctx.moveTo(22, 234);
  ctx.lineTo(234, 22);
  ctx.lineWidth = 18;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createFactoryStage(maxAnisotropy: number): RangeStage {
  const group = new THREE.Group();
  const shootables: THREE.Object3D[] = [];
  const colliders: StageCollider[] = [];
  const surfaces: WalkableSurface[] = [];
  const bounds: StageBounds = { minX: -22.6, maxX: 22.6, minZ: -65, maxZ: 14.4 };
  const targetMeta = new Map<THREE.Object3D, ShootableTarget>();
  const animatedPlates: ShootableTarget[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const addColliderBox = (
    cx: number,
    minY: number,
    maxY: number,
    cz: number,
    w: number,
    d: number
  ) => {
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
    surfaces.push({
      minX,
      maxX,
      minZ,
      maxZ,
      maxY: y,
      yAt: () => y,
    });
  };

  const addRampSurface = (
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

  // Materials & Textures
  const floorTex = track(makeFactoryFloorTexture(maxAnisotropy));
  const hazardTex = track(makeHazardStripeTexture(maxAnisotropy));
  const wallSteelTex = track(makeCorrugatedTexture('#47505d', maxAnisotropy));
  wallSteelTex.repeat.set(14, 2);
  const orangeCargoTex = track(makeCorrugatedTexture('#b45324', maxAnisotropy));
  orangeCargoTex.repeat.set(4, 1);
  const navyCargoTex = track(makeCorrugatedTexture('#293c52', maxAnisotropy));
  navyCargoTex.repeat.set(4, 1);
  const tealCargoTex = track(makeCorrugatedTexture('#1f4e52', maxAnisotropy));
  tealCargoTex.repeat.set(4, 1);
  const crateTex = track(makeCrateTexture(maxAnisotropy));

  const floorMat = track(
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.78, metalness: 0.12 })
  );
  const hazardMat = track(
    new THREE.MeshStandardMaterial({
      map: hazardTex,
      roughness: 0.65,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const concreteDadoMat = track(
    new THREE.MeshStandardMaterial({ color: 0x353941, roughness: 0.92, metalness: 0.04 })
  );
  const partitionWallMat = track(
    new THREE.MeshStandardMaterial({ color: 0x454c57, roughness: 0.82, metalness: 0.25 })
  );
  const corrugatedWallMat = track(
    new THREE.MeshStandardMaterial({ map: wallSteelTex, roughness: 0.62, metalness: 0.55 })
  );
  const structuralBeamMat = track(
    new THREE.MeshStandardMaterial({ color: 0x222730, roughness: 0.52, metalness: 0.78 })
  );
  const yellowSteelMat = track(
    new THREE.MeshStandardMaterial({ color: 0xd99b16, roughness: 0.44, metalness: 0.45 })
  );
  const machineBodyMat = track(
    new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.48, metalness: 0.62 })
  );
  const machineDarkMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1f242b, roughness: 0.65, metalness: 0.4 })
  );
  const frostedWindowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xbfe3ff,
      emissive: 0x7dd3fc,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.1,
    })
  );
  const roofMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.85, metalness: 0.4 })
  );
  const crateMat = track(
    new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.82, metalness: 0.05 })
  );
  const orangeCargoMat = track(
    new THREE.MeshStandardMaterial({ map: orangeCargoTex, roughness: 0.58, metalness: 0.55 })
  );
  const navyCargoMat = track(
    new THREE.MeshStandardMaterial({ map: navyCargoTex, roughness: 0.58, metalness: 0.55 })
  );
  const tealCargoMat = track(
    new THREE.MeshStandardMaterial({ map: tealCargoTex, roughness: 0.58, metalness: 0.55 })
  );
  const drumRedMat = track(
    new THREE.MeshStandardMaterial({ color: 0x992626, roughness: 0.48, metalness: 0.55 })
  );
  const drumBlueMat = track(
    new THREE.MeshStandardMaterial({ color: 0x244c7a, roughness: 0.48, metalness: 0.55 })
  );
  const lampEmissiveMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfef3c7,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    })
  );
  const screenGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    })
  );

  // Helper to build tactical interior partition walls (with optional slide-under gap or peek window)
  const addWallSegment = (
    cx: number,
    minY: number,
    maxY: number,
    cz: number,
    w: number,
    d: number,
    mat: THREE.Material = partitionWallMat,
    walkTop = false
  ) => {
    const h = maxY - minY;
    const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(cx, minY + h / 2, cz);
    mesh.castShadow = h > 1.4;
    mesh.receiveShadow = true;
    group.add(mesh);
    shootables.push(mesh);
    addColliderBox(cx, minY, maxY, cz, w, d);
    if (walkTop) {
      addFlatSurface(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, maxY);
    }
  };

  // 1. Factory Concrete Slab Floor (48m x 84m) & Safety Walkway Stripes
  const floorGeo = track(new THREE.PlaneGeometry(48, 84));
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -26);
  floor.receiveShadow = true;
  group.add(floor);
  shootables.push(floor);

  const stripeGeo = track(new THREE.PlaneGeometry(0.28, 72));
  for (const sx of [-7.5, 7.5]) {
    const stripe = new THREE.Mesh(stripeGeo, hazardMat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(sx, 0.012, -26);
    stripe.receiveShadow = true;
    group.add(stripe);
  }

  for (const d of [10, 25, 50]) {
    const lineTex = track(makeDistanceLineTexture(`${d}M`, maxAnisotropy));
    const lineMat = track(
      new THREE.MeshBasicMaterial({
        map: lineTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    const lineMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(6.8, 1.2)), lineMat);
    lineMesh.rotation.x = -Math.PI / 2;
    lineMesh.position.set(0, 0.018, -d);
    group.add(lineMesh);
  }

  // 2. Perimeter Factory Walls & Roof
  const buildWallRun = (
    x: number,
    z: number,
    len: number,
    rotY: number,
    includeWindows: boolean
  ) => {
    const wallGroup = new THREE.Group();
    wallGroup.position.set(x, 0, z);
    wallGroup.rotation.y = rotY;

    const dado = new THREE.Mesh(track(new THREE.BoxGeometry(len, 2.4, 0.5)), concreteDadoMat);
    dado.position.set(0, 1.2, 0);
    dado.receiveShadow = true;
    wallGroup.add(dado);
    shootables.push(dado);

    const upperH = includeWindows ? 8.2 : 11.6;
    const upper = new THREE.Mesh(
      track(new THREE.BoxGeometry(len, upperH, 0.35)),
      corrugatedWallMat
    );
    upper.position.set(0, 2.4 + upperH / 2, 0);
    upper.receiveShadow = true;
    wallGroup.add(upper);
    shootables.push(upper);

    if (includeWindows) {
      const win = new THREE.Mesh(
        track(new THREE.BoxGeometry(len - 2, 2.8, 0.16)),
        frostedWindowMat
      );
      win.position.set(0, 12.1, 0);
      wallGroup.add(win);

      const topHeader = new THREE.Mesh(
        track(new THREE.BoxGeometry(len, 0.8, 0.4)),
        structuralBeamMat
      );
      topHeader.position.set(0, 13.8, 0);
      wallGroup.add(topHeader);
    }

    group.add(wallGroup);
  };

  buildWallRun(-24, -26, 84, Math.PI / 2, true);
  buildWallRun(24, -26, 84, -Math.PI / 2, true);
  buildWallRun(0, -68, 48, 0, true);
  buildWallRun(0, 16, 48, Math.PI, false);

  const roofStripGeo = track(new THREE.BoxGeometry(49, 0.4, 16));
  for (const rz of [8, -14, -36, -58]) {
    const roof = new THREE.Mesh(roofStripGeo, roofMat);
    roof.position.set(0, 14.2, rz);
    group.add(roof);
  }
  const skylightGeo = track(new THREE.PlaneGeometry(36, 5.2));
  for (const sz of [-3, -25, -47]) {
    const sky = new THREE.Mesh(skylightGeo, frostedWindowMat);
    sky.rotation.x = Math.PI / 2;
    sky.position.set(0, 14.1, sz);
    group.add(sky);
  }

  // 3. Structural Steel Columns & Overhead Roof Trusses
  const innerColGeo = track(new THREE.BoxGeometry(0.65, 14, 0.65));
  const outerColGeo = track(new THREE.BoxGeometry(0.75, 14, 0.75));
  const colFootGeo = track(new THREE.BoxGeometry(1.05, 0.35, 1.05));
  const trussChordGeo = track(new THREE.BoxGeometry(47.2, 0.42, 0.45));
  const trussStrutGeo = track(new THREE.BoxGeometry(0.25, 2.3, 0.25));

  for (const cz of [10, -4, -18, -32, -46, -60]) {
    for (const cx of [-14.5, 14.5]) {
      const col = new THREE.Mesh(innerColGeo, structuralBeamMat);
      col.position.set(cx, 7, cz);
      col.castShadow = true;
      col.receiveShadow = true;
      group.add(col);
      shootables.push(col);
      addColliderBox(cx, 0, 14, cz, 0.8, 0.8);

      const foot = new THREE.Mesh(colFootGeo, yellowSteelMat);
      foot.position.set(cx, 0.175, cz);
      group.add(foot);
    }

    for (const wx of [-23.4, 23.4]) {
      const wallCol = new THREE.Mesh(outerColGeo, structuralBeamMat);
      wallCol.position.set(wx, 7, cz);
      group.add(wallCol);
    }

    const bottomChord = new THREE.Mesh(trussChordGeo, structuralBeamMat);
    bottomChord.position.set(0, 11.8, cz);
    const topChord = new THREE.Mesh(trussChordGeo, structuralBeamMat);
    topChord.position.set(0, 13.7, cz);
    group.add(bottomChord, topChord);

    for (let tx = -20; tx <= 20; tx += 4) {
      const strut = new THREE.Mesh(trussStrutGeo, structuralBeamMat);
      strut.position.set(tx, 12.75, cz);
      strut.rotation.z = (tx / 4) % 2 === 0 ? 0.55 : -0.55;
      group.add(strut);
    }
  }

  const railGeo = track(new THREE.BoxGeometry(0.4, 0.5, 80));
  for (const rx of [-14.1, 14.1]) {
    const rail = new THREE.Mesh(railGeo, yellowSteelMat);
    rail.position.set(rx, 9.6, -26);
    group.add(rail);
  }

  // 4. Overhead Yellow Bridge / Gantry Crane at Z = -22m
  const craneGroup = new THREE.Group();
  craneGroup.position.set(0, 10.2, -22);
  const girderGeo = track(new THREE.BoxGeometry(28.4, 0.85, 0.65));
  for (const gz of [-0.7, 0.7]) {
    const girder = new THREE.Mesh(girderGeo, yellowSteelMat);
    girder.position.set(0, 0, gz);
    craneGroup.add(girder);
  }
  const trolley = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 0.9, 2.0)), machineDarkMat);
  trolley.position.set(-5.2, 0.5, 0);
  craneGroup.add(trolley);
  group.add(craneGroup);

  // 5. Accessible 2nd Floor Mezzanines, Center Cross-Bridge, Back Overlook & 4 Stairways (y = 4.0m)
  const DECK_Y = 4.0;

  // 5A. Left & Right 2nd Floor Wings (x = ±14.8 .. ±23.4, z = -56 .. -4)
  const wingDeckGeo = track(new THREE.BoxGeometry(8.6, 0.2, 52));
  for (const side of [-1, 1] as const) {
    const cx = side * 19.1;
    const deck = new THREE.Mesh(wingDeckGeo, structuralBeamMat);
    deck.position.set(cx, DECK_Y - 0.1, -30);
    deck.castShadow = true;
    deck.receiveShadow = true;
    group.add(deck);
    shootables.push(deck);

    addColliderBox(cx, DECK_Y - 0.22, DECK_Y, -30, 8.6, 52);
    addFlatSurface(cx - 4.3, cx + 4.3, -56, -4, DECK_Y);

    const trim = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.04, 52)), yellowSteelMat);
    trim.position.set(side * 14.87, DECK_Y + 0.01, -30);
    group.add(trim);
  }

  // 5B. Far Back 2nd Floor Overlook Bridge (z = -56 .. -51.2)
  const bridge = new THREE.Mesh(
    track(new THREE.BoxGeometry(29.8, 0.2, 4.8)),
    structuralBeamMat
  );
  bridge.position.set(0, DECK_Y - 0.1, -53.6);
  bridge.castShadow = true;
  bridge.receiveShadow = true;
  group.add(bridge);
  shootables.push(bridge);
  addColliderBox(0, DECK_Y - 0.22, DECK_Y, -53.6, 29.8, 4.8);
  addFlatSurface(-14.9, 14.9, -56.0, -51.2, DECK_Y);

  // 5C. NEW Center Cross-Catwalk Bridge spanning over the Reactor Hall (z = -31.5 .. -27.5)
  const midBridge = new THREE.Mesh(
    track(new THREE.BoxGeometry(29.8, 0.2, 4.0)),
    structuralBeamMat
  );
  midBridge.position.set(0, DECK_Y - 0.1, -29.5);
  midBridge.castShadow = true;
  midBridge.receiveShadow = true;
  group.add(midBridge);
  shootables.push(midBridge);
  addColliderBox(0, DECK_Y - 0.22, DECK_Y, -29.5, 29.8, 4.0);
  addFlatSurface(-14.9, 14.9, -31.5, -27.5, DECK_Y);

  const bridgeGirderGeo = track(new THREE.BoxGeometry(29.8, 0.36, 0.32));
  for (const gz of [-51.4, -55.8, -27.7, -31.3]) {
    const g = new THREE.Mesh(bridgeGirderGeo, yellowSteelMat);
    g.position.set(0, DECK_Y - 0.32, gz);
    group.add(g);
  }

  // 5D. 4 Stairways (Front Dual + Rear Dual) climbing to 2nd floor
  const landingGeo = track(new THREE.BoxGeometry(3.4, 0.2, 4.5));
  const treadGeo = track(new THREE.BoxGeometry(2.2, 0.1, 0.56));
  const stringerLen = Math.hypot(8.0, 4.0);
  const stringerGeo = track(new THREE.BoxGeometry(0.14, 0.32, stringerLen));
  const stairSlopeAngle = Math.atan2(4.0, 8.0);
  const stairRailGeo = track(new THREE.BoxGeometry(0.07, 0.07, stringerLen));
  const railPostGeo = track(new THREE.CylinderGeometry(0.035, 0.035, 1.05, 8));

  const buildStairPair = (zBottom: number, zTop: number, landingCenterZ: number, railBlockZ: number) => {
    const goingNorth = zTop < zBottom;
    const slopeRot = goingNorth ? stairSlopeAngle : -stairSlopeAngle;

    for (const side of [-1, 1] as const) {
      const landX = side * 13.1;
      const landing = new THREE.Mesh(landingGeo, structuralBeamMat);
      landing.position.set(landX, DECK_Y - 0.1, landingCenterZ);
      landing.castShadow = true;
      landing.receiveShadow = true;
      group.add(landing);
      shootables.push(landing);
      addColliderBox(landX, DECK_Y - 0.22, DECK_Y, landingCenterZ, 3.4, 4.5);
      addFlatSurface(landX - 1.7, landX + 1.7, landingCenterZ - 2.25, landingCenterZ + 2.25, DECK_Y);

      const landBackRail = new THREE.Mesh(
        track(new THREE.BoxGeometry(3.4, 0.07, 0.07)),
        yellowSteelMat
      );
      landBackRail.position.set(landX, DECK_Y + 1.02, railBlockZ);
      const landSideRail = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.07, 0.07, 4.5)),
        yellowSteelMat
      );
      landSideRail.position.set(side * 11.45, DECK_Y + 1.02, landingCenterZ);
      group.add(landBackRail, landSideRail);
      addColliderBox(landX, DECK_Y, DECK_Y + 1.1, railBlockZ, 3.4, 0.2);
      addColliderBox(side * 11.45, DECK_Y, DECK_Y + 1.1, landingCenterZ, 0.2, 4.5);

      const stairX = side * 12.5;
      const numSteps = 16;
      for (let s = 0; s < numSteps; s++) {
        const t = (s + 0.5) / numSteps;
        const tread = new THREE.Mesh(treadGeo, s % 2 === 0 ? structuralBeamMat : machineBodyMat);
        tread.position.set(
          stairX,
          t * DECK_Y - 0.05,
          THREE.MathUtils.lerp(zBottom, zTop, t)
        );
        tread.castShadow = true;
        tread.receiveShadow = true;
        group.add(tread);
        shootables.push(tread);
      }

      const midZ = (zBottom + zTop) * 0.5;
      for (const rxOffset of [-1.1, 1.1]) {
        const stringer = new THREE.Mesh(stringerGeo, structuralBeamMat);
        stringer.position.set(stairX + rxOffset, DECK_Y * 0.5 - 0.14, midZ);
        stringer.rotation.x = slopeRot;
        group.add(stringer);

        const handrail = new THREE.Mesh(stairRailGeo, yellowSteelMat);
        handrail.position.set(stairX + rxOffset, DECK_Y * 0.5 + 0.96, midZ);
        handrail.rotation.x = slopeRot;
        group.add(handrail);

        for (const pFrac of [0.05, 0.35, 0.65, 0.95]) {
          const post = new THREE.Mesh(railPostGeo, yellowSteelMat);
          post.position.set(
            stairX + rxOffset,
            pFrac * DECK_Y + 0.52,
            THREE.MathUtils.lerp(zBottom, zTop, pFrac)
          );
          group.add(post);
        }

        addColliderBox(
          stairX + rxOffset,
          0,
          DECK_Y + 1.2,
          midZ,
          0.18,
          Math.abs(zTop - zBottom)
        );
      }

      addRampSurface(stairX - 1.05, stairX + 1.05, zBottom, zTop, 0, DECK_Y);
    }
  };

  // Front stairs (climb from z = +2 -> z = -6, landing z = -10.5..-6.0)
  buildStairPair(2.0, -6.0, -8.25, -10.45);
  // Rear stairs (climb from z = -50 -> z = -42, landing z = -42..-37.5)
  buildStairPair(-50.0, -42.0, -39.75, -37.55);

  // 5E. 2nd Floor Safety Railings (with openings for stairs, center bridge, and jump-down gaps)
  const addRailingRunX = (rx: number, zMin: number, zMax: number) => {
    const len = zMax - zMin;
    const cz = (zMin + zMax) / 2;
    const railGeo = track(new THREE.BoxGeometry(0.07, 0.07, len));
    const topRail = new THREE.Mesh(railGeo, yellowSteelMat);
    topRail.position.set(rx, DECK_Y + 1.02, cz);
    const midRail = new THREE.Mesh(railGeo, yellowSteelMat);
    midRail.position.set(rx, DECK_Y + 0.52, cz);
    group.add(topRail, midRail);

    for (let pz = zMin; pz <= zMax + 0.01; pz += Math.max(2.5, len / Math.ceil(len / 3.5))) {
      const post = new THREE.Mesh(railPostGeo, yellowSteelMat);
      post.position.set(rx, DECK_Y + 0.52, pz);
      group.add(post);
    }
    addColliderBox(rx, DECK_Y, DECK_Y + 1.05, cz, 0.22, len);
  };

  const addRailingRunZ = (rz: number, xMin: number, xMax: number) => {
    const len = xMax - xMin;
    const cx = (xMin + xMax) / 2;
    const railGeo = track(new THREE.BoxGeometry(len, 0.07, 0.07));
    const topRail = new THREE.Mesh(railGeo, yellowSteelMat);
    topRail.position.set(cx, DECK_Y + 1.02, rz);
    const midRail = new THREE.Mesh(railGeo, yellowSteelMat);
    midRail.position.set(cx, DECK_Y + 0.52, rz);
    group.add(topRail, midRail);

    for (let px = xMin; px <= xMax + 0.01; px += Math.max(2.5, len / Math.ceil(len / 3.5))) {
      const post = new THREE.Mesh(railPostGeo, yellowSteelMat);
      post.position.set(px, DECK_Y + 0.52, rz);
      group.add(post);
    }
    addColliderBox(cx, DECK_Y, DECK_Y + 1.05, rz, len, 0.22);
  };

  for (const side of [-1, 1] as const) {
    const rx = side * 14.9;
    // Leave gaps at -10.5..-6 (front landing), -31.5..-27.5 (center bridge), -42..-37.5 (rear landing)
    addRailingRunX(rx, -25.0, -10.5);
    addRailingRunX(rx, -37.5, -31.5);
    addRailingRunX(rx, -51.2, -42.0);
    addRailingRunZ(-4.05, side === -1 ? -23.3 : 14.9, side === -1 ? -14.9 : 23.3);
  }
  // Back overlook railings (center jump-down gap -2.2..2.2)
  addRailingRunZ(-51.3, -14.8, -2.2);
  addRailingRunZ(-51.3, 2.2, 14.8);
  // Center cross-bridge railings (center jump-down gaps -2.0..2.0 on both sides)
  addRailingRunZ(-27.55, -14.8, -2.0);
  addRailingRunZ(-27.55, 2.0, 14.8);
  addRailingRunZ(-31.45, -14.8, -2.0);
  addRailingRunZ(-31.45, 2.0, 14.8);

  // 5F. 2nd Floor Consoles, Partition Walls & Upper Crates
  const buildUpperConsole = (cx: number, cz: number, facingRight: boolean) => {
    const desk = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 1.05, 2.4)), machineBodyMat);
    desk.position.set(cx, DECK_Y + 0.525, cz);
    desk.castShadow = true;
    desk.receiveShadow = true;
    group.add(desk);
    shootables.push(desk);
    addColliderBox(cx, DECK_Y, DECK_Y + 1.15, cz, 1.1, 2.4);

    const screen = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.55, 0.9)), screenGlowMat);
    screen.position.set(cx + (facingRight ? 0.35 : -0.35), DECK_Y + 1.32, cz);
    group.add(screen);
  };
  buildUpperConsole(-20.8, -18, true);
  buildUpperConsole(-20.8, -36, true);
  buildUpperConsole(20.8, -22, false);
  buildUpperConsole(20.8, -46, false);

  // Upper deck cross-cover walls on wings and bridges
  addWallSegment(-19.5, DECK_Y, DECK_Y + 1.25, -26, 3.0, 0.45, concreteDadoMat);
  addWallSegment(19.5, DECK_Y, DECK_Y + 1.25, -33, 3.0, 0.45, concreteDadoMat);
  addWallSegment(-7.5, DECK_Y, DECK_Y + 1.15, -29.5, 0.45, 2.2, concreteDadoMat);
  addWallSegment(7.5, DECK_Y, DECK_Y + 1.15, -29.5, 0.45, 2.2, concreteDadoMat);

  const upperCrateGeo = track(new THREE.BoxGeometry(1.2, 1.15, 1.2));
  for (const [ucx, ucz] of [
    [20.5, -34],
    [20.5, -35.4],
    [-19.6, -53.2],
    [-5.8, -53.6],
    [5.8, -53.6],
  ] as const) {
    const uc = new THREE.Mesh(upperCrateGeo, crateMat);
    uc.position.set(ucx, DECK_Y + 0.575, ucz);
    uc.castShadow = true;
    uc.receiveShadow = true;
    group.add(uc);
    shootables.push(uc);
    addColliderBox(ucx, DECK_Y, DECK_Y + 1.15, ucz, 1.2, 1.2);
    addFlatSurface(ucx - 0.6, ucx + 0.6, ucz - 0.6, ucz + 0.6, DECK_Y + 1.15);
  }

  // 6. High-Bay Industrial LED Lamps + Interior Fill Lighting
  const fixtureGeo = track(new THREE.BoxGeometry(1.4, 0.25, 0.7));
  const diffuserGeo = track(new THREE.PlaneGeometry(1.2, 0.5));
  for (const lz of [-8, -22, -38, -54]) {
    for (const lx of [-7.5, 7.5]) {
      const housing = new THREE.Mesh(fixtureGeo, machineDarkMat);
      housing.position.set(lx, 11.4, lz);
      const lens = new THREE.Mesh(diffuserGeo, lampEmissiveMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(lx, 11.26, lz);
      group.add(housing, lens);
    }
  }
  const hallLightA = new THREE.PointLight(0xfef3c7, 26, 36, 1.5);
  hallLightA.position.set(0, 10.5, -14);
  const hallLightB = new THREE.PointLight(0xe0f2fe, 26, 38, 1.5);
  hallLightB.position.set(0, 10.5, -42);
  const reactorLight = new THREE.PointLight(0x38bdf8, 10, 16, 1.5);
  reactorLight.position.set(0, 3.2, -28);
  group.add(hallLightA, hallLightB, reactorLight);

  // 7. NEW Central Reactor / Control Room Maze (x = -6.5..+6.5, z = -36..-20)
  // South Wall (z = -20): West slide-under shutter (-4.2..-2.0), Center Door (-1.2..1.2), East peek window (2.5..5.0)
  addWallSegment(-5.35, 0, 3.85, -20, 2.3, 0.45, concreteDadoMat);
  // Slide-under shutter with yellow hazard header
  addWallSegment(-3.1, 1.25, 3.85, -20, 2.2, 0.36, corrugatedWallMat);
  addWallSegment(-3.1, 1.15, 1.32, -20, 2.2, 0.42, yellowSteelMat);
  addWallSegment(-1.6, 0, 3.85, -20, 0.8, 0.45, structuralBeamMat);
  // Header above main doorway (-1.2..1.2)
  addWallSegment(0, 2.8, 3.85, -20, 2.4, 0.45, structuralBeamMat);
  addWallSegment(1.85, 0, 3.85, -20, 1.3, 0.45, concreteDadoMat);
  // East peek window sill + header (2.5..5.0)
  addWallSegment(3.75, 0, 1.15, -20, 2.5, 0.45, concreteDadoMat);
  addWallSegment(3.75, 2.35, 3.85, -20, 2.5, 0.45, partitionWallMat);
  addWallSegment(5.75, 0, 3.85, -20, 1.5, 0.45, concreteDadoMat);

  // North Wall (z = -36): West peek window (-5.0..-2.5), Center Door (-1.2..1.2), East slide-under shutter (2.0..4.2)
  addWallSegment(-5.75, 0, 3.85, -36, 1.5, 0.45, concreteDadoMat);
  addWallSegment(-3.75, 0, 1.15, -36, 2.5, 0.45, concreteDadoMat);
  addWallSegment(-3.75, 2.35, 3.85, -36, 2.5, 0.45, partitionWallMat);
  addWallSegment(-1.85, 0, 3.85, -36, 1.3, 0.45, concreteDadoMat);
  addWallSegment(0, 2.8, 3.85, -36, 2.4, 0.45, structuralBeamMat);
  addWallSegment(1.6, 0, 3.85, -36, 0.8, 0.45, structuralBeamMat);
  addWallSegment(3.1, 1.25, 3.85, -36, 2.2, 0.36, corrugatedWallMat);
  addWallSegment(3.1, 1.15, 1.32, -36, 2.2, 0.42, yellowSteelMat);
  addWallSegment(5.35, 0, 3.85, -36, 2.3, 0.45, concreteDadoMat);

  // West & East Side Walls of Reactor Room (with 2.8m side breach doorways at z = -29.4..-26.6)
  for (const wx of [-6.5, 6.5]) {
    addWallSegment(wx, 0, 3.85, -23.3, 0.45, 6.6, partitionWallMat);
    addWallSegment(wx, 2.8, 3.85, -28.0, 0.45, 2.8, structuralBeamMat);
    addWallSegment(wx, 0, 3.85, -32.7, 0.45, 6.6, partitionWallMat);
  }

  // Interior Reactor Core + Interior Tactical Consoles
  addWallSegment(0, 0, 2.6, -28, 2.4, 2.4, machineDarkMat, true);
  addWallSegment(-4.2, 0, 1.15, -24.0, 2.2, 0.6, machineBodyMat, true);
  addWallSegment(4.2, 0, 1.15, -32.0, 2.2, 0.6, machineBodyMat, true);

  // 8. Ground-Floor Side Bay Partition Walls (turning wings underneath into real corridors/rooms)
  for (const side of [-1, 1] as const) {
    // Ground-floor cross walls under 2nd floor wings at z = -19 and z = -37 (doorway near outer wall x = ±20..±22.2)
    addWallSegment(side * 17.2, 0, 3.8, -19, 4.4, 0.45, concreteDadoMat);
    addWallSegment(side * 17.2, 0, 3.8, -37, 4.4, 0.45, concreteDadoMat);
    // Inner bay partial dividers along x = ±14.8 (breaking up cross-hall sightlines cleanly)
    addWallSegment(side * 14.8, 0, 2.6, -23.5, 0.45, 3.6, partitionWallMat);
    addWallSegment(side * 14.8, 0, 2.6, -34.0, 0.45, 3.6, partitionWallMat);
  }

  // 9. Mid-Aisle Concrete Half-Walls & Tactical Choke Partitions (South & North Zones)
  addWallSegment(0, 0, 2.5, -13.5, 3.4, 0.5, concreteDadoMat, true);
  addWallSegment(-4.6, 0, 1.25, -10.5, 2.6, 0.48, concreteDadoMat, true);
  addWallSegment(4.6, 0, 1.25, -10.5, 2.6, 0.48, concreteDadoMat, true);

  addWallSegment(0, 0, 2.4, -44.0, 4.2, 0.5, concreteDadoMat, true);
  addWallSegment(-4.8, 0, 1.25, -48.5, 2.8, 0.48, concreteDadoMat, true);
  addWallSegment(4.8, 0, 1.25, -48.5, 2.8, 0.48, concreteDadoMat, true);
  addWallSegment(-10.5, 0, 2.6, -21.5, 0.48, 3.2, partitionWallMat, true);
  addWallSegment(10.5, 0, 2.6, -35.5, 0.48, 3.2, partitionWallMat, true);

  // 10. Heavy CNC Machining Centers in Side Bays
  const buildCncMachine = (cx: number, cz: number, facingLeft: boolean) => {
    const m = new THREE.Group();
    m.position.set(cx, 0, cz);
    m.rotation.y = facingLeft ? Math.PI : 0;

    const base = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 2.5, 4.6)), machineBodyMat);
    base.position.set(0, 1.25, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    m.add(base);
    shootables.push(base);

    const door = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 1.6, 2.2)), machineDarkMat);
    door.position.set(-1.58, 1.35, 0);
    m.add(door);

    const win = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.85, 1.4)), screenGlowMat);
    win.position.set(-1.58, 1.45, 0);
    m.add(win);

    const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(3.24, 0.16, 4.64)), yellowSteelMat);
    stripe.position.set(0, 0.15, 0);
    m.add(stripe);

    group.add(m);
    addColliderBox(cx, 0, 2.5, cz, 3.5, 4.7);
    addFlatSurface(cx - 1.6, cx + 1.6, cz - 2.3, cz + 2.3, 2.5);
  };

  buildCncMachine(19.0, -12, false);
  buildCncMachine(19.0, -29, false);
  buildCncMachine(-19.2, -26, true);
  buildCncMachine(-19.2, -46, true);

  // 11. Corrugated Shipping Containers (Multi-Lane Flank Cover + Climbable Tops)
  const buildShippingContainer = (
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    registerWalkTop: boolean
  ) => {
    const box = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
    box.position.set(cx, cy + h / 2, cz);
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);
    shootables.push(box);

    const railTopGeo = track(new THREE.BoxGeometry(w + 0.08, 0.14, d + 0.08));
    const topRail = new THREE.Mesh(railTopGeo, structuralBeamMat);
    topRail.position.set(cx, cy + h - 0.07, cz);
    const botRail = new THREE.Mesh(railTopGeo, structuralBeamMat);
    botRail.position.set(cx, cy + 0.07, cz);
    group.add(topRail, botRail);

    addColliderBox(cx, cy, cy + h, cz, w, d);
    if (registerWalkTop) {
      addFlatSurface(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, cy + h);
    }
  };

  buildShippingContainer(-9.8, 0, -14.5, 2.6, 2.7, 5.8, tealCargoMat, true);
  buildShippingContainer(9.8, 0, -14.5, 2.6, 2.7, 5.8, orangeCargoMat, true);
  buildShippingContainer(-10.2, 0, -29.5, 2.6, 2.7, 6.0, orangeCargoMat, true);
  buildShippingContainer(10.0, 0, -43.5, 2.6, 2.7, 6.2, navyCargoMat, false);
  buildShippingContainer(10.0, 2.7, -43.5, 2.6, 2.7, 6.2, orangeCargoMat, true);
  buildShippingContainer(-9.2, 0, -45.5, 5.6, 2.7, 2.6, navyCargoMat, true);

  // 12. Wooden Supply Crates (including jump-up step crates onto containers & reactor core)
  const crateGeo = track(new THREE.BoxGeometry(1.25, 1.15, 1.25));
  const cratePlacements: Array<[number, number, number]> = [
    [-7.6, 0, -12.8],
    [-7.6, 1.15, -14.1],
    [7.6, 0, -13.0],
    [-1.9, 0, -28.0],
    [-7.6, 0, -32.8],
    [-7.6, 1.15, -31.5],
    [7.5, 0, -23.5],
    [-5.8, 0, -41.5],
    [6.6, 0, -41.5],
    [6.6, 1.15, -42.8],
  ];
  for (const [cx, cy, cz] of cratePlacements) {
    const crate = new THREE.Mesh(crateGeo, crateMat);
    crate.position.set(cx, cy + 0.575, cz);
    crate.castShadow = true;
    crate.receiveShadow = true;
    group.add(crate);
    shootables.push(crate);
    addColliderBox(cx, cy, cy + 1.15, cz, 1.32, 1.32);
    addFlatSurface(cx - 0.65, cx + 0.65, cz - 0.65, cz + 0.65, cy + 1.15);
  }

  // 13. 55-Gallon Steel Drums
  const drumGeo = track(new THREE.CylinderGeometry(0.32, 0.32, 0.94, 16));
  const drumRibGeo = track(new THREE.TorusGeometry(0.325, 0.018, 6, 16));
  const drumPlacements: Array<[number, number, boolean]> = [
    [-6.1, -11.5, true],
    [-6.8, -12.0, false],
    [6.2, -16.8, false],
    [6.8, -17.3, true],
    [-8.2, -39.2, true],
    [7.8, -39.5, false],
    [8.4, -40.1, true],
    [-2.5, -24.5, false],
    [2.5, -31.5, true],
  ];
  for (const [dx, dz, isRed] of drumPlacements) {
    const drum = new THREE.Mesh(drumGeo, isRed ? drumRedMat : drumBlueMat);
    drum.position.set(dx, 0.47, dz);
    drum.castShadow = true;
    drum.receiveShadow = true;
    group.add(drum);
    shootables.push(drum);
    addColliderBox(dx, 0, 0.94, dz, 0.72, 0.72);
    addFlatSurface(dx - 0.35, dx + 0.35, dz - 0.35, dz + 0.35, 0.94);

    for (const ry of [0.3, 0.64]) {
      const rib = new THREE.Mesh(drumRibGeo, structuralBeamMat);
      rib.rotation.x = Math.PI / 2;
      rib.position.set(dx, ry, dz);
      group.add(rib);
    }
  }

  // 14. Non-Enemy Shooting Targets in Open Tactical Lanes
  const woodMat = track(
    new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.85, metalness: 0.02 })
  );
  const steelMat = track(
    new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.35, metalness: 0.85 })
  );
  const targetsGroup = new THREE.Group();
  group.add(targetsGroup);

  const bullseyeTex = track(makeBullseyeTexture(maxAnisotropy));
  const bullseyeMat = track(
    new THREE.MeshStandardMaterial({ map: bullseyeTex, roughness: 0.78, metalness: 0.02 })
  );

  const bullseyePlacements: Array<[number, number, number]> = [
    [-2.8, 0, -9.2],
    [2.8, 0, -9.2],
    [-8.6, 0, -22.5],
    [8.6, 0, -33.5],
    [0, 0, -56.5],
    [-18.2, DECK_Y, -44],
  ];

  const legGeo = track(new THREE.BoxGeometry(0.08, 1.85, 0.08));
  const footGeo = track(new THREE.BoxGeometry(1.15, 0.06, 0.55));
  const boardGeo = track(new THREE.BoxGeometry(0.95, 0.95, 0.04));

  for (const [tx, ty, tz] of bullseyePlacements) {
    const stand = new THREE.Group();
    stand.position.set(tx, ty, tz);

    const leftLeg = new THREE.Mesh(legGeo, woodMat);
    leftLeg.position.set(-0.48, 0.925, 0);
    leftLeg.castShadow = true;
    leftLeg.receiveShadow = true;

    const rightLeg = new THREE.Mesh(legGeo, woodMat);
    rightLeg.position.set(0.48, 0.925, 0);
    rightLeg.castShadow = true;
    rightLeg.receiveShadow = true;

    const foot = new THREE.Mesh(footGeo, woodMat);
    foot.position.set(0, 0.03, 0);
    foot.castShadow = true;
    foot.receiveShadow = true;

    const board = new THREE.Mesh(boardGeo, bullseyeMat);
    board.position.set(0, 1.48, 0);
    board.castShadow = true;
    board.receiveShadow = true;

    stand.add(leftLeg, rightLeg, foot, board);
    targetsGroup.add(stand);

    shootables.push(board, leftLeg, rightLeg);
    targetMeta.set(board, {
      mesh: board,
      kind: 'bullseye',
      distanceM: Math.abs(tz),
      baseRotX: 0,
      hitTilt: 0,
    });
  }

  const platePlacements: Array<[number, number, number]> = [
    [-1.4, 0, -16.8],
    [1.4, 0, -16.8],
    [-3.0, 0, -39.2],
    [3.0, 0, -39.2],
    [18.2, DECK_Y, -44],
    [0, DECK_Y, -54.0],
  ];

  const postGeo = track(new THREE.CylinderGeometry(0.035, 0.045, 1.35, 12));
  const basePlateGeo = track(new THREE.BoxGeometry(0.45, 0.05, 0.45));
  const discGeo = track(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 24));
  discGeo.rotateX(Math.PI / 2);

  for (const [px, py, pz] of platePlacements) {
    const postGroup = new THREE.Group();
    postGroup.position.set(px, py, pz);

    const post = new THREE.Mesh(postGeo, steelMat);
    post.position.set(0, 0.675, 0);
    post.castShadow = true;
    post.receiveShadow = true;

    const base = new THREE.Mesh(basePlateGeo, steelMat);
    base.position.set(0, 0.025, 0);
    base.castShadow = true;
    base.receiveShadow = true;

    const platePivot = new THREE.Group();
    platePivot.position.set(0, 1.35, 0);

    const plateMesh = new THREE.Mesh(discGeo, steelMat);
    plateMesh.position.set(0, 0.22, 0);
    plateMesh.castShadow = true;
    plateMesh.receiveShadow = true;

    platePivot.add(plateMesh);
    postGroup.add(post, base, platePivot);
    targetsGroup.add(postGroup);

    shootables.push(plateMesh);
    const meta: ShootableTarget = {
      mesh: platePivot,
      kind: 'plate',
      distanceM: Math.abs(pz),
      baseRotX: 0,
      hitTilt: 0,
    };
    targetMeta.set(plateMesh, meta);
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
