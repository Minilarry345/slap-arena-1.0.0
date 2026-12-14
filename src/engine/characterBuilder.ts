import * as THREE from 'three';
import { COSMETIC_CATALOG, type PlayerLoadout, type TeamId } from '../types/game';

export interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  rightArmPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  dodgeAura: THREE.Mesh;
  materialsToFlash: THREE.MeshStandardMaterial[];
}

function getColors(id: string): { primary: string; secondary: string } {
  const item = COSMETIC_CATALOG.find((c) => c.id === id);
  return {
    primary: item?.primaryColor || '#3B82F6',
    secondary: item?.secondaryColor || '#1E293B',
  };
}

function createExtrudedBevel(
  points: Array<[number, number]>,
  depth: number,
  bevelSize = 0.025,
  bevelThickness = 0.025
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  points.forEach(([x, y], idx) => {
    if (idx === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize,
    bevelThickness,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.center();
  return geo;
}

export function buildCharacterMesh(loadout: PlayerLoadout, team: TeamId = 'none'): CharacterRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const suitId = loadout.suit || 'suit_classic';
  const suitColors = getColors(suitId);
  const hatColors = getColors(loadout.hat);
  const accColors = getColors(loadout.accessory);

  const primaryHex =
    team === 'red' ? '#EF4444' : team === 'blue' ? '#3B82F6' : suitColors.primary;
  const secondaryHex = suitColors.secondary;

  const isMetalSuit = suitId === 'suit_royal' || suitId === 'suit_magma';
  const isGlacier = suitId === 'suit_glacier';
  const isAstro = suitId === 'suit_astro';
  const isJade = suitId === 'suit_jade';

  const primaryMat = new THREE.MeshPhysicalMaterial({
    color: primaryHex,
    roughness: suitId === 'suit_royal' ? 0.2 : isGlacier ? 0.16 : isAstro ? 0.28 : 0.42,
    metalness: suitId === 'suit_royal' ? 0.88 : isMetalSuit ? 0.58 : isGlacier ? 0.25 : 0.2,
    clearcoat: isGlacier ? 1.0 : isAstro ? 0.85 : suitId === 'suit_royal' ? 0.6 : 0.25,
    clearcoatRoughness: isGlacier ? 0.08 : 0.18,
    anisotropy: suitId === 'suit_royal' ? 0.75 : 0,
    sheen: isJade || suitId === 'suit_classic' ? 0.35 : 0,
    sheenRoughness: 0.6,
  });

  const trimMat = new THREE.MeshPhysicalMaterial({
    color: secondaryHex,
    roughness: isJade ? 0.28 : 0.52,
    metalness: isJade || suitId === 'suit_royal' ? 0.76 : 0.3,
    clearcoat: isGlacier ? 0.7 : 0.2,
    anisotropy: suitId === 'suit_royal' ? 0.6 : 0,
  });

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: '#FCD5B5',
    roughness: 0.58,
    metalness: 0.02,
    sheen: 0.18,
    sheenColor: new THREE.Color('#FFE4CC'),
  });

  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: suitId === 'suit_royal' ? '#FDE68A' : isGlacier ? '#BAE6FD' : '#E2E8F0',
    roughness: 0.14,
    metalness: 0.92,
    clearcoat: 0.8,
    clearcoatRoughness: 0.1,
    anisotropy: 0.8,
  });

  const accentGlowHex =
    suitId === 'suit_magma'
      ? '#FF5500'
      : suitId === 'suit_glacier'
        ? '#38BDF8'
        : suitId === 'suit_jade'
          ? '#34D399'
          : suitId === 'suit_royal'
            ? '#FBBF24'
            : suitId === 'suit_astro'
              ? '#38BDF8'
              : '#60A5FA';

  const glowMat = new THREE.MeshStandardMaterial({
    color: accentGlowHex,
    emissive: accentGlowHex,
    emissiveIntensity: 1.35,
    roughness: 0.22,
    metalness: 0.2,
  });

  const materialsToFlash: THREE.MeshStandardMaterial[] = [primaryMat, trimMat];

  // Ground contact shadow disc
  const shadowGeo = new THREE.CircleGeometry(0.68, 24);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#000000',
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.02;
  root.add(shadowMesh);

  // Team ring indicator around feet
  if (team !== 'none') {
    const ringGeo = new THREE.RingGeometry(0.62, 0.78, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: team === 'red' ? '#EF4444' : '#3B82F6',
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    root.add(ring);
  }

  // Sculpted Legs + Armor Greaves + Multi-part Boots (bottom-center grounded at y=0)
  const legWidthScale = suitId === 'suit_magma' ? 1.18 : suitId === 'suit_royal' ? 1.08 : 1.0;
  const legGeo = new THREE.CapsuleGeometry(0.135 * legWidthScale, 0.24, 6, 12);
  const bootSoleGeo = new THREE.BoxGeometry(0.28 * legWidthScale, 0.07, 0.39);
  const bootUpperGeo = new THREE.CapsuleGeometry(0.13 * legWidthScale, 0.14, 6, 10);
  const kneeGeo =
    isGlacier || suitId === 'suit_magma'
      ? new THREE.OctahedronGeometry(0.11, 0)
      : new THREE.BoxGeometry(0.22, 0.14, 0.12);

  function buildLeg(sideSign: number): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(sideSign * 0.22, 0.56, 0);

    const thigh = new THREE.Mesh(legGeo, trimMat);
    thigh.position.y = -0.2;
    thigh.castShadow = true;

    const knee = new THREE.Mesh(kneeGeo, isGlacier ? chromeMat : primaryMat);
    knee.position.set(0, -0.24, 0.11);
    knee.castShadow = true;

    const bootUpper = new THREE.Mesh(bootUpperGeo, isAstro ? primaryMat : chromeMat);
    bootUpper.rotation.x = Math.PI / 2;
    bootUpper.position.set(0, -0.45, 0.05);
    bootUpper.castShadow = true;

    const bootSole = new THREE.Mesh(bootSoleGeo, trimMat);
    bootSole.position.set(0, -0.525, 0.05);
    bootSole.castShadow = true;

    pivot.add(thigh, knee, bootUpper, bootSole);
    return pivot;
  }

  const leftLegPivot = buildLeg(-1);
  const rightLegPivot = buildLeg(1);
  bodyGroup.add(leftLegPivot, rightLegPivot);

  // Sculpted Suit-Specific Torso & Silhouettes
  if (suitId === 'suit_magma') {
    // Broad Juggernaut Lathe Torso
    const magmaTorso = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, -0.35),
          new THREE.Vector2(0.32, -0.35),
          new THREE.Vector2(0.36, -0.1),
          new THREE.Vector2(0.49, 0.22),
          new THREE.Vector2(0.42, 0.38),
          new THREE.Vector2(0.0, 0.38),
        ],
        10
      ),
      trimMat
    );
    magmaTorso.position.y = 0.94;
    magmaTorso.castShadow = true;
    bodyGroup.add(magmaTorso);

    // Layered volcanic armor chest & molten core
    const chestArmor = new THREE.Mesh(
      createExtrudedBevel(
        [
          [-0.36, 0.22],
          [0.36, 0.22],
          [0.28, -0.18],
          [0, -0.26],
          [-0.28, -0.18],
        ],
        0.16,
        0.03,
        0.03
      ),
      primaryMat
    );
    chestArmor.position.set(0, 1.03, 0.3);
    chestArmor.castShadow = true;

    const moltenCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), glowMat);
    moltenCore.position.set(0, 1.04, 0.41);
    moltenCore.scale.set(1, 1.15, 0.65);

    // Volcanic shoulder spikes
    const pauldronGeo = new THREE.DodecahedronGeometry(0.22, 0);
    const spikeGeo = new THREE.ConeGeometry(0.085, 0.34, 5);
    for (const s of [-1, 1]) {
      const pauldron = new THREE.Mesh(pauldronGeo, primaryMat);
      pauldron.position.set(s * 0.5, 1.24, 0);
      pauldron.scale.set(1.1, 0.9, 1.1);
      pauldron.castShadow = true;

      const spike1 = new THREE.Mesh(spikeGeo, glowMat);
      spike1.position.set(s * 0.56, 1.46, 0);
      spike1.rotation.z = -s * 0.45;
      const spike2 = new THREE.Mesh(spikeGeo, trimMat);
      spike2.scale.setScalar(0.8);
      spike2.position.set(s * 0.44, 1.42, -0.12);
      spike2.rotation.set(-0.3, 0, -s * 0.25);

      bodyGroup.add(pauldron, spike1, spike2);
    }

    const magmaBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.37, 0.13, 8), primaryMat);
    magmaBelt.position.y = 0.64;
    bodyGroup.add(chestArmor, moltenCore, magmaBelt);
  } else if (suitId === 'suit_glacier') {
    // Hexagonal Faceted Ice Sentinel Torso
    const iceTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.31, 0.72, 6), primaryMat);
    iceTorso.position.y = 0.93;
    iceTorso.castShadow = true;
    bodyGroup.add(iceTorso);

    // High Crystal Collar
    const collarMat = chromeMat.clone();
    collarMat.side = THREE.DoubleSide;
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.44, 0.38, 0.22, 6, 1, true, Math.PI * 0.65, Math.PI * 0.7),
      collarMat
    );
    collar.position.set(0, 1.32, -0.05);

    // Ice Diamond Crest
    const iceCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), glowMat);
    iceCrest.position.set(0, 1.03, 0.36);
    iceCrest.scale.set(0.9, 1.35, 0.5);

    // Shoulder Crystal Clusters
    const shardGeo = new THREE.ConeGeometry(0.1, 0.42, 4);
    for (const s of [-1, 1]) {
      const base = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), trimMat);
      base.position.set(s * 0.46, 1.22, 0);
      const shardA = new THREE.Mesh(shardGeo, chromeMat);
      shardA.position.set(s * 0.54, 1.4, 0.04);
      shardA.rotation.z = -s * 0.55;
      const shardB = new THREE.Mesh(shardGeo, glowMat);
      shardB.scale.setScalar(0.72);
      shardB.position.set(s * 0.42, 1.38, -0.1);
      shardB.rotation.set(-0.25, 0, -s * 0.25);
      bodyGroup.add(base, shardA, shardB);
    }

    const iceBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.11, 6), trimMat);
    iceBelt.position.y = 0.63;
    bodyGroup.add(collar, iceCrest, iceBelt);
  } else if (suitId === 'suit_jade') {
    // Martial Guardian Tunic & Flared Robe Skirt
    const upperTunic = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, -0.34),
          new THREE.Vector2(0.33, -0.34),
          new THREE.Vector2(0.39, 0.05),
          new THREE.Vector2(0.36, 0.34),
          new THREE.Vector2(0.0, 0.34),
        ],
        14
      ),
      primaryMat
    );
    upperTunic.position.y = 0.94;
    upperTunic.castShadow = true;

    // Flared ceremonial lower waist sash / skirt panels
    const sashMat = trimMat.clone();
    sashMat.side = THREE.DoubleSide;
    const sashSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.46, 0.26, 12, 1, true),
      sashMat
    );
    sashSkirt.position.y = 0.58;

    // Front & Back Temple Tabards
    const tabardGeo = createExtrudedBevel(
      [
        [-0.14, 0.24],
        [0.14, 0.24],
        [0.18, -0.24],
        [0, -0.32],
        [-0.18, -0.24],
      ],
      0.04,
      0.015,
      0.015
    );
    const frontTabard = new THREE.Mesh(tabardGeo, trimMat);
    frontTabard.position.set(0, 0.62, 0.33);
    const jadeMedallion = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.032, 8, 20), trimMat);
    jadeMedallion.position.set(0, 1.03, 0.36);
    const jadeGem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 12), glowMat);
    jadeGem.rotation.x = Math.PI / 2;
    jadeGem.position.set(0, 1.03, 0.36);

    // Curved layered Samurai/Temple Shoulder Guards
    for (const s of [-1, 1]) {
      const plate1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.36), primaryMat);
      plate1.position.set(s * 0.46, 1.24, 0);
      plate1.rotation.z = -s * 0.28;
      plate1.castShadow = true;
      const plate2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.32), trimMat);
      plate2.position.set(s * 0.51, 1.15, 0);
      plate2.rotation.z = -s * 0.38;
      bodyGroup.add(plate1, plate2);
    }

    bodyGroup.add(upperTunic, sashSkirt, frontTabard, jadeMedallion, jadeGem);
  } else if (suitId === 'suit_royal') {
    // Heroic Sovereign Paladin Armor
    const royalTorso = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, -0.35),
          new THREE.Vector2(0.3, -0.35),
          new THREE.Vector2(0.32, -0.1),
          new THREE.Vector2(0.46, 0.25),
          new THREE.Vector2(0.38, 0.36),
          new THREE.Vector2(0.0, 0.36),
        ],
        14
      ),
      trimMat
    );
    royalTorso.position.y = 0.94;
    royalTorso.castShadow = true;

    // Gold Shield Breastplate
    const breastShield = new THREE.Mesh(
      createExtrudedBevel(
        [
          [-0.3, 0.24],
          [0.3, 0.24],
          [0.24, -0.14],
          [0, -0.28],
          [-0.24, -0.14],
        ],
        0.14,
        0.025,
        0.025
      ),
      primaryMat
    );
    breastShield.position.set(0, 1.03, 0.29);
    breastShield.castShadow = true;

    // High Royal Cape Collar
    const royalCollarMat = primaryMat.clone();
    royalCollarMat.side = THREE.DoubleSide;
    const royalCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.36, 0.24, 14, 1, true, Math.PI * 0.62, Math.PI * 0.76),
      royalCollarMat
    );
    royalCollar.position.set(0, 1.32, -0.06);

    // Grand Dome Pauldrons with Torus Rings
    for (const s of [-1, 1]) {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.21, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.65),
        primaryMat
      );
      dome.position.set(s * 0.48, 1.18, 0);
      dome.rotation.z = -s * 0.35;
      dome.castShadow = true;

      const trimRing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.028, 8, 20), chromeMat);
      trimRing.position.set(s * 0.48, 1.17, 0);
      trimRing.rotation.set(Math.PI / 2, -s * 0.35, 0);
      bodyGroup.add(dome, trimRing);
    }

    const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), glowMat);
    buckle.position.set(0, 0.65, 0.36);
    buckle.scale.set(1.2, 0.9, 0.5);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 14), primaryMat);
    belt.position.y = 0.64;

    bodyGroup.add(royalTorso, breastShield, royalCollar, belt, buckle);
  } else if (suitId === 'suit_astro') {
    // Pressurized EVA Astronaut Suit
    const suitTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.37, 0.28, 8, 16), primaryMat);
    suitTorso.position.y = 0.94;
    suitTorso.scale.set(1.06, 1, 0.94);
    suitTorso.castShadow = true;

    // Neck EVA Ring Seal
    const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 10, 22), trimMat);
    neckRing.rotation.x = Math.PI / 2;
    neckRing.position.y = 1.28;

    // Chest Life-Support Telemetry Console
    const consoleBox = new THREE.Mesh(
      createExtrudedBevel(
        [
          [-0.22, 0.16],
          [0.22, 0.16],
          [0.22, -0.16],
          [-0.22, -0.16],
        ],
        0.1,
        0.02,
        0.02
      ),
      trimMat
    );
    consoleBox.position.set(0, 1.0, 0.34);

    const statusBar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.04), glowMat);
    statusBar.position.set(0, 1.05, 0.4);

    // Dual Pressurized Oxygen Tanks on Upper Back
    const tankGeo = new THREE.CapsuleGeometry(0.11, 0.3, 6, 12);
    for (const s of [-1, 1]) {
      const tank = new THREE.Mesh(tankGeo, chromeMat);
      tank.position.set(s * 0.16, 0.98, -0.37);
      tank.castShadow = true;

      const shoulderRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.036, 8, 16), trimMat);
      shoulderRing.position.set(s * 0.41, 1.15, 0);
      shoulderRing.rotation.y = Math.PI / 2;
      bodyGroup.add(tank, shoulderRing);
    }

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.11, 16), trimMat);
    belt.position.y = 0.65;
    bodyGroup.add(suitTorso, neckRing, consoleBox, statusBar, belt);
  } else {
    // suit_classic: Athletic Tapered Brawler Silhouette
    const torso = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, -0.34),
          new THREE.Vector2(0.3, -0.34),
          new THREE.Vector2(0.33, -0.05),
          new THREE.Vector2(0.41, 0.24),
          new THREE.Vector2(0.34, 0.35),
          new THREE.Vector2(0.0, 0.35),
        ],
        16
      ),
      primaryMat
    );
    torso.position.y = 0.93;
    torso.castShadow = true;

    const chestHarness = new THREE.Mesh(
      createExtrudedBevel(
        [
          [-0.28, 0.2],
          [0.28, 0.2],
          [0.2, -0.16],
          [0, -0.22],
          [-0.2, -0.16],
        ],
        0.1,
        0.025,
        0.025
      ),
      trimMat
    );
    chestHarness.position.set(0, 1.03, 0.29);
    chestHarness.castShadow = true;

    const coreEmblem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 16), glowMat);
    coreEmblem.rotation.x = Math.PI / 2;
    coreEmblem.position.set(0, 1.05, 0.36);

    for (const s of [-1, 1]) {
      const shoulderPad = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
        trimMat
      );
      shoulderPad.position.set(s * 0.43, 1.17, 0);
      shoulderPad.rotation.z = -s * 0.45;
      bodyGroup.add(shoulderPad);
    }

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.11, 16), chromeMat);
    belt.position.y = 0.64;
    bodyGroup.add(torso, chestHarness, coreEmblem, belt);
  }

  // Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.54, 0);
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 18), skinMat);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Expressive Eyes + Highlight Glint + Determined Brows
  const eyeMat = new THREE.MeshPhysicalMaterial({ color: '#0F172A', roughness: 0.12, clearcoat: 1.0 });
  const glintMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
  const browMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.7 });
  const eyeGeo = new THREE.SphereGeometry(0.048, 12, 12);
  const glintGeo = new THREE.SphereGeometry(0.018, 8, 8);
  const browGeo = new THREE.BoxGeometry(0.095, 0.022, 0.025);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(s * 0.11, 0.04, 0.285);
    eye.scale.set(0.9, 1.15, 0.7);
    const glint = new THREE.Mesh(glintGeo, glintMat);
    glint.position.set(s * 0.11 + 0.015, 0.06, 0.318);
    const brow = new THREE.Mesh(browGeo, browMat);
    brow.position.set(s * 0.11, 0.115, 0.295);
    brow.rotation.z = -s * 0.14;
    headGroup.add(eye, glint, brow);
  }

  // Hats (Sculpted Multi-Part Silhouettes)
  const hatPrimaryMat = new THREE.MeshStandardMaterial({
    color: hatColors.primary,
    roughness: loadout.hat === 'hat_crown' || loadout.hat === 'hat_viking' ? 0.24 : 0.42,
    metalness: loadout.hat === 'hat_crown' || loadout.hat === 'hat_viking' ? 0.86 : 0.22,
  });
  const hatSecMat = new THREE.MeshStandardMaterial({
    color: hatColors.secondary,
    roughness: 0.38,
    metalness: 0.45,
  });

  if (loadout.hat === 'hat_bandana') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.055, 10, 24), hatPrimaryMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.12;
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), hatSecMat);
    knot.position.set(0, 0.12, -0.35);

    const tailCurve1 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.02, 0.12, -0.36),
      new THREE.Vector3(-0.14, 0.04, -0.46),
      new THREE.Vector3(-0.22, -0.1, -0.52),
    ]);
    const tailCurve2 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.02, 0.12, -0.36),
      new THREE.Vector3(0.12, 0.05, -0.45),
      new THREE.Vector3(0.18, -0.06, -0.5),
    ]);
    const tail1 = new THREE.Mesh(new THREE.TubeGeometry(tailCurve1, 10, 0.032, 6, false), hatPrimaryMat);
    const tail2 = new THREE.Mesh(new THREE.TubeGeometry(tailCurve2, 10, 0.028, 6, false), hatSecMat);
    headGroup.add(band, knot, tail1, tail2);
  } else if (loadout.hat === 'hat_beanie') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hatPrimaryMat
    );
    dome.position.y = 0.05;
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.065, 10, 24), hatSecMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = 0.08;
    const pom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.1, 1), hatSecMat);
    pom.position.y = 0.43;
    headGroup.add(dome, cuff, pom);
  } else if (loadout.hat === 'hat_viking') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.345, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hatPrimaryMat
    );
    dome.position.y = 0.06;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.035, 8, 24), hatSecMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.08;
    const noseGuard = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.05), hatPrimaryMat);
    noseGuard.position.set(0, 0.02, 0.34);

    // Curved Swept Viking Horns via TubeGeometry
    for (const s of [-1, 1]) {
      const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.28, 0.16, 0),
        new THREE.Vector3(s * 0.45, 0.24, 0.04),
        new THREE.Vector3(s * 0.52, 0.42, 0.08),
      ]);
      const horn = new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 12, 0.048, 8, false), hatSecMat);
      const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.12, 8), hatSecMat);
      hornTip.position.set(s * 0.53, 0.46, 0.09);
      hornTip.rotation.z = -s * 0.2;
      headGroup.add(horn, hornTip);
    }
    headGroup.add(dome, rim, noseGuard);
  } else if (loadout.hat === 'hat_astro') {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.39, 24, 20), hatPrimaryMat);
    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(0.375, 22, 16, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.2, Math.PI * 0.5),
      new THREE.MeshPhysicalMaterial({
        color: hatColors.secondary,
        roughness: 0.06,
        metalness: 0.94,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
      })
    );
    visor.position.z = 0.045;
    const earPodGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12);
    for (const s of [-1, 1]) {
      const pod = new THREE.Mesh(earPodGeo, hatSecMat);
      pod.rotation.z = Math.PI / 2;
      pod.position.set(s * 0.39, 0.02, 0);
      headGroup.add(pod);
    }
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.22, 8), hatSecMat);
    antenna.position.set(0.34, 0.28, -0.05);
    headGroup.add(shell, visor, antenna);
  } else if (loadout.hat === 'hat_crown') {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.14, 16), hatPrimaryMat);
    ring.position.y = 0.31;
    const velvet = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), hatSecMat);
    velvet.position.y = 0.3;
    velvet.scale.set(1, 0.55, 1);
    headGroup.add(ring, velvet);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.2, 6), hatPrimaryMat);
      spike.position.set(Math.sin(a) * 0.25, 0.44, Math.cos(a) * 0.25);
      spike.rotation.set(Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), hatPrimaryMat);
      orb.position.set(Math.sin(a) * 0.27, 0.54, Math.cos(a) * 0.27);
      headGroup.add(spike, orb);
    }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.065), hatSecMat);
    gem.position.set(0, 0.33, 0.29);
    headGroup.add(gem);
  }

  // Shades accessory on head
  if (loadout.accessory === 'acc_shades') {
    const frameGeo = createExtrudedBevel(
      [
        [-0.26, 0.06],
        [0.26, 0.06],
        [0.22, -0.05],
        [0.05, -0.05],
        [0, -0.01],
        [-0.05, -0.05],
        [-0.22, -0.05],
      ],
      0.06,
      0.012,
      0.012
    );
    const shades = new THREE.Mesh(
      frameGeo,
      new THREE.MeshStandardMaterial({ color: '#090D16', roughness: 0.12, metalness: 0.88 })
    );
    shades.position.set(0, 0.04, 0.31);
    const brow = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.03, 0.04),
      new THREE.MeshStandardMaterial({ color: accColors.secondary, metalness: 0.9, roughness: 0.2 })
    );
    brow.position.set(0, 0.09, 0.32);
    headGroup.add(shades, brow);
  }

  bodyGroup.add(headGroup);

  // Articulated Arms + Sculpted Gauntlets / Hands
  const armWidthScale = suitId === 'suit_magma' ? 1.18 : suitId === 'suit_astro' ? 1.12 : 1.0;
  const armGeo = new THREE.CapsuleGeometry(0.105 * armWidthScale, 0.3, 6, 12);
  const bracerGeo = new THREE.CylinderGeometry(0.125 * armWidthScale, 0.115 * armWidthScale, 0.18, 10);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.48 * (suitId === 'suit_magma' ? 1.1 : 1.0), 1.14, 0);
  const leftArm = new THREE.Mesh(armGeo, primaryMat);
  leftArm.position.y = -0.17;
  leftArm.castShadow = true;
  const leftBracer = new THREE.Mesh(bracerGeo, trimMat);
  leftBracer.position.y = -0.28;
  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.12 * armWidthScale, 12, 10), skinMat);
  leftHand.position.y = -0.41;
  leftArmPivot.add(leftArm, leftBracer, leftHand);
  bodyGroup.add(leftArmPivot);

  // Right Slapping Arm
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.48 * (suitId === 'suit_magma' ? 1.1 : 1.0), 1.14, 0);
  const rightArm = new THREE.Mesh(armGeo, primaryMat);
  rightArm.position.y = -0.17;
  rightArm.castShadow = true;
  const rightBracer = new THREE.Mesh(bracerGeo, trimMat);
  rightBracer.position.y = -0.28;

  const isGoldGlove = loadout.accessory === 'acc_glove';
  const slapPalmMat = isGoldGlove
    ? new THREE.MeshPhysicalMaterial({
        color: accColors.primary,
        roughness: 0.14,
        metalness: 0.95,
        clearcoat: 0.9,
        anisotropy: 0.75,
      })
    : skinMat;

  const palmScale = isGoldGlove ? 1.35 : 1.0;
  const slapPalm = new THREE.Mesh(
    createExtrudedBevel(
      [
        [-0.11 * palmScale, 0.13 * palmScale],
        [0.11 * palmScale, 0.13 * palmScale],
        [0.12 * palmScale, -0.09 * palmScale],
        [0, -0.14 * palmScale],
        [-0.12 * palmScale, -0.09 * palmScale],
      ],
      0.09 * palmScale,
      0.02,
      0.02
    ),
    slapPalmMat
  );
  slapPalm.position.set(0, -0.43, 0.04);
  slapPalm.castShadow = true;

  if (isGoldGlove) {
    const knuckleStrip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.14), glowMat);
    knuckleStrip.position.set(0, -0.49, 0.06);
    rightArmPivot.add(knuckleStrip);
  }

  rightArmPivot.add(rightArm, rightBracer, slapPalm);
  bodyGroup.add(rightArmPivot);

  // Back Accessories (Sculpted Cape / Dual-Turbine Jetpack / Multi-Feather Solar Wings)
  const accMat = new THREE.MeshPhysicalMaterial({
    color: accColors.primary,
    roughness: loadout.accessory === 'acc_cape' ? 0.58 : 0.24,
    metalness: loadout.accessory === 'acc_cape' ? 0.1 : 0.86,
    clearcoat: loadout.accessory === 'acc_cape' ? 0 : 0.7,
    sheen: loadout.accessory === 'acc_cape' ? 0.65 : 0,
  });
  const accSecMat = new THREE.MeshStandardMaterial({
    color: accColors.secondary,
    roughness: 0.25,
    metalness: 0.68,
    emissive: loadout.accessory === 'acc_jetpack' ? accColors.secondary : '#000000',
    emissiveIntensity: loadout.accessory === 'acc_jetpack' ? 1.45 : 0,
  });

  if (loadout.accessory === 'acc_cape') {
    const capeGeo = createExtrudedBevel(
      [
        [-0.26, 0.4],
        [0.26, 0.4],
        [0.4, -0.42],
        [0, -0.48],
        [-0.4, -0.42],
      ],
      0.03,
      0.015,
      0.015
    );
    const cape = new THREE.Mesh(capeGeo, accMat);
    cape.position.set(0, 0.82, -0.38);
    cape.rotation.x = 0.18;
    cape.castShadow = true;
    for (const s of [-1, 1]) {
      const clasp = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12), accSecMat);
      clasp.rotation.x = Math.PI / 2;
      clasp.position.set(s * 0.24, 1.2, -0.26);
      bodyGroup.add(clasp);
    }
    bodyGroup.add(cape);
  } else if (loadout.accessory === 'acc_jetpack') {
    const pack = new THREE.Mesh(
      createExtrudedBevel(
        [
          [-0.2, 0.22],
          [0.2, 0.22],
          [0.16, -0.22],
          [-0.16, -0.22],
        ],
        0.16,
        0.025,
        0.025
      ),
      accMat
    );
    pack.position.set(0, 0.96, -0.35);
    const nozzleGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.06, -0.18),
        new THREE.Vector2(0.11, -0.18),
        new THREE.Vector2(0.07, 0.08),
        new THREE.Vector2(0.09, 0.2),
        new THREE.Vector2(0.0, 0.2),
      ],
      12
    );
    for (const s of [-1, 1]) {
      const thr = new THREE.Mesh(nozzleGeo, accMat);
      thr.position.set(s * 0.17, 0.9, -0.42);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 8), accSecMat);
      flame.rotation.x = Math.PI;
      flame.position.set(s * 0.17, 0.63, -0.42);
      bodyGroup.add(thr, flame);
    }
    bodyGroup.add(pack);
  } else if (loadout.accessory === 'acc_wings') {
    const mainBladeGeo = createExtrudedBevel(
      [
        [0.0, 0.06],
        [0.68, 0.28],
        [0.78, 0.12],
        [0.42, -0.12],
        [0.04, -0.08],
      ],
      0.03,
      0.012,
      0.012
    );
    const subBladeGeo = createExtrudedBevel(
      [
        [0.0, 0.04],
        [0.48, 0.14],
        [0.54, 0.02],
        [0.24, -0.1],
        [0.02, -0.06],
      ],
      0.025,
      0.01,
      0.01
    );
    for (const s of [-1, 1]) {
      const mainWing = new THREE.Mesh(mainBladeGeo, accMat);
      mainWing.position.set(s * 0.48, 1.12, -0.32);
      mainWing.scale.x = s;
      mainWing.rotation.set(0.15, -s * 0.25, s * 0.2);

      const subWing = new THREE.Mesh(subBladeGeo, accSecMat);
      subWing.position.set(s * 0.38, 0.94, -0.34);
      subWing.scale.x = s;
      subWing.rotation.set(0.15, -s * 0.22, -s * 0.12);
      bodyGroup.add(mainWing, subWing);
    }
  }

  // Dodge Invulnerability Aura
  const auraGeo = new THREE.CylinderGeometry(0.76, 0.76, 1.78, 18, 1, true);
  const auraMat = new THREE.MeshBasicMaterial({
    color: '#38BDF8',
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const dodgeAura = new THREE.Mesh(auraGeo, auraMat);
  dodgeAura.position.y = 0.9;
  dodgeAura.visible = false;
  root.add(dodgeAura);

  return {
    root,
    bodyGroup,
    headGroup,
    rightArmPivot,
    leftArmPivot,
    rightLegPivot,
    leftLegPivot,
    dodgeAura,
    materialsToFlash,
  };
}
