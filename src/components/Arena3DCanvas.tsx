import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildArenaEnvironment } from '../engine/arenaBuilder';
import { buildCharacterMesh, type CharacterRig } from '../engine/characterBuilder';
import { soundEngine } from '../engine/soundEffects';
import { COSMETIC_CATALOG, type MapId, type MatchStateSnapshot, type PlayerInputState } from '../types/game';

interface Arena3DCanvasProps {
  mapId: MapId;
  localPlayerId: string;
  snapshotRef: React.MutableRefObject<MatchStateSnapshot | null>;
  spectateTargetId: string | null;
  onSendInput: (input: PlayerInputState) => void;
  onRightClickLeave?: () => void;
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createNameplateSprite(name: string, team: string, isLocal: boolean): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 384, 96);

  ctx.fillStyle =
    team === 'red'
      ? 'rgba(220, 38, 38, 0.88)'
      : team === 'blue'
        ? 'rgba(37, 99, 235, 0.88)'
        : isLocal
          ? 'rgba(245, 158, 11, 0.94)'
          : 'rgba(15, 23, 42, 0.86)';
  ctx.beginPath();
  ctx.roundRect(24, 18, 336, 60, 15);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.font = 'bold 33px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = isLocal && team === 'none' ? '#090D16' : '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.slice(0, 14), 192, 49);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.2, 0.55, 1);
  sprite.position.set(0, 2.35, 0);
  return sprite;
}

const stickerMatCache = new Map<string, THREE.SpriteMaterial>();

function getStickerMaterial(stickerId: string): THREE.SpriteMaterial {
  const existing = stickerMatCache.get(stickerId);
  if (existing) return existing;

  const item = COSMETIC_CATALOG.find((c) => c.id === stickerId);
  const symbol = item?.stickerSymbol || '⭐';
  const label = item?.stickerLabel || 'STICKER';
  const c1 = item?.primaryColor || '#F59E0B';
  const c2 = item?.secondaryColor || '#1E293B';

  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 240;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 384, 240);

  // Rounded badge with pointer tail
  const grad = ctx.createLinearGradient(24, 18, 360, 192);
  grad.addColorStop(0, c1);
  grad.addColorStop(1, c2);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(33, 18, 318, 168, 39);
  ctx.fill();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 8;
  ctx.stroke();

  // Speech pointer triangle
  ctx.fillStyle = c2;
  ctx.beginPath();
  ctx.moveTo(168, 183);
  ctx.lineTo(216, 183);
  ctx.lineTo(192, 225);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Sticker symbol + bold label
  ctx.font = '82px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 192, 84);

  ctx.font = '900 42px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 6;
  ctx.fillText(label, 192, 150);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  stickerMatCache.set(stickerId, mat);
  return mat;
}

export function Arena3DCanvas({
  mapId,
  localPlayerId,
  snapshotRef,
  spectateTargetId,
  onSendInput,
  onRightClickLeave,
}: Arena3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const inputCallbackRef = useRef(onSendInput);
  inputCallbackRef.current = onSendInput;
  const rightClickLeaveRef = useRef(onRightClickLeave);
  rightClickLeaveRef.current = onRightClickLeave;
  const spectateRef = useRef(spectateTargetId);
  spectateRef.current = spectateTargetId;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = mapId === 'nieve' ? 0.82 : 0.94;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.domElement.tabIndex = 0;
    renderer.domElement.style.outline = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      55,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.3,
      420
    );
    camera.position.set(0, 14, 21);
    camera.lookAt(0, 0, 0);

    const w0 = container.clientWidth || window.innerWidth;
    const h0 = container.clientHeight || window.innerHeight;
    const arena = buildArenaEnvironment(
      scene,
      mapId,
      renderer.capabilities.getMaxAnisotropy(),
      isSoftwareGl
    );

    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let msaaTarget: THREE.WebGLRenderTarget | null = null;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
      const pr = renderer.getPixelRatio();
      msaaTarget = new THREE.WebGLRenderTarget(Math.floor(w0 * pr), Math.floor(h0 * pr), {
        type: THREE.HalfFloatType,
        samples: 4,
      });
      composer = new EffectComposer(renderer, msaaTarget);
      composer.setPixelRatio(pr);
      composer.setSize(w0, h0);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(w0 / 2, h0 / 2),
        mapId === 'nieve' ? 0.08 : 0.22,
        0.34,
        mapId === 'nieve' ? 0.99 : 0.96
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    }

    // Actor mesh registry
    const actorMap = new Map<
      string,
      {
        rig: CharacterRig;
        stickerSprite: THREE.Sprite;
        activeStickerId: string | null;
        stickerPopAge: number;
        targetPos: THREE.Vector3;
        targetYaw: number;
        loadoutKey: string;
        teamKey: string;
        wasAlive: boolean;
      }
    >();

    // Slap shockwave ring + 3D spark burst pools
    const fxList: Array<{ mesh: THREE.Mesh; age: number; maxAge: number }> = [];
    const sparkList: Array<{
      mesh: THREE.Mesh;
      vx: number;
      vy: number;
      vz: number;
      age: number;
      maxAge: number;
    }> = [];
    const sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
    const seenEventIds = new Set<string>();
    let cameraShake = 0;

    function spawnSlapWave(x: number, y: number, z: number, hit: boolean, dodged: boolean) {
      const geo = new THREE.RingGeometry(0.35, hit ? 1.65 : 1.05, 32);
      const mat = new THREE.MeshBasicMaterial({
        color: dodged ? '#38BDF8' : hit ? '#F59E0B' : '#E2E8F0',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.rotation.x = -Math.PI / 2;
      scene.add(mesh);
      fxList.push({ mesh, age: 0, maxAge: 0.34 });

      if (hit) {
        const coreGeo = new THREE.RingGeometry(0.15, 0.85, 24);
        const coreMat = new THREE.MeshBasicMaterial({
          color: '#FEF08A',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
        });
        const core = new THREE.Mesh(coreGeo, coreMat);
        core.position.set(x, y + 0.04, z);
        core.rotation.x = -Math.PI / 2;
        scene.add(core);
        fxList.push({ mesh: core, age: 0, maxAge: 0.22 });

        // 10 radial glowing impact sparks
        for (let s = 0; s < 10; s++) {
          const angle = (s / 10) * Math.PI * 2 + Math.random() * 0.4;
          const speed = 5.5 + Math.random() * 5.0;
          const sMat = new THREE.MeshBasicMaterial({
            color: s % 2 === 0 ? '#FEF08A' : '#FB923C',
            transparent: true,
            opacity: 1,
          });
          const sMesh = new THREE.Mesh(sparkGeo, sMat);
          sMesh.position.set(x, y + 0.85, z);
          scene.add(sMesh);
          sparkList.push({
            mesh: sMesh,
            vx: Math.cos(angle) * speed,
            vy: 3.2 + Math.random() * 3.8,
            vz: Math.sin(angle) * speed,
            age: 0,
            maxAge: 0.32 + Math.random() * 0.14,
          });
        }
      }
    }

    // Input state
    const keys: Record<string, boolean> = {};
    let pendingJump = false;
    let pendingSlap = false;
    let pendingDodge = false;
    let camYaw = 0;
    let isDraggingCam = false;
    let lastMouseX = 0;

    const clearKeys = () => {
      for (const k of Object.keys(keys)) {
        keys[k] = false;
      }
      pendingJump = false;
      pendingSlap = false;
      pendingDodge = false;
      sendCurrentInput();
    };

    function sendCurrentInput() {
      let rawX = 0;
      let rawZ = 0;
      if (keys['KeyW'] || keys['w'] || keys['ArrowUp']) rawZ -= 1;
      if (keys['KeyS'] || keys['s'] || keys['ArrowDown']) rawZ += 1;
      if (keys['KeyA'] || keys['a'] || keys['ArrowLeft']) rawX -= 1;
      if (keys['KeyD'] || keys['d'] || keys['ArrowRight']) rawX += 1;

      const cos = Math.cos(camYaw);
      const sin = Math.sin(camYaw);
      const moveX = rawX * cos + rawZ * sin;
      const moveZ = -rawX * sin + rawZ * cos;

      inputCallbackRef.current({
        moveX,
        moveZ,
        jump: pendingJump,
        slap: pendingSlap,
        dodge: pendingDodge,
      });
      pendingJump = false;
      pendingSlap = false;
      pendingDodge = false;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const code = e.code;
      const key = e.key.toLowerCase();
      if (
        code === 'Space' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        e.preventDefault();
      }
      const wasPressed = Boolean(keys[code] || keys[key]);
      if (!wasPressed) {
        if (code === 'Space' || key === ' ') {
          pendingJump = true;
        } else if (code === 'KeyQ' || key === 'q') {
          pendingDodge = true;
        }
      }
      keys[code] = true;
      keys[key] = true;
      if (!wasPressed) {
        sendCurrentInput();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Meta') {
        clearKeys();
        return;
      }
      keys[e.code] = false;
      keys[e.key.toLowerCase()] = false;
      sendCurrentInput();
    };

    const onPointerDown = (e: PointerEvent) => {
      renderer.domElement.focus({ preventScroll: true });
      if (e.button === 0) {
        pendingSlap = true;
        sendCurrentInput();
      } else if (e.button === 1) {
        e.preventDefault();
        isDraggingCam = true;
        lastMouseX = e.clientX;
      } else if (e.button === 2) {
        e.preventDefault();
        rightClickLeaveRef.current?.();
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDraggingCam) return;
      const dx = e.clientX - lastMouseX;
      lastMouseX = e.clientX;
      camYaw -= dx * 0.006;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.button === 1) {
        isDraggingCam = false;
      }
    };
    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    document.addEventListener('visibilitychange', clearKeys);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) {
        composer.setSize(w, h);
      }
      if (bloomPass) {
        bloomPass.resolution.set(w / 2, h / 2);
      }
    };
    window.addEventListener('resize', onResize);

    // Pre-allocated vectors for GC-free loop
    const _camDesired = new THREE.Vector3();
    const _lookTarget = new THREE.Vector3();
    const _currentLook = new THREE.Vector3(0, 1, 0);
    const clock = new THREE.Clock();
    let lastInputSent = 0;
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;

      arena.update(elapsed, dt);

      // Send local input at ~30Hz
      if (elapsed - lastInputSent >= 0.032) {
        lastInputSent = elapsed;
        sendCurrentInput();
      }

      const snap = snapshotRef.current;
      if (snap) {
        // Process slap sound & visual events
        const localEntry = actorMap.get(localPlayerId);
        for (const ev of snap.events) {
          if (seenEventIds.has(ev.id)) continue;
          seenEventIds.add(ev.id);
          if (seenEventIds.size > 150) seenEventIds.clear();
          spawnSlapWave(ev.x, ev.y, ev.z, ev.hit, ev.dodged);
          if (ev.hit) {
            const nearLocal =
              localEntry &&
              Math.hypot(localEntry.rig.root.position.x - ev.x, localEntry.rig.root.position.z - ev.z) < 6;
            if (ev.attackerId === localPlayerId || nearLocal) {
              cameraShake = Math.min(0.45, cameraShake + 0.28);
            }
          }
          if (ev.attackerId === localPlayerId || ev.hit) {
            soundEngine.playSlap(ev.hit);
          }
        }

        const activeIds = new Set<string>();
        for (const actor of snap.actors) {
          activeIds.add(actor.id);
          const loadoutKey = `${actor.loadout.suit}|${actor.loadout.hat}|${actor.loadout.accessory}`;
          let entry = actorMap.get(actor.id);

          if (!entry || entry.loadoutKey !== loadoutKey || entry.teamKey !== actor.team) {
            if (entry) {
              scene.remove(entry.rig.root);
            }
            const rig = buildCharacterMesh(actor.loadout, actor.team);
            rig.root.add(createNameplateSprite(actor.username, actor.team, actor.id === localPlayerId));
            const stickerSprite = new THREE.Sprite(getStickerMaterial('sticker_gg'));
            stickerSprite.position.set(0, 3.35, 0);
            stickerSprite.scale.set(2.1, 1.32, 1);
            stickerSprite.visible = false;
            rig.root.add(stickerSprite);
            rig.root.position.set(actor.x, actor.y, actor.z);
            scene.add(rig.root);
            entry = {
              rig,
              stickerSprite,
              activeStickerId: null,
              stickerPopAge: 0,
              targetPos: new THREE.Vector3(actor.x, actor.y, actor.z),
              targetYaw: actor.yaw,
              loadoutKey,
              teamKey: actor.team,
              wasAlive: actor.alive,
            };
            actorMap.set(actor.id, entry);
          }

          // Overhead Sticker Update
          const nextStickerId = actor.activeStickerId || null;
          if (nextStickerId && actor.alive) {
            if (entry.activeStickerId !== nextStickerId) {
              entry.activeStickerId = nextStickerId;
              entry.stickerPopAge = 0;
              entry.stickerSprite.material = getStickerMaterial(nextStickerId);
              soundEngine.playSticker();
            }
            entry.stickerPopAge += dt;
            const popScale = Math.min(1, entry.stickerPopAge / 0.14);
            const bounce = 1 + Math.sin(Math.min(1, entry.stickerPopAge / 0.25) * Math.PI) * 0.18;
            entry.stickerSprite.visible = true;
            entry.stickerSprite.scale.set(2.15 * popScale * bounce, 1.35 * popScale * bounce, 1);
            entry.stickerSprite.position.y = 3.32 + Math.sin(elapsed * 5) * 0.08;
          } else {
            entry.activeStickerId = null;
            entry.stickerSprite.visible = false;
          }

          if (entry.wasAlive && !actor.alive && actor.id === localPlayerId) {
            soundEngine.playFall();
          }
          const justRespawned = !entry.wasAlive && actor.alive;
          entry.wasAlive = actor.alive;

          entry.targetPos.set(actor.x, actor.y, actor.z);
          entry.targetYaw = actor.yaw;

          if (justRespawned) {
            entry.rig.root.position.set(actor.x, actor.y, actor.z);
            entry.rig.bodyGroup.rotation.y = actor.yaw;
          } else {
            const smooth = 1 - Math.exp(-18 * dt);
            entry.rig.root.position.lerp(entry.targetPos, smooth);

            // Shortest-angle yaw lerp
            let yDiff = entry.targetYaw - entry.rig.bodyGroup.rotation.y;
            while (yDiff > Math.PI) yDiff -= Math.PI * 2;
            while (yDiff < -Math.PI) yDiff += Math.PI * 2;
            entry.rig.bodyGroup.rotation.y += yDiff * smooth;
          }

          entry.rig.root.visible = actor.alive || actor.y > -12;

          // Limb & action animations
          const speed = Math.hypot(actor.vx, actor.vz);
          const runSwing = speed > 0.6 ? Math.sin(elapsed * 14) * Math.min(0.8, speed * 0.08) : 0;
          entry.rig.leftLegPivot.rotation.x = runSwing;
          entry.rig.rightLegPivot.rotation.x = -runSwing;
          entry.rig.leftArmPivot.rotation.x = -runSwing * 0.7;

          if (actor.slapAnim > 0) {
            const p = actor.slapAnim / 0.28;
            entry.rig.rightArmPivot.rotation.x = -Math.PI * 0.55;
            entry.rig.rightArmPivot.rotation.y = Math.sin(p * Math.PI) * 1.1;
          } else {
            entry.rig.rightArmPivot.rotation.x = runSwing * 0.7;
            entry.rig.rightArmPivot.rotation.y = 0;
          }

          entry.rig.dodgeAura.visible = actor.dodgeActive;
          if (actor.dodgeActive) {
            entry.rig.dodgeAura.rotation.y += dt * 12;
          }

          const flashOn = actor.hitFlash > 0;
          for (const m of entry.rig.materialsToFlash) {
            m.emissive.setHex(flashOn ? 0xffffff : 0x000000);
            m.emissiveIntensity = flashOn ? 0.55 : 0;
          }
        }

        // Remove departed actors
        for (const [id, entry] of actorMap.entries()) {
          if (!activeIds.has(id)) {
            scene.remove(entry.rig.root);
            actorMap.delete(id);
          }
        }

        // Camera follow target: local player if alive, or spectated target, or center overview
        const localActorAlive = snap.actors.find((a) => a.id === localPlayerId && a.alive);
        const focusId =
          localActorAlive?.id ||
          (snap.mode === 'practica'
            ? null
            : (spectateRef.current && snap.actors.find((a) => a.id === spectateRef.current && a.alive)?.id) ||
              snap.actors.find((a) => a.alive)?.id ||
              null);

        const focusEntry = focusId ? actorMap.get(focusId) : null;
        if (focusEntry) {
          const p = focusEntry.rig.root.position;
          _lookTarget.set(p.x, Math.max(-1, p.y + 1.1), p.z);
          _camDesired.set(
            p.x + Math.sin(camYaw) * 13.5,
            Math.max(4, p.y + 9.2),
            p.z + Math.cos(camYaw) * 13.5
          );
        } else {
          _lookTarget.set(0, 0.8, 0);
          _camDesired.set(Math.sin(camYaw) * 18, 14, Math.cos(camYaw) * 18);
        }

        const camSmooth = 1 - Math.exp(-7 * dt);
        camera.position.lerp(_camDesired, camSmooth);
        if (cameraShake > 0.005) {
          camera.position.x += (Math.random() - 0.5) * cameraShake;
          camera.position.y += (Math.random() - 0.5) * cameraShake * 0.7;
          cameraShake *= Math.exp(-14 * dt);
        } else {
          cameraShake = 0;
        }
        _currentLook.lerp(_lookTarget, camSmooth);
        camera.lookAt(_currentLook);
      }

      // Update FX rings
      for (let i = fxList.length - 1; i >= 0; i--) {
        const fx = fxList[i];
        fx.age += dt;
        const t = fx.age / fx.maxAge;
        if (t >= 1) {
          scene.remove(fx.mesh);
          fx.mesh.geometry.dispose();
          (fx.mesh.material as THREE.Material).dispose();
          fxList.splice(i, 1);
        } else {
          fx.mesh.scale.setScalar(1 + t * 1.9);
          (fx.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
        }
      }

      // Update 3D spark bursts
      for (let i = sparkList.length - 1; i >= 0; i--) {
        const sp = sparkList[i];
        sp.age += dt;
        const t = sp.age / sp.maxAge;
        if (t >= 1) {
          scene.remove(sp.mesh);
          (sp.mesh.material as THREE.Material).dispose();
          sparkList.splice(i, 1);
        } else {
          sp.vy -= 18 * dt;
          sp.mesh.position.x += sp.vx * dt;
          sp.mesh.position.y += sp.vy * dt;
          sp.mesh.position.z += sp.vz * dt;
          sp.mesh.rotation.x += dt * 12;
          sp.mesh.rotation.y += dt * 10;
          sp.mesh.scale.setScalar(1 - t * 0.7);
          (sp.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - t;
        }
      }

      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      document.removeEventListener('visibilitychange', clearKeys);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      sparkGeo.dispose();
      for (const fx of fxList) {
        fx.mesh.geometry.dispose();
        (fx.mesh.material as THREE.Material).dispose();
      }
      for (const sp of sparkList) {
        (sp.mesh.material as THREE.Material).dispose();
      }
      composer?.dispose();
      msaaTarget?.dispose();
      arena.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [mapId, localPlayerId]);

  return (
    <div
      ref={mountRef}
      className="w-full h-full relative select-none cursor-crosshair"
    />
  );
}
