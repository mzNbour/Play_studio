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

function makeTarmacTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3f4349';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 10500; i++) {
    const v = 48 + Math.floor(Math.random() * 36);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 2})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  for (let i = 0; i < 14; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * 512, Math.random() * 512, 10 + Math.random() * 24, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20, 22, 26, 0.2)';
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(20, 23, 27, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(1.5, 1.5, 509, 509);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 28);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeHescoTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#a39171';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 3800; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(65,55,40,0.18)' : 'rgba(225,210,180,0.13)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }

  ctx.strokeStyle = 'rgba(38, 42, 46, 0.54)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i <= 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeCorrugatedHangarTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#4c545f';
  ctx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x, 0, 6, 256);
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.fillRect(x + 8, 0, 6, 256);
  }
  for (let y = 0; y < 256; y += 64) {
    ctx.fillStyle = 'rgba(18, 22, 26, 0.32)';
    ctx.fillRect(0, y, 256, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeHelipadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#363a40';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(256, 256, 210, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(234, 179, 8, 0.55)';
  ctx.setLineDash([20, 14]);
  ctx.lineWidth = 8;
  ctx.strokeRect(18, 18, 476, 476);
  ctx.setLineDash([]);

  ctx.fillStyle = '#eab308';
  ctx.fillRect(158, 128, 36, 256);
  ctx.fillRect(318, 128, 36, 256);
  ctx.fillRect(158, 238, 196, 36);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeMilitaryStencilTexture(
  line1: string,
  line2: string,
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
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 172);

  ctx.fillStyle = accentHex;
  ctx.fillRect(10, 10, 492, 36);
  ctx.fillStyle = '#111418';
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(line2, 256, 35);

  ctx.fillStyle = '#f1f5f9';
  ctx.font = 'bold 46px monospace';
  ctx.fillText(line1, 256, 125);

  for (let i = 0; i < 550; i++) {
    ctx.fillStyle = 'rgba(18, 20, 18, 0.2)';
    ctx.fillRect(Math.random() * 512, Math.random() * 192, 4, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeCamoNetTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5f5b43';
  ctx.fillRect(0, 0, 256, 256);
  const colors = ['#434934', '#7a6c4f', '#363b2b', '#8e7d5d'];
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.ellipse(
      Math.random() * 256,
      Math.random() * 256,
      14 + Math.random() * 28,
      10 + Math.random() * 20,
      Math.random() * Math.PI,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createMilitaryBaseStage(maxAnisotropy: number): RangeStage {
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

  const addRampSurfaceX = (
    xBottom: number,
    xTop: number,
    minZ: number,
    maxZ: number,
    yBottom: number,
    yTop: number
  ) => {
    surfaces.push({
      minX: Math.min(xBottom, xTop),
      maxX: Math.max(xBottom, xTop),
      minZ,
      maxZ,
      maxY: Math.max(yBottom, yTop),
      yAt: (x) => {
        const t = THREE.MathUtils.clamp((x - xBottom) / (xTop - xBottom), 0, 1);
        return THREE.MathUtils.lerp(yBottom, yTop, t);
      },
    });
  };

  // Materials
  const tarmacTex = track(makeTarmacTexture(maxAnisotropy));
  const hescoTex = track(makeHescoTexture(maxAnisotropy));
  const hangarWallTex = track(makeCorrugatedHangarTexture(maxAnisotropy));
  const helipadTex = track(makeHelipadTexture(maxAnisotropy));
  const hangarSignTex = track(
    makeMilitaryStencilTexture('HANGAR BAY 01', 'RESTRICTED // AIRCRAFT OPS', '#24292e', '#eab308', maxAnisotropy)
  );
  const fuelSignTex = track(
    makeMilitaryStencilTexture('JP-8 FUEL DEPOT', 'DANGER // FLAMMABLE', '#3b241d', '#f59e0b', maxAnisotropy)
  );
  const camoNetTex = track(makeCamoNetTexture(maxAnisotropy));

  const desertMat = track(new THREE.MeshStandardMaterial({ color: 0x9b8665, roughness: 0.96, metalness: 0.02 }));
  const tarmacMat = track(new THREE.MeshStandardMaterial({ map: tarmacTex, roughness: 0.86, metalness: 0.08 }));
  const hescoMat = track(new THREE.MeshStandardMaterial({ map: hescoTex, roughness: 0.92, metalness: 0.06 }));
  const concreteMat = track(new THREE.MeshStandardMaterial({ color: 0x6b7078, roughness: 0.9, metalness: 0.05 }));
  const oliveDrabMat = track(new THREE.MeshStandardMaterial({ color: 0x454f39, roughness: 0.68, metalness: 0.25 }));
  const tanArmorMat = track(new THREE.MeshStandardMaterial({ color: 0x8f7d5b, roughness: 0.66, metalness: 0.25 }));
  const hangarSteelMat = track(
    new THREE.MeshStandardMaterial({ map: hangarWallTex, roughness: 0.56, metalness: 0.58 })
  );
  const darkSteelMat = track(new THREE.MeshStandardMaterial({ color: 0x242930, roughness: 0.5, metalness: 0.72 }));
  const bareSteelMat = track(new THREE.MeshStandardMaterial({ color: 0x737d8c, roughness: 0.4, metalness: 0.82 }));
  const toolRedMat = track(new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.48, metalness: 0.35 }));
  const yellowPaintMat = track(new THREE.MeshStandardMaterial({ color: 0xd99b18, roughness: 0.6, metalness: 0.15 }));
  const whitePaintMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7, metalness: 0.06 }));
  const camoMat = track(
    new THREE.MeshStandardMaterial({ map: camoNetTex, roughness: 0.92, metalness: 0.02, side: THREE.DoubleSide })
  );
  const cockpitGlassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e3a4c,
      roughness: 0.18,
      metalness: 0.5,
      transparent: true,
      opacity: 0.72,
    })
  );
  const hangarSignMat = track(new THREE.MeshStandardMaterial({ map: hangarSignTex, roughness: 0.62, metalness: 0.2 }));
  const fuelSignMat = track(new THREE.MeshStandardMaterial({ map: fuelSignTex, roughness: 0.62, metalness: 0.2 }));
  const beaconRedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x991b1b,
      emissiveIntensity: 0.95,
      roughness: 0.35,
    })
  );
  const padGreenLightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.4,
      roughness: 0.3,
    })
  );
  const hangarLightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe2e8f0,
      emissiveIntensity: 1.35,
      roughness: 0.25,
    })
  );
  const helipadMat = track(
    new THREE.MeshStandardMaterial({
      map: helipadTex,
      roughness: 0.84,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const tarmacStripeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd99b18,
      roughness: 0.78,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  // 1. Vast Surrounding Arid Terrain + Compound Asphalt Tarmac + Runway/Taxiway Lines
  const desertGround = new THREE.Mesh(track(new THREE.PlaneGeometry(360, 380)), desertMat);
  desertGround.rotation.x = -Math.PI / 2;
  desertGround.position.set(0, -0.05, -45);
  desertGround.receiveShadow = true;
  group.add(desertGround);

  const tarmac = new THREE.Mesh(track(new THREE.PlaneGeometry(96, 120)), tarmacMat);
  tarmac.rotation.x = -Math.PI / 2;
  tarmac.position.set(0, 0, -40);
  tarmac.receiveShadow = true;
  group.add(tarmac);
  shootables.push(tarmac);

  // Yellow taxiway lines flanking central hangar approach
  for (const tx of [-6.8, 6.8]) {
    const tLine = new THREE.Mesh(track(new THREE.PlaneGeometry(0.28, 108)), tarmacStripeMat);
    tLine.rotation.x = -Math.PI / 2;
    tLine.position.set(tx, 0.014, -40);
    group.add(tLine);
  }

  // Outer desert rocky ridges beyond perimeter walls
  const ridgeGeo = track(new THREE.ConeGeometry(16, 12, 6));
  for (const [rx, rz, sx, sy] of [
    [-76, -20, 1.8, 1.1],
    [-88, -76, 2.2, 1.5],
    [82, -16, 1.9, 1.3],
    [86, -82, 2.4, 1.6],
    [-38, -138, 2.6, 1.7],
    [40, -142, 2.8, 1.9],
  ]) {
    const ridge = new THREE.Mesh(ridgeGeo, desertMat);
    ridge.position.set(rx, 5.5 * sy, rz);
    ridge.scale.set(sx, sy, sx);
    group.add(ridge);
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

  // 2. Fortified HESCO Blast Perimeter Walls, Steel Fence Posts, Razor Wire & Checkpoint Boom Gates
  const HESCO_H = 3.8;
  const hescoWalls: Array<[number, number, number, number]> = [
    [0, 19.2, 96, 2.0],
    [0, -99.2, 96, 2.0],
    [-47.2, -40, 2.0, 120],
    [47.2, -40, 2.0, 120],
  ];
  for (const [hx, hz, hw, hd] of hescoWalls) {
    const wall = new THREE.Mesh(track(new THREE.BoxGeometry(hw, HESCO_H, hd)), hescoMat);
    wall.position.set(hx, HESCO_H / 2, hz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);
    shootables.push(wall);
  }

  // Instanced Razor Wire Coils crowning top of all 4 HESCO perimeter walls
  const wirePositions: Array<[number, number, number]> = [];
  for (let x = -44; x <= 44; x += 1.6) {
    wirePositions.push([x, 19.2, 0]);
    wirePositions.push([x, -99.2, 0]);
  }
  for (let z = -96; z <= 16; z += 1.6) {
    wirePositions.push([-47.2, z, Math.PI / 2]);
    wirePositions.push([47.2, z, Math.PI / 2]);
  }
  const razorCoilGeo = track(new THREE.TorusGeometry(0.45, 0.035, 6, 12));
  const razorInst = new THREE.InstancedMesh(razorCoilGeo, bareSteelMat, wirePositions.length);
  const dummy = new THREE.Object3D();
  wirePositions.forEach(([wx, wz, ry], idx) => {
    dummy.position.set(wx, HESCO_H + 0.35, wz);
    dummy.rotation.set(0, ry + 0.35, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    razorInst.setMatrixAt(idx, dummy.matrix);
  });
  razorInst.instanceMatrix.needsUpdate = true;
  razorInst.computeBoundingSphere();
  group.add(razorInst);

  // Checkpoint Guard Booths & Striped Boom Gates tucked near perimeter entries (z = 16.2 & z = -96.2)
  const buildGateBooth = (gx: number, gz: number, boomDirX: 1 | -1) => {
    const kiosk = new THREE.Group();
    kiosk.position.set(gx, 0, gz);

    const base = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 2.5, 2.6)), concreteMat);
    base.position.set(0, 1.25, 0);
    base.castShadow = true;
    kiosk.add(base);
    shootables.push(base);

    const glassBand = new THREE.Mesh(track(new THREE.BoxGeometry(2.66, 0.75, 2.66)), cockpitGlassMat);
    glassBand.position.set(0, 1.85, 0);
    kiosk.add(glassBand);

    const cap = new THREE.Mesh(track(new THREE.BoxGeometry(3.0, 0.22, 3.0)), oliveDrabMat);
    cap.position.set(0, 2.6, 0);
    kiosk.add(cap);

    // Striped raised boom gate pillar + elevated arm
    const stanchion = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 1.15, 0.45)), yellowPaintMat);
    stanchion.position.set(boomDirX * 1.7, 0.575, 0);
    kiosk.add(stanchion);

    const boomArm = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 0.14, 0.14)), whitePaintMat);
    boomArm.position.set(boomDirX * 3.1, 2.4, 0);
    boomArm.rotation.z = boomDirX * 0.65;
    kiosk.add(boomArm);

    const boomStripe = new THREE.Mesh(track(new THREE.BoxGeometry(1.8, 0.16, 0.16)), toolRedMat);
    boomStripe.position.set(boomDirX * 3.1, 2.4, 0);
    boomStripe.rotation.z = boomDirX * 0.65;
    kiosk.add(boomStripe);

    group.add(kiosk);
    addColliderBox(gx, 0, 2.7, gz, 2.7, 2.7);
  };
  buildGateBooth(-11, 16.5, 1);
  buildGateBooth(11, -96.5, -1);

  // 3. Four Corner Guard Watchtowers (X-Bracing, Ramp Handrails, Floodlights, Antennas)
  const TOWER_Y = 4.4;
  const legGeo = track(new THREE.BoxGeometry(0.32, TOWER_Y, 0.32));
  const xBraceGeo = track(new THREE.BoxGeometry(0.12, 6.2, 0.12));
  const buildWatchtower = (tx: number, tz: number, stairDirZ: 1 | -1) => {
    const deck = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 0.28, 5.6)), hangarSteelMat);
    deck.position.set(tx, TOWER_Y - 0.14, tz);
    deck.castShadow = true;
    deck.receiveShadow = true;
    group.add(deck);
    shootables.push(deck);
    addColliderBox(tx, TOWER_Y - 0.28, TOWER_Y, tz, 5.6, 5.6);
    addFlatSurface(tx - 2.8, tx + 2.8, tz - 2.8, tz + 2.8, TOWER_Y);

    for (const ox of [-2.45, 2.45]) {
      for (const oz of [-2.45, 2.45]) {
        const leg = new THREE.Mesh(legGeo, darkSteelMat);
        leg.position.set(tx + ox, TOWER_Y / 2, tz + oz);
        leg.castShadow = true;
        group.add(leg);
        addColliderBox(tx + ox, 0, TOWER_Y, tz + oz, 0.4, 0.4);
      }
    }

    // Diagonal X-bracing struts on outer tower sides
    for (const ox of [-2.45, 2.45]) {
      for (const rotX of [0.8, -0.8]) {
        const brace = new THREE.Mesh(xBraceGeo, darkSteelMat);
        brace.position.set(tx + ox, TOWER_Y / 2, tz);
        brace.rotation.x = rotX;
        group.add(brace);
      }
    }

    // Parapet walls + sandbag rim skirts on 3 sides
    for (const [px, pz, pw, pd] of [
      [tx + (tx < 0 ? -2.65 : 2.65), tz, 0.25, 5.6],
      [tx + (tx < 0 ? 2.65 : -2.65), tz, 0.25, 5.6],
      [tx, tz - stairDirZ * 2.65, 5.6, 0.25],
    ]) {
      const para = new THREE.Mesh(track(new THREE.BoxGeometry(pw, 1.05, pd)), oliveDrabMat);
      para.position.set(px, TOWER_Y + 0.525, pz);
      para.castShadow = true;
      group.add(para);
      shootables.push(para);
      addColliderBox(px, TOWER_Y, TOWER_Y + 1.05, pz, pw, pd);

      const sandCap = new THREE.Mesh(track(new THREE.BoxGeometry(pw + 0.14, 0.22, pd + 0.14)), tanArmorMat);
      sandCap.position.set(px, TOWER_Y + 1.12, pz);
      group.add(sandCap);
    }

    // Roof canopy, floodlight pod, whip antenna & red warning beacon
    const roof = new THREE.Mesh(track(new THREE.BoxGeometry(6.0, 0.24, 6.0)), hangarSteelMat);
    roof.position.set(tx, TOWER_Y + 3.0, tz);
    roof.castShadow = true;
    group.add(roof);
    for (const ox of [-2.5, 2.5]) {
      for (const oz of [-2.5, 2.5]) {
        const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 3.0, 0.18)), darkSteelMat);
        post.position.set(tx + ox, TOWER_Y + 1.5, tz + oz);
        group.add(post);
      }
    }
    const floodPod = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.35, 0.45)), hangarLightMat);
    floodPod.position.set(tx + (tx < 0 ? 2.6 : -2.6), TOWER_Y + 2.7, tz);
    group.add(floodPod);

    const whip = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.04, 2.8, 6)), bareSteelMat);
    whip.position.set(tx + 2.1, TOWER_Y + 4.4, tz - 2.1);
    group.add(whip);

    const beacon = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 10)), beaconRedMat);
    beacon.position.set(tx, TOWER_Y + 3.24, tz);
    group.add(beacon);

    // Walkable ramp + side steel handrails
    const zTop = tz + stairDirZ * 2.8;
    const zBot = tz + stairDirZ * 11.4;
    const run = Math.abs(zTop - zBot);
    const rampLen = Math.hypot(run, TOWER_Y);
    const rampAngle = Math.atan2(TOWER_Y, run) * (zTop < zBot ? 1 : -1);
    const ramp = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.24, rampLen)), hangarSteelMat);
    ramp.position.set(tx, TOWER_Y / 2 - 0.1, (zBot + zTop) / 2);
    ramp.rotation.x = rampAngle;
    ramp.castShadow = true;
    ramp.receiveShadow = true;
    group.add(ramp);
    shootables.push(ramp);

    for (const hx of [-1.55, 1.55]) {
      const hr = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.08, rampLen)), yellowPaintMat);
      hr.position.set(tx + hx, TOWER_Y / 2 + 0.85, (zBot + zTop) / 2);
      hr.rotation.x = rampAngle;
      group.add(hr);
    }

    addRampSurfaceZ(tx - 1.6, tx + 1.6, zBot, zTop, 0, TOWER_Y);
  };

  buildWatchtower(-39, -6, -1);
  buildWatchtower(39, -6, -1);
  buildWatchtower(-39, -88, 1);
  buildWatchtower(39, -88, 1);

  // 4. Central Twin-Bay Armored Hangar (Sliding Blast Doors, Signage, Catwalk Rails, Service Carts)
  const HANGAR_H = 9.4;
  const hangarRoof = new THREE.Mesh(track(new THREE.BoxGeometry(31, 0.55, 31)), hangarSteelMat);
  hangarRoof.position.set(0, HANGAR_H, -49);
  hangarRoof.castShadow = true;
  hangarRoof.receiveShadow = true;
  group.add(hangarRoof);
  shootables.push(hangarRoof);

  // Hangar side walls with open central side doors (z = -51..-47 open!)
  for (const sx of [-15, 15]) {
    for (const [sz, sd] of [
      [-39.5, 11],
      [-58.5, 11],
    ]) {
      const hWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.65, HANGAR_H, sd)), hangarSteelMat);
      hWall.position.set(sx, HANGAR_H / 2, sz);
      hWall.castShadow = true;
      hWall.receiveShadow = true;
      group.add(hWall);
      shootables.push(hWall);
      addColliderBox(sx, 0, HANGAR_H, sz, 0.65, sd);
    }
    const doorLintel = new THREE.Mesh(track(new THREE.BoxGeometry(0.65, HANGAR_H - 3.6, 8)), hangarSteelMat);
    doorLintel.position.set(sx, 3.6 + (HANGAR_H - 3.6) / 2, -49);
    doorLintel.castShadow = true;
    group.add(doorLintel);
    shootables.push(doorLintel);
    addColliderBox(sx, 3.6, HANGAR_H, -49, 0.65, 8);
  }

  // Partially-Open Giant Sliding Hangar Blast Doors & Door Headers on South (z = -34) & North (z = -64)
  for (const [dz, dir] of [
    [-33.8, 1],
    [-64.2, -1],
  ] as Array<[number, number]>) {
    // Upper portal header beam + stencil sign
    const portalHeader = new THREE.Mesh(track(new THREE.BoxGeometry(30.4, 2.2, 0.65)), darkSteelMat);
    portalHeader.position.set(0, HANGAR_H - 1.1, dz);
    group.add(portalHeader);
    shootables.push(portalHeader);

    const sign = new THREE.Mesh(track(new THREE.BoxGeometry(7.2, 2.0, 0.16)), hangarSignMat);
    sign.position.set(0, HANGAR_H - 1.1, dz + dir * 0.42);
    if (dir < 0) sign.rotation.y = Math.PI;
    group.add(sign);

    // Overhead steel sliding door rail track
    const doorRail = new THREE.Mesh(track(new THREE.BoxGeometry(30.6, 0.3, 0.5)), yellowPaintMat);
    doorRail.position.set(0, 7.1, dz + dir * 0.25);
    group.add(doorRail);

    // Two massive recessed sliding blast door wings pushed wide open (leaves 14m wide central passage clear!)
    for (const sideX of [-11.0, 11.0]) {
      const doorLeaf = new THREE.Mesh(track(new THREE.BoxGeometry(7.6, 6.9, 0.45)), hangarSteelMat);
      doorLeaf.position.set(sideX, 3.45, dz);
      doorLeaf.castShadow = true;
      doorLeaf.receiveShadow = true;
      group.add(doorLeaf);
      shootables.push(doorLeaf);
      addColliderBox(sideX, 0, 6.9, dz, 7.6, 0.55);

      const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 6.8, 0.52)), yellowPaintMat);
      stripe.position.set(sideX + (sideX < 0 ? 3.55 : -3.55), 3.4, dz);
      group.add(stripe);
    }
  }

  // Hangar structural truss ribs, high-bay lights, catwalks & safety railings
  for (let rz = -63; rz <= -35; rz += 7) {
    const beam = new THREE.Mesh(track(new THREE.BoxGeometry(30.4, 0.45, 0.45)), darkSteelMat);
    beam.position.set(0, HANGAR_H - 0.4, rz);
    group.add(beam);

    for (const lx of [-6.5, 6.5]) {
      const lightPanel = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 0.14, 0.65)), hangarLightMat);
      lightPanel.position.set(lx, HANGAR_H - 0.68, rz);
      group.add(lightPanel);
    }
  }
  const CAT_Y = 3.6;
  for (const cx of [-12.5, 12.5]) {
    const cat = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 0.25, 22)), darkSteelMat);
    cat.position.set(cx, CAT_Y - 0.125, -49);
    cat.castShadow = true;
    cat.receiveShadow = true;
    group.add(cat);
    shootables.push(cat);
    addColliderBox(cx, CAT_Y - 0.25, CAT_Y, -49, 4.2, 22);
    addFlatSurface(cx - 2.1, cx + 2.1, -60, -38, CAT_Y);

    // Interior catwalk inner safety rail
    const railX = cx < 0 ? cx + 1.98 : cx - 1.98;
    const catRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.08, 22)), yellowPaintMat);
    catRail.position.set(railX, CAT_Y + 0.92, -49);
    group.add(catRail);
    addColliderBox(railX, CAT_Y, CAT_Y + 1.0, -49, 0.18, 22);

    // Stairs up to interior hangar catwalks from South end (z = -31.5..-38.2)
    const rLen = Math.hypot(6.8, CAT_Y);
    const ramp = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.22, rLen)), hangarSteelMat);
    ramp.position.set(cx, CAT_Y / 2 - 0.1, -34.8);
    ramp.rotation.x = Math.atan2(CAT_Y, 6.8);
    ramp.castShadow = true;
    group.add(ramp);
    shootables.push(ramp);
    addRampSurfaceZ(cx - 1.6, cx + 1.6, -31.4, -38.2, 0, CAT_Y);
  }

  // Interior Hangar Tool Chests & Wheeled Ordnance Carts (tucked near walls at x = +-8.4, z = -43/-55)
  for (const [mx, mz] of [
    [-8.4, -43],
    [8.4, -55],
  ]) {
    const cart = new THREE.Group();
    cart.position.set(mx, 0, mz);
    const frame = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 0.55, 2.8)), yellowPaintMat);
    frame.position.set(0, 0.42, 0);
    frame.castShadow = true;
    cart.add(frame);
    shootables.push(frame);
    for (const ox of [-0.35, 0.35]) {
      const missile = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.14, 2.6, 10)), oliveDrabMat);
      missile.rotation.x = Math.PI / 2;
      missile.position.set(ox, 0.85, 0);
      cart.add(missile);
      const warhead = new THREE.Mesh(track(new THREE.ConeGeometry(0.14, 0.35, 10)), yellowPaintMat);
      warhead.rotation.x = -Math.PI / 2;
      warhead.position.set(ox, 0.85, -1.46);
      cart.add(warhead);
    }
    group.add(cart);
    addColliderBox(mx, 0, 1.1, mz, 1.5, 2.9);
  }
  for (const [tx, tz] of [
    [-8.8, -56],
    [8.8, -42],
  ]) {
    const toolChest = new THREE.Mesh(track(new THREE.BoxGeometry(1.2, 1.25, 1.8)), toolRedMat);
    toolChest.position.set(tx, 0.625, tz);
    toolChest.castShadow = true;
    group.add(toolChest);
    shootables.push(toolChest);
    addColliderBox(tx, 0, 1.25, tz, 1.2, 1.8);
  }

  // 5. West Radar Command Bunker with Armored Observation Slits, Camo Canopy & Radar Tower
  const BUNKER_Y = 4.0;
  const bunkerBody = new THREE.Mesh(track(new THREE.BoxGeometry(15.6, BUNKER_Y, 17.6)), concreteMat);
  bunkerBody.position.set(-28, BUNKER_Y / 2, -47);
  bunkerBody.castShadow = true;
  bunkerBody.receiveShadow = true;
  group.add(bunkerBody);
  shootables.push(bunkerBody);
  addColliderBox(-28, 0, BUNKER_Y, -47, 15.6, 17.6);
  addFlatSurface(-35.8, -20.2, -55.8, -38.2, BUNKER_Y);

  // Armored observation slits & brow hoods on East face (-20.15)
  for (const sz of [-51.5, -42.5]) {
    const slit = new THREE.Mesh(track(new THREE.BoxGeometry(0.25, 0.45, 4.2)), darkSteelMat);
    slit.position.set(-20.15, 2.35, sz);
    group.add(slit);
    const visor = new THREE.Mesh(track(new THREE.BoxGeometry(0.65, 0.18, 4.5)), concreteMat);
    visor.position.set(-19.95, 2.66, sz);
    visor.rotation.z = -0.25;
    group.add(visor);
  }

  // Camo netting awning extending off south bunker wall (z = -38.2 to -35.0)
  const camoRoof = new THREE.Mesh(track(new THREE.PlaneGeometry(7.2, 3.4)), camoMat);
  camoRoof.rotation.x = Math.PI / 2 - 0.16;
  camoRoof.position.set(-28, 2.65, -36.6);
  group.add(camoRoof);
  for (const px of [-31.2, -24.8]) {
    const cPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.06, 2.45, 8)), darkSteelMat);
    cPole.position.set(px, 1.225, -35.1);
    group.add(cPole);
  }

  // Bunker rooftop parapet & rotating radar dish + SATCOM dome
  for (const [px, pz, pw, pd] of [
    [-20.4, -47, 0.35, 17.2],
    [-28, -38.4, 15.2, 0.35],
    [-28, -55.6, 15.2, 0.35],
  ]) {
    const p = new THREE.Mesh(track(new THREE.BoxGeometry(pw, 1.0, pd)), concreteMat);
    p.position.set(px, BUNKER_Y + 0.5, pz);
    p.castShadow = true;
    group.add(p);
    shootables.push(p);
    addColliderBox(px, BUNKER_Y, BUNKER_Y + 1.0, pz, pw, pd);
  }

  const bRampLen = Math.hypot(8.6, BUNKER_Y);
  const bRamp = new THREE.Mesh(track(new THREE.BoxGeometry(bRampLen, 0.28, 4.4)), concreteMat);
  bRamp.position.set(-40, BUNKER_Y / 2 - 0.1, -47);
  bRamp.rotation.z = Math.atan2(BUNKER_Y, 8.6);
  bRamp.castShadow = true;
  bRamp.receiveShadow = true;
  group.add(bRamp);
  shootables.push(bRamp);
  addRampSurfaceX(-44.3, -35.6, -49.2, -44.8, 0, BUNKER_Y);

  const radarPivot = new THREE.Group();
  radarPivot.position.set(-32.5, BUNKER_Y + 2.0, -52.5);
  const radarMast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.48, 2.0, 12)), darkSteelMat);
  radarMast.position.set(-32.5, BUNKER_Y + 1.0, -52.5);
  group.add(radarMast);
  const dish = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 1.4, 0.25)), tanArmorMat);
  dish.castShadow = true;
  const dishTrim = new THREE.Mesh(track(new THREE.BoxGeometry(3.55, 0.18, 0.36)), bareSteelMat);
  dishTrim.position.set(0, 0.7, 0);
  const feedHorn = new THREE.Mesh(track(new THREE.CylinderGeometry(0.1, 0.18, 1.2, 8)), darkSteelMat);
  feedHorn.rotation.x = Math.PI / 2;
  feedHorn.position.set(0, 0, 0.65);
  radarPivot.add(dish, dishTrim, feedHorn);
  group.add(radarPivot);

  const satDome = new THREE.Mesh(track(new THREE.SphereGeometry(1.15, 16, 12)), whitePaintMat);
  satDome.position.set(-23.2, BUNKER_Y + 1.05, -52.8);
  group.add(satDome);
  const satPedestal = new THREE.Mesh(track(new THREE.CylinderGeometry(0.85, 1.0, 0.6, 12)), concreteMat);
  satPedestal.position.set(-23.2, BUNKER_Y + 0.3, -52.8);
  group.add(satPedestal);

  // JP-8 Fuel Storage Depot tucked behind West Flank (x = -36, z = -24)
  const fuelTankGeo = track(new THREE.CylinderGeometry(1.35, 1.35, 6.8, 16));
  fuelTankGeo.rotateZ(Math.PI / 2);
  for (const fz of [-22.5, -26.2]) {
    const tank = new THREE.Mesh(fuelTankGeo, oliveDrabMat);
    tank.position.set(-35, 1.75, fz);
    tank.castShadow = true;
    tank.receiveShadow = true;
    group.add(tank);
    shootables.push(tank);
    addColliderBox(-35, 0, 3.1, fz, 6.9, 2.8);
    for (const cx of [-37.2, -32.8]) {
      const saddle = new THREE.Mesh(track(new THREE.BoxGeometry(0.65, 1.0, 2.4)), concreteMat);
      saddle.position.set(cx, 0.5, fz);
      group.add(saddle);
    }
  }
  const fuelSign = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 1.0, 3.0)), fuelSignMat);
  fuelSign.position.set(-31.45, 1.9, -24.35);
  fuelSign.rotation.y = Math.PI / 2;
  group.add(fuelSign);

  // 6. East Helipad with Edge Marker Lights, Windsock & Detailed Military Vehicles
  const helipad = new THREE.Mesh(track(new THREE.PlaneGeometry(14, 14)), helipadMat);
  helipad.rotation.x = -Math.PI / 2;
  helipad.position.set(30, 0.015, -48);
  helipad.receiveShadow = true;
  group.add(helipad);

  const edgeLightGeo = track(new THREE.CylinderGeometry(0.16, 0.2, 0.14, 10));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const lp = new THREE.Mesh(edgeLightGeo, padGreenLightMat);
    lp.position.set(30 + Math.cos(a) * 6.8, 0.07, -48 + Math.sin(a) * 6.8);
    group.add(lp);
  }
  // Windsock mast East of Helipad
  const sockMast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.12, 4.8, 8)), bareSteelMat);
  sockMast.position.set(39.5, 2.4, -48);
  group.add(sockMast);
  const sockCone = new THREE.Mesh(track(new THREE.ConeGeometry(0.28, 1.3, 10)), toolRedMat);
  sockCone.rotation.z = -Math.PI / 2 + 0.2;
  sockCone.position.set(40.2, 4.55, -48);
  group.add(sockCone);

  // Detailed 8x8 Armored Infantry Fighting Vehicle (IFV / APC)
  const buildArmoredVehicle = (vx: number, vz: number, yaw: number, mat: THREE.Material) => {
    const apc = new THREE.Group();
    apc.position.set(vx, 0, vz);
    apc.rotation.y = yaw;

    const lowerHull = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 1.05, 6.2)), mat);
    lowerHull.position.set(0, 0.95, 0);
    lowerHull.castShadow = true;
    lowerHull.receiveShadow = true;
    apc.add(lowerHull);
    shootables.push(lowerHull);

    // Sloped front glacis plate & ERA armor side skirts
    const glacis = new THREE.Mesh(track(new THREE.BoxGeometry(2.75, 0.55, 1.1)), mat);
    glacis.position.set(0, 1.32, -2.6);
    glacis.rotation.x = 0.42;
    apc.add(glacis);

    for (const sx of [-1.46, 1.46]) {
      const skirt = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.55, 5.4)), oliveDrabMat);
      skirt.position.set(sx, 1.15, 0);
      apc.add(skirt);
    }

    const upperDeck = new THREE.Mesh(track(new THREE.BoxGeometry(2.5, 0.55, 4.8)), mat);
    upperDeck.position.set(0, 1.72, 0.35);
    upperDeck.castShadow = true;
    apc.add(upperDeck);
    shootables.push(upperDeck);

    // Twin headlights
    for (const hx of [-1.05, 1.05]) {
      const hl = new THREE.Mesh(track(new THREE.BoxGeometry(0.26, 0.16, 0.1)), hangarLightMat);
      hl.position.set(hx, 1.25, -3.11);
      apc.add(hl);
    }

    // Turret, commander cupola, smoke grenade dischargers & cannon barrel
    const turret = new THREE.Mesh(track(new THREE.BoxGeometry(1.55, 0.68, 1.9)), darkSteelMat);
    turret.position.set(0, 2.34, -0.35);
    turret.castShadow = true;
    apc.add(turret);
    shootables.push(turret);

    const cupola = new THREE.Mesh(track(new THREE.CylinderGeometry(0.36, 0.4, 0.26, 10)), mat);
    cupola.position.set(-0.35, 2.8, -0.15);
    apc.add(cupola);

    for (const sx of [-0.82, 0.82]) {
      const smokeBank = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.08, 0.38, 6)), bareSteelMat);
      smokeBank.rotation.x = Math.PI / 3;
      smokeBank.position.set(sx, 2.38, -0.8);
      apc.add(smokeBank);
    }

    const barrel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.11, 2.5, 10)), darkSteelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 2.38, -2.1);
    apc.add(barrel);

    const wheelGeo = track(new THREE.CylinderGeometry(0.55, 0.55, 0.42, 14));
    wheelGeo.rotateZ(Math.PI / 2);
    const hubGeo = track(new THREE.CylinderGeometry(0.26, 0.26, 0.46, 8));
    hubGeo.rotateZ(Math.PI / 2);
    for (const wz of [-2.1, -0.7, 0.7, 2.1]) {
      for (const wx of [-1.42, 1.42]) {
        const w = new THREE.Mesh(wheelGeo, darkSteelMat);
        w.position.set(wx, 0.55, wz);
        apc.add(w);
        const h = new THREE.Mesh(hubGeo, mat);
        h.position.set(wx, 0.55, wz);
        apc.add(h);
      }
    }

    group.add(apc);
    const rotSwap = Math.abs(Math.sin(yaw)) > 0.7;
    addColliderBox(vx, 0, 2.6, vz, rotSwap ? 6.2 : 3.0, rotSwap ? 3.0 : 6.2);
  };

  buildArmoredVehicle(25, -24, 0.45, tanArmorMat);
  buildArmoredVehicle(-24, -22, -0.38, oliveDrabMat);
  buildArmoredVehicle(24, -74, 2.6, oliveDrabMat);

  // Detailed Tactical Gunship Helicopter (x = 34, z = -61)
  const heli = new THREE.Group();
  heli.position.set(34, 0, -61);
  heli.rotation.y = -0.6;

  const fuselage = new THREE.Mesh(track(new THREE.BoxGeometry(2.4, 2.05, 7.2)), oliveDrabMat);
  fuselage.position.set(0, 1.65, 0.15);
  fuselage.castShadow = true;
  fuselage.receiveShadow = true;
  heli.add(fuselage);
  shootables.push(fuselage);

  // Tapered nose & tinted glass cockpit canopy
  const nose = new THREE.Mesh(track(new THREE.BoxGeometry(2.0, 1.2, 2.0)), oliveDrabMat);
  nose.position.set(0, 1.3, -4.1);
  nose.rotation.x = 0.18;
  heli.add(nose);
  const canopy = new THREE.Mesh(track(new THREE.BoxGeometry(1.9, 1.0, 2.1)), cockpitGlassMat);
  canopy.position.set(0, 2.05, -3.55);
  canopy.rotation.x = -0.28;
  heli.add(canopy);

  // Twin stub wings with under-wing rocket pods
  for (const wx of [-2.1, 2.1]) {
    const wing = new THREE.Mesh(track(new THREE.BoxGeometry(2.4, 0.18, 1.15)), oliveDrabMat);
    wing.position.set(wx, 1.85, -0.4);
    heli.add(wing);

    const pod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.28, 1.75, 10)), darkSteelMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(wx * 1.15, 1.48, -0.45);
    heli.add(pod);
  }

  // Twin turbine engine pods atop fuselage
  for (const ex of [-0.72, 0.72]) {
    const nacelle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.38, 0.42, 2.6, 10)), darkSteelMat);
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(ex, 2.82, 0.55);
    heli.add(nacelle);
  }

  // Tail boom, vertical fin, horizontal stabilizers & tail rotor
  const tailBoom = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.8, 5.4)), oliveDrabMat);
  tailBoom.position.set(0, 2.0, 6.2);
  tailBoom.castShadow = true;
  heli.add(tailBoom);
  const tailFin = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 1.8, 1.1)), oliveDrabMat);
  tailFin.position.set(0, 2.85, 8.6);
  tailFin.rotation.x = -0.25;
  heli.add(tailFin);
  const hStab = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 0.12, 0.65)), oliveDrabMat);
  hStab.position.set(0, 2.15, 7.6);
  heli.add(hStab);
  const tailRotor = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 1.7, 0.18)), yellowPaintMat);
  tailRotor.position.set(0.24, 3.05, 8.75);
  heli.add(tailRotor);

  // Main 4-blade rotor assembly
  const rotorHub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.3, 0.34, 0.85, 12)), darkSteelMat);
  rotorHub.position.set(0, 3.05, 0);
  heli.add(rotorHub);
  const bladeGeo = track(new THREE.BoxGeometry(10.8, 0.08, 0.42));
  const b1 = new THREE.Mesh(bladeGeo, darkSteelMat);
  b1.position.set(0, 3.4, 0);
  b1.rotation.y = 0.4;
  const b2 = new THREE.Mesh(bladeGeo, darkSteelMat);
  b2.position.set(0, 3.4, 0);
  b2.rotation.y = 0.4 + Math.PI / 2;
  heli.add(b1, b2);

  const skidGeo = track(new THREE.BoxGeometry(0.16, 0.14, 5.6));
  for (const ox of [-1.2, 1.2]) {
    const skid = new THREE.Mesh(skidGeo, darkSteelMat);
    skid.position.set(ox, 0.1, 0);
    heli.add(skid);
  }
  group.add(heli);
  addColliderBox(34, 0, 2.8, -61, 4.4, 7.2);

  // 7. Military Conex Stacks with Corner Framing & Stacked Ammo Crates
  const conexList: Array<[number, number, number, number, number, THREE.Material]> = [
    [-12, -14, 2.9, 2.8, 7.4, oliveDrabMat],
    [12, -14, 2.9, 2.8, 7.4, tanArmorMat],
    [-12, -74, 2.9, 2.8, 7.4, tanArmorMat],
    [12, -74, 2.9, 2.8, 7.4, oliveDrabMat],
    [0, -48, 4.6, 2.5, 2.6, oliveDrabMat],
    [0, -82, 7.2, 1.6, 2.2, hescoMat],
  ];
  for (const [cx, cz, cw, ch, cd, cMat] of conexList) {
    const box = new THREE.Mesh(track(new THREE.BoxGeometry(cw, ch, cd)), cMat);
    box.position.set(cx, ch / 2, cz);
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);
    shootables.push(box);
    addColliderBox(cx, 0, ch, cz, cw, cd);
    addFlatSurface(cx - cw / 2, cx + cw / 2, cz - cd / 2, cz + cd / 2, ch);

    if (cMat !== hescoMat) {
      const capFrame = new THREE.Mesh(track(new THREE.BoxGeometry(cw + 0.1, 0.18, cd + 0.1)), darkSteelMat);
      capFrame.position.set(cx, ch - 0.09, cz);
      group.add(capFrame);
    }
  }

  // Stacked olive/tan military ammo crate clusters
  for (const [ax, az, rot] of [
    [-10.2, -26, 0.25],
    [10.2, -26, -0.35],
    [-10.2, -62, -0.2],
    [10.2, -62, 0.4],
  ]) {
    const crate = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 1.05, 1.2)), oliveDrabMat);
    crate.position.set(ax, 0.525, az);
    crate.rotation.y = rot;
    crate.castShadow = true;
    group.add(crate);
    shootables.push(crate);
    addColliderBox(ax, 0, 1.05, az, 1.5, 1.5);
  }

  // Instanced Concrete Tank Traps / Dragon's Teeth
  const trapPositions: Array<[number, number]> = [
    [-6.2, -10],
    [6.2, -10],
    [-6.2, -24],
    [6.2, -24],
    [-6.2, -36],
    [6.2, -36],
    [-6.2, -62],
    [6.2, -62],
    [-6.2, -74],
    [6.2, -74],
    [-20, -68],
    [-26, -68],
    [-32, -68],
    [20, -34],
    [26, -34],
    [32, -34],
    [-18, -32],
    [18, -32],
    [-18, -64],
    [18, -64],
    [-4.8, -88],
    [4.8, -88],
    [-18, -88],
    [18, -88],
  ];
  const toothGeo = track(new THREE.ConeGeometry(0.68, 1.25, 4));
  const toothInst = new THREE.InstancedMesh(toothGeo, concreteMat, trapPositions.length);
  toothInst.castShadow = true;
  toothInst.receiveShadow = true;
  trapPositions.forEach(([tx, tz], idx) => {
    dummy.position.set(tx, 0.625, tz);
    dummy.rotation.set(0, Math.PI / 4 + idx * 0.2, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    toothInst.setMatrixAt(idx, dummy.matrix);
    addColliderBox(tx, 0, 1.25, tz, 1.05, 1.05);
  });
  toothInst.instanceMatrix.needsUpdate = true;
  toothInst.computeBoundingSphere();
  group.add(toothInst);
  shootables.push(toothInst);

  // 8. Solo-Only Shooting Targets
  const targetsGroup = new THREE.Group();
  group.add(targetsGroup);
  const woodMat = track(new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.85, metalness: 0.02 }));
  const steelTargetMat = track(new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.35, metalness: 0.85 }));
  const bullseyeTex = track(makeBullseyeTexture(maxAnisotropy));
  const bullseyeMat = track(new THREE.MeshStandardMaterial({ map: bullseyeTex, roughness: 0.78, metalness: 0.02 }));

  const standLegGeo = track(new THREE.BoxGeometry(0.08, 1.85, 0.08));
  const standFootGeo = track(new THREE.BoxGeometry(1.15, 0.06, 0.55));
  const boardGeo = track(new THREE.BoxGeometry(0.95, 0.95, 0.04));

  for (const [tx, ty, tz] of [
    [-3.2, 0, -10],
    [3.2, 0, -10],
    [-4.2, 0, -25],
    [4.2, 0, -25],
    [0, 0, -56],
    [-8, 0, -76],
    [8, 0, -76],
  ] as Array<[number, number, number]>) {
    const stand = new THREE.Group();
    stand.position.set(tx, ty, tz);
    const leftLeg = new THREE.Mesh(standLegGeo, woodMat);
    leftLeg.position.set(-0.48, 0.925, 0);
    leftLeg.castShadow = true;
    const rightLeg = new THREE.Mesh(standLegGeo, woodMat);
    rightLeg.position.set(0.48, 0.925, 0);
    rightLeg.castShadow = true;
    const foot = new THREE.Mesh(standFootGeo, woodMat);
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
    [-3.5, 0, -40],
    [3.5, 0, -40],
    [-12.5, CAT_Y, -49],
    [12.5, CAT_Y, -49],
    [-28, BUNKER_Y, -47],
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
      radarPivot.rotation.y += dt * 0.85;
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
