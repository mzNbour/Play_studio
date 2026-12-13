import * as THREE from 'three';
import type { GunMaterialLibrary } from './materials';
import type { GripId, MuzzleId, OpticId, StockId, WeaponId } from './types';
import { OPTICS } from './weaponsData';

function makeCylinderZ(rTop: number, rBot: number, len: number, segs = 20): THREE.CylinderGeometry {
  const g = new THREE.CylinderGeometry(rTop, rBot, len, segs);
  g.rotateX(Math.PI / 2);
  return g;
}

function extrudeProfile(
  pts: Array<[number, number]>,
  widthX: number,
  bevel = 0.0015
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();

  const innerDepth = Math.max(0.001, widthX - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    steps: 1,
    depth: innerDepth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -innerDepth / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function finalizePartShadows(root: THREE.Object3D): void {
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      const m = o as THREE.Mesh;
      if (!m.userData.noShadow) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    }
  });
}

function makeLensMaterial(tint = 0x38bdf8, opacity = 0.2): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: tint,
    metalness: 0.12,
    roughness: 0.04,
    transparent: true,
    opacity,
    clearcoat: 1.0,
    depthWrite: false,
  });
}

function makeReticleMaterial(colorHex: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  });
}

// ============================================================================
// OPTICS (Red Dot / ACOG 4x / Sniper 8x)
// Optical center sits strictly at local Y = OPTICS[id].sightOffsetY above rail!
// ============================================================================
export function buildOpticAttachment(
  opticId: OpticId,
  mats: GunMaterialLibrary,
  isPistol = false
): THREE.Group | null {
  if (opticId === 'none') return null;

  const group = new THREE.Group();
  const centerY = OPTICS[opticId].sightOffsetY;

  if (opticId === 'reddot') {
    const lensMat = makeLensMaterial(0x38bdf8, 0.22);
    const rubyLensMat = makeLensMaterial(0xf43f5e, 0.16);
    const reticleMat = makeReticleMaterial(0xff2a2a);

    if (isPistol) {
      // High-Detail Forged Aluminum RMR Micro Reflex Sight for Glock 17
      const gasket = new THREE.Mesh(new THREE.BoxGeometry(0.0265, 0.0014, 0.0475), mats.darkRubber);
      gasket.position.set(0, 0.0007, 0);
      group.add(gasket);

      const base = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.0052, 0.046), mats.anodizedReceiver);
      base.position.set(0, 0.004, 0);
      group.add(base);

      // Stepped rear emitter deck with chamfered shoulder
      const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(0.0245, 0.0045, 0.017), mats.anodizedReceiver);
      rearDeck.position.set(0, 0.0085, 0.0135);
      group.add(rearDeck);

      // Recessed Torx mounting bolts with dark socket bores
      for (const bx of [-0.007, 0.007]) {
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.0021, 0.0021, 0.0056, 12), mats.chromeSteel);
        bolt.position.set(bx, 0.0048, 0.01);
        group.add(bolt);
        const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.0009, 0.0009, 0.0058, 6), mats.barrelBore);
        socket.position.set(bx, 0.0049, 0.01);
        group.add(socket);
      }

      // Contoured Forged Owl-Ear Arch Hood (extruded profile along X)
      const hoodPts: Array<[number, number]> = [
        [-0.018, 0.006],
        [0.006, 0.006],
        [0.008, 0.018],
        [0.002, 0.0245],
        [-0.014, 0.0245],
        [-0.02, 0.016],
      ];
      const hoodLeft = new THREE.Mesh(extrudeProfile(hoodPts, 0.0032, 0.0007), mats.anodizedReceiver);
      hoodLeft.position.set(-0.0114, 0, 0);
      const hoodRight = new THREE.Mesh(extrudeProfile(hoodPts, 0.0032, 0.0007), mats.anodizedReceiver);
      hoodRight.position.set(0.0114, 0, 0);
      group.add(hoodLeft, hoodRight);

      // Top chamfered arch bridge with slight owl-ear dip at center
      for (const tx of [-0.0075, 0.0075]) {
        const ear = new THREE.Mesh(new THREE.BoxGeometry(0.0095, 0.003, 0.021), mats.anodizedReceiver);
        ear.position.set(tx, 0.0235, -0.006);
        ear.rotation.z = tx < 0 ? 0.12 : -0.12;
        group.add(ear);
      }
      const hoodBridge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.0026, 0.02), mats.anodizedReceiver);
      hoodBridge.position.set(0, 0.0228, -0.006);
      group.add(hoodBridge);

      // Inner dark anti-glare window bezel
      const innerRim = new THREE.Mesh(new THREE.BoxGeometry(0.0205, 0.002, 0.018), mats.mattePolymer);
      innerRim.position.set(0, 0.0072, -0.007);
      group.add(innerRim);

      // Recessed LED emitter pocket & glowing micro diode facing tilted lens
      const emitterPocket = new THREE.Mesh(new THREE.BoxGeometry(0.0075, 0.0035, 0.008), mats.mattePolymer);
      emitterPocket.position.set(0, 0.0112, 0.014);
      group.add(emitterPocket);

      const emitterGlow = new THREE.Mesh(new THREE.CircleGeometry(0.001, 10), reticleMat);
      emitterGlow.position.set(0, 0.0115, 0.0098);
      emitterGlow.userData.noShadow = true;
      group.add(emitterGlow);

      // Brass/Knurled Windage (right) & Elevation (top deck) click adjustment screws
      const windCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.003, 12), mats.knurledSteel);
      windCollar.rotation.z = Math.PI / 2;
      windCollar.position.set(0.0126, 0.009, 0.006);
      const windScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.0019, 0.0019, 0.0038, 12), mats.brass);
      windScrew.rotation.z = Math.PI / 2;
      windScrew.position.set(0.0128, 0.009, 0.006);
      group.add(windCollar, windScrew);

      const elevCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0026, 0.002, 12), mats.knurledSteel);
      elevCollar.position.set(0.006, 0.0112, 0.017);
      const elevScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.0026, 12), mats.brass);
      elevScrew.position.set(0.006, 0.0114, 0.017);
      group.add(elevCollar, elevScrew);

      // Side +/- rubber brightness buttons
      for (const sx of [-0.0132, 0.0132]) {
        const sideBtn = new THREE.Mesh(new THREE.BoxGeometry(0.0016, 0.0048, 0.0075), mats.darkRubber);
        sideBtn.position.set(sx, 0.0115, -0.004);
        group.add(sideBtn);
      }

      // Tilted ruby-coated objective lens + crisp 3.25 MOA dot
      const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.019, 0.0145), rubyLensMat);
      lens.position.set(0, 0.0145, -0.008);
      lens.rotation.x = 0.14;
      lens.userData.noShadow = true;
      group.add(lens);

      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.00085, 14), reticleMat);
      dot.position.set(0, 0.015, -0.007);
      dot.userData.noShadow = true;
      group.add(dot);
    } else {
      // High-Detail Holographic / Reflex Sight (EXPS3-inspired) with cantilevered QD base,
      // inner optical frame, sculpted roll-cage arch hood, knurled dials & segmented reticle
      const basePts: Array<[number, number]> = [
        [-0.042, 0.0],
        [0.038, 0.0],
        [0.038, 0.011],
        [0.031, 0.0135],
        [-0.034, 0.0135],
        [-0.042, 0.009],
      ];
      const baseClamp = new THREE.Mesh(extrudeProfile(basePts, 0.031, 0.0012), mats.anodizedReceiver);
      group.add(baseClamp);

      // Milled side lightening recesses & Picatinny recoil cross-lugs
      for (const rx of [-0.0156, 0.0156]) {
        const recess = new THREE.Mesh(new THREE.BoxGeometry(0.0014, 0.005, 0.044), mats.mattePolymer);
        recess.position.set(rx, 0.0068, -0.002);
        group.add(recess);
      }
      for (const lz of [-0.022, 0.018]) {
        const lug = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.004, 0.005), mats.parkerizedSteel);
        lug.position.set(0, -0.001, lz);
        group.add(lug);
      }

      // Left-side Articulated QD Throw-Lever Clamp Assembly
      const qdMountPlate = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.01, 0.026), mats.parkerizedSteel);
      qdMountPlate.position.set(-0.0165, 0.0065, -0.006);
      group.add(qdMountPlate);

      const qdLever = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.0075, 0.034), mats.parkerizedSteel);
      qdLever.position.set(-0.0195, 0.0065, 0.006);
      qdLever.rotation.y = 0.09;
      group.add(qdLever);

      const qdLockTab = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.0095, 0.007), mats.knurledSteel);
      qdLockTab.position.set(-0.0188, 0.0065, 0.02);
      group.add(qdLockTab);

      const qdPivotPin = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.009, 12), mats.chromeSteel);
      qdPivotPin.rotation.z = Math.PI / 2;
      qdPivotPin.position.set(-0.017, 0.0065, -0.012);
      group.add(qdPivotPin);

      const rightTensionNut = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0052, 0.005, 6), mats.knurledSteel);
      rightTensionNut.rotation.z = Math.PI / 2;
      rightTensionNut.position.set(0.017, 0.0065, -0.012);
      group.add(rightTensionNut);

      // Transverse CR123 Battery Cowl + Top Contour + Knurled Cap + Lanyard (sits cleanly below optical window)
      const battPts: Array<[number, number]> = [
        [-0.039, 0.011],
        [-0.008, 0.011],
        [-0.008, 0.0205],
        [-0.024, 0.021],
        [-0.039, 0.017],
      ];
      const battBody = new THREE.Mesh(extrudeProfile(battPts, 0.035, 0.0016), mats.mattePolymer);
      group.add(battBody);

      const battCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.0078, 0.0078, 0.038, 16), mats.mattePolymer);
      battCyl.rotation.z = Math.PI / 2;
      battCyl.position.set(0.001, 0.0165, -0.024);
      group.add(battCyl);

      const battCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0072, 0.0072, 0.0065, 16), mats.knurledSteel);
      battCap.rotation.z = Math.PI / 2;
      battCap.position.set(0.021, 0.0165, -0.024);
      group.add(battCap);

      const battSlot = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.0095, 0.002), mats.barrelBore);
      battSlot.position.set(0.0242, 0.0165, -0.024);
      group.add(battSlot);

      // Rubber retention lanyard connecting battery cap to housing
      const lanyard = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.002, 0.016), mats.darkRubber);
      lanyard.position.set(0.02, 0.01, -0.016);
      lanyard.rotation.x = 0.4;
      group.add(lanyard);

      // Inner Optical Housing Frame (sits inside the protective outer roll-cage hood)
      const innerLeft = new THREE.Mesh(new THREE.BoxGeometry(0.0032, 0.033, 0.036), mats.mattePolymer);
      innerLeft.position.set(-0.0135, centerY - 0.001, 0.009);
      const innerRight = new THREE.Mesh(new THREE.BoxGeometry(0.0032, 0.033, 0.036), mats.mattePolymer);
      innerRight.position.set(0.0135, centerY - 0.001, 0.009);
      const innerTop = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.0035, 0.036), mats.mattePolymer);
      innerTop.position.set(0, centerY + 0.015, 0.009);
      const innerFloor = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.0035, 0.036), mats.mattePolymer);
      innerFloor.position.set(0, centerY - 0.017, 0.009);
      group.add(innerLeft, innerRight, innerTop, innerFloor);

      // Sculpted Outer Aluminum Protective Arch Hood with beveled edges & air-gap standoff
      const outerHoodPts: Array<[number, number]> = [
        [-0.016, 0.01],
        [0.033, 0.01],
        [0.031, 0.048],
        [0.024, 0.0535],
        [-0.008, 0.0535],
        [-0.017, 0.045],
      ];
      const hoodWallL = new THREE.Mesh(extrudeProfile(outerHoodPts, 0.0038, 0.001), mats.anodizedReceiver);
      hoodWallL.position.set(-0.0178, 0, 0);
      const hoodWallR = new THREE.Mesh(extrudeProfile(outerHoodPts, 0.0038, 0.001), mats.anodizedReceiver);
      hoodWallR.position.set(0.0178, 0, 0);
      group.add(hoodWallL, hoodWallR);

      const hoodRoof = new THREE.Mesh(new THREE.BoxGeometry(0.0394, 0.0044, 0.046), mats.anodizedReceiver);
      hoodRoof.position.set(0, centerY + 0.0195, 0.009);
      group.add(hoodRoof);

      const hoodFrontBrow = new THREE.Mesh(new THREE.BoxGeometry(0.0392, 0.0042, 0.011), mats.anodizedReceiver);
      hoodFrontBrow.position.set(0, centerY + 0.0165, -0.014);
      hoodFrontBrow.rotation.x = 0.52;
      group.add(hoodFrontBrow);

      // Dual Torx Retention Screws securing outer hood to mount base
      for (const sx of [-0.0196, 0.0196]) {
        for (const sz of [-0.005, 0.022]) {
          const screwHead = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0024, 0.0024, 0.002, 10),
            mats.chromeSteel
          );
          screwHead.rotation.z = Math.PI / 2;
          screwHead.position.set(sx, 0.0155, sz);
          group.add(screwHead);
        }
      }

      // Side Windage & Elevation Turret Dials (Right side +X)
      for (const tz of [0.002, 0.018]) {
        const dialRing = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0042, 0.0042, 0.003, 14),
          mats.knurledSteel
        );
        dialRing.rotation.z = Math.PI / 2;
        dialRing.position.set(0.0198, centerY - 0.003, tz);
        const dialSlot = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0026, 0.0034, 12), mats.brass);
        dialSlot.rotation.z = Math.PI / 2;
        dialSlot.position.set(0.0202, centerY - 0.003, tz);
        group.add(dialRing, dialSlot);
      }

      // Angled Rear Tactile Control Pad (+ / - / NV buttons)
      const btnPad = new THREE.Mesh(new THREE.BoxGeometry(0.027, 0.008, 0.005), mats.mattePolymer);
      btnPad.position.set(0, 0.0125, 0.0355);
      btnPad.rotation.x = -0.36;
      group.add(btnPad);

      for (const bx of [-0.0075, 0, 0.0075]) {
        const btn = new THREE.Mesh(new THREE.BoxGeometry(0.0052, 0.0045, 0.0028), mats.darkRubber);
        btn.position.set(bx, 0.013, 0.0378);
        btn.rotation.x = -0.36;
        group.add(btn);
      }

      // Micro Emitter Diode Aperture inside bottom floor of window
      const diodeHousing = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.0022, 0.005), mats.barrelBore);
      diodeHousing.position.set(0, centerY - 0.015, 0.014);
      group.add(diodeHousing);

      // Multi-coated slightly tilted glass lens + 65 MOA Segmented Ring & Cardinal Ticks + 1 MOA Dot
      const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.025, 0.028), lensMat);
      lens.position.set(0, centerY, 0.004);
      lens.rotation.x = 0.1;
      lens.userData.noShadow = true;
      group.add(lens);

      const retRing = new THREE.Mesh(new THREE.RingGeometry(0.0054, 0.0062, 28), reticleMat);
      retRing.position.set(0, centerY, 0.007);
      retRing.userData.noShadow = true;
      group.add(retRing);

      // 4 cardinal hash ticks on outer ring
      const tickOffsets: Array<[number, number, number, number]> = [
        [0, 0.0068, 0.0007, 0.0024],
        [0, -0.0068, 0.0007, 0.0024],
        [0.0068, 0, 0.0024, 0.0007],
        [-0.0068, 0, 0.0024, 0.0007],
      ];
      for (const [tx, ty, tw, th] of tickOffsets) {
        const tick = new THREE.Mesh(new THREE.PlaneGeometry(tw, th), reticleMat);
        tick.position.set(tx, centerY + ty, 0.0071);
        tick.userData.noShadow = true;
        group.add(tick);
      }

      const retDot = new THREE.Mesh(new THREE.CircleGeometry(0.0009, 12), reticleMat);
      retDot.position.set(0, centerY, 0.0072);
      retDot.userData.noShadow = true;
      group.add(retDot);
    }
  } else if (opticId === 'acog') {
    const lensMat = makeLensMaterial(0x2dd4bf, 0.16);
    const reticleMat = makeReticleMaterial(0xff3b30);

    // Picatinny Mount Base + Twin Knurled Thumbscrews & Cross-lugs
    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.015, 0.096), mats.anodizedReceiver);
    mount.position.set(0, 0.0075, 0.005);
    group.add(mount);

    for (const sz of [-0.022, 0.026]) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.0058, 0.0058, 0.01, 14), mats.knurledSteel);
      knob.rotation.z = Math.PI / 2;
      knob.position.set(-0.016, 0.0075, sz);
      group.add(knob);
    }

    // Hollow Optical Tube Housing (open-ended cylinder sleeve so center sightline is 100% clear)
    const tubeWallMat = mats.anodizedReceiver.clone();
    tubeWallMat.side = THREE.DoubleSide;

    const mainTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0165, 0.0165, 0.112, 24, 1, true),
      tubeWallMat
    );
    mainTube.rotation.x = Math.PI / 2;
    mainTube.position.set(0, centerY, 0);
    group.add(mainTube);

    // Objective Bell + Anti-reflective collar ring
    const objBell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0215, 0.0165, 0.044, 24, 1, true),
      tubeWallMat
    );
    objBell.rotation.x = Math.PI / 2;
    objBell.position.set(0, centerY, -0.074);
    group.add(objBell);

    const objRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0224, 0.0224, 0.01, 24, 1, true),
      mats.knurledSteel
    );
    objRing.rotation.x = Math.PI / 2;
    objRing.position.set(0, centerY, -0.093);
    group.add(objRing);

    // Ocular Bell + Rubber eye-cup rim
    const ocBell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0165, 0.02, 0.038, 24, 1, true),
      tubeWallMat
    );
    ocBell.rotation.x = Math.PI / 2;
    ocBell.position.set(0, centerY, 0.07);
    group.add(ocBell);

    const eyeCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0208, 0.0208, 0.012, 24, 1, true),
      mats.darkRubber
    );
    eyeCup.rotation.x = Math.PI / 2;
    eyeCup.position.set(0, centerY, 0.088);
    group.add(eyeCup);

    // Iconic Glowing Red Fiber-Optic Collector + Guard Fins
    const fiberBase = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.006, 0.06), mats.mattePolymer);
    fiberBase.position.set(0, centerY + 0.0185, -0.024);
    group.add(fiberBase);

    for (const fx of [-0.0052, 0.0052]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.0018, 0.007, 0.056), mats.anodizedReceiver);
      fin.position.set(fx, centerY + 0.021, -0.024);
      group.add(fin);
    }

    const fiberGlow = new THREE.Mesh(
      makeCylinderZ(0.0026, 0.0026, 0.054, 10),
      new THREE.MeshStandardMaterial({
        color: 0xff3b30,
        emissive: 0xef4444,
        emissiveIntensity: 1.9,
        roughness: 0.2,
      })
    );
    fiberGlow.position.set(0, centerY + 0.0215, -0.024);
    group.add(fiberGlow);

    // Knurled Elevation & Windage Turret Caps + Lanyards
    const elevTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.0068, 0.011, 14), mats.knurledSteel);
    elevTurret.position.set(0, centerY + 0.0195, 0.024);
    group.add(elevTurret);

    const windTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.0068, 0.011, 14), mats.knurledSteel);
    windTurret.rotation.z = Math.PI / 2;
    windTurret.position.set(0.0195, centerY, 0.018);
    group.add(windTurret);

    // Backup Iron Peep & Post on Top of ACOG
    const buisPost = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.005, 0.004), mats.parkerizedSteel);
    buisPost.position.set(0, centerY + 0.024, -0.072);
    group.add(buisPost);

    // Optical Lenses + Illuminated Chevron & BDC Crosshair inside tube
    const frontLens = new THREE.Mesh(new THREE.CircleGeometry(0.019, 20), lensMat);
    frontLens.position.set(0, centerY, -0.088);
    frontLens.userData.noShadow = true;
    group.add(frontLens);

    const rearLens = new THREE.Mesh(new THREE.CircleGeometry(0.0175, 20), lensMat);
    rearLens.position.set(0, centerY, 0.084);
    rearLens.userData.noShadow = true;
    group.add(rearLens);

    const chevL = new THREE.Mesh(new THREE.BoxGeometry(0.0007, 0.0032, 0.0004), reticleMat);
    chevL.position.set(-0.001, centerY - 0.0008, 0);
    chevL.rotation.z = -0.68;
    const chevR = new THREE.Mesh(new THREE.BoxGeometry(0.0007, 0.0032, 0.0004), reticleMat);
    chevR.position.set(0.001, centerY - 0.0008, 0);
    chevR.rotation.z = 0.68;
    const stadiaV = new THREE.Mesh(new THREE.BoxGeometry(0.0005, 0.012, 0.0004), reticleMat);
    stadiaV.position.set(0, centerY - 0.007, 0);
    const stadiaH = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.0004, 0.0004), reticleMat);
    stadiaH.position.set(0, centerY, 0);
    chevL.userData.noShadow = true;
    chevR.userData.noShadow = true;
    stadiaV.userData.noShadow = true;
    stadiaH.userData.noShadow = true;
    group.add(chevL, chevR, stadiaV, stadiaH);
  } else if (opticId === 'sniper') {
    const lensMat = makeLensMaterial(0x60a5fa, 0.14);
    const crossMat = makeReticleMaterial(0x111111);
    const dotMat = makeReticleMaterial(0xef4444);

    // Cantilever Dual-Ring Scope Mount with Clamp Bolts
    const railBase = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.012, 0.138), mats.anodizedReceiver);
    railBase.position.set(0, 0.006, 0);
    group.add(railBase);

    for (const rz of [-0.046, 0.046]) {
      const riser = new THREE.Mesh(new THREE.BoxGeometry(0.021, 0.02, 0.02), mats.anodizedReceiver);
      riser.position.set(0, 0.018, rz);
      group.add(riser);

      const clampBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.028, 10), mats.knurledSteel);
      clampBolt.rotation.z = Math.PI / 2;
      clampBolt.position.set(0, 0.007, rz);
      group.add(clampBolt);

      const hollowRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0182, 0.0182, 0.02, 22, 1, true),
        mats.parkerizedSteel
      );
      hollowRing.rotation.x = Math.PI / 2;
      hollowRing.position.set(0, centerY, rz);
      group.add(hollowRing);

      // Ring cap flange ears
      for (const sx of [-0.018, 0.018]) {
        const ear = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.007, 0.018), mats.parkerizedSteel);
        ear.position.set(sx, centerY, rz);
        group.add(ear);
      }
    }

    // Hollow Long Scope Tube + Objective Sunshade + Ocular Bell
    const scopeMat = mats.bluedSteel.clone();
    scopeMat.side = THREE.DoubleSide;

    const mainTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0155, 0.0155, 0.195, 24, 1, true),
      scopeMat
    );
    mainTube.rotation.x = Math.PI / 2;
    mainTube.position.set(0, centerY, 0);
    group.add(mainTube);

    const objBell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0245, 0.0155, 0.056, 24, 1, true),
      scopeMat
    );
    objBell.rotation.x = Math.PI / 2;
    objBell.position.set(0, centerY, -0.12);
    group.add(objBell);

    const sunshade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.042, 24, 1, true),
      scopeMat
    );
    sunshade.rotation.x = Math.PI / 2;
    sunshade.position.set(0, centerY, -0.168);
    group.add(sunshade);

    const ocBell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0155, 0.021, 0.048, 24, 1, true),
      scopeMat
    );
    ocBell.rotation.x = Math.PI / 2;
    ocBell.position.set(0, centerY, 0.114);
    group.add(ocBell);

    // Magnification Throw-Lever Ring at rear bell
    const throwRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0205, 0.0205, 0.012, 20, 1, true),
      mats.knurledSteel
    );
    throwRing.rotation.x = Math.PI / 2;
    throwRing.position.set(0, centerY, 0.088);
    group.add(throwRing);

    const throwLever = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.014, 0.005), mats.parkerizedSteel);
    throwLever.position.set(-0.018, centerY + 0.015, 0.088);
    throwLever.rotation.z = 0.55;
    group.add(throwLever);

    // Knurled Tactical Turrets (Elevation + Windage + Side Parallax)
    const elev = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.015, 16), mats.knurledSteel);
    elev.position.set(0, centerY + 0.022, 0);
    group.add(elev);

    const wind = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.015, 16), mats.knurledSteel);
    wind.rotation.z = Math.PI / 2;
    wind.position.set(0.022, centerY, 0);
    group.add(wind);

    const parallax = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.013, 16), mats.knurledSteel);
    parallax.rotation.z = Math.PI / 2;
    parallax.position.set(-0.021, centerY, 0);
    group.add(parallax);

    // Lenses
    const objLens = new THREE.Mesh(new THREE.CircleGeometry(0.0225, 24), lensMat);
    objLens.position.set(0, centerY, -0.148);
    objLens.userData.noShadow = true;
    group.add(objLens);

    const ocLens = new THREE.Mesh(new THREE.CircleGeometry(0.019, 24), lensMat);
    ocLens.position.set(0, centerY, 0.135);
    ocLens.userData.noShadow = true;
    group.add(ocLens);

    // Fine Mil-Dot Crosshair + Illuminated Center Dot
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.00035, 0.0003), crossMat);
    crossH.position.set(0, centerY, -0.02);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.00035, 0.028, 0.0003), crossMat);
    crossV.position.set(0, centerY, -0.02);
    const cDot = new THREE.Mesh(new THREE.CircleGeometry(0.00065, 10), dotMat);
    cDot.position.set(0, centerY, -0.0195);

    crossH.userData.noShadow = true;
    crossV.userData.noShadow = true;
    cDot.userData.noShadow = true;
    group.add(crossH, crossV, cDot);

    for (const d of [-0.008, -0.004, 0.004, 0.008]) {
      const mH = new THREE.Mesh(new THREE.BoxGeometry(0.0006, 0.0014, 0.0003), crossMat);
      mH.position.set(d, centerY, -0.02);
      mH.userData.noShadow = true;
      const mV = new THREE.Mesh(new THREE.BoxGeometry(0.0014, 0.0006, 0.0003), crossMat);
      mV.position.set(0, centerY + d, -0.02);
      mV.userData.noShadow = true;
      group.add(mH, mV);
    }
  }

  finalizePartShadows(group);
  return group;
}

// ============================================================================
// FOREGRIPS / UNDER-BARREL STABILIZERS
// ============================================================================
export function buildGripAttachment(
  gripId: GripId,
  mats: GunMaterialLibrary,
  isPistol = false
): THREE.Group | null {
  if (gripId === 'none') return null;

  const group = new THREE.Group();

  if (isPistol) {
    const railClamp = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.012, 0.052), mats.anodizedReceiver);
    railClamp.position.set(0, -0.006, 0);
    group.add(railClamp);

    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.029, 10), mats.chromeSteel);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(0, -0.006, -0.005);
    group.add(bolt);

    if (gripId === 'vertical') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.025, 0.058), mats.mattePolymer);
      body.position.set(0, -0.021, -0.004);
      group.add(body);
      const emitter = new THREE.Mesh(makeCylinderZ(0.007, 0.007, 0.016, 14), mats.knurledSteel);
      emitter.position.set(0, -0.021, -0.038);
      group.add(emitter);
      const redLens = new THREE.Mesh(
        new THREE.CircleGeometry(0.004, 12),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      redLens.rotation.y = Math.PI;
      redLens.position.set(0, -0.021, -0.0465);
      group.add(redLens);
      // Side paddles
      for (const sx of [-0.013, 0.013]) {
        const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.009, 0.016), mats.parkerizedSteel);
        paddle.position.set(sx, -0.021, 0.024);
        group.add(paddle);
      }
    } else {
      const wedge = new THREE.Mesh(
        extrudeProfile(
          [
            [-0.034, 0],
            [0.024, 0],
            [0.02, -0.023],
            [-0.02, -0.017],
          ],
          0.024,
          0.002
        ),
        mats.stippledPolymer
      );
      group.add(wedge);
    }
    finalizePartShadows(group);
    return group;
  }

  if (gripId === 'vertical') {
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.027, 0.013, 0.036), mats.anodizedReceiver);
    clamp.position.set(0, -0.0065, 0);
    group.add(clamp);

    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.033, 12), mats.knurledSteel);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(0, -0.0065, 0);
    group.add(bolt);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.0145, 0.01, 16), mats.anodizedReceiver);
    collar.position.set(0, -0.016, 0);
    group.add(collar);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0138, 0.0148, 0.086, 18), mats.knurledSteel);
    shaft.position.set(0, -0.06, 0);
    group.add(shaft);

    for (let i = 0; i < 5; i++) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.0158, 0.0158, 0.0045, 18), mats.darkRubber);
      ring.position.set(0, -0.03 - i * 0.013, 0);
      group.add(ring);
    }

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0152, 0.013, 0.009, 18), mats.parkerizedSteel);
    cap.position.set(0, -0.106, 0);
    group.add(cap);
  } else if (gripId === 'angled') {
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.011, 0.11), mats.mattePolymer);
    clamp.position.set(0, -0.0055, 0);
    group.add(clamp);

    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.0036, 0.0036, 0.03, 10), mats.chromeSteel);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(0, -0.0055, -0.032);
    group.add(bolt);

    const afgPts: Array<[number, number]> = [
      [-0.056, -0.008],
      [0.056, -0.008],
      [0.05, -0.023],
      [0.014, -0.033],
      [-0.036, -0.047],
      [-0.056, -0.034],
    ];
    const body = new THREE.Mesh(extrudeProfile(afgPts, 0.027, 0.0025), mats.stippledPolymer);
    group.add(body);

    for (let i = 0; i < 5; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.029, 0.004, 0.006), mats.darkRubber);
      rib.position.set(0, -0.037 + i * 0.0036, -0.028 + i * 0.015);
      rib.rotation.x = 0.28;
      group.add(rib);
    }
  }

  finalizePartShadows(group);
  return group;
}

// ============================================================================
// EXTENDED & DRUM MAGAZINES (with cartridge witness windows & drum ribs)
// ============================================================================
export function buildAltMagazines(
  weaponId: WeaponId,
  mats: GunMaterialLibrary
): { extended: THREE.Group; drum: THREE.Group } {
  const extended = new THREE.Group();
  const drum = new THREE.Group();

  if (weaponId === 'm4') {
    const extPts: Array<[number, number]> = [
      [-0.079, -0.035],
      [-0.025, -0.035],
      [-0.034, -0.125],
      [-0.058, -0.236],
      [-0.108, -0.222],
      [-0.088, -0.118],
    ];
    extended.add(new THREE.Mesh(extrudeProfile(extPts, 0.022, 0.002), mats.parkerizedSteel));
    // Witness window showing brass 5.56 rounds on side
    const winSlot = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.068, 0.014), mats.barrelBore);
    winSlot.position.set(0, -0.155, -0.064);
    winSlot.rotation.x = 0.22;
    extended.add(winSlot);
    for (let i = 0; i < 4; i++) {
      const rnd = new THREE.Mesh(makeCylinderZ(0.004, 0.004, 0.012, 8), mats.brass);
      rnd.position.set(0.01, -0.132 - i * 0.014, -0.058 - i * 0.004);
      extended.add(rnd);
    }
    const pullLoop = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0032, 8, 16), mats.darkRubber);
    pullLoop.rotation.y = Math.PI / 2;
    pullLoop.position.set(0, -0.236, -0.084);
    extended.add(pullLoop);

    // 60-rd Twin-Drum with radial ribs & winding hub bolts
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.023, 0.095, 0.052), mats.parkerizedSteel);
    tower.position.set(0, -0.082, -0.052);
    drum.add(tower);
    for (const dx of [-0.039, 0.039]) {
      const pod = new THREE.Mesh(makeCylinderZ(0.045, 0.045, 0.055, 24), mats.mattePolymer);
      pod.position.set(dx, -0.146, -0.052);
      drum.add(pod);
      const cap = new THREE.Mesh(makeCylinderZ(0.017, 0.017, 0.062, 14), mats.knurledSteel);
      cap.position.set(dx, -0.146, -0.052);
      drum.add(cap);
      // Exposed brass cartridge inside clear rear window
      const brassPeek = new THREE.Mesh(makeCylinderZ(0.006, 0.006, 0.006, 10), mats.brass);
      brassPeek.position.set(dx, -0.125, -0.023);
      drum.add(brassPeek);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.036, 0.05), mats.mattePolymer);
    bridge.position.set(0, -0.146, -0.052);
    drum.add(bridge);
  } else if (weaponId === 'ak74') {
    const rpkPts: Array<[number, number]> = [
      [0.0, 0.0],
      [0.063, 0.0],
      [0.052, -0.11],
      [0.014, -0.238],
      [-0.046, -0.214],
      [-0.012, -0.105],
    ];
    extended.add(new THREE.Mesh(extrudeProfile(rpkPts, 0.024, 0.0025), mats.bakelite));
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.006, 0.064), mats.parkerizedSteel);
    base.position.set(0, -0.226, -0.016);
    base.rotation.x = 0.35;
    extended.add(base);

    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.095, 0.058), mats.bluedSteel);
    neck.position.set(0, -0.048, 0.028);
    drum.add(neck);
    const drumBody = new THREE.Mesh(makeCylinderZ(0.073, 0.073, 0.046, 28), mats.bluedSteel);
    drumBody.position.set(0, -0.145, 0.022);
    drum.add(drumBody);
    const drumHub = new THREE.Mesh(makeCylinderZ(0.024, 0.024, 0.054, 16), mats.knurledSteel);
    drumHub.position.set(0, -0.145, 0.022);
    drum.add(drumHub);
    for (let r = 0; r < 6; r++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.132, 0.05), mats.parkerizedSteel);
      rib.position.set(0, -0.145, 0.022);
      rib.rotation.z = (r * Math.PI) / 6;
      drum.add(rib);
    }
  } else if (weaponId === 'm11a1') {
    const stick = new THREE.Mesh(new THREE.BoxGeometry(0.021, 0.235, 0.031), mats.bluedSteel);
    stick.position.set(0, -0.182, 0.038);
    stick.rotation.x = 0.08;
    extended.add(stick);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.007, 0.036), mats.mattePolymer);
    foot.position.set(0, -0.298, 0.048);
    foot.rotation.x = 0.08;
    extended.add(foot);

    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.021, 0.1, 0.031), mats.bluedSteel);
    neck.position.set(0, -0.118, 0.033);
    neck.rotation.x = 0.08;
    drum.add(neck);
    const body = new THREE.Mesh(makeCylinderZ(0.059, 0.059, 0.044, 24), mats.parkerizedSteel);
    body.position.set(0, -0.195, 0.039);
    drum.add(body);
    const key = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.008, 0.05), mats.knurledSteel);
    key.position.set(0, -0.195, 0.039);
    drum.add(key);
  } else if (weaponId === 'kar98k') {
    const clipStrip = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.006, 0.072), mats.chromeSteel);
    clipStrip.position.set(0, 0.062, -0.002);
    extended.add(clipStrip);
    for (let i = 0; i < 5; i++) {
      const r = new THREE.Mesh(makeCylinderZ(0.0046, 0.005, 0.044, 10), mats.brass);
      r.position.set(-0.008 + i * 0.004, 0.042, -0.002);
      extended.add(r);
    }
    drum.copy(extended);
  } else if (weaponId === 'glock17') {
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.148, 0.028), mats.mattePolymer);
    magBody.position.set(0, -0.078, 0.087);
    magBody.rotation.x = -0.34;
    extended.add(magBody);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.024, 0.037), mats.anodizedReceiver);
    pad.position.set(0, -0.148, 0.112);
    pad.rotation.x = -0.34;
    extended.add(pad);

    const longBody = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.214, 0.028), mats.mattePolymer);
    longBody.position.set(0, -0.108, 0.097);
    longBody.rotation.x = -0.34;
    drum.add(longBody);
    const longFoot = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.009, 0.037), mats.mattePolymer);
    longFoot.position.set(0, -0.209, 0.132);
    longFoot.rotation.x = -0.34;
    drum.add(longFoot);
  } else if (weaponId === 'm870') {
    const redShellMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.45,
      metalness: 0.08,
    });
    // Extended: Side-saddle 6-shell polymer carrier + extended mag tube sleeve
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.04, 0.155), mats.mattePolymer);
    plate.position.set(-0.021, 0.02, 0.045);
    extended.add(plate);
    for (let i = 0; i < 6; i++) {
      const hull = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0082, 0.0082, 0.044, 12),
        redShellMat
      );
      hull.position.set(-0.027, 0.022, -0.015 + i * 0.024);
      extended.add(hull);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.0086, 0.0086, 0.012, 12), mats.brass);
      rim.position.set(-0.027, 0.044, -0.015 + i * 0.024);
      extended.add(rim);
    }
    const extTube = new THREE.Mesh(makeCylinderZ(0.0112, 0.0112, 0.16, 16), mats.bluedSteel);
    extTube.position.set(0, 0.011, -0.49);
    extended.add(extTube);

    // Drum: Detachable 12-gauge bottom drum conversion
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.065, 0.075), mats.mattePolymer);
    tower.position.set(0, -0.035, 0);
    drum.add(tower);
    const drumPod = new THREE.Mesh(makeCylinderZ(0.072, 0.072, 0.056, 26), mats.mattePolymer);
    drumPod.position.set(0, -0.105, 0);
    drum.add(drumPod);
    const drumHub = new THREE.Mesh(makeCylinderZ(0.024, 0.024, 0.064, 16), mats.knurledSteel);
    drumHub.position.set(0, -0.105, 0);
    drum.add(drumHub);
  } else if (weaponId === 'stg44') {
    const extPts: Array<[number, number]> = [
      [-0.03, 0.0],
      [0.03, 0.0],
      [0.018, -0.12],
      [-0.012, -0.245],
      [-0.066, -0.222],
      [-0.042, -0.11],
    ];
    extended.add(new THREE.Mesh(extrudeProfile(extPts, 0.023, 0.002), mats.bluedSteel));
    const extFloor = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.006, 0.062), mats.parkerizedSteel);
    extFloor.position.set(0, -0.234, -0.039);
    extFloor.rotation.x = 0.38;
    extended.add(extFloor);

    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.09, 0.056), mats.bluedSteel);
    neck.position.set(0, -0.045, 0);
    drum.add(neck);
    for (const dx of [-0.044, 0.044]) {
      const pod = new THREE.Mesh(makeCylinderZ(0.048, 0.048, 0.05, 24), mats.bluedSteel);
      pod.position.set(dx, -0.115, 0);
      drum.add(pod);
      const cap = new THREE.Mesh(makeCylinderZ(0.018, 0.018, 0.056, 14), mats.knurledSteel);
      cap.position.set(dx, -0.115, 0);
      drum.add(cap);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.034, 0.048), mats.parkerizedSteel);
    bridge.position.set(0, -0.115, 0);
    drum.add(bridge);
  } else if (weaponId === 'uzi') {
    const stick = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.25, 0.032), mats.bluedSteel);
    stick.position.set(0, -0.165, 0.005);
    stick.rotation.x = -0.04;
    extended.add(stick);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.007, 0.036), mats.parkerizedSteel);
    foot.position.set(0, -0.289, 0.01);
    extended.add(foot);

    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.13, 0.032), mats.bluedSteel);
    neck.position.set(0, -0.105, 0.003);
    drum.add(neck);
    const body = new THREE.Mesh(makeCylinderZ(0.062, 0.062, 0.044, 24), mats.parkerizedSteel);
    body.position.set(0, -0.195, 0.006);
    drum.add(body);
    const hub = new THREE.Mesh(makeCylinderZ(0.02, 0.02, 0.05, 14), mats.knurledSteel);
    hub.position.set(0, -0.195, 0.006);
    drum.add(hub);
  } else if (weaponId === 'tommy') {
    const stick = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.235, 0.036), mats.bluedSteel);
    stick.position.set(0, -0.12, 0);
    extended.add(stick);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.007, 0.04), mats.parkerizedSteel);
    foot.position.set(0, -0.238, 0);
    extended.add(foot);

    // Iconic 100-rd circular Thompson drum
    const feedTower = new THREE.Mesh(new THREE.BoxGeometry(0.023, 0.052, 0.038), mats.bluedSteel);
    feedTower.position.set(0, -0.026, 0);
    drum.add(feedTower);
    const drumBody = new THREE.Mesh(makeCylinderZ(0.076, 0.076, 0.044, 28), mats.bluedSteel);
    drumBody.position.set(0, -0.104, 0);
    drum.add(drumBody);
    const centerHub = new THREE.Mesh(makeCylinderZ(0.024, 0.024, 0.052, 16), mats.knurledSteel);
    centerHub.position.set(0, -0.104, 0);
    drum.add(centerHub);
    const winderKey = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.008, 0.058), mats.chromeSteel);
    winderKey.position.set(0, -0.104, 0);
    drum.add(winderKey);
    for (let r = 0; r < 6; r++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.138, 0.048), mats.parkerizedSteel);
      rib.position.set(0, -0.104, 0);
      rib.rotation.z = (r * Math.PI) / 6;
      drum.add(rib);
    }
  } else if (weaponId === 'm9') {
    const extBody = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.148, 0.028), mats.bluedSteel);
    extBody.position.set(0, -0.078, 0.084);
    extBody.rotation.x = -0.31;
    extended.add(extBody);
    const extPad = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.022, 0.035), mats.anodizedReceiver);
    extPad.position.set(0, -0.148, 0.106);
    extPad.rotation.x = -0.31;
    extended.add(extPad);

    const longBody = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.21, 0.028), mats.bluedSteel);
    longBody.position.set(0, -0.106, 0.094);
    longBody.rotation.x = -0.31;
    drum.add(longBody);
    const longFoot = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.008, 0.035), mats.mattePolymer);
    longFoot.position.set(0, -0.205, 0.126);
    longFoot.rotation.x = -0.31;
    drum.add(longFoot);
  } else if (weaponId === 'p90') {
    const amberMagMat = new THREE.MeshPhysicalMaterial({
      color: 0x78552b,
      roughness: 0.18,
      metalness: 0.05,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    // Extended 65-rd raised translucent top mag
    const extHousing = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.027, 0.238), amberMagMat);
    extHousing.position.set(0, 0.006, 0);
    extHousing.userData.noShadow = true;
    extended.add(extHousing);
    const extCap = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.006, 0.242), mats.mattePolymer);
    extCap.position.set(0, 0.021, 0);
    extended.add(extCap);
    for (let i = 0; i < 16; i++) {
      const rnd = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0028, 0.0028, 0.032, 8),
        mats.brass
      );
      rnd.rotation.z = Math.PI / 2;
      rnd.position.set(0, 0.006, -0.095 + i * 0.012);
      extended.add(rnd);
    }

    // High-capacity 80-rd twin-tube top box magazine
    const mainBox = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.026, 0.238), amberMagMat);
    mainBox.position.set(0, 0.005, 0);
    mainBox.userData.noShadow = true;
    drum.add(mainBox);
    for (const sx of [-0.031, 0.031]) {
      const sideTube = new THREE.Mesh(makeCylinderZ(0.013, 0.013, 0.21, 16), mats.mattePolymer);
      sideTube.position.set(sx, 0.004, 0.005);
      drum.add(sideTube);
    }
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.005, 0.238), mats.anodizedReceiver);
    topCap.position.set(0, 0.019, 0);
    drum.add(topCap);
  }

  finalizePartShadows(extended);
  finalizePartShadows(drum);
  return { extended, drum };
}

// ============================================================================
// MUZZLE DEVICES (Compensator / Tactical Suppressor)
// Mounted at muzzleMount facing forward along -Z
// ============================================================================
export function buildMuzzleAttachment(
  muzzleId: MuzzleId,
  mats: GunMaterialLibrary,
  weaponId: WeaponId
): THREE.Group | null {
  if (muzzleId === 'standard') return null;

  const group = new THREE.Group();
  const isPistol = weaponId === 'glock17' || weaponId === 'm9';
  const radiusScale = isPistol
    ? 0.85
    : weaponId === 'kar98k'
      ? 0.95
      : weaponId === 'm870'
        ? 1.25
        : 1.0;

  if (muzzleId === 'compensator') {
    // 3-Chamber CNC Steel Muzzle Brake / Compensator
    const collar = new THREE.Mesh(
      makeCylinderZ(0.0125 * radiusScale, 0.0125 * radiusScale, 0.014, 16),
      mats.parkerizedSteel
    );
    collar.position.set(0, 0, -0.007);
    group.add(collar);

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.023 * radiusScale, 0.021 * radiusScale, 0.056),
      mats.parkerizedSteel
    );
    body.position.set(0, 0, -0.038);
    group.add(body);

    for (const pz of [-0.022, -0.038, -0.054]) {
      const sidePort = new THREE.Mesh(
        new THREE.BoxGeometry(0.026 * radiusScale, 0.011 * radiusScale, 0.008),
        mats.barrelBore
      );
      sidePort.position.set(0, 0, pz);
      group.add(sidePort);

      const topPort = new THREE.Mesh(
        new THREE.BoxGeometry(0.008 * radiusScale, 0.006, 0.007),
        mats.barrelBore
      );
      topPort.position.set(0, 0.01 * radiusScale, pz);
      group.add(topPort);
    }

    const bore = new THREE.Mesh(makeCylinderZ(0.0048, 0.0048, 0.008, 12), mats.barrelBore);
    bore.position.set(0, 0, -0.065);
    group.add(bore);
  } else if (muzzleId === 'suppressor') {
    if (weaponId === 'm870') {
      // Rectangular Salvo-12 style Shotgun Suppressor (sits cleanly below sight rib)
      const mount = new THREE.Mesh(makeCylinderZ(0.013, 0.013, 0.018, 16), mats.knurledSteel);
      mount.position.set(0, 0, -0.009);
      group.add(mount);

      const body = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.044, 0.165), mats.anodizedReceiver);
      body.position.set(0, -0.011, -0.098);
      group.add(body);

      for (const rz of [-0.045, -0.095, -0.145]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.046, 0.005), mats.parkerizedSteel);
        rib.position.set(0, -0.011, rz);
        group.add(rib);
      }

      const bore = new THREE.Mesh(makeCylinderZ(0.009, 0.009, 0.008, 14), mats.barrelBore);
      bore.position.set(0, 0, -0.181);
      group.add(bore);
    } else if (isPistol) {
      // Eccentric Octagonal Osprey-style Pistol Suppressor (drops below sightline!)
      const mount = new THREE.Mesh(makeCylinderZ(0.01, 0.01, 0.016, 14), mats.knurledSteel);
      mount.position.set(0, 0, -0.008);
      group.add(mount);

      const can = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.036, 0.148), mats.anodizedReceiver);
      can.position.set(0, -0.007, -0.088);
      group.add(can);

      const frontCap = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.034, 0.006), mats.parkerizedSteel);
      frontCap.position.set(0, -0.007, -0.163);
      group.add(frontCap);

      const bore = new THREE.Mesh(makeCylinderZ(0.0052, 0.0052, 0.008, 12), mats.barrelBore);
      bore.position.set(0, 0, -0.165);
      group.add(bore);
    } else {
      // Fluted Rifle/SMG Suppressor with QD collar & weld seam bands
      const qdCollar = new THREE.Mesh(
        makeCylinderZ(0.0185 * radiusScale, 0.0175 * radiusScale, 0.024, 20),
        mats.knurledSteel
      );
      qdCollar.position.set(0, 0, -0.012);
      group.add(qdCollar);

      const tube = new THREE.Mesh(
        makeCylinderZ(0.0175 * radiusScale, 0.0175 * radiusScale, 0.145, 24),
        mats.anodizedReceiver
      );
      tube.position.set(0, 0, -0.095);
      group.add(tube);

      for (const rz of [-0.042, -0.076, -0.11, -0.144]) {
        const weldBand = new THREE.Mesh(
          makeCylinderZ(0.0182 * radiusScale, 0.0182 * radiusScale, 0.005, 20),
          mats.parkerizedSteel
        );
        weldBand.position.set(0, 0, rz);
        group.add(weldBand);
      }

      const endCap = new THREE.Mesh(
        makeCylinderZ(0.0155 * radiusScale, 0.017 * radiusScale, 0.01, 20),
        mats.knurledSteel
      );
      endCap.position.set(0, 0, -0.171);
      group.add(endCap);

      const bore = new THREE.Mesh(makeCylinderZ(0.005, 0.005, 0.008, 12), mats.barrelBore);
      bore.position.set(0, 0, -0.174);
      group.add(bore);
    }
  }

  finalizePartShadows(group);
  return group;
}

// ============================================================================
// STOCKS / STABILIZER BRACES
// Mounted at stockMount extending rearward (+Z)
// ============================================================================
export function buildStockAttachment(
  stockId: StockId,
  mats: GunMaterialLibrary,
  weaponId: WeaponId
): THREE.Group | null {
  if (stockId === 'standard') return null;

  const group = new THREE.Group();
  const isPistol = weaponId === 'glock17' || weaponId === 'm9';

  if (weaponId === 'p90') {
    // Compact bullpup buttplate extensions (since P90 receiver already houses rear stock)
    if (stockId === 'lightweight') {
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.014, 0.048), mats.anodizedReceiver);
      topBar.position.set(0, 0.018, 0.024);
      const botBar = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.014, 0.048), mats.anodizedReceiver);
      botBar.position.set(0, -0.056, 0.024);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.095, 0.012), mats.darkRubber);
      plate.position.set(0, -0.018, 0.048);
      group.add(topBar, botBar, plate);
    } else {
      const spacer = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.105, 0.035), mats.stippledPolymer);
      spacer.position.set(0, -0.02, 0.018);
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.016, 0.095), mats.darkRubber);
      cheek.position.set(0, 0.032, -0.04);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.114, 0.018), mats.darkRubber);
      pad.position.set(0, -0.02, 0.042);
      group.add(spacer, cheek, pad);
    }
    finalizePartShadows(group);
    return group;
  }

  if (isPistol) {
    // Micro-PDW Stabilizer Stock / Brace attached at Pistol backstrap
    const adapter = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.032), mats.anodizedReceiver);
    adapter.position.set(0, -0.002, 0.012);
    group.add(adapter);

    if (stockId === 'lightweight') {
      const rod = new THREE.Mesh(makeCylinderZ(0.0055, 0.0055, 0.145, 12), mats.parkerizedSteel);
      rod.position.set(0, -0.004, 0.095);
      group.add(rod);

      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.088, 0.018), mats.stippledPolymer);
      blade.position.set(0, -0.036, 0.168);
      group.add(blade);
    } else {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.026, 0.155), mats.mattePolymer);
      arm.position.set(0, -0.008, 0.095);
      group.add(arm);

      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.016, 0.07), mats.darkRubber);
      cheek.position.set(0, 0.01, 0.11);
      group.add(cheek);

      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.096, 0.014), mats.darkRubber);
      pad.position.set(0, -0.038, 0.175);
      group.add(pad);
    }
    finalizePartShadows(group);
    return group;
  }

  if (stockId === 'lightweight') {
    // Skeletonized CNC Aluminum CQB Stock
    const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.032, 0.022), mats.parkerizedSteel);
    hinge.position.set(0, 0.012, 0.012);
    group.add(hinge);

    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.014, 0.185), mats.anodizedReceiver);
    topBar.position.set(0, 0.024, 0.105);
    group.add(topBar);

    const lowerStrut = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, 0.19), mats.anodizedReceiver);
    lowerStrut.position.set(0, -0.028, 0.105);
    lowerStrut.rotation.x = 0.25;
    group.add(lowerStrut);

    const midBrace = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.048, 0.014), mats.knurledSteel);
    midBrace.position.set(0, -0.006, 0.135);
    group.add(midBrace);

    const buttPlate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.105, 0.012), mats.darkRubber);
    buttPlate.position.set(0, -0.018, 0.2);
    group.add(buttPlate);
  } else if (stockId === 'heavy') {
    // Precision PRS Adjustable Marksman Stock
    const bodyPts: Array<[number, number]> = [
      [0.01, 0.026],
      [0.215, 0.026],
      [0.22, -0.095],
      [0.185, -0.095],
      [0.125, -0.045],
      [0.01, -0.015],
    ];
    const body = new THREE.Mesh(extrudeProfile(bodyPts, 0.034, 0.003), mats.mattePolymer);
    group.add(body);

    // Adjustable Cheek Riser + Vertical Guide Rods
    const riser = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.018, 0.115), mats.stippledPolymer);
    riser.position.set(0, 0.042, 0.105);
    group.add(riser);

    for (const rz of [0.075, 0.135]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.025, 10), mats.chromeSteel);
      post.position.set(0, 0.03, rz);
      group.add(post);
    }

    // Adjustment Thumbwheel Dials
    const cheekWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.038, 14), mats.knurledSteel);
    cheekWheel.rotation.z = Math.PI / 2;
    cheekWheel.position.set(0, 0.002, 0.105);
    group.add(cheekWheel);

    const lopWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.038, 14), mats.knurledSteel);
    lopWheel.rotation.z = Math.PI / 2;
    lopWheel.position.set(0, -0.03, 0.168);
    group.add(lopWheel);

    const rubberPad = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.128, 0.016), mats.darkRubber);
    rubberPad.position.set(0, -0.034, 0.224);
    group.add(rubberPad);
  }

  finalizePartShadows(group);
  return group;
}
