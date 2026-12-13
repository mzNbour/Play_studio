import * as THREE from 'three';

export interface ShootableTarget {
  mesh: THREE.Object3D;
  kind: 'bullseye' | 'plate';
  distanceM: number;
  baseRotX: number;
  hitTilt: number;
}

export interface StageBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface StageCollider {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface WalkableSurface {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
  yAt: (x: number, z: number) => number;
}

export interface RangeStage {
  group: THREE.Group;
  shootables: THREE.Object3D[];
  colliders: StageCollider[];
  surfaces: WalkableSurface[];
  bounds: StageBounds;
  targetMeta: Map<THREE.Object3D, ShootableTarget>;
  setTargetsVisible: (visible: boolean) => void;
  update: (dt: number) => void;
  registerHit: (obj: THREE.Object3D) => ShootableTarget | null;
  dispose: () => void;
}

function makeConcreteFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5c6066';
  ctx.fillRect(0, 0, 512, 512);

  // Fine aggregate speckle
  for (let i = 0; i < 9000; i++) {
    const v = 72 + Math.floor(Math.random() * 44);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  // Expansion joint grid lines
  ctx.strokeStyle = 'rgba(32, 35, 38, 0.55)';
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
  tex.repeat.set(36, 36);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function makeBullseyeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e7dec8';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle paper fiber
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = 'rgba(120,110,90,0.06)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 1);
  }

  const cx = 256;
  const cy = 256;
  const rings = [
    { r: 220, fill: '#d6ccb4', stroke: '#44403c' },
    { r: 175, fill: '#d6ccb4', stroke: '#44403c' },
    { r: 130, fill: '#27272a', stroke: '#e4e4e7' },
    { r: 85, fill: '#27272a', stroke: '#e4e4e7' },
    { r: 42, fill: '#b91c1c', stroke: '#fef2f2' },
    { r: 14, fill: '#fef08a', stroke: '#991b1b' },
  ];

  for (const ring of rings) {
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
    ctx.fillStyle = ring.fill;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = ring.stroke;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function makeDistanceLineTexture(label: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 128);

  ctx.fillStyle = 'rgba(245, 158, 11, 0.85)';
  ctx.fillRect(0, 52, 512, 8);

  ctx.font = 'bold 42px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(250, 204, 21, 0.92)';
  ctx.fillText(label, 256, 40);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createFlatRangeStage(maxAnisotropy: number): RangeStage {
  const group = new THREE.Group();
  const shootables: THREE.Object3D[] = [];
  const colliders: StageCollider[] = [];
  const surfaces: WalkableSurface[] = [];
  const bounds: StageBounds = { minX: -72, maxX: 72, minZ: -64, maxZ: 72 };
  const targetMeta = new Map<THREE.Object3D, ShootableTarget>();
  const animatedPlates: ShootableTarget[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Expansive Flat Range Floor (160m x 160m)
  const floorTex = makeConcreteFloorTexture(maxAnisotropy);
  disposables.push(floorTex);

  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.88,
    metalness: 0.04,
  });
  const floorGeo = new THREE.PlaneGeometry(180, 180);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  shootables.push(floor);
  disposables.push(floorGeo, floorMat);

  // Subtle shooting lane apron border stripes (at player spawn Z = 0)
  const laneMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.7,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const firingLineGeo = new THREE.PlaneGeometry(18, 0.14);
  const firingLine = new THREE.Mesh(firingLineGeo, laneMat);
  firingLine.rotation.x = -Math.PI / 2;
  firingLine.position.set(0, 0.015, -1.6);
  firingLine.receiveShadow = true;
  group.add(firingLine);
  disposables.push(firingLineGeo, laneMat);

  // Distance Markers on flat floor (10m, 25m, 50m)
  const distances = [10, 25, 50];
  for (const d of distances) {
    const lineTex = makeDistanceLineTexture(`${d}M`, maxAnisotropy);
    const lineMat = new THREE.MeshBasicMaterial({
      map: lineTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const lineGeo = new THREE.PlaneGeometry(7.5, 1.4);
    const lineMesh = new THREE.Mesh(lineGeo, lineMat);
    lineMesh.rotation.x = -Math.PI / 2;
    lineMesh.position.set(0, 0.02, -d);
    group.add(lineMesh);
    disposables.push(lineTex, lineMat, lineGeo);
  }

  // Low perimeter range berms far away so the flat ground blends cleanly into the horizon
  const bermMat = new THREE.MeshStandardMaterial({
    color: 0x3b4046,
    roughness: 0.94,
    metalness: 0.02,
  });
  const backstopGeo = new THREE.BoxGeometry(110, 3.4, 4.5);
  const backstop = new THREE.Mesh(backstopGeo, bermMat);
  backstop.position.set(0, 1.7, -68);
  backstop.receiveShadow = true;
  backstop.castShadow = true;
  group.add(backstop);
  shootables.push(backstop);
  disposables.push(backstopGeo, bermMat);

  // 2. Non-enemy Inanimate Range Targets (Bullseye Boards + Steel Plates - Solo Only)
  const targetsGroup = new THREE.Group();
  group.add(targetsGroup);
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x6b4c35,
    roughness: 0.85,
    metalness: 0.02,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    roughness: 0.35,
    metalness: 0.85,
  });
  const bullseyeTex = makeBullseyeTexture(maxAnisotropy);
  const bullseyeMat = new THREE.MeshStandardMaterial({
    map: bullseyeTex,
    roughness: 0.78,
    metalness: 0.02,
  });
  disposables.push(woodMat, steelMat, bullseyeTex, bullseyeMat);

  // Bullseye wooden boards at 10m, 25m, 50m
  const bullseyePlacements: Array<[number, number]> = [
    [-3.2, -10],
    [3.2, -10],
    [-4.5, -25],
    [0, -25],
    [4.5, -50],
  ];

  for (const [tx, tz] of bullseyePlacements) {
    const stand = new THREE.Group();
    stand.position.set(tx, 0, tz);

    // 2 wooden legs + base crossbar (grounded at Y = 0)
    const legGeo = new THREE.BoxGeometry(0.08, 1.85, 0.08);
    const leftLeg = new THREE.Mesh(legGeo, woodMat);
    leftLeg.position.set(-0.48, 0.925, 0);
    leftLeg.castShadow = true;
    leftLeg.receiveShadow = true;
    const rightLeg = new THREE.Mesh(legGeo, woodMat);
    rightLeg.position.set(0.48, 0.925, 0);
    rightLeg.castShadow = true;
    rightLeg.receiveShadow = true;

    const footGeo = new THREE.BoxGeometry(1.15, 0.06, 0.55);
    const foot = new THREE.Mesh(footGeo, woodMat);
    foot.position.set(0, 0.03, 0);
    foot.castShadow = true;
    foot.receiveShadow = true;

    const boardGeo = new THREE.BoxGeometry(0.95, 0.95, 0.04);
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
    disposables.push(legGeo, footGeo, boardGeo);
  }

  // Reactive Steel Plates at 15m and 35m (swing back with a crisp metallic *ping* on hit)
  const platePlacements: Array<[number, number]> = [
    [-1.3, -15],
    [1.3, -15],
    [-2.2, -35],
    [2.2, -35],
  ];

  for (const [px, pz] of platePlacements) {
    const postGroup = new THREE.Group();
    postGroup.position.set(px, 0, pz);

    const postGeo = new THREE.CylinderGeometry(0.035, 0.045, 1.35, 12);
    const post = new THREE.Mesh(postGeo, steelMat);
    post.position.set(0, 0.675, 0);
    post.castShadow = true;
    post.receiveShadow = true;

    const baseGeo = new THREE.BoxGeometry(0.45, 0.05, 0.45);
    const base = new THREE.Mesh(baseGeo, steelMat);
    base.position.set(0, 0.025, 0);
    base.castShadow = true;
    base.receiveShadow = true;

    // Hinge pivot at top of post
    const platePivot = new THREE.Group();
    platePivot.position.set(0, 1.35, 0);

    const discGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.03, 24);
    discGeo.rotateX(Math.PI / 2);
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
    disposables.push(postGeo, baseGeo, discGeo);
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
