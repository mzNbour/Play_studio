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

function makeCrackedAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#32353a';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 12500; i++) {
    const v = 34 + Math.floor(Math.random() * 38);
    ctx.fillStyle = `rgb(${v},${v},${v + 2})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  for (let i = 0; i < 26; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * 512, Math.random() * 512, 10 + Math.random() * 28, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(118, 108, 94, 0.15)';
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(12, 13, 16, 0.78)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 12; i++) {
    let x = Math.random() * 512;
    let y = Math.random() * 512;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (Math.random() - 0.5) * 95;
      y += (Math.random() - 0.5) * 95;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 24);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeRuinedFacadeTexture(
  baseHex: string,
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 4500; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(22,20,18,0.14)' : 'rgba(215,205,190,0.09)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.28;
    ctx.fillRect(0, y, 256, 4);
  }
  // Scorch streaks
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#191716';
  for (let i = 0; i < 8; i++) {
    ctx.fillRect(Math.random() * 230, 0, 6 + Math.random() * 14, 70 + Math.random() * 120);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeSkyscraperWindowTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#25272d';
  ctx.fillRect(0, 0, 256, 512);

  for (let y = 16; y < 492; y += 28) {
    for (let x = 14; x < 238; x += 28) {
      const r = Math.random();
      if (r < 0.08) {
        ctx.fillStyle = '#785a32';
      } else if (r < 0.35) {
        ctx.fillStyle = '#111317';
      } else {
        ctx.fillStyle = '#333d47';
      }
      ctx.fillRect(x, y, 18, 18);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeBlastScorchTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
  grad.addColorStop(0, 'rgba(10, 10, 12, 0.92)');
  grad.addColorStop(0.45, 'rgba(24, 22, 20, 0.68)');
  grad.addColorStop(0.8, 'rgba(40, 36, 32, 0.25)');
  grad.addColorStop(1, 'rgba(40, 36, 32, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Radial blast rays
  ctx.strokeStyle = 'rgba(14, 14, 16, 0.5)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.15;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 26, 128 + Math.sin(a) * 26);
    ctx.lineTo(128 + Math.cos(a) * (92 + (i % 3) * 14), 128 + Math.sin(a) * (92 + (i % 3) * 14));
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function makeUrbanSignTexture(
  line1: string,
  line2: string,
  bgHex: string,
  fgHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = fgHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 172);

  ctx.fillStyle = fgHex;
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(line1, 256, 92);
  ctx.font = 'bold 26px monospace';
  ctx.fillText(line2, 256, 146);

  for (let i = 0; i < 620; i++) {
    ctx.fillStyle = 'rgba(20, 18, 16, 0.25)';
    ctx.fillRect(Math.random() * 512, Math.random() * 192, 4, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRuinedCityStage(maxAnisotropy: number): RangeStage {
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
  const asphaltTex = track(makeCrackedAsphaltTexture(maxAnisotropy));
  const concreteWallTex = track(makeRuinedFacadeTexture('#79736b', '#514c46', maxAnisotropy));
  const brickRuinTex = track(makeRuinedFacadeTexture('#7a4538', '#4c342e', maxAnisotropy));
  const plasterTex = track(makeRuinedFacadeTexture('#8c8270', '#5f564a', maxAnisotropy));
  const skyscraperTex = track(makeSkyscraperWindowTexture(maxAnisotropy));
  const scorchTex = track(makeBlastScorchTexture(maxAnisotropy));
  const highwaySignTex = track(
    makeUrbanSignTexture('ROUTE 09 // CENTRAL', 'EXIT 4B - QUARANTINE ZONE', '#1e4631', '#e2e8f0', maxAnisotropy)
  );
  const hotelSignTex = track(
    makeUrbanSignTexture('ASTORIA HOTEL', 'VACANCY // SECTOR 3', '#3b2422', '#e7d3b0', maxAnisotropy)
  );
  const martSignTex = track(
    makeUrbanSignTexture('METRO MART', '24H PHARMACY & GOODS', '#1f2e42', '#e2e8f0', maxAnisotropy)
  );

  const roadMat = track(new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.9, metalness: 0.05 }));
  const dustGroundMat = track(new THREE.MeshStandardMaterial({ color: 0x5c564b, roughness: 0.96, metalness: 0.02 }));
  const sidewalkMat = track(new THREE.MeshStandardMaterial({ color: 0x6f6c66, roughness: 0.9, metalness: 0.03 }));
  const curbMat = track(new THREE.MeshStandardMaterial({ color: 0x858078, roughness: 0.88, metalness: 0.04 }));
  const concreteMat = track(new THREE.MeshStandardMaterial({ map: concreteWallTex, roughness: 0.9, metalness: 0.05 }));
  const brickMat = track(new THREE.MeshStandardMaterial({ map: brickRuinTex, roughness: 0.92, metalness: 0.04 }));
  const plasterMat = track(new THREE.MeshStandardMaterial({ map: plasterTex, roughness: 0.88, metalness: 0.04 }));
  const skyscraperMat = track(new THREE.MeshStandardMaterial({ map: skyscraperTex, roughness: 0.84, metalness: 0.14 }));
  const rebarMat = track(new THREE.MeshStandardMaterial({ color: 0x54362a, roughness: 0.68, metalness: 0.68 }));
  const darkIronMat = track(new THREE.MeshStandardMaterial({ color: 0x2c3037, roughness: 0.56, metalness: 0.72 }));
  const charredMat = track(new THREE.MeshStandardMaterial({ color: 0x262628, roughness: 0.92, metalness: 0.16 }));
  const rustedCarMat = track(new THREE.MeshStandardMaterial({ color: 0x733a2c, roughness: 0.72, metalness: 0.45 }));
  const busYellowMat = track(new THREE.MeshStandardMaterial({ color: 0x8f7742, roughness: 0.76, metalness: 0.28 }));
  const sandbagMat = track(new THREE.MeshStandardMaterial({ color: 0x8b7e62, roughness: 0.94, metalness: 0.02 }));
  const barrelRustMat = track(new THREE.MeshStandardMaterial({ color: 0x663726, roughness: 0.75, metalness: 0.48 }));
  const tailRedMat = track(new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.45, metalness: 0.2 }));
  const glassShardMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.22,
      metalness: 0.3,
      transparent: true,
      opacity: 0.48,
    })
  );
  const highwaySignMat = track(new THREE.MeshStandardMaterial({ map: highwaySignTex, roughness: 0.65, metalness: 0.15 }));
  const hotelSignMat = track(new THREE.MeshStandardMaterial({ map: hotelSignTex, roughness: 0.7, metalness: 0.12 }));
  const martSignMat = track(new THREE.MeshStandardMaterial({ map: martSignTex, roughness: 0.7, metalness: 0.12 }));
  const scorchMat = track(
    new THREE.MeshBasicMaterial({
      map: scorchTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const yellowLineMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb98a22,
      roughness: 0.78,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const crosswalkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xbdb8ac,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  // 1. Cratered Asphalt Roads, Sidewalks, Curbs, Crosswalks & Scorch Craters
  const outerGround = new THREE.Mesh(track(new THREE.PlaneGeometry(340, 360)), dustGroundMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.set(0, -0.05, -45);
  outerGround.receiveShadow = true;
  group.add(outerGround);

  const arenaAsphalt = new THREE.Mesh(track(new THREE.PlaneGeometry(98, 122)), roadMat);
  arenaAsphalt.rotation.x = -Math.PI / 2;
  arenaAsphalt.position.set(0, 0, -40);
  arenaAsphalt.receiveShadow = true;
  group.add(arenaAsphalt);
  shootables.push(arenaAsphalt);

  const buildSidewalk = (cx: number, cz: number, w: number, d: number) => {
    const sw = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.16, d)), sidewalkMat);
    sw.position.set(cx, 0.08, cz);
    sw.receiveShadow = true;
    group.add(sw);
    shootables.push(sw);
    addFlatSurface(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, 0.16);

    // Street-facing raised granite curb edge
    const curbX = cx < 0 ? cx + w / 2 - 0.18 : cx - w / 2 + 0.18;
    const curb = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.2, d)), curbMat);
    curb.position.set(curbX, 0.1, cz);
    curb.receiveShadow = true;
    group.add(curb);
  };
  buildSidewalk(-31.5, -14, 33, 56);
  buildSidewalk(31.5, -14, 33, 56);
  buildSidewalk(-31.5, -78, 33, 44);
  buildSidewalk(31.5, -78, 33, 44);

  // Broken yellow highway lane dashes & pedestrian zebra crosswalks
  for (let z = 12; z >= -94; z -= 8) {
    if (Math.abs(z + 48) < 7) continue;
    const dash = new THREE.Mesh(track(new THREE.PlaneGeometry(0.32, 3.6)), yellowLineMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(0, 0.015, z);
    group.add(dash);
  }

  const zebraStripeGeo = track(new THREE.PlaneGeometry(1.1, 3.4));
  for (const cz of [-40.5, -58.5]) {
    for (let sx = -10.5; sx <= 10.5; sx += 2.6) {
      const stripe = new THREE.Mesh(zebraStripeGeo, crosswalkMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(sx, 0.016, cz);
      group.add(stripe);
    }
  }

  // Cast-iron manhole covers & artillery scorch crater decals
  const manholeGeo = track(new THREE.CylinderGeometry(0.55, 0.55, 0.04, 14));
  for (const [mx, mz] of [
    [-3.2, -14],
    [3.8, -32],
    [-2.5, -52],
    [3.0, -70],
    [-4.0, -84],
  ]) {
    const mh = new THREE.Mesh(manholeGeo, darkIronMat);
    mh.position.set(mx, 0.018, mz);
    group.add(mh);
  }
  const scorchGeo = track(new THREE.PlaneGeometry(5.6, 5.6));
  for (const [sx, sz, rot] of [
    [-4.8, -22, 0.3],
    [5.8, -36, 1.4],
    [-5.6, -72, 2.2],
    [4.4, -84, 0.8],
  ]) {
    const sc = new THREE.Mesh(scorchGeo, scorchMat);
    sc.rotation.x = -Math.PI / 2;
    sc.rotation.z = rot;
    sc.position.set(sx, 0.022, sz);
    group.add(sc);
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

  // Composite Broken & Intact Streetlamps along Sidewalks
  const lampPoleGeo = track(new THREE.CylinderGeometry(0.08, 0.13, 6.2, 8));
  const lampPlinthGeo = track(new THREE.CylinderGeometry(0.28, 0.32, 0.55, 10));
  const lampArmGeo = track(new THREE.BoxGeometry(1.8, 0.1, 0.1));
  const lampHeadGeo = track(new THREE.BoxGeometry(0.65, 0.18, 0.32));
  const buildStreetlamp = (lx: number, lz: number, dirToStreet: 1 | -1, bentTiltZ = 0) => {
    const sl = new THREE.Group();
    sl.position.set(lx, 0.16, lz);

    const plinth = new THREE.Mesh(lampPlinthGeo, concreteMat);
    plinth.position.set(0, 0.275, 0);
    sl.add(plinth);

    const upper = new THREE.Group();
    upper.position.set(0, 0.5, 0);
    upper.rotation.z = bentTiltZ;
    const pole = new THREE.Mesh(lampPoleGeo, darkIronMat);
    pole.position.set(0, 3.0, 0);
    pole.castShadow = true;
    upper.add(pole);

    const arm = new THREE.Mesh(lampArmGeo, darkIronMat);
    arm.position.set(dirToStreet * 0.85, 5.95, 0);
    upper.add(arm);

    const head = new THREE.Mesh(lampHeadGeo, darkIronMat);
    head.position.set(dirToStreet * 1.65, 5.86, 0);
    upper.add(head);

    sl.add(upper);
    group.add(sl);
    addColliderBox(lx, 0, 5.0, lz, 0.55, 0.55);
  };
  buildStreetlamp(-15.8, -6, 1, 0);
  buildStreetlamp(15.8, -12, -1, 0.18);
  buildStreetlamp(-15.8, -32, 1, -0.14);
  buildStreetlamp(15.8, -66, -1, 0);
  buildStreetlamp(-15.8, -82, 1, 0.08);
  buildStreetlamp(15.8, -88, -1, 0);

  // Perimeter rubble walls + Detailed Distant Skyscraper Skyline
  const boundaryBlocks: Array<[number, number, number, number, number]> = [
    [-25, 19, 36, 3.2, 1.4],
    [25, 19, 36, 3.2, 1.4],
    [0, 19.2, 18, 1.6, 1.2],
    [-25, -99, 36, 3.4, 1.4],
    [25, -99, 36, 3.4, 1.4],
    [0, -99.2, 18, 1.7, 1.2],
    [-47.2, -40, 1.4, 4.5, 120],
    [47.2, -40, 1.4, 4.5, 120],
  ];
  for (const [bx, bz, bw, bh, bd] of boundaryBlocks) {
    const wall = new THREE.Mesh(track(new THREE.BoxGeometry(bw, bh, bd)), concreteMat);
    wall.position.set(bx, bh / 2, bz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);
    shootables.push(wall);
  }

  const towerPositions: Array<[number, number, number, number, number]> = [
    [-72, -14, 18, 36, 18],
    [-82, -56, 22, 46, 20],
    [-68, -94, 20, 30, 18],
    [74, -18, 19, 40, 18],
    [80, -64, 24, 52, 22],
    [70, -96, 18, 28, 18],
    [-30, -132, 26, 44, 20],
    [28, -136, 24, 48, 20],
    [0, -148, 30, 56, 22],
  ];
  for (const [tx, tz, tw, th, td] of towerPositions) {
    const tMesh = new THREE.Mesh(track(new THREE.BoxGeometry(tw, th, td)), skyscraperMat);
    tMesh.position.set(tx, th / 2, tz);
    group.add(tMesh);

    // Setback mechanical crown + roof antenna spire
    const crown = new THREE.Mesh(track(new THREE.BoxGeometry(tw * 0.62, 5.5, td * 0.62)), charredMat);
    crown.position.set(tx, th + 2.75, tz);
    group.add(crown);

    const spire = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.24, 9.5, 6)), darkIronMat);
    spire.position.set(tx, th + 10.2, tz);
    group.add(spire);
  }

  // 2. Collapsed Highway Overpass (z = -56..-44, y = 4.6m)
  const OVERPASS_Y = 4.6;
  const overpassDeck = new THREE.Mesh(track(new THREE.BoxGeometry(52, 0.65, 11.2)), concreteMat);
  overpassDeck.position.set(-8, OVERPASS_Y - 0.325, -50);
  overpassDeck.castShadow = true;
  overpassDeck.receiveShadow = true;
  group.add(overpassDeck);
  shootables.push(overpassDeck);
  addColliderBox(-8, OVERPASS_Y - 0.65, OVERPASS_Y, -50, 52, 11.2);
  addFlatSurface(-34, 18, -55.6, -44.4, OVERPASS_Y);

  // Highway deck yellow edge lines & steel expansion joint strips
  for (const oz of [-45.1, -54.9]) {
    const edgeLine = new THREE.Mesh(track(new THREE.PlaneGeometry(51, 0.25)), yellowLineMat);
    edgeLine.rotation.x = -Math.PI / 2;
    edgeLine.position.set(-8, OVERPASS_Y + 0.015, oz);
    group.add(edgeLine);
  }
  for (const jx of [-24, -4, 14]) {
    const joint = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.04, 10.6)), darkIronMat);
    joint.position.set(jx, OVERPASS_Y + 0.01, -50);
    group.add(joint);
  }

  // Overpass concrete bridge piers with tapered hammerhead haunch capitals
  const pierGeo = track(new THREE.BoxGeometry(2.2, OVERPASS_Y - 0.65, 3.0));
  const pierCapGeo = track(new THREE.BoxGeometry(3.2, 0.85, 8.8));
  for (const px of [-28, -14, 14]) {
    const pier = new THREE.Mesh(pierGeo, concreteMat);
    pier.position.set(px, (OVERPASS_Y - 0.65) / 2, -50);
    pier.castShadow = true;
    pier.receiveShadow = true;
    group.add(pier);
    shootables.push(pier);
    addColliderBox(px, 0, OVERPASS_Y - 0.65, -50, 2.2, 3.0);

    const cap = new THREE.Mesh(pierCapGeo, sidewalkMat);
    cap.position.set(px, OVERPASS_Y - 0.95, -50);
    cap.castShadow = true;
    group.add(cap);
  }

  // Overpass parapet barriers with steel top guardrails
  const buildBridgeBarrier = (cx: number, cz: number, w: number) => {
    const b = new THREE.Mesh(track(new THREE.BoxGeometry(w, 1.05, 0.35)), concreteMat);
    b.position.set(cx, OVERPASS_Y + 0.525, cz);
    b.castShadow = true;
    b.receiveShadow = true;
    group.add(b);
    shootables.push(b);
    addColliderBox(cx, OVERPASS_Y, OVERPASS_Y + 1.05, cz, w, 0.35);

    const topRail = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.08, 0.12)), darkIronMat);
    topRail.position.set(cx, OVERPASS_Y + 1.25, cz);
    group.add(topRail);
  };
  buildBridgeBarrier(-21, -44.6, 16);
  buildBridgeBarrier(6, -44.6, 18);
  buildBridgeBarrier(-21, -55.4, 16);
  buildBridgeBarrier(6, -55.4, 18);

  // Overhead Highway Sign Gantry framing the overpass boulevard
  for (const gx of [-11.5, 11.5]) {
    const gPost = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.22, 4.4, 10)), darkIronMat);
    gPost.position.set(gx, OVERPASS_Y + 2.2, -44.55);
    group.add(gPost);
  }
  const gantryTruss = new THREE.Mesh(track(new THREE.BoxGeometry(23.6, 0.4, 0.4)), darkIronMat);
  gantryTruss.position.set(0, OVERPASS_Y + 4.3, -44.55);
  group.add(gantryTruss);
  const highwaySign = new THREE.Mesh(track(new THREE.BoxGeometry(9.6, 2.5, 0.16)), highwaySignMat);
  highwaySign.position.set(0, OVERPASS_Y + 4.0, -44.32);
  group.add(highwaySign);

  // Collapsed East Overpass Section + Exposed Rebar at Fracture Edge
  const eastRampLen = Math.hypot(18, OVERPASS_Y);
  const eastRamp = new THREE.Mesh(track(new THREE.BoxGeometry(eastRampLen, 0.65, 10.6)), concreteMat);
  eastRamp.position.set(27, OVERPASS_Y / 2 - 0.25, -50);
  eastRamp.rotation.z = -Math.atan2(OVERPASS_Y, 18);
  eastRamp.castShadow = true;
  eastRamp.receiveShadow = true;
  group.add(eastRamp);
  shootables.push(eastRamp);
  addRampSurfaceX(36, 17.6, -55.3, -44.7, 0, OVERPASS_Y);

  const breakRebarGeo = track(new THREE.CylinderGeometry(0.035, 0.035, 1.4, 6));
  for (let rz = -54; rz <= -46; rz += 1.6) {
    const rb = new THREE.Mesh(breakRebarGeo, rebarMat);
    rb.rotation.z = Math.PI / 2 - 0.3;
    rb.position.set(18.2, OVERPASS_Y - 0.3, rz);
    group.add(rb);
  }

  // West Overpass Rubble Ramp
  const westRampLen = Math.hypot(16, OVERPASS_Y);
  const westRamp = new THREE.Mesh(track(new THREE.BoxGeometry(7.2, 0.65, westRampLen)), concreteMat);
  westRamp.position.set(-30, OVERPASS_Y / 2 - 0.2, -36.8);
  westRamp.rotation.x = Math.atan2(OVERPASS_Y, 16);
  westRamp.castShadow = true;
  westRamp.receiveShadow = true;
  group.add(westRamp);
  shootables.push(westRamp);
  addRampSurfaceZ(-33.6, -26.4, -29, -44.8, 0, OVERPASS_Y);

  // 3. Four Enterable Multi-Story Ruined Buildings (Fire Escapes, HVAC, Storefronts, Water Tower)
  const buildRuinedBuilding = (opts: {
    cx: number;
    cz: number;
    w: number;
    d: number;
    wallMat: THREE.Material;
    rampSide: 'south' | 'north';
    hasTower?: boolean;
    signMat?: THREE.Material;
  }) => {
    const { cx, cz, w, d, wallMat: bMat, rampSide, hasTower, signMat } = opts;
    const floor2Y = 3.8;
    const h = 7.2;

    const slabD = d * 0.62;
    const slabCz = rampSide === 'south' ? cz - (d - slabD) / 2 : cz + (d - slabD) / 2;
    const slab = new THREE.Mesh(track(new THREE.BoxGeometry(w - 0.8, 0.3, slabD)), concreteMat);
    slab.position.set(cx, floor2Y - 0.15, slabCz);
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);
    shootables.push(slab);
    addColliderBox(cx, floor2Y - 0.3, floor2Y, slabCz, w - 0.8, slabD);
    addFlatSurface(cx - (w - 0.8) / 2, cx + (w - 0.8) / 2, slabCz - slabD / 2, slabCz + slabD / 2, floor2Y);

    // Interior concrete rubble staircase/ramp up to 2F
    const zBot = rampSide === 'south' ? cz + d / 2 - 1.2 : cz - d / 2 + 1.2;
    const zTop = rampSide === 'south' ? slabCz + slabD / 2 + 0.2 : slabCz - slabD / 2 - 0.2;
    const rampRun = Math.abs(zTop - zBot);
    const rampLen = Math.hypot(rampRun, floor2Y - 0.16);
    const ramp = new THREE.Mesh(track(new THREE.BoxGeometry(3.8, 0.28, rampLen)), sidewalkMat);
    ramp.position.set(cx, (floor2Y + 0.16) / 2 - 0.08, (zBot + zTop) / 2);
    ramp.rotation.x = Math.atan2(floor2Y - 0.16, rampRun) * (zTop < zBot ? 1 : -1);
    ramp.castShadow = true;
    ramp.receiveShadow = true;
    group.add(ramp);
    shootables.push(ramp);
    addRampSurfaceZ(cx - 1.9, cx + 1.9, zBot, zTop, 0.16, floor2Y);

    const wallT = 0.55;
    const innerEdgeX = cx < 0 ? cx + w / 2 : cx - w / 2;
    const outerEdgeX = cx < 0 ? cx - w / 2 : cx + w / 2;
    const streetDir = cx < 0 ? 1 : -1;

    // Outer solid back wall + horizontal belt-course ledge & stepped broken parapet
    const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(wallT, h, d)), bMat);
    backWall.position.set(outerEdgeX, h / 2, cz);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    group.add(backWall);
    shootables.push(backWall);
    addColliderBox(outerEdgeX, 0, h, cz, wallT, d);

    const beltLedge = new THREE.Mesh(track(new THREE.BoxGeometry(wallT + 0.3, 0.28, d + 0.2)), sidewalkMat);
    beltLedge.position.set(innerEdgeX, floor2Y - 0.05, cz);
    group.add(beltLedge);

    // Jagged broken roofline blocks along back wall top
    for (let bz = cz - d / 2 + 2.5; bz <= cz + d / 2 - 2.5; bz += 4.5) {
      const ch = 0.7 + (Math.abs(Math.round(bz)) % 3) * 0.45;
      const tooth = new THREE.Mesh(track(new THREE.BoxGeometry(wallT, ch, 2.8)), bMat);
      tooth.position.set(outerEdgeX, h + ch / 2, bz);
      tooth.castShadow = true;
      group.add(tooth);
    }

    // Inner street-facing wall split into 2 piers with 2F window mullions & glass shards
    const pierD = (d - 4.2) / 2;
    for (const dir of [-1, 1]) {
      const pz = cz + dir * (2.1 + pierD / 2);
      const lowerPier = new THREE.Mesh(track(new THREE.BoxGeometry(wallT, floor2Y, pierD)), bMat);
      lowerPier.position.set(innerEdgeX, floor2Y / 2, pz);
      lowerPier.castShadow = true;
      lowerPier.receiveShadow = true;
      group.add(lowerPier);
      shootables.push(lowerPier);
      addColliderBox(innerEdgeX, 0, floor2Y, pz, wallT, pierD);

      const parapet = new THREE.Mesh(track(new THREE.BoxGeometry(wallT, 1.05, pierD)), bMat);
      parapet.position.set(innerEdgeX, floor2Y + 0.525, pz);
      parapet.castShadow = true;
      group.add(parapet);
      shootables.push(parapet);
      addColliderBox(innerEdgeX, floor2Y, floor2Y + 1.05, pz, wallT, pierD);

      // Broken steel window mullions & upper lintel stubs on 2F windows
      for (const mz of [-2.4, 2.4]) {
        const mullion = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 1.6, 0.14)), darkIronMat);
        mullion.position.set(innerEdgeX, floor2Y + 1.85, pz + mz);
        group.add(mullion);
      }
      const shard = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.85, 1.8)), glassShardMat);
      shard.position.set(innerEdgeX, floor2Y + 1.45, pz);
      group.add(shard);

      const cornerCol = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, h, 0.9)), bMat);
      cornerCol.position.set(innerEdgeX, h / 2, cz + dir * (d / 2 - 0.45));
      cornerCol.castShadow = true;
      group.add(cornerCol);
      shootables.push(cornerCol);
      addColliderBox(innerEdgeX, 0, h, cz + dir * (d / 2 - 0.45), 0.9, 0.9);
    }

    // End walls with wide entry breaches
    for (const endDir of [-1, 1]) {
      const ez = cz + endDir * (d / 2);
      const wingW = (w - 4.4) / 2;
      for (const sideDir of [-1, 1]) {
        const wx = cx + sideDir * (2.2 + wingW / 2);
        const endSeg = new THREE.Mesh(track(new THREE.BoxGeometry(wingW, h * 0.85, wallT)), bMat);
        endSeg.position.set(wx, (h * 0.85) / 2, ez);
        endSeg.castShadow = true;
        endSeg.receiveShadow = true;
        group.add(endSeg);
        shootables.push(endSeg);
        addColliderBox(wx, 0, h * 0.85, ez, wingW, wallT);
      }
    }

    // Exterior Rusted Fire-Escape Balcony Landing & Vertical Ladder on street facade
    const fireBalcony = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, 0.14, 4.2)), darkIronMat);
    fireBalcony.position.set(innerEdgeX + streetDir * 0.85, floor2Y + 0.05, cz - 5.2);
    fireBalcony.castShadow = true;
    group.add(fireBalcony);
    const fireRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.95, 4.2)), darkIronMat);
    fireRail.position.set(innerEdgeX + streetDir * 1.45, floor2Y + 0.55, cz - 5.2);
    group.add(fireRail);
    const fireLadder = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 4.6, 0.7)), darkIronMat);
    fireLadder.position.set(innerEdgeX + streetDir * 1.4, 2.3, cz - 6.8);
    group.add(fireLadder);

    // Exterior Storefront Signboard (when provided)
    if (signMat) {
      const sign = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 1.35, 5.2)), signMat);
      sign.position.set(innerEdgeX + streetDir * 0.36, 3.25, cz + 5.2);
      group.add(sign);
    }

    // Wall-mounted AC Condenser Units & Interior 1F Corner Filing Cabinets / Desks
    for (const az of [cz - 5.4, cz + 5.4]) {
      const acBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.65, 0.55, 0.9)), sidewalkMat);
      acBox.position.set(innerEdgeX + streetDir * 0.55, 2.75, az);
      group.add(acBox);
    }
    const desk = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.82, 2.1)), rustedCarMat);
    desk.position.set(outerEdgeX + streetDir * 1.4, 0.56, cz + 4.0);
    desk.rotation.y = 0.25;
    group.add(desk);
    addColliderBox(outerEdgeX + streetDir * 1.4, 0, 1.0, cz + 4.0, 1.4, 2.2);

    // Exposed rebar sticks jutting out from broken walls
    const rebarGeo = track(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 6));
    for (let i = 0; i < 6; i++) {
      const rb = new THREE.Mesh(rebarGeo, rebarMat);
      rb.position.set(innerEdgeX, floor2Y + 1.15, cz - d / 2 + 2 + i * 3);
      rb.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.3;
      group.add(rb);
    }

    if (hasTower) {
      const tx = outerEdgeX + (cx < 0 ? 2.4 : -2.4);
      const tz = cz - d / 2 + 2.6;
      const tower = new THREE.Mesh(track(new THREE.BoxGeometry(5.2, 12.5, 5.2)), bMat);
      tower.position.set(tx, 6.25, tz);
      tower.castShadow = true;
      tower.receiveShadow = true;
      group.add(tower);
      shootables.push(tower);
      addColliderBox(tx, 0, 12.5, tz, 5.2, 5.2);

      // Rooftop steel-legged wooden water tower crowning the corner tower
      for (const [lx, lz] of [
        [-1.0, -1.0],
        [1.0, -1.0],
        [-1.0, 1.0],
        [1.0, 1.0],
      ]) {
        const leg = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 2.4, 0.18)), darkIronMat);
        leg.position.set(tx + lx, 13.7, tz + lz);
        group.add(leg);
      }
      const tank = new THREE.Mesh(track(new THREE.CylinderGeometry(1.65, 1.65, 2.6, 14)), brickMat);
      tank.position.set(tx, 16.0, tz);
      group.add(tank);
      const tankCone = new THREE.Mesh(track(new THREE.ConeGeometry(1.85, 1.1, 14)), darkIronMat);
      tankCone.position.set(tx, 17.85, tz);
      group.add(tankCone);
    }
  };

  buildRuinedBuilding({
    cx: -30,
    cz: -14,
    w: 18,
    d: 22,
    wallMat: brickMat,
    rampSide: 'south',
    signMat: hotelSignMat,
  });
  buildRuinedBuilding({
    cx: 30,
    cz: -14,
    w: 18,
    d: 22,
    wallMat: concreteMat,
    rampSide: 'south',
    signMat: martSignMat,
  });
  buildRuinedBuilding({
    cx: -30,
    cz: -78,
    w: 18,
    d: 22,
    wallMat: plasterMat,
    rampSide: 'north',
    hasTower: true,
    signMat: martSignMat,
  });
  buildRuinedBuilding({
    cx: 30,
    cz: -78,
    w: 18,
    d: 22,
    wallMat: brickMat,
    rampSide: 'north',
    signMat: hotelSignMat,
  });

  // 4. Composite Burned-Out Vehicles (Cars with Bumpers, Glass, Lights, Mirrors + City Bus Husk)
  const buildWreckedCar = (vx: number, vz: number, yaw: number, mat: THREE.Material) => {
    const car = new THREE.Group();
    car.position.set(vx, 0, vz);
    car.rotation.y = yaw;

    const hull = new THREE.Mesh(track(new THREE.BoxGeometry(2.0, 0.68, 4.4)), mat);
    hull.position.set(0, 0.56, 0);
    hull.castShadow = true;
    hull.receiveShadow = true;
    car.add(hull);
    shootables.push(hull);

    // Front & rear steel bumpers
    for (const bz of [-2.24, 2.24]) {
      const bumper = new THREE.Mesh(track(new THREE.BoxGeometry(2.04, 0.2, 0.16)), darkIronMat);
      bumper.position.set(0, 0.38, bz);
      car.add(bumper);
    }

    // Cabin frame + angled front windshield & rear glass
    const cabinRoof = new THREE.Mesh(track(new THREE.BoxGeometry(1.74, 0.12, 1.95)), mat);
    cabinRoof.position.set(0, 1.5, 0.22);
    cabinRoof.castShadow = true;
    car.add(cabinRoof);
    shootables.push(cabinRoof);

    const cabinCore = new THREE.Mesh(track(new THREE.BoxGeometry(1.66, 0.58, 1.9)), glassShardMat);
    cabinCore.position.set(0, 1.2, 0.22);
    car.add(cabinCore);

    // A/B/C roof pillars
    const pillarGeo = track(new THREE.BoxGeometry(0.1, 0.64, 0.12));
    for (const px of [-0.82, 0.82]) {
      for (const pz of [-0.72, 0.22, 1.14]) {
        const pillar = new THREE.Mesh(pillarGeo, mat);
        pillar.position.set(px, 1.2, pz);
        car.add(pillar);
      }
    }

    // Slightly sprung popped hood & headlights/taillights
    const hood = new THREE.Mesh(track(new THREE.BoxGeometry(1.88, 0.1, 1.3)), mat);
    hood.position.set(0, 0.98, -1.45);
    hood.rotation.x = 0.18;
    car.add(hood);

    const lightGeo = track(new THREE.BoxGeometry(0.32, 0.16, 0.08));
    for (const lx of [-0.72, 0.72]) {
      const hl = new THREE.Mesh(lightGeo, glassShardMat);
      hl.position.set(lx, 0.68, -2.21);
      car.add(hl);
      const tl = new THREE.Mesh(lightGeo, tailRedMat);
      tl.position.set(lx, 0.68, 2.21);
      car.add(tl);
    }

    const wheelGeo = track(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 14));
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = track(new THREE.CylinderGeometry(0.2, 0.2, 0.26, 8));
    rimGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [
      [-0.98, -1.35],
      [0.98, -1.35],
      [-0.98, 1.35],
      [0.98, 1.35],
    ]) {
      const wheel = new THREE.Mesh(wheelGeo, charredMat);
      wheel.position.set(wx, 0.36, wz);
      car.add(wheel);
      const rim = new THREE.Mesh(rimGeo, darkIronMat);
      rim.position.set(wx, 0.36, wz);
      car.add(rim);
    }

    group.add(car);
    const rotSwap = Math.abs(Math.sin(yaw)) > 0.7;
    addColliderBox(vx, 0, 1.55, vz, rotSwap ? 4.4 : 2.1, rotSwap ? 2.1 : 4.4);
  };

  buildWreckedCar(-7.2, -16, 0.25, rustedCarMat);
  buildWreckedCar(7.8, -28, -0.38, charredMat);
  buildWreckedCar(-6.5, -66, 0.42, rustedCarMat);
  buildWreckedCar(8.4, -76, -0.22, charredMat);
  buildWreckedCar(24, -36, 1.45, rustedCarMat);
  buildWreckedCar(-20, -35, -1.3, charredMat);

  // Wrecked City Bus Husk with Window Strip, Mullions, Wheels & Rooftop HVAC Pods
  const busGroup = new THREE.Group();
  busGroup.position.set(-10.5, 0, -86);
  busGroup.rotation.y = 0.28;
  const busBody = new THREE.Mesh(track(new THREE.BoxGeometry(2.7, 2.35, 9.2)), busYellowMat);
  busBody.position.set(0, 1.48, 0);
  busBody.castShadow = true;
  busBody.receiveShadow = true;
  busGroup.add(busBody);
  shootables.push(busBody);

  const busGlassBand = new THREE.Mesh(track(new THREE.BoxGeometry(2.74, 0.9, 8.6)), glassShardMat);
  busGlassBand.position.set(0, 1.92, 0);
  busGroup.add(busGlassBand);

  for (let wz = -3.8; wz <= 3.8; wz += 1.52) {
    const mullion = new THREE.Mesh(track(new THREE.BoxGeometry(2.78, 0.96, 0.14)), darkIronMat);
    mullion.position.set(0, 1.92, wz);
    busGroup.add(mullion);
  }
  const busRoof = new THREE.Mesh(track(new THREE.BoxGeometry(2.76, 0.22, 9.3)), charredMat);
  busRoof.position.set(0, 2.75, 0);
  busGroup.add(busRoof);
  for (const hvacZ of [-2.4, 1.8]) {
    const hvac = new THREE.Mesh(track(new THREE.BoxGeometry(1.6, 0.28, 1.8)), sidewalkMat);
    hvac.position.set(0, 2.98, hvacZ);
    busGroup.add(hvac);
  }
  const busWheelGeo = track(new THREE.CylinderGeometry(0.48, 0.48, 0.34, 14));
  busWheelGeo.rotateZ(Math.PI / 2);
  for (const [bx, bz] of [
    [-1.32, -2.9],
    [1.32, -2.9],
    [-1.32, 2.8],
    [1.32, 2.8],
  ]) {
    const bw = new THREE.Mesh(busWheelGeo, charredMat);
    bw.position.set(bx, 0.48, bz);
    busGroup.add(bw);
  }
  group.add(busGroup);
  addColliderBox(-10.5, 0, 2.85, -86, 4.4, 9.2);

  // 5. Jersey Barriers with Concertina Barbed Wire Coils & Toppled Traffic Signal
  const jerseyPositions: Array<[number, number, number, boolean]> = [
    [-6.2, -6, 0.15, true],
    [6.2, -6, -0.15, true],
    [0, -24, 0, true],
    [0, -38, 0.08, false],
    [0, -64, -0.08, true],
    [10, -40, 1.57, false],
    [-10, -40, 1.57, false],
    [6.4, -88, 0.2, false],
  ];
  const jerseyGeo = track(new THREE.BoxGeometry(3.2, 1.05, 0.72));
  const wireCoilGeo = track(new THREE.TorusGeometry(0.24, 0.025, 6, 12));
  for (const [jx, jz, ry, hasWire] of jerseyPositions) {
    const jGroup = new THREE.Group();
    jGroup.position.set(jx, 0, jz);
    jGroup.rotation.y = ry;

    const jb = new THREE.Mesh(jerseyGeo, concreteMat);
    jb.position.set(0, 0.525, 0);
    jb.castShadow = true;
    jb.receiveShadow = true;
    jGroup.add(jb);
    shootables.push(jb);

    if (hasWire) {
      for (let wx = -1.2; wx <= 1.2; wx += 0.3) {
        const coil = new THREE.Mesh(wireCoilGeo, darkIronMat);
        coil.position.set(wx, 1.22, 0);
        coil.rotation.y = 0.5 + wx * 0.2;
        jGroup.add(coil);
      }
    }

    group.add(jGroup);
    const swap = Math.abs(Math.sin(ry)) > 0.7;
    addColliderBox(jx, 0, 1.05, jz, swap ? 0.8 : 3.2, swap ? 3.2 : 0.8);
  }

  // Downed Traffic Signal near mid-avenue curb (-13.5, -39)
  const fallenTraffic = new THREE.Group();
  fallenTraffic.position.set(-13.8, 0.22, -39.5);
  fallenTraffic.rotation.set(0.08, 0.55, Math.PI / 2 - 0.1);
  const tPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.14, 4.4, 8)), darkIronMat);
  const tHead = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 1.2, 0.42)), charredMat);
  tHead.position.set(0, 2.2, 0);
  fallenTraffic.add(tPole, tHead);
  group.add(fallenTraffic);

  // Instanced Sandbag Checkpoints, Burnt Drums & Brick Rubble Mounds
  const rubbleData: Array<[number, number, number, number]> = [];
  for (let i = 0; i < 52; i++) {
    const angle = i * 2.399;
    const radius = 8 + (i % 7) * 5.2;
    const rx = THREE.MathUtils.clamp(Math.cos(angle) * radius, -42, 42);
    const rz = THREE.MathUtils.clamp(-42 + Math.sin(angle) * 44, -92, 6);
    if (Math.abs(rx) < 4.5 && rz > -8) continue;
    rubbleData.push([rx, 0.22 + (i % 3) * 0.12, rz, angle]);
  }
  const rubbleGeo = track(new THREE.BoxGeometry(0.95, 0.45, 0.7));
  const rubbleInst = new THREE.InstancedMesh(rubbleGeo, sandbagMat, rubbleData.length);
  rubbleInst.castShadow = true;
  rubbleInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const rColor = new THREE.Color();
  rubbleData.forEach(([x, y, z, rot], idx) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set((idx % 2) * 0.12, rot, ((idx + 1) % 2) * 0.08);
    dummy.scale.set(0.85 + (idx % 4) * 0.15, 0.85 + (idx % 3) * 0.15, 0.9 + (idx % 3) * 0.15);
    dummy.updateMatrix();
    rubbleInst.setMatrixAt(idx, dummy.matrix);
    rColor.setHex(idx % 3 === 0 ? 0x7d725c : idx % 3 === 1 ? 0x69645e : 0x764c40);
    rubbleInst.setColorAt(idx, rColor);
  });
  rubbleInst.instanceMatrix.needsUpdate = true;
  if (rubbleInst.instanceColor) rubbleInst.instanceColor.needsUpdate = true;
  rubbleInst.computeBoundingSphere();
  group.add(rubbleInst);

  // Burnt street barrels flanking cover points
  const streetDrumGeo = track(new THREE.CylinderGeometry(0.34, 0.34, 0.95, 12));
  const streetDrums: Array<[number, number]> = [
    [-11.8, -14],
    [11.8, -14],
    [-12.2, -52],
    [12.2, -52],
    [-12.5, -74],
    [12.5, -74],
  ];
  for (const [dx, dz] of streetDrums) {
    const sd = new THREE.Mesh(streetDrumGeo, barrelRustMat);
    sd.position.set(dx, 0.475, dz);
    sd.castShadow = true;
    group.add(sd);
    shootables.push(sd);
    addColliderBox(dx, 0, 0.95, dz, 0.72, 0.72);
  }

  // 6. Solo-Only Shooting Targets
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
    [-3.6, 0, -10],
    [3.6, 0, -10],
    [-4.5, 0, -28],
    [4.5, 0, -28],
    [0, 0, -58],
    [-11, 0, -78],
    [11, 0, -78],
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
    [-1.8, 0, -18],
    [1.8, 0, -18],
    [-2.5, 0, -34],
    [2.5, 0, -34],
    [-8, OVERPASS_Y, -50],
    [-28, 3.8, -14],
    [28, 3.8, -14],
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
