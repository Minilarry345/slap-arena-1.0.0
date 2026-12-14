import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildCharacterMesh } from '../engine/characterBuilder';
import type { PlayerLoadout } from '../types/game';

interface CharacterPreview3DProps {
  loadout: PlayerLoadout;
  heightClass?: string;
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

export function CharacterPreview3D({ loadout, heightClass = 'h-80' }: CharacterPreview3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const charRootRef = useRef<THREE.Group | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const w0 = container.clientWidth || 320;
    const h0 = container.clientHeight || 320;
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(w0, h0);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B101D');
    scene.environmentIntensity = 0.92;
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      40,
      (container.clientWidth || 320) / (container.clientHeight || 320),
      0.1,
      50
    );
    camera.position.set(1.8, 2.0, 3.8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.0, 0);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.autoRotate = !isSoftwareGl;
    controls.autoRotateSpeed = 1.8;
    controls.minPolarAngle = Math.PI * 0.28;
    controls.maxPolarAngle = Math.PI * 0.56;

    // 3-point studio lighting + pedestal
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 0.58);
    const key = new THREE.DirectionalLight(0xfffbeb, 1.52);
    key.position.set(3, 5.5, 4);
    key.castShadow = true;
    key.shadow.mapSize.width = 1024;
    key.shadow.mapSize.height = 1024;
    key.shadow.radius = 2;
    key.shadow.bias = -0.0005;
    const rim = new THREE.DirectionalLight(0xf59e0b, 0.82);
    rim.position.set(-4, 3.2, -3);
    const coolFill = new THREE.DirectionalLight(0x38bdf8, 0.42);
    coolFill.position.set(3.5, 1.5, -4);
    scene.add(hemi, key, rim, coolFill);

    const plinthGeo = new THREE.CylinderGeometry(1.15, 1.25, 0.22, 48);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      roughness: 0.32,
      metalness: 0.68,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.11;
    plinth.receiveShadow = true;
    const trimGeo = new THREE.TorusGeometry(1.16, 0.025, 10, 48);
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#F59E0B',
      emissive: '#F59E0B',
      emissiveIntensity: 1.25,
      roughness: 0.25,
    });
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.0;
    scene.add(plinth, trim);

    const initialRig = buildCharacterMesh(loadout, 'none');
    charRootRef.current = initialRig.root;
    scene.add(initialRig.root);

    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let msaaTarget: THREE.WebGLRenderTarget | null = null;
    if (!isSoftwareGl) {
      const pr = renderer.getPixelRatio();
      msaaTarget = new THREE.WebGLRenderTarget(Math.floor(w0 * pr), Math.floor(h0 * pr), {
        type: THREE.HalfFloatType,
        samples: 4,
      });
      composer = new EffectComposer(renderer, msaaTarget);
      composer.setPixelRatio(pr);
      composer.setSize(w0, h0);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(w0 / 2, h0 / 2), 0.18, 0.32, 0.96);
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    }

    let disposed = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;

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

    function drawScene() {
      if (composer) composer.render();
      else renderer.render(scene, camera);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        controls.update();
        drawScene();
        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }
    requestRenderRef.current = requestRender;

    controls.addEventListener('change', requestRender);
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 320;
      const h = container.clientHeight || 320;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) composer.setSize(w, h);
      if (bloomPass) bloomPass.resolution.set(w / 2, h / 2);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    // Continuous smooth turntable on GPU, on-demand on software WebGL
    function gpuLoop() {
      if (disposed) return;
      controls.update();
      drawScene();
      frameId = requestAnimationFrame(gpuLoop);
    }

    if (isSoftwareGl) {
      requestRender();
    } else {
      frameId = requestAnimationFrame(gpuLoop);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.removeEventListener('change', requestRender);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      composer?.dispose();
      msaaTarget?.dispose();
      plinthGeo.dispose();
      plinthMat.dispose();
      trimGeo.dispose();
      trimMat.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (charRootRef.current) {
      scene.remove(charRootRef.current);
      charRootRef.current.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    }
    const rig = buildCharacterMesh(loadout, 'none');
    charRootRef.current = rig.root;
    scene.add(rig.root);
    requestRenderRef.current?.();
  }, [loadout.suit, loadout.hat, loadout.accessory]);

  return (
    <div
      ref={mountRef}
      className={`w-full ${heightClass} rounded-xl bg-gradient-to-b from-slate-900/90 to-[#0B0D12] border border-white/10 cursor-grab active:cursor-grabbing`}
    />
  );
}
