import * as THREE from 'three';
import type { PlayerMatchState, WeaponId } from './types';

export type TeamRelation = 'ally' | 'enemy' | null;

function createNameplateTexture(
  name: string,
  color: string,
  hp: number,
  relation: TeamRelation = null
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 72);

  ctx.fillStyle = 'rgba(12, 14, 20, 0.84)';
  ctx.fillRect(10, 6, 236, 58);
  ctx.strokeStyle = relation === 'ally' ? '#22d3ee' : color;
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 6, 236, 58);

  const label =
    relation === 'ally'
      ? `[味方] ${name.slice(0, 11)}`
      : relation === 'enemy'
        ? `[敵] ${name.slice(0, 12)}`
        : name.slice(0, 14);

  ctx.font = 'bold 21px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = relation === 'ally' ? '#67e8f9' : '#f8fafc';
  ctx.fillText(label, 128, 33);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(24, 44, 208, 10);

  const hpFrac = Math.max(0, Math.min(1, hp / 100));
  ctx.fillStyle =
    relation === 'ally'
      ? '#38bdf8'
      : hpFrac > 0.5
        ? '#34d399'
        : hpFrac > 0.25
          ? '#fbbf24'
          : '#f43f5e';
  ctx.fillRect(24, 44, Math.round(208 * hpFrac), 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRobloxFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Classic Roblox warm yellow head base
  ctx.fillStyle = '#f5cd30';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle plastic sheen gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(255,255,255,0.12)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.08)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Cylinder UV wraps with u=0.5 (x=256) or u=0.25 depending on rotation; we orient cylinder so x=256 faces -Z
  const cx = 256;
  const eyeY = 108;

  // Classic Roblox oval eyes + white specular catchlights
  ctx.fillStyle = '#141414';
  for (const ex of [cx - 38, cx + 38]) {
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, 10, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 3, eyeY - 6, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#141414';
  }

  // Classic curved Roblox smile
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 8.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, 128, 36, 0.24 * Math.PI, 0.76 * Math.PI);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRobloxTorsoTexture(shirtHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = shirtHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle LEGO/Roblox stud & blocky seam shading
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 248);

  // Clean classic chest stripe / emblem
  ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.fillRect(0, 178, 256, 38);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.fillRect(28, 36, 200, 14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildMiniatureThirdPersonGun(weaponId: WeaponId): {
  group: THREE.Group;
  muzzleTip: THREE.Object3D;
} {
  const g = new THREE.Group();
  const gunMetal = new THREE.MeshStandardMaterial({
    color: 0x22262c,
    roughness: 0.42,
    metalness: 0.78,
  });
  const woodTint =
    weaponId === 'ak74' ||
    weaponId === 'kar98k' ||
    weaponId === 'm870' ||
    weaponId === 'stg44' ||
    weaponId === 'tommy';
  const gunAccent = new THREE.MeshStandardMaterial({
    color: woodTint ? 0x6b4226 : 0x343942,
    roughness: 0.7,
    metalness: woodTint ? 0.08 : 0.4,
  });

  const muzzleTip = new THREE.Object3D();

  if (weaponId === 'glock17' || weaponId === 'm9') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.044, 0.25), gunMetal);
    slide.position.set(0, 0.02, -0.085);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.05), gunAccent);
    grip.position.set(0, -0.045, 0.0);
    grip.rotation.x = 0.22;
    muzzleTip.position.set(0, 0.024, -0.23);
    g.add(slide, grip, muzzleTip);
  } else if (weaponId === 'm11a1' || weaponId === 'uzi') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.054, 0.078, weaponId === 'uzi' ? 0.34 : 0.3),
      gunMetal
    );
    body.position.set(0, 0.015, -0.1);
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, weaponId === 'uzi' ? 0.18 : 0.14, 8),
      gunMetal
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.32);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.18, 0.044), gunMetal);
    mag.position.set(0, -0.09, weaponId === 'uzi' ? -0.05 : -0.03);
    muzzleTip.position.set(0, 0.02, -0.41);
    g.add(body, barrel, mag, muzzleTip);
  } else if (weaponId === 'p90') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.135, 0.56), gunAccent);
    hull.position.set(0, 0.0, -0.12);
    const topMag = new THREE.Mesh(
      new THREE.BoxGeometry(0.054, 0.036, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x7c582d, roughness: 0.35 })
    );
    topMag.position.set(0, 0.08, -0.16);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.1, 8), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.025, -0.43);
    muzzleTip.position.set(0, 0.025, -0.49);
    g.add(hull, topMag, barrel, muzzleTip);
  } else if (weaponId === 'm870') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.085, 0.28), gunMetal);
    receiver.position.set(0, 0.012, -0.06);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.095, 0.28), gunAccent);
    stock.position.set(0, -0.01, 0.2);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.56, 8), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.028, -0.44);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.48, 8), gunMetal);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, -0.004, -0.4);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.054, 0.22), gunAccent);
    pump.position.set(0, -0.012, -0.34);
    muzzleTip.position.set(0, 0.028, -0.73);
    g.add(receiver, stock, barrel, tube, pump, muzzleTip);
  } else if (weaponId === 'tommy') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.08, 0.3), gunMetal);
    receiver.position.set(0, 0.015, -0.07);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.34, 8), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.022, -0.36);
    const foregrip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.09, 0.14), gunAccent);
    foregrip.position.set(0, -0.04, -0.28);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.095, 0.26), gunAccent);
    stock.position.set(0, -0.015, 0.18);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.058, 14), gunMetal);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0, -0.095, -0.14);
    muzzleTip.position.set(0, 0.022, -0.54);
    g.add(receiver, barrel, foregrip, stock, drum, muzzleTip);
  } else if (weaponId === 'kar98k') {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.078, 0.74), gunAccent);
    stock.position.set(0, -0.005, -0.14);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.017, 0.56, 8), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.028, -0.45);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.25, 8), gunMetal);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.07, -0.14);
    muzzleTip.position.set(0, 0.028, -0.74);
    g.add(stock, barrel, scope, muzzleTip);
  } else {
    // M4, AK-74, StG44
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.34), gunMetal);
    receiver.position.set(0, 0.01, -0.08);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.07, 0.28), gunAccent);
    handguard.position.set(0, 0.014, -0.34);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.015, 0.24, 8), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.56);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.1, 0.24), gunAccent);
    stock.position.set(0, -0.005, 0.18);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.18, 0.068), gunAccent);
    mag.position.set(0, -0.095, -0.14);
    mag.rotation.x = weaponId === 'ak74' || weaponId === 'stg44' ? -0.32 : -0.14;
    muzzleTip.position.set(0, 0.02, -0.69);
    g.add(receiver, handguard, barrel, stock, mag, muzzleTip);
  }

  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
    }
  });

  return { group: g, muzzleTip };
}

export class RemotePlayerAvatar {
  public readonly id: string;
  public readonly root: THREE.Group;
  public readonly hitMeshes: THREE.Object3D[] = [];

  private bodyPivot: THREE.Group;
  private upperAimPivot: THREE.Group;
  private leftLegPivot: THREE.Group;
  private rightLegPivot: THREE.Group;
  private gunHolder: THREE.Group;
  private currentGun: { group: THREE.Group; muzzleTip: THREE.Object3D } | null = null;
  private currentWeaponId: WeaponId | null = null;
  private muzzleFlash: THREE.Mesh;
  private muzzleFlashTimer = 0;

  private nameplateSprite: THREE.Sprite;
  private nameplateTex: THREE.CanvasTexture;
  private faceTex: THREE.CanvasTexture;
  private torsoTex: THREE.CanvasTexture;
  private lastLabelKey = '';

  private targetPos = new THREE.Vector3();
  private targetYaw = 0;
  private targetPitch = 0;
  private walkPhase = 0;
  private sliding = false;
  private alive = true;
  private hitFlashTimer = 0;
  private shirtMat: THREE.MeshStandardMaterial;
  private lastShirtColor: string;

  constructor(state: PlayerMatchState, relation: TeamRelation = null) {
    this.id = state.id;
    this.lastShirtColor = state.color;

    this.root = new THREE.Group();
    this.root.position.set(state.x, state.y, state.z);
    this.targetPos.set(state.x, state.y, state.z);
    this.targetYaw = state.yaw;
    this.targetPitch = state.pitch;

    this.bodyPivot = new THREE.Group();
    this.root.add(this.bodyPivot);

    // Classic Roblox Plastic Materials
    const robloxSkinMat = new THREE.MeshStandardMaterial({
      color: 0xf5cd30,
      roughness: 0.38,
      metalness: 0.04,
    });
    this.faceTex = createRobloxFaceTexture();
    const robloxHeadSideMat = new THREE.MeshStandardMaterial({
      map: this.faceTex,
      roughness: 0.38,
      metalness: 0.04,
    });
    this.torsoTex = createRobloxTorsoTexture(state.color);
    this.shirtMat = new THREE.MeshStandardMaterial({
      map: this.torsoTex,
      roughness: 0.42,
      metalness: 0.05,
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a5f, // Classic Roblox slate/denim leg color
      roughness: 0.48,
      metalness: 0.04,
    });
    const shoeBandMat = new THREE.MeshStandardMaterial({
      color: 0x171b22,
      roughness: 0.65,
      metalness: 0.08,
    });

    const tagHit = (mesh: THREE.Mesh, hitbox: 'head' | 'body') => {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.playerId = state.id;
      mesh.userData.hitbox = hitbox;
      this.hitMeshes.push(mesh);
    };

    // 1. Blocky Roblox R6 Legs (each 0.25w x 0.72h x 0.26d, hip pivot at y=0.72)
    const legGeo = new THREE.BoxGeometry(0.25, 0.72, 0.26);
    const bootGeo = new THREE.BoxGeometry(0.26, 0.14, 0.27);

    this.leftLegPivot = new THREE.Group();
    this.leftLegPivot.position.set(-0.135, 0.72, 0);
    const leftLegMesh = new THREE.Mesh(legGeo, pantsMat);
    leftLegMesh.position.set(0, -0.36, 0);
    const leftBoot = new THREE.Mesh(bootGeo, shoeBandMat);
    leftBoot.position.set(0, -0.65, 0);
    tagHit(leftLegMesh, 'body');
    this.leftLegPivot.add(leftLegMesh, leftBoot);

    this.rightLegPivot = new THREE.Group();
    this.rightLegPivot.position.set(0.135, 0.72, 0);
    const rightLegMesh = new THREE.Mesh(legGeo, pantsMat);
    rightLegMesh.position.set(0, -0.36, 0);
    const rightBoot = new THREE.Mesh(bootGeo, shoeBandMat);
    rightBoot.position.set(0, -0.65, 0);
    tagHit(rightLegMesh, 'body');
    this.rightLegPivot.add(rightLegMesh, rightBoot);

    this.bodyPivot.add(this.leftLegPivot, this.rightLegPivot);

    // 2. Classic Blocky Roblox Torso (0.54w x 0.68h x 0.28d, y = 0.72 .. 1.40)
    const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.68, 0.28), this.shirtMat);
    torsoMesh.position.set(0, 1.06, 0);
    tagHit(torsoMesh, 'body');
    this.bodyPivot.add(torsoMesh);

    // 3. Upper Aim Pivot at shoulder line (y = 1.38m)
    this.upperAimPivot = new THREE.Group();
    this.upperAimPivot.position.set(0, 1.38, 0);
    this.bodyPivot.add(this.upperAimPivot);

    // 4. Classic Roblox Rounded-Cylinder Head (centered around y = 1.60m)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.22, 0);

    // Cylinder body with face UV rotated so center of texture (u=0.5) faces -Z forward
    const headCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.185, 0.185, 0.28, 20, 1, true),
      robloxHeadSideMat
    );
    headCyl.rotation.y = Math.PI;
    tagHit(headCyl, 'head');

    // Rounded top & bottom bevel caps + classic LEGO/Roblox top neck-stud
    const headTopCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.185, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      robloxSkinMat
    );
    headTopCap.scale.set(1, 0.35, 1);
    headTopCap.position.set(0, 0.14, 0);
    tagHit(headTopCap, 'head');

    const headBotCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.185, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      robloxSkinMat
    );
    headBotCap.scale.set(1, 0.35, 1);
    headBotCap.position.set(0, -0.14, 0);
    tagHit(headBotCap, 'head');

    const topStud = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.035, 14),
      this.shirtMat
    );
    topStud.position.set(0, 0.21, 0);
    tagHit(topStud, 'head');

    headGroup.add(headCyl, headTopCap, headBotCap, topStud);
    this.upperAimPivot.add(headGroup);

    // 5. Blocky Roblox Arms (shoulder sleeve + yellow hand reaching forward to hold gun)
    const armUpperGeo = new THREE.BoxGeometry(0.22, 0.22, 0.28);
    const forearmGeo = new THREE.BoxGeometry(0.21, 0.21, 0.32);

    // Right Arm (holding grip)
    const rightShoulder = new THREE.Mesh(armUpperGeo, this.shirtMat);
    rightShoulder.position.set(0.38, -0.08, -0.06);
    tagHit(rightShoulder, 'body');

    const rightForearm = new THREE.Mesh(forearmGeo, robloxSkinMat);
    rightForearm.position.set(0.34, -0.1, -0.28);
    rightForearm.rotation.y = 0.22;
    tagHit(rightForearm, 'body');

    // Left Arm (supporting handguard)
    const leftShoulder = new THREE.Mesh(armUpperGeo, this.shirtMat);
    leftShoulder.position.set(-0.36, -0.08, -0.08);
    tagHit(leftShoulder, 'body');

    const leftForearm = new THREE.Mesh(forearmGeo, robloxSkinMat);
    leftForearm.position.set(-0.18, -0.11, -0.34);
    leftForearm.rotation.y = -0.58;
    tagHit(leftForearm, 'body');

    this.upperAimPivot.add(rightShoulder, rightForearm, leftShoulder, leftForearm);

    // 6. Held Gun Holder
    this.gunHolder = new THREE.Group();
    this.gunHolder.position.set(0.16, -0.08, -0.34);
    this.upperAimPivot.add(this.gunHolder);

    // Remote Muzzle Flash
    this.muzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 6, 6),
      new THREE.MeshBasicMaterial({
        color: 0xffd27d,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.muzzleFlash.visible = false;
    this.gunHolder.add(this.muzzleFlash);

    this.setWeapon(state.weaponId);

    // 7. Nameplate + HP Bar above Roblox head
    this.nameplateTex = createNameplateTexture(state.name, state.color, state.hp, relation);
    this.lastLabelKey = `${state.name}|${state.color}|${Math.ceil(state.hp)}|${relation ?? 'none'}`;
    const spriteMat = new THREE.SpriteMaterial({
      map: this.nameplateTex,
      transparent: true,
      depthTest: true,
      depthWrite: false,
    });
    this.nameplateSprite = new THREE.Sprite(spriteMat);
    this.nameplateSprite.position.set(0, 2.15, 0);
    this.nameplateSprite.scale.set(1.26, 0.36, 1);
    this.bodyPivot.add(this.nameplateSprite);

    this.applyState(state, true, relation);
  }

  public setWeapon(weaponId: WeaponId): void {
    if (this.currentWeaponId === weaponId) return;
    this.currentWeaponId = weaponId;
    if (this.currentGun) {
      this.gunHolder.remove(this.currentGun.group);
      this.currentGun.group.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          (o as THREE.Mesh).geometry.dispose();
        }
      });
    }
    this.currentGun = buildMiniatureThirdPersonGun(weaponId);
    this.gunHolder.add(this.currentGun.group);
    this.muzzleFlash.position.copy(this.currentGun.muzzleTip.position);
  }

  public applyState(
    state: PlayerMatchState,
    snap = false,
    relation: TeamRelation = null
  ): void {
    this.targetPos.set(state.x, state.y, state.z);
    this.targetYaw = state.yaw;
    this.targetPitch = state.pitch;
    this.sliding = state.sliding;
    this.alive = state.alive;
    this.root.visible = state.alive && !state.inArmory;

    if (snap) {
      this.root.position.copy(this.targetPos);
      this.root.rotation.y = this.targetYaw;
      this.upperAimPivot.rotation.x = this.targetPitch;
    }

    if (state.color !== this.lastShirtColor) {
      this.lastShirtColor = state.color;
      const newTorso = createRobloxTorsoTexture(state.color);
      this.shirtMat.map = newTorso;
      this.shirtMat.needsUpdate = true;
      this.torsoTex.dispose();
      this.torsoTex = newTorso;
    }

    this.setWeapon(state.weaponId);

    const key = `${state.name}|${state.color}|${Math.ceil(state.hp)}|${relation ?? 'none'}`;
    if (key !== this.lastLabelKey) {
      this.lastLabelKey = key;
      const newTex = createNameplateTexture(state.name, state.color, state.hp, relation);
      (this.nameplateSprite.material as THREE.SpriteMaterial).map = newTex;
      (this.nameplateSprite.material as THREE.SpriteMaterial).needsUpdate = true;
      this.nameplateTex.dispose();
      this.nameplateTex = newTex;
    }
  }

  public triggerShotFlash(suppressed: boolean): THREE.Vector3 {
    if (!suppressed) {
      this.muzzleFlash.visible = true;
      this.muzzleFlashTimer = 0.045;
    }
    const worldMuzzle = new THREE.Vector3();
    if (this.currentGun) {
      this.currentGun.muzzleTip.getWorldPosition(worldMuzzle);
    } else {
      this.gunHolder.getWorldPosition(worldMuzzle);
    }
    return worldMuzzle;
  }

  public triggerHitFlash(): void {
    this.hitFlashTimer = 0.1;
  }

  public update(dt: number): void {
    if (!this.alive) return;

    const prevX = this.root.position.x;
    const prevZ = this.root.position.z;

    this.root.position.x = THREE.MathUtils.damp(this.root.position.x, this.targetPos.x, 18, dt);
    this.root.position.y = THREE.MathUtils.damp(this.root.position.y, this.targetPos.y, 18, dt);
    this.root.position.z = THREE.MathUtils.damp(this.root.position.z, this.targetPos.z, 18, dt);

    let diff = ((this.targetYaw - this.root.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    this.root.rotation.y += diff * Math.min(1, dt * 18);

    this.upperAimPivot.rotation.x = THREE.MathUtils.damp(
      this.upperAimPivot.rotation.x,
      THREE.MathUtils.clamp(this.targetPitch, -1.2, 1.2),
      18,
      dt
    );

    const moved =
      Math.hypot(this.root.position.x - prevX, this.root.position.z - prevZ) / Math.max(dt, 0.001);
    if (this.sliding) {
      this.bodyPivot.position.y = THREE.MathUtils.damp(this.bodyPivot.position.y, -0.52, 16, dt);
      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, 1.15, 16, dt);
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, 0.95, 16, dt);
    } else {
      this.bodyPivot.position.y = THREE.MathUtils.damp(this.bodyPivot.position.y, 0, 14, dt);
      if (moved > 0.6) {
        this.walkPhase += dt * Math.min(14, moved * 2.1);
        const swing = Math.sin(this.walkPhase) * 0.62;
        this.leftLegPivot.rotation.x = swing;
        this.rightLegPivot.rotation.x = -swing;
      } else {
        this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, 0, 14, dt);
        this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, 0, 14, dt);
      }
    }

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) {
        this.muzzleFlash.visible = false;
      }
    }

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      this.shirtMat.emissive.setHex(0xffffff);
      this.shirtMat.emissiveIntensity = 0.65;
    } else {
      this.shirtMat.emissive.setHex(0x000000);
      this.shirtMat.emissiveIntensity = 0;
    }
  }

  public dispose(): void {
    this.nameplateTex.dispose();
    this.faceTex.dispose();
    this.torsoTex.dispose();
    (this.nameplateSprite.material as THREE.SpriteMaterial).dispose();
    this.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const mesh = o as THREE.Mesh;
        mesh.geometry.dispose();
      }
    });
  }
}
