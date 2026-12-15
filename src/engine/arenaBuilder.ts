import * as THREE from 'three';
import { MAP_CONFIGS, type MapId } from '../types/game';

interface PlatformTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function createSkyDomeTexture(mapId: MapId): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);

  if (mapId === 'volcan') {
    grad.addColorStop(0.0, '#070203');
    grad.addColorStop(0.38, '#260906');
    grad.addColorStop(0.60, '#7C2D12');
    grad.addColorStop(0.76, '#EA580C');
    grad.addColorStop(1.0, '#3B1105');
  } else if (mapId === 'ruinas') {
    grad.addColorStop(0.0, '#05100B');
    grad.addColorStop(0.42, '#0F291D');
    grad.addColorStop(0.66, '#1E4631');
    grad.addColorStop(0.82, '#2D5A3E');
    grad.addColorStop(1.0, '#081810');
  } else if (mapId === 'nieve') {
    grad.addColorStop(0.0, '#050914');
    grad.addColorStop(0.32, '#0D1E38');
    grad.addColorStop(0.58, '#17345A');
    grad.addColorStop(0.80, '#1F4670');
    grad.addColorStop(1.0, '#11243B');
  } else {
    grad.addColorStop(0.0, '#010208');
    grad.addColorStop(0.40, '#090D28');
    grad.addColorStop(0.68, '#1E1B4B');
    grad.addColorStop(1.0, '#02040D');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPlatformTextures(mapId: MapId, maxAnisotropy: number): PlatformTextureSet {
  const size = 2048;
  const half = size / 2;
  const dataSize = 1024;
  const scale = dataSize / size;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = dataSize;
  bumpCanvas.height = dataSize;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.save();
  bCtx.scale(scale, scale);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = dataSize;
  roughCanvas.height = dataSize;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.save();
  rCtx.scale(scale, scale);

  let seed = mapId === 'volcan' ? 11 : mapId === 'ruinas' ? 23 : mapId === 'nieve' ? 37 : 53;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  if (mapId === 'volcan') {
    const rad = ctx.createRadialGradient(half, half, 80, half, half, half);
    rad.addColorStop(0, '#2C2623');
    rad.addColorStop(0.68, '#1C1917');
    rad.addColorStop(1, '#0F0B0A');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, size, size);

    bCtx.fillStyle = '#888888';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#DCDCDC';
    rCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 650; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 4 + rand() * 24;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(68, 64, 60, 0.24)' : 'rgba(12, 10, 9, 0.36)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      bCtx.fillStyle = rand() > 0.5 ? 'rgba(215,215,215,0.2)' : 'rgba(40,40,40,0.24)';
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }

    ctx.strokeStyle = 'rgba(249, 115, 22, 0.26)';
    ctx.lineWidth = 8;
    bCtx.strokeStyle = '#242424';
    bCtx.lineWidth = 12;
    for (let i = 0; i <= size; i += 256) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();

      bCtx.beginPath();
      bCtx.moveTo(i, 0);
      bCtx.lineTo(i, size);
      bCtx.stroke();
      bCtx.beginPath();
      bCtx.moveTo(0, i);
      bCtx.lineTo(size, i);
      bCtx.stroke();
    }

    // Incandescent Magma Fissures
    for (let v = 0; v < 22; v++) {
      let vx = half + (rand() - 0.5) * 180;
      let vy = half + (rand() - 0.5) * 180;
      const baseAngle = (v / 22) * Math.PI * 2 + rand() * 0.25;
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      bCtx.beginPath();
      bCtx.moveTo(vx, vy);
      rCtx.beginPath();
      rCtx.moveTo(vx, vy);
      for (let step = 0; step < 7; step++) {
        const a = baseAngle + (rand() - 0.5) * 0.65;
        vx += Math.cos(a) * (70 + rand() * 60);
        vy += Math.sin(a) * (70 + rand() * 60);
        ctx.lineTo(vx, vy);
        bCtx.lineTo(vx, vy);
        rCtx.lineTo(vx, vy);
      }
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.68)';
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.5)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      bCtx.strokeStyle = '#121212';
      bCtx.lineWidth = 11;
      bCtx.stroke();
      rCtx.strokeStyle = '#282828';
      rCtx.lineWidth = 10;
      rCtx.stroke();
    }

    for (const ringR of [860, 520, 230]) {
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.8)';
      ctx.lineWidth = ringR === 860 ? 14 : 9;
      ctx.beginPath();
      ctx.arc(half, half, ringR, 0, Math.PI * 2);
      ctx.stroke();

      bCtx.strokeStyle = '#363636';
      bCtx.lineWidth = 14;
      bCtx.beginPath();
      bCtx.arc(half, half, ringR, 0, Math.PI * 2);
      bCtx.stroke();
    }
  } else if (mapId === 'ruinas') {
    ctx.fillStyle = '#57534E';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#8A8A8A';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#E0E0E0';
    rCtx.fillRect(0, 0, size, size);

    for (let gx = 0; gx < size; gx += 256) {
      for (let gy = 0; gy < size; gy += 256) {
        const shade = 74 + Math.floor(rand() * 28);
        ctx.fillStyle = `rgb(${shade + 9}, ${shade + 4}, ${shade - 3})`;
        ctx.fillRect(gx + 8, gy + 8, 240, 240);

        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.lineWidth = 4;
        ctx.strokeRect(gx + 18, gy + 18, 220, 220);

        const bVal = 128 + Math.floor((rand() - 0.5) * 48);
        bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
        bCtx.fillRect(gx + 10, gy + 10, 236, 236);
      }
    }

    ctx.strokeStyle = '#292524';
    ctx.lineWidth = 14;
    bCtx.strokeStyle = '#1E1E1E';
    bCtx.lineWidth = 18;
    for (let i = 0; i <= size; i += 256) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();

      bCtx.beginPath();
      bCtx.moveTo(i, 0);
      bCtx.lineTo(i, size);
      bCtx.stroke();
      bCtx.beginPath();
      bCtx.moveTo(0, i);
      bCtx.lineTo(size, i);
      bCtx.stroke();
    }

    for (let i = 0; i < 120; i++) {
      const mx = rand() * size;
      const my = rand() * size;
      const mr = 28 + rand() * 75;
      ctx.fillStyle = rand() > 0.4 ? 'rgba(63, 98, 18, 0.34)' : 'rgba(77, 124, 15, 0.26)';
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();

      rCtx.fillStyle = '#F6F6F6';
      rCtx.beginPath();
      rCtx.arc(mx, my, mr, 0, Math.PI * 2);
      rCtx.fill();
    }

    ctx.strokeStyle = 'rgba(234, 179, 8, 0.65)';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(half, half, 780, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(half, half, 540, 0, Math.PI * 2);
    ctx.stroke();

    // Radial temple compass ticks
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(half + Math.cos(a) * 545, half + Math.sin(a) * 545);
      ctx.lineTo(half + Math.cos(a) * 775, half + Math.sin(a) * 775);
      ctx.lineWidth = i % 3 === 0 ? 10 : 4;
      ctx.stroke();
    }

    rCtx.strokeStyle = '#484848';
    rCtx.lineWidth = 14;
    rCtx.beginPath();
    rCtx.arc(half, half, 780, 0, Math.PI * 2);
    rCtx.stroke();
  } else if (mapId === 'nieve') {
    const iceGrad = ctx.createRadialGradient(half, half, 80, half, half, half);
    iceGrad.addColorStop(0, '#4E7C9E');
    iceGrad.addColorStop(0.62, '#345B7A');
    iceGrad.addColorStop(1, '#1E3C57');
    ctx.fillStyle = iceGrad;
    ctx.fillRect(0, 0, size, size);

    bCtx.fillStyle = '#888888';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#9A9A9A';
    rCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 95; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 40 + rand() * 115;
      ctx.fillStyle = rand() > 0.45 ? 'rgba(186, 230, 253, 0.14)' : 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      bCtx.fillStyle = 'rgba(180, 180, 180, 0.25)';
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();

      rCtx.fillStyle = 'rgba(210, 210, 210, 0.42)';
      rCtx.beginPath();
      rCtx.arc(x, y, r, 0, Math.PI * 2);
      rCtx.fill();
    }

    for (let c = 0; c < 30; c++) {
      let cx = rand() * size;
      let cy = rand() * size;
      let a = rand() * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      bCtx.beginPath();
      bCtx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        a += (rand() - 0.5) * 1.1;
        cx += Math.cos(a) * (65 + rand() * 80);
        cy += Math.sin(a) * (65 + rand() * 80);
        ctx.lineTo(cx, cy);
        bCtx.lineTo(cx, cy);
      }
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.42)';
      ctx.lineWidth = 4;
      ctx.stroke();
      bCtx.strokeStyle = '#282828';
      bCtx.lineWidth = 7;
      bCtx.stroke();
    }

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.82)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(half, half, 870, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    const deckGrad = ctx.createRadialGradient(half, half, 60, half, half, half);
    deckGrad.addColorStop(0, '#273549');
    deckGrad.addColorStop(0.75, '#1E293B');
    deckGrad.addColorStop(1, '#0F172A');
    ctx.fillStyle = deckGrad;
    ctx.fillRect(0, 0, size, size);

    bCtx.fillStyle = '#909090';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#626262';
    rCtx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 10;
    bCtx.strokeStyle = '#242424';
    bCtx.lineWidth = 14;
    for (let i = 0; i <= size; i += 256) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();

      bCtx.beginPath();
      bCtx.moveTo(i, 0);
      bCtx.lineTo(i, size);
      bCtx.stroke();
      bCtx.beginPath();
      bCtx.moveTo(0, i);
      bCtx.lineTo(size, i);
      bCtx.stroke();
    }

    for (let gx = 0; gx < size; gx += 256) {
      for (let gy = 0; gy < size; gy += 256) {
        if ((gx / 256 + gy / 256) % 2 === 0) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.045)';
          ctx.fillRect(gx + 6, gy + 6, 244, 244);
          rCtx.fillStyle = '#444444';
          rCtx.fillRect(gx + 10, gy + 10, 236, 236);
        }
        // Corner deck rivets
        ctx.fillStyle = '#475569';
        for (const [rx, ry] of [
          [gx + 22, gy + 22],
          [gx + 234, gy + 22],
          [gx + 22, gy + 234],
          [gx + 234, gy + 234],
        ]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(half, half, 490, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(half, half, 876, 0, Math.PI * 2);
    ctx.stroke();
  }

  bCtx.restore();
  rCtx.restore();

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, bumpMap, roughnessMap };
}

export interface ArenaWorld {
  group: THREE.Group;
  update: (elapsed: number, dt: number) => void;
  dispose: () => void;
}

export function buildArenaEnvironment(
  scene: THREE.Scene,
  mapId: MapId,
  maxAnisotropy: number,
  isSoftwareGl = false
): ArenaWorld {
  const cfg = MAP_CONFIGS[mapId];
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const skyHex =
    mapId === 'volcan'
      ? 0x1c0b07
      : mapId === 'ruinas'
        ? 0x14261c
        : mapId === 'nieve'
          ? 0x162d4c
          : 0x050711;

  scene.background = new THREE.Color(skyHex);
  scene.fog = new THREE.FogExp2(skyHex, mapId === 'espacio' ? 0.0038 : mapId === 'nieve' ? 0.0068 : 0.0082);
  scene.environmentIntensity = mapId === 'nieve' ? 0.36 : 0.88;

  // Atmospheric gradient sky dome
  const skyDomeGeo = new THREE.SphereGeometry(230, 32, 20);
  const skyDomeTex = createSkyDomeTexture(mapId);
  const skyDomeMat = new THREE.MeshBasicMaterial({
    map: skyDomeTex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(skyDomeGeo, skyDomeMat);
  disposables.push(skyDomeGeo, skyDomeTex, skyDomeMat);
  group.add(skyDome);

  // Cinematic 3-point + bounce lighting rig (1 shadow caster)
  const hemi = new THREE.HemisphereLight(
    mapId === 'volcan' ? 0xffb38a : mapId === 'nieve' ? 0x7dd3fc : 0xdbeafe,
    mapId === 'volcan' ? 0x7c2d12 : mapId === 'ruinas' ? 0x14532d : mapId === 'nieve' ? 0x0f172a : 0x1e293b,
    mapId === 'nieve' ? 0.32 : 0.58
  );
  group.add(hemi);

  const keyLight = new THREE.DirectionalLight(
    mapId === 'volcan' ? 0xffedd5 : mapId === 'espacio' ? 0xe0e7ff : mapId === 'nieve' ? 0xdbeafe : 0xfffbeb,
    mapId === 'volcan' ? 1.78 : mapId === 'nieve' ? 0.76 : 1.58
  );
  keyLight.position.set(16, 30, 18);
  keyLight.castShadow = true;
  const shadowSize = isSoftwareGl ? 1024 : 2048;
  keyLight.shadow.mapSize.width = shadowSize;
  keyLight.shadow.mapSize.height = shadowSize;
  keyLight.shadow.radius = 2.6;
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 90;
  keyLight.shadow.camera.left = -24;
  keyLight.shadow.camera.right = 24;
  keyLight.shadow.camera.top = 24;
  keyLight.shadow.camera.bottom = -24;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.025;
  group.add(keyLight);

  const rimLight = new THREE.DirectionalLight(
    mapId === 'volcan' ? 0xf97316 : mapId === 'espacio' ? 0xa855f7 : 0x38bdf8,
    mapId === 'nieve' ? 0.38 : 0.76
  );
  rimLight.position.set(-18, 13, -16);
  group.add(rimLight);

  const bounceLight = new THREE.DirectionalLight(
    mapId === 'volcan' ? 0xea580c : mapId === 'ruinas' ? 0x22c55e : 0x60a5fa,
    mapId === 'nieve' ? 0.14 : 0.28
  );
  bounceLight.position.set(0, -14, 6);
  group.add(bounceLight);

  // Main Playable Platform (2048px albedo + bump + roughness)
  const texSet = createPlatformTextures(mapId, maxAnisotropy);
  disposables.push(texSet.map, texSet.bumpMap, texSet.roughnessMap);

  let platformGeo: THREE.BufferGeometry;
  if (cfg.shape === 'circle') {
    platformGeo = new THREE.CylinderGeometry(cfg.radius, cfg.radius * 0.92, 2.2, 72);
  } else if (cfg.shape === 'square') {
    const side = cfg.radius * 0.88 * 2;
    platformGeo = new THREE.BoxGeometry(side, 2.2, side);
  } else {
    platformGeo = new THREE.CylinderGeometry(cfg.radius, cfg.radius * 0.92, 2.2, 6);
  }
  disposables.push(platformGeo);

  const platformMat = new THREE.MeshPhysicalMaterial({
    map: texSet.map,
    bumpMap: texSet.bumpMap,
    bumpScale: mapId === 'nieve' ? 0.055 : 0.095,
    roughnessMap: texSet.roughnessMap,
    roughness: mapId === 'nieve' ? 0.58 : mapId === 'espacio' ? 0.42 : 0.82,
    metalness: mapId === 'espacio' ? 0.68 : 0.12,
    clearcoat: mapId === 'nieve' ? 0.18 : mapId === 'espacio' ? 0.3 : 0,
    clearcoatRoughness: mapId === 'nieve' ? 0.38 : 0.18,
  });
  disposables.push(platformMat);

  const platformMesh = new THREE.Mesh(platformGeo, platformMat);
  platformMesh.position.y = -1.1;
  platformMesh.receiveShadow = true;
  group.add(platformMesh);

  // Stepped under-chassis
  const underGeo =
    cfg.shape === 'square'
      ? new THREE.BoxGeometry(cfg.radius * 0.88 * 1.84, 1.4, cfg.radius * 0.88 * 1.84)
      : new THREE.CylinderGeometry(cfg.radius * 0.89, cfg.radius * 0.68, 1.4, cfg.shape === 'hex' ? 6 : 72);
  const underMat = new THREE.MeshStandardMaterial({
    color: mapId === 'volcan' ? '#171210' : mapId === 'ruinas' ? '#292524' : mapId === 'nieve' ? '#64748B' : '#0F172A',
    roughness: 0.72,
    metalness: mapId === 'espacio' ? 0.75 : 0.18,
  });
  disposables.push(underGeo, underMat);
  const underMesh = new THREE.Mesh(underGeo, underMat);
  underMesh.position.y = -2.85;
  group.add(underMesh);

  // Glowing Arena Perimeter Trim Ring (bloom-ready emissive)
  const trimGeo =
    cfg.shape === 'square'
      ? new THREE.BoxGeometry(cfg.radius * 0.88 * 2 + 0.34, 0.26, cfg.radius * 0.88 * 2 + 0.34)
      : new THREE.CylinderGeometry(cfg.radius + 0.22, cfg.radius + 0.22, 0.26, cfg.shape === 'hex' ? 6 : 72);
  const trimMat = new THREE.MeshStandardMaterial({
    color: cfg.accentColor,
    roughness: 0.26,
    metalness: 0.58,
    emissive: cfg.accentColor,
    emissiveIntensity: mapId === 'nieve' ? 0.72 : 1.05,
  });
  disposables.push(trimGeo, trimMat);
  const trimMesh = new THREE.Mesh(trimGeo, trimMat);
  trimMesh.position.y = -0.16;
  group.add(trimMesh);

  // Outer Anchor Beacon Pylons framing every arena
  const beaconCount = cfg.shape === 'square' ? 4 : 6;
  const pylonBodyGeo = new THREE.CylinderGeometry(0.45, 0.65, 3.8, 8);
  const pylonCoreGeo = new THREE.OctahedronGeometry(0.48, 0);
  const pylonRingGeo = new THREE.TorusGeometry(0.7, 0.08, 8, 24);
  const pylonBodyMat = new THREE.MeshStandardMaterial({
    color: mapId === 'nieve' ? '#334155' : '#1E293B',
    roughness: 0.45,
    metalness: 0.72,
  });
  const pylonGlowMat = new THREE.MeshStandardMaterial({
    color: cfg.accentColor,
    emissive: cfg.accentColor,
    emissiveIntensity: mapId === 'nieve' ? 0.95 : 1.5,
    roughness: 0.2,
  });
  disposables.push(pylonBodyGeo, pylonCoreGeo, pylonRingGeo, pylonBodyMat, pylonGlowMat);
  const floatingCores: THREE.Mesh[] = [];

  for (let i = 0; i < beaconCount; i++) {
    const a = (i / beaconCount) * Math.PI * 2 + (cfg.shape === 'square' ? Math.PI / 4 : 0);
    const dist = cfg.radius + 3.6;
    const beacon = new THREE.Group();
    beacon.position.set(Math.cos(a) * dist, -0.8, Math.sin(a) * dist);

    const body = new THREE.Mesh(pylonBodyGeo, pylonBodyMat);
    const core = new THREE.Mesh(pylonCoreGeo, pylonGlowMat);
    core.position.y = 2.7;
    const ring = new THREE.Mesh(pylonRingGeo, pylonGlowMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.95;

    floatingCores.push(core);
    beacon.add(body, core, ring);
    group.add(beacon);
  }

  // Raised center dais (Ruinas)
  if (cfg.centerDais) {
    const daisGeo = new THREE.CylinderGeometry(cfg.centerDais.radius, cfg.centerDais.radius + 0.45, cfg.centerDais.height, 42);
    const daisMat = new THREE.MeshStandardMaterial({
      color: '#A8A29E',
      bumpMap: texSet.bumpMap,
      bumpScale: 0.06,
      roughness: 0.75,
      metalness: 0.08,
    });
    const daisTrimGeo = new THREE.CylinderGeometry(cfg.centerDais.radius + 0.06, cfg.centerDais.radius + 0.06, 0.14, 42);
    disposables.push(daisGeo, daisMat, daisTrimGeo);
    const dais = new THREE.Mesh(daisGeo, daisMat);
    dais.position.y = cfg.centerDais.height / 2;
    dais.receiveShadow = true;
    dais.castShadow = true;
    const daisTrim = new THREE.Mesh(daisTrimGeo, trimMat);
    daisTrim.position.y = cfg.centerDais.height - 0.04;
    group.add(dais, daisTrim);
  }

  // Sculpted Multi-Part Obstacles
  const obsMat =
    mapId === 'nieve'
      ? new THREE.MeshPhysicalMaterial({
          color: '#2B7A9E',
          roughness: 0.28,
          metalness: 0.08,
          clearcoat: 0.32,
          clearcoatRoughness: 0.25,
        })
      : new THREE.MeshPhysicalMaterial({
          color: mapId === 'volcan' ? '#292524' : mapId === 'ruinas' ? '#78716C' : '#475569',
          roughness: mapId === 'volcan' ? 0.74 : mapId === 'ruinas' ? 0.8 : 0.3,
          metalness: mapId === 'espacio' ? 0.84 : 0.14,
          clearcoat: mapId === 'espacio' ? 0.5 : 0.1,
        });

  const capMat = new THREE.MeshStandardMaterial({
    color: cfg.accentColor,
    roughness: 0.25,
    metalness: 0.55,
    emissive: cfg.accentColor,
    emissiveIntensity: mapId === 'nieve' ? 0.85 : 1.35,
  });
  disposables.push(obsMat, capMat);

  for (const obs of cfg.obstacles) {
    const pGroup = new THREE.Group();
    const segs = mapId === 'nieve' ? 6 : 18;

    const plinthGeo = new THREE.CylinderGeometry(obs.radius * 1.04, obs.radius * 1.16, 0.36, segs);
    const plinth = new THREE.Mesh(plinthGeo, underMat);
    plinth.position.y = 0.18;
    plinth.castShadow = true;
    plinth.receiveShadow = true;

    const baseGeo = new THREE.CylinderGeometry(obs.radius * 0.82, obs.radius * 0.96, obs.height - 0.35, segs);
    const base = new THREE.Mesh(baseGeo, obsMat);
    base.position.y = (obs.height - 0.35) / 2 + 0.3;
    base.castShadow = true;
    base.receiveShadow = true;

    const ringGeo = new THREE.CylinderGeometry(obs.radius * 0.92, obs.radius * 0.92, 0.24, segs);
    const ring = new THREE.Mesh(ringGeo, capMat);
    ring.position.y = obs.height - 0.42;

    const crownGeo =
      mapId === 'nieve'
        ? new THREE.ConeGeometry(obs.radius * 0.82, 0.98, 6)
        : new THREE.CylinderGeometry(obs.radius * 0.95, obs.radius * 0.84, 0.32, segs);
    const crown = new THREE.Mesh(crownGeo, obsMat);
    crown.position.y = mapId === 'nieve' ? obs.height + 0.38 : obs.height - 0.12;
    crown.castShadow = true;

    disposables.push(plinthGeo, baseGeo, ringGeo, crownGeo);
    pGroup.add(plinth, base, ring, crown);
    pGroup.position.set(obs.x, 0, obs.z);
    group.add(pGroup);
  }

  // Per-Map Shader Effects, Ambient Particles & Background Architecture
  const animatedObjects: Array<{ mesh: THREE.Object3D; speed: number }> = [];
  const shaderTimeUniforms: Array<{ value: number }> = [];
  let particleUpdate: ((elapsed: number, dt: number) => void) | null = null;
  let asteroidUpdate: ((elapsed: number) => void) | null = null;

  if (mapId === 'volcan') {
    // Animated Flowing Molten Magma Sea (onBeforeCompile GLSL)
    const lavaTime = { value: 0 };
    shaderTimeUniforms.push(lavaTime);

    const lavaGeo = new THREE.CircleGeometry(140, 64);
    const lavaMat = new THREE.MeshStandardMaterial({
      color: '#991B1B',
      emissive: '#EA580C',
      emissiveIntensity: 1.45,
      roughness: 0.72,
    });
    lavaMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = lavaTime;
      shader.vertexShader = 'varying vec3 vWorldPos;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
      shader.fragmentShader = 'uniform float uTime;\nvarying vec3 vWorldPos;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float flow1 = sin(vWorldPos.x * 0.22 + uTime * 0.7) * cos(vWorldPos.z * 0.22 - uTime * 0.55);
        float flow2 = sin((vWorldPos.x + vWorldPos.z) * 0.45 - uTime * 1.15);
        float veins = smoothstep(0.15, 0.85, flow1 * 0.65 + flow2 * 0.35 + 0.35);
        vec3 crust = vec3(0.18, 0.04, 0.02);
        vec3 molten = vec3(1.9, 0.78, 0.14);
        totalEmissiveRadiance = mix(crust, molten, veins);`
      );
    };
    const lava = new THREE.Mesh(lavaGeo, lavaMat);
    lava.rotation.x = -Math.PI / 2;
    lava.position.y = -11;
    disposables.push(lavaGeo, lavaMat);
    group.add(lava);

    // Jagged Caldera Cliffs (InstancedMesh)
    const rockGeo = new THREE.ConeGeometry(8.5, 25, 7);
    const rockMat = new THREE.MeshStandardMaterial({ color: '#1C1917', roughness: 0.92 });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 30);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2;
      const dist = 36 + (i % 3) * 8;
      dummy.position.set(Math.cos(a) * dist, -4, Math.sin(a) * dist);
      dummy.rotation.y = a;
      dummy.scale.set(1 + (i % 3) * 0.3, 0.8 + (i % 4) * 0.25, 1);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    }
    rocks.computeBoundingSphere();
    disposables.push(rockGeo, rockMat);
    group.add(rocks);

    // Rising Magma Embers
    const count = 240;
    const pos = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 4 + Math.random() * 28;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = -9 + Math.random() * 25;
      pos[i * 3 + 2] = Math.sin(a) * r;
      speeds[i] = 1.6 + Math.random() * 2.5;
    }
    const pGeo = new THREE.BufferGeometry();
    const pAttr = new THREE.BufferAttribute(pos, 3);
    pGeo.setAttribute('position', pAttr);
    const pMat = new THREE.PointsMaterial({
      color: '#FDBA74',
      size: 0.26,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const embers = new THREE.Points(pGeo, pMat);
    disposables.push(pGeo, pMat);
    group.add(embers);
    particleUpdate = (elapsed, dt) => {
      for (let i = 0; i < count; i++) {
        pos[i * 3 + 1] += speeds[i] * dt;
        pos[i * 3] += Math.sin(elapsed * 1.4 + i) * 0.35 * dt;
        if (pos[i * 3 + 1] > 17) pos[i * 3 + 1] = -9;
      }
      pAttr.needsUpdate = true;
    };
  } else if (mapId === 'ruinas') {
    const mistGeo = new THREE.CircleGeometry(145, 48);
    const mistMat = new THREE.MeshBasicMaterial({ color: '#13291E', transparent: true, opacity: 0.85 });
    const mist = new THREE.Mesh(mistGeo, mistMat);
    mist.rotation.x = -Math.PI / 2;
    mist.position.y = -13;
    disposables.push(mistGeo, mistMat);
    group.add(mist);

    const monoGeo = new THREE.BoxGeometry(4, 24, 4);
    const monoMat = new THREE.MeshStandardMaterial({ color: '#3F4A3C', roughness: 0.88 });
    const monos = new THREE.InstancedMesh(monoGeo, monoMat, 22);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      const dist = 30 + (i % 3) * 10;
      dummy.position.set(Math.cos(a) * dist, -5, Math.sin(a) * dist);
      dummy.rotation.y = a * 0.5;
      dummy.scale.set(1, 0.8 + (i % 3) * 0.4, 1);
      dummy.updateMatrix();
      monos.setMatrixAt(i, dummy.matrix);
    }
    monos.computeBoundingSphere();
    disposables.push(monoGeo, monoMat);
    group.add(monos);

    // Floating Golden Temple Halo Rings circling high above
    const haloGeo = new THREE.TorusGeometry(cfg.radius + 5.5, 0.09, 8, 72);
    const haloMat = new THREE.MeshStandardMaterial({
      color: '#EAB308',
      emissive: '#EAB308',
      emissiveIntensity: 1.2,
      transparent: true,
      opacity: 0.65,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 10.5;
    disposables.push(haloGeo, haloMat);
    group.add(halo);
    animatedObjects.push({ mesh: halo, speed: 0.14 });

    // Golden Fireflies
    const count = 200;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 3 + Math.random() * 25;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 0.5 + Math.random() * 11;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const pGeo = new THREE.BufferGeometry();
    const pAttr = new THREE.BufferAttribute(pos, 3);
    pGeo.setAttribute('position', pAttr);
    const pMat = new THREE.PointsMaterial({
      color: '#FDE047',
      size: 0.24,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const fireflies = new THREE.Points(pGeo, pMat);
    disposables.push(pGeo, pMat);
    group.add(fireflies);
    particleUpdate = (elapsed, dt) => {
      for (let i = 0; i < count; i++) {
        pos[i * 3 + 1] += Math.sin(elapsed * 1.8 + i) * 0.45 * dt;
        pos[i * 3] += Math.cos(elapsed * 0.9 + i * 0.7) * 0.32 * dt;
      }
      pAttr.needsUpdate = true;
    };
  } else if (mapId === 'nieve') {
    const seaGeo = new THREE.CircleGeometry(150, 48);
    const seaMat = new THREE.MeshPhysicalMaterial({
      color: '#1A3049',
      roughness: 0.65,
      clearcoat: 0.2,
      clearcoatRoughness: 0.35,
    });
    const sea = new THREE.Mesh(seaGeo, seaMat);
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -14;
    disposables.push(seaGeo, seaMat);
    group.add(sea);

    const peakGeo = new THREE.ConeGeometry(10, 28, 6);
    const peakMat = new THREE.MeshStandardMaterial({ color: '#4B647E', roughness: 0.82 });
    const peaks = new THREE.InstancedMesh(peakGeo, peakMat, 24);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const dist = 36 + (i % 3) * 10;
      dummy.position.set(Math.cos(a) * dist, -5, Math.sin(a) * dist);
      dummy.rotation.y = a;
      dummy.scale.set(1.2, 0.8 + (i % 4) * 0.35, 1.2);
      dummy.updateMatrix();
      peaks.setMatrixAt(i, dummy.matrix);
    }
    peaks.computeBoundingSphere();
    disposables.push(peakGeo, peakMat);
    group.add(peaks);

    // Animated Aurora Borealis Curtain in Sky (Custom GLSL ShaderMaterial)
    const auroraTime = { value: 0 };
    shaderTimeUniforms.push(auroraTime);
    const auroraGeo = new THREE.CylinderGeometry(85, 92, 34, 64, 1, true, Math.PI * 0.65, Math.PI * 0.95);
    const auroraMat = new THREE.ShaderMaterial({
      uniforms: { uTime: auroraTime },
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.x += sin(uv.x * 12.0 + uTime * 0.55) * 3.5;
          p.z += cos(uv.x * 9.0 - uTime * 0.45) * 3.5;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float wave = sin(vUv.x * 18.0 + uTime * 0.9) * 0.5 + 0.5;
          float band = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.2, vUv.y);
          float shimmer = 0.6 + 0.4 * sin(vUv.x * 38.0 - uTime * 1.4);
          vec3 col = mix(vec3(0.05, 0.85, 0.6), vec3(0.25, 0.48, 1.05), wave);
          gl_FragColor = vec4(col * shimmer, band * 0.38);
        }
      `,
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const aurora = new THREE.Mesh(auroraGeo, auroraMat);
    aurora.position.y = 26;
    disposables.push(auroraGeo, auroraMat);
    group.add(aurora);

    // Falling Snowflakes
    const count = 220;
    const pos = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 52;
      pos[i * 3 + 1] = -2 + Math.random() * 25;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 52;
      speeds[i] = 1.8 + Math.random() * 2.0;
    }
    const pGeo = new THREE.BufferGeometry();
    const pAttr = new THREE.BufferAttribute(pos, 3);
    pGeo.setAttribute('position', pAttr);
    const pMat = new THREE.PointsMaterial({
      color: '#BAE6FD',
      size: 0.18,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const snow = new THREE.Points(pGeo, pMat);
    disposables.push(pGeo, pMat);
    group.add(snow);
    particleUpdate = (elapsed, dt) => {
      for (let i = 0; i < count; i++) {
        pos[i * 3 + 1] -= speeds[i] * dt;
        pos[i * 3] += Math.sin(elapsed + i) * 0.45 * dt;
        if (pos[i * 3 + 1] < -4) pos[i * 3 + 1] = 23;
      }
      pAttr.needsUpdate = true;
    };
  } else {
    // Deep Multi-Color Starfield + Fresnel Ringed Planet + Orbiting Asteroids + Shield Ring
    const starGeo = new THREE.BufferGeometry();
    const starCount = 1800;
    const pos = new Float32Array(starCount * 3);
    const cols = new Float32Array(starCount * 3);
    const palette = [
      new THREE.Color('#F8FAFC'),
      new THREE.Color('#BAE6FD'),
      new THREE.Color('#FDE68A'),
      new THREE.Color('#C4B5FD'),
    ];
    for (let i = 0; i < starCount; i++) {
      const r = 64 + Math.random() * 125;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const c = palette[i % palette.length];
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const starMat = new THREE.PointsMaterial({ size: 0.58, vertexColors: true });
    const stars = new THREE.Points(starGeo, starMat);
    disposables.push(starGeo, starMat);
    group.add(stars);

    const planetGeo = new THREE.SphereGeometry(14, 48, 36);
    const planetMat = new THREE.MeshStandardMaterial({
      color: '#4338CA',
      roughness: 0.52,
      metalness: 0.16,
    });
    const planet = new THREE.Mesh(planetGeo, planetMat);
    planet.position.set(-36, -6, -52);

    // Atmospheric Fresnel Halo around Planet
    const atmoGeo = new THREE.SphereGeometry(15.1, 48, 36);
    const atmoMat = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPos.xyz;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vec3 n = normalize(vNormal);
          vec3 v = normalize(vViewPos);
          float rim = clamp(1.0 - max(0.0, dot(v, n)), 0.0, 1.0);
          float fresnel = pow(max(rim, 0.0001), 3.2);
          gl_FragColor = vec4(0.35, 0.72, 1.0, fresnel * 0.58);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const atmo = new THREE.Mesh(atmoGeo, atmoMat);
    planet.add(atmo);

    const pRingGeo = new THREE.RingGeometry(18, 26.5, 64);
    const pRingMat = new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const pRing = new THREE.Mesh(pRingGeo, pRingMat);
    pRing.rotation.x = Math.PI * 0.42;
    pRing.rotation.y = 0.25;
    planet.add(pRing);
    disposables.push(planetGeo, planetMat, atmoGeo, atmoMat, pRingGeo, pRingMat);
    group.add(planet);
    animatedObjects.push({ mesh: planet, speed: 0.09 });

    // Rotating Holographic Station Ring
    const orbRingGeo = new THREE.TorusGeometry(cfg.radius + 3.2, 0.07, 8, 72);
    const orbRingMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#38BDF8',
      emissiveIntensity: 1.4,
      transparent: true,
      opacity: 0.55,
    });
    const orbRing = new THREE.Mesh(orbRingGeo, orbRingMat);
    orbRing.rotation.x = Math.PI / 2;
    orbRing.position.y = -2.2;
    disposables.push(orbRingGeo, orbRingMat);
    group.add(orbRing);
    animatedObjects.push({ mesh: orbRing, speed: -0.22 });

    // Orbiting Asteroid Belt (InstancedMesh)
    const astCount = 28;
    const astGeo = new THREE.DodecahedronGeometry(1.15, 0);
    const astMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85, metalness: 0.2 });
    const asteroids = new THREE.InstancedMesh(astGeo, astMat, astCount);
    const astDummy = new THREE.Object3D();
    const astData = Array.from({ length: astCount }, (_, i) => ({
      angle: (i / astCount) * Math.PI * 2,
      dist: 30 + (i % 4) * 5.5,
      y: -5 + ((i * 7) % 11) - 5,
      speed: 0.045 + (i % 3) * 0.02,
      scale: 0.65 + (i % 4) * 0.35,
    }));
    for (let i = 0; i < astCount; i++) {
      const d = astData[i];
      astDummy.position.set(Math.cos(d.angle) * d.dist, d.y, Math.sin(d.angle) * d.dist);
      astDummy.scale.setScalar(d.scale);
      astDummy.updateMatrix();
      asteroids.setMatrixAt(i, astDummy.matrix);
    }
    asteroids.computeBoundingSphere();
    disposables.push(astGeo, astMat);
    group.add(asteroids);

    asteroidUpdate = (elapsed) => {
      for (let i = 0; i < astCount; i++) {
        const d = astData[i];
        const a = d.angle + elapsed * d.speed;
        astDummy.position.set(Math.cos(a) * d.dist, d.y + Math.sin(elapsed + i) * 0.35, Math.sin(a) * d.dist);
        astDummy.rotation.set(elapsed * 0.4 + i, elapsed * 0.6, 0);
        astDummy.scale.setScalar(d.scale);
        astDummy.updateMatrix();
        asteroids.setMatrixAt(i, astDummy.matrix);
      }
      asteroids.instanceMatrix.needsUpdate = true;
    };
  }

  scene.add(group);

  return {
    group,
    update: (elapsed, dt) => {
      for (const obj of animatedObjects) {
        obj.mesh.rotation.y += obj.speed * dt;
      }
      for (const u of shaderTimeUniforms) {
        u.value = elapsed;
      }
      for (let i = 0; i < floatingCores.length; i++) {
        floatingCores[i].rotation.y += dt * 1.4;
        floatingCores[i].position.y = 2.7 + Math.sin(elapsed * 2.2 + i) * 0.16;
      }
      particleUpdate?.(elapsed, dt);
      asteroidUpdate?.(elapsed);
    },
    dispose: () => {
      scene.remove(group);
      for (const d of disposables) d.dispose();
    },
  };
}
