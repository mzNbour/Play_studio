import * as THREE from 'three';
import type { GunMaterialLibrary } from './materials';
import type { TacticalId } from './types';

export interface TacticalAssetKit {
  createViewModel: (id: TacticalId) => THREE.Group;
  createProjectileMesh: (id: TacticalId) => THREE.Group;
  dispose: () => void;
}

export function createTacticalAssetKit(mats: GunMaterialLibrary): TacticalAssetKit {
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  // Dedicated tactical grenade finishes (reused across all viewmodels & thrown instances)
  const fragBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b4832,
      roughness: 0.62,
      metalness: 0.35,
    })
  );
  const fragYellowBandMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.45,
      metalness: 0.25,
    })
  );
  const smokeBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.56,
      metalness: 0.42,
    })
  );
  const smokeBandMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      roughness: 0.42,
      metalness: 0.2,
    })
  );
  const flashBodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x272a30,
      roughness: 0.38,
      metalness: 0.72,
    })
  );
  const flashBlueBandMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      roughness: 0.38,
      metalness: 0.35,
    })
  );
  const spoonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a3129,
      roughness: 0.48,
      metalness: 0.65,
    })
  );
  const pinRingMat = mats.chromeSteel;
  const fuseHeadMat = mats.parkerizedSteel;
  const brassCollarMat = mats.brass;

  // Shared geometries
  const fragCoreGeo = trackGeo(new THREE.SphereGeometry(0.036, 14, 12));
  fragCoreGeo.scale(1, 1.18, 1);
  const fragBeltGeo = trackGeo(new THREE.CylinderGeometry(0.0375, 0.0375, 0.012, 16));
  const fragRibGeo = trackGeo(new THREE.TorusGeometry(0.0355, 0.0026, 6, 16));
  fragRibGeo.rotateX(Math.PI / 2);

  const fuseNeckGeo = trackGeo(new THREE.CylinderGeometry(0.0125, 0.014, 0.022, 12));
  const fuseHeadGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.015, 0.026));
  const spoonTopGeo = trackGeo(new THREE.BoxGeometry(0.014, 0.006, 0.034));
  const spoonArmGeo = trackGeo(new THREE.BoxGeometry(0.012, 0.056, 0.005));
  const pinRingGeo = trackGeo(new THREE.TorusGeometry(0.012, 0.0022, 8, 18));
  const pinStemGeo = trackGeo(new THREE.CylinderGeometry(0.002, 0.002, 0.028, 6));
  pinStemGeo.rotateZ(Math.PI / 2);

  // Smoke M18 geometries
  const smokeBodyGeo = trackGeo(new THREE.CylinderGeometry(0.031, 0.031, 0.118, 16));
  const smokeCapGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.031, 0.014, 16));
  const smokeBaseCapGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.031, 0.01, 16));
  const smokeStripeGeo = trackGeo(new THREE.CylinderGeometry(0.0316, 0.0316, 0.02, 16));
  const smokeVentGeo = trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.006, 8));

  // Flash M84 geometries
  const flashBodyGeo = trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.106, 6));
  const flashCapGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.015, 12));
  const flashBandGeo = trackGeo(new THREE.CylinderGeometry(0.0272, 0.0272, 0.014, 6));
  const flashPortGeo = trackGeo(new THREE.CylinderGeometry(0.0042, 0.0042, 0.006, 8));

  // Hand cuff / glove accent for first-person held look
  const glovePalmGeo = trackGeo(new THREE.BoxGeometry(0.052, 0.028, 0.068));
  const gloveFingerGeo = trackGeo(new THREE.BoxGeometry(0.011, 0.013, 0.044));
  const gloveThumbGeo = trackGeo(new THREE.BoxGeometry(0.014, 0.015, 0.038));

  const addFuseAssembly = (root: THREE.Group, topY: number, spoonZ: number): void => {
    const collar = new THREE.Mesh(fuseNeckGeo, brassCollarMat);
    collar.position.set(0, topY + 0.009, 0);
    root.add(collar);

    const striker = new THREE.Mesh(fuseHeadGeo, fuseHeadMat);
    striker.position.set(0, topY + 0.023, 0.003);
    root.add(striker);

    const spoonTop = new THREE.Mesh(spoonTopGeo, spoonMat);
    spoonTop.position.set(0, topY + 0.031, spoonZ * 0.48);
    root.add(spoonTop);

    const spoonArm = new THREE.Mesh(spoonArmGeo, spoonMat);
    spoonArm.position.set(0, topY + 0.004, spoonZ);
    spoonArm.rotation.x = 0.12;
    root.add(spoonArm);

    const pinStem = new THREE.Mesh(pinStemGeo, pinRingMat);
    pinStem.position.set(-0.003, topY + 0.022, 0.002);
    root.add(pinStem);

    const ring = new THREE.Mesh(pinRingGeo, pinRingMat);
    ring.position.set(-0.021, topY + 0.021, 0.002);
    ring.rotation.y = Math.PI / 4;
    root.add(ring);
  };

  const buildCanisterMesh = (id: TacticalId): THREE.Group => {
    const group = new THREE.Group();

    if (id === 'frag') {
      const body = new THREE.Mesh(fragCoreGeo, fragBodyMat);
      group.add(body);

      const belt = new THREE.Mesh(fragBeltGeo, fragYellowBandMat);
      belt.position.y = 0.014;
      group.add(belt);

      for (const yOff of [-0.02, 0.0, 0.024]) {
        const rib = new THREE.Mesh(fragRibGeo, fragBodyMat);
        rib.position.y = yOff;
        rib.scale.setScalar(yOff === 0 ? 1.0 : 0.88);
        group.add(rib);
      }

      addFuseAssembly(group, 0.04, 0.034);
    } else if (id === 'smoke') {
      const body = new THREE.Mesh(smokeBodyGeo, smokeBodyMat);
      group.add(body);

      const topShoulder = new THREE.Mesh(smokeCapGeo, smokeBodyMat);
      topShoulder.position.y = 0.065;
      group.add(topShoulder);

      const bottomCap = new THREE.Mesh(smokeBaseCapGeo, fuseHeadMat);
      bottomCap.position.y = -0.058;
      group.add(bottomCap);

      const stripe1 = new THREE.Mesh(smokeStripeGeo, smokeBandMat);
      stripe1.position.y = 0.026;
      group.add(stripe1);

      const stripe2 = new THREE.Mesh(smokeStripeGeo, mats.mattePolymer);
      stripe2.position.y = -0.025;
      stripe2.scale.set(1, 0.5, 1);
      group.add(stripe2);

      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2;
        const vent = new THREE.Mesh(smokeVentGeo, mats.mattePolymer);
        vent.position.set(Math.cos(ang) * 0.016, 0.072, Math.sin(ang) * 0.016);
        group.add(vent);
      }

      addFuseAssembly(group, 0.07, 0.032);
    } else {
      // M84 Hexagonal Stun Grenade
      const body = new THREE.Mesh(flashBodyGeo, flashBodyMat);
      group.add(body);

      const topCap = new THREE.Mesh(flashCapGeo, fuseHeadMat);
      topCap.position.y = 0.058;
      group.add(topCap);

      const botCap = new THREE.Mesh(flashCapGeo, fuseHeadMat);
      botCap.position.y = -0.058;
      group.add(botCap);

      const band = new THREE.Mesh(flashBandGeo, flashBlueBandMat);
      band.position.y = 0.028;
      group.add(band);

      for (let row = 0; row < 2; row++) {
        for (let i = 0; i < 6; i++) {
          const ang = (i * Math.PI) / 3;
          const port = new THREE.Mesh(flashPortGeo, mats.chromeSteel);
          port.position.set(
            Math.cos(ang) * 0.025,
            row === 0 ? 0.004 : -0.026,
            Math.sin(ang) * 0.025
          );
          port.rotation.z = Math.PI / 2;
          port.rotation.y = -ang;
          group.add(port);
        }
      }

      addFuseAssembly(group, 0.064, 0.028);
    }

    group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return group;
  };

  const createViewModel = (id: TacticalId): THREE.Group => {
    const root = new THREE.Group();
    const canister = buildCanisterMesh(id);
    canister.scale.setScalar(1.38);
    canister.rotation.set(0.18, -0.32, 0.14);
    root.add(canister);

    // Subtle gloved grip cradle behind canister
    const grip = new THREE.Group();
    grip.position.set(0.012, -0.038, 0.028);
    grip.rotation.set(0.28, -0.22, 0.16);

    const palm = new THREE.Mesh(glovePalmGeo, mats.mattePolymer);
    palm.position.set(0.01, -0.008, 0.018);
    grip.add(palm);

    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(gloveFingerGeo, mats.mattePolymer);
      f.position.set(-0.028, 0.004 + i * 0.015, -0.016);
      f.rotation.y = 0.65;
      grip.add(f);
    }

    const thumb = new THREE.Mesh(gloveThumbGeo, mats.mattePolymer);
    thumb.position.set(0.032, 0.022, -0.005);
    thumb.rotation.set(-0.25, -0.45, 0.3);
    grip.add(thumb);

    root.add(grip);
    return root;
  };

  const createProjectileMesh = (id: TacticalId): THREE.Group => {
    const g = buildCanisterMesh(id);
    g.scale.setScalar(1.5);
    return g;
  };

  const dispose = (): void => {
    for (const g of disposableGeos) g.dispose();
    for (const m of disposableMats) m.dispose();
  };

  return {
    createViewModel,
    createProjectileMesh,
    dispose,
  };
}
