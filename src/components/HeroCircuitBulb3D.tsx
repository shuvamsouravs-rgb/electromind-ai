import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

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

function createPcbTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1f1040';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 14; i++) {
    const y = 40 + i * 32;
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.lineTo(140 + (i % 4) * 35, y);
    ctx.lineTo(180 + (i % 4) * 35, y + (i % 2 === 0 ? 18 : -18));
    ctx.lineTo(492, y + (i % 2 === 0 ? 18 : -18));
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(168, 85, 247, 0.72)';
  ctx.lineWidth = 5;
  ctx.strokeRect(170, 170, 172, 172);
  ctx.fillStyle = '#2d1660';
  ctx.fillRect(174, 174, 164, 164);

  for (let i = 0; i < 24; i++) {
    const x = 60 + ((i * 89) % 390);
    const y = 60 + ((i * 137) % 390);
    ctx.fillStyle = i % 2 === 0 ? '#38BDF8' : '#F472D0';
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.3, 'rgba(168,85,247,0.85)');
  grad.addColorStop(0.65, 'rgba(56,189,248,0.35)');
  grad.addColorStop(1, 'rgba(56,189,248,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(76, 29, 149, 0.34)');
  grad.addColorStop(0.55, 'rgba(109, 40, 217, 0.14)');
  grad.addColorStop(1, 'rgba(109, 40, 217, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const _dummy = new THREE.Object3D();

export function HeroCircuitBulb3D() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallback(true);
      return;
    }

    const width = Math.max(260, container.clientWidth);
    const height = Math.max(320, container.clientHeight);
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0, 0.45, 7.6);
    camera.lookAt(0, 0.1, 0);

    // Procedural studio reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Balanced warm/cool + violet/cyan studio rig
    const hemi = new THREE.HemisphereLight('#F5F3FF', '#4C1D95', 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFFFFF', 1.65);
    keyLight.position.set(4.5, 6.0, 5.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimViolet = new THREE.DirectionalLight('#A855F7', 1.35);
    rimViolet.position.set(-4.5, 2.5, -3.5);
    scene.add(rimViolet);

    const rimCyan = new THREE.DirectionalLight('#38BDF8', 1.15);
    rimCyan.position.set(3.8, -1.2, -3.0);
    scene.add(rimCyan);

    const coreLight = new THREE.PointLight('#38BDF8', 2.8, 6.5, 1.5);
    coreLight.position.set(0, 0.72, 0.15);
    scene.add(coreLight);

    const pinkAccent = new THREE.PointLight('#F472D0', 1.6, 5.0, 1.6);
    pinkAccent.position.set(-0.5, 1.15, 0.5);
    scene.add(pinkAccent);

    // Composite hero assembly
    const bulbGroup = new THREE.Group();
    bulbGroup.position.set(0, 0.15, 0);
    scene.add(bulbGroup);

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // 1. Edison Screw Base (sinusoidal lathe)
    const screwPts: THREE.Vector2[] = [];
    for (let i = 0; i <= 42; i++) {
      const t = i / 42;
      const y = -1.72 + t * 0.88;
      const thread = t > 0.12 && t < 0.9 ? Math.sin(t * Math.PI * 12) * 0.045 : 0;
      const r = (t < 0.1 ? 0.36 + t * 2.2 : 0.58 + (t - 0.1) * 0.09) + thread;
      screwPts.push(new THREE.Vector2(r, y));
    }
    const screwGeo = track(new THREE.LatheGeometry(screwPts, 48));
    const screwMat = track(
      new THREE.MeshStandardMaterial({
        color: '#D8CEF2',
        metalness: 0.92,
        roughness: 0.22,
      })
    );
    const screwBase = new THREE.Mesh(screwGeo, screwMat);
    bulbGroup.add(screwBase);

    // 2. Contact tip + dark insulator ring
    const insulatorGeo = track(new THREE.CylinderGeometry(0.42, 0.3, 0.18, 32));
    const insulatorMat = track(
      new THREE.MeshStandardMaterial({
        color: '#2B1650',
        metalness: 0.1,
        roughness: 0.72,
      })
    );
    const insulator = new THREE.Mesh(insulatorGeo, insulatorMat);
    insulator.position.y = -1.78;
    bulbGroup.add(insulator);

    const tipGeo = track(new THREE.SphereGeometry(0.18, 24, 16));
    const tipMat = track(
      new THREE.MeshStandardMaterial({
        color: '#F472D0',
        metalness: 0.85,
        roughness: 0.25,
        emissive: '#8B5CF6',
        emissiveIntensity: 0.3,
      })
    );
    const tip = new THREE.Mesh(tipGeo, tipMat);
    tip.position.y = -1.92;
    bulbGroup.add(tip);

    // 3. Neck collar ring
    const collarGeo = track(new THREE.TorusGeometry(0.68, 0.048, 16, 48));
    const collarMat = track(
      new THREE.MeshStandardMaterial({
        color: '#8B5CF6',
        metalness: 0.8,
        roughness: 0.28,
        emissive: '#6D28D9',
        emissiveIntensity: 0.45,
      })
    );
    const collar = new THREE.Mesh(collarGeo, collarMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = -0.82;
    bulbGroup.add(collar);

    // 4. Inner glass stem + support wires
    const stemGeo = track(new THREE.CylinderGeometry(0.1, 0.22, 1.05, 24));
    const stemMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#C4B5FD',
        transparent: true,
        opacity: 0.42,
        roughness: 0.12,
        metalness: 0.05,
        depthWrite: false,
      })
    );
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.y = -0.25;
    bulbGroup.add(stem);

    const leadMat = track(
      new THREE.MeshStandardMaterial({
        color: '#38BDF8',
        metalness: 0.88,
        roughness: 0.2,
        emissive: '#0284C7',
        emissiveIntensity: 0.75,
      })
    );
    [-1, 1].forEach((side) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.09, -0.78, 0),
        new THREE.Vector3(side * 0.28, -0.15, side * 0.08),
        new THREE.Vector3(side * 0.42, 0.55, 0),
      ]);
      const wireGeo = track(new THREE.TubeGeometry(curve, 24, 0.024, 10, false));
      bulbGroup.add(new THREE.Mesh(wireGeo, leadMat));
    });

    // 5. Miniature glowing PCB wafer inside the core
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const pcbTex = track(createPcbTexture(maxAniso));
    const pcbGeo = track(new THREE.BoxGeometry(0.92, 0.08, 0.72));
    const pcbMat = track(
      new THREE.MeshStandardMaterial({
        map: pcbTex,
        emissive: '#38BDF8',
        emissiveMap: pcbTex,
        emissiveIntensity: 0.55,
        roughness: 0.35,
        metalness: 0.55,
      })
    );
    const pcb = new THREE.Mesh(pcbGeo, pcbMat);
    pcb.position.set(0, 0.16, 0);
    bulbGroup.add(pcb);

    // 6. Glowing Circuit Brain (layered neural filament tubes + instanced nodes)
    const brainGroup = new THREE.Group();
    brainGroup.position.set(0, 0.88, 0);
    bulbGroup.add(brainGroup);

    const filamentMatCyan = track(
      new THREE.MeshStandardMaterial({
        color: '#67E8F9',
        emissive: '#38BDF8',
        emissiveIntensity: 1.45,
        roughness: 0.25,
        metalness: 0.4,
      })
    );
    const filamentMatViolet = track(
      new THREE.MeshStandardMaterial({
        color: '#DDD6FE',
        emissive: '#A855F7',
        emissiveIntensity: 1.25,
        roughness: 0.25,
        metalness: 0.35,
      })
    );
    const filamentMatPink = track(
      new THREE.MeshStandardMaterial({
        color: '#FBCFE8',
        emissive: '#F472D0',
        emissiveIntensity: 1.2,
        roughness: 0.3,
        metalness: 0.3,
      })
    );

    const lobeCoords: Array<THREE.Vector3> = [];
    const mats = [filamentMatCyan, filamentMatViolet, filamentMatPink];

    [-1, 1].forEach((hemiSide) => {
      for (let i = 0; i < 6; i++) {
        const pts: THREE.Vector3[] = [];
        const phase = i * 1.05;
        for (let s = 0; s <= 10; s++) {
          const u = s / 10;
          const ang = u * Math.PI * 1.4 + phase;
          const rx = hemiSide * (0.24 + Math.sin(u * Math.PI) * 0.34);
          const ry = Math.cos(ang * 0.85) * 0.44 + (u - 0.5) * 0.22;
          const rz = Math.sin(ang) * 0.52;
          const v = new THREE.Vector3(rx, ry, rz);
          pts.push(v);
          if (s % 3 === 0) lobeCoords.push(v.clone());
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const tubeGeo = track(new THREE.TubeGeometry(curve, 32, 0.026, 8, false));
        brainGroup.add(new THREE.Mesh(tubeGeo, mats[i % mats.length]));
      }
    });

    // Instanced glowing synapse nodes
    const nodeGeo = track(new THREE.SphereGeometry(0.052, 12, 12));
    const nodeMat = track(
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        emissive: '#38BDF8',
        emissiveIntensity: 1.8,
        roughness: 0.15,
        metalness: 0.2,
      })
    );
    const synapseMesh = new THREE.InstancedMesh(nodeGeo, nodeMat, lobeCoords.length);
    lobeCoords.forEach((p, idx) => {
      _dummy.position.copy(p);
      const scale = 0.72 + (idx % 3) * 0.26;
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      synapseMesh.setMatrixAt(idx, _dummy.matrix);
    });
    synapseMesh.instanceMatrix.needsUpdate = true;
    synapseMesh.computeBoundingSphere();
    brainGroup.add(synapseMesh);

    // Subtle holographic gyro ring around the brain
    const ringGeo = track(new THREE.TorusGeometry(1.06, 0.012, 10, 72));
    const ringMat = track(
      new THREE.MeshBasicMaterial({
        color: '#38BDF8',
        transparent: true,
        opacity: 0.55,
      })
    );
    const gyroRing = new THREE.Mesh(ringGeo, ringMat);
    gyroRing.rotation.x = Math.PI * 0.38;
    gyroRing.rotation.y = Math.PI * 0.15;
    gyroRing.position.y = 0.78;
    bulbGroup.add(gyroRing);

    // 7. Outer Optical Glass Bulb Envelope (LatheGeometry, depthWrite: false)
    const bulbPts: THREE.Vector2[] = [];
    for (let i = 0; i <= 50; i++) {
      const t = i / 50;
      let r: number;
      let y: number;
      if (t < 0.26) {
        const u = t / 0.26;
        y = -0.82 + u * 0.85;
        r = 0.66 + Math.pow(u, 1.55) * 0.68;
      } else {
        const u = (t - 0.26) / 0.74;
        const theta = u * (Math.PI * 0.62);
        y = 0.03 + Math.sin(theta) * 1.98;
        r = Math.max(0.01, Math.cos((u - 0.08) * Math.PI * 0.54) * 1.48);
        if (u > 0.86) {
          const cap = (u - 0.86) / 0.14;
          r *= Math.sqrt(Math.max(0, 1 - cap * cap));
        }
      }
      bulbPts.push(new THREE.Vector2(r, y));
    }
    const glassGeo = track(new THREE.LatheGeometry(bulbPts, 56));
    const glassMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#E9DDFE',
        metalness: 0.02,
        roughness: 0.06,
        transmission: isSoftwareGl ? 0 : 0.88,
        transparent: true,
        opacity: isSoftwareGl ? 0.34 : 0.92,
        ior: 1.5,
        thickness: 0.85,
        attenuationColor: new THREE.Color('#C4B5FD'),
        attenuationDistance: 2.5,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        side: THREE.FrontSide,
        depthWrite: false,
      })
    );
    const glassShell = new THREE.Mesh(glassGeo, glassMat);
    glassShell.renderOrder = 4;
    bulbGroup.add(glassShell);

    // 8. Orbiting electrical particles
    const particleCount = 64;
    const pPositions = new Float32Array(particleCount * 3);
    const pAngles = new Float32Array(particleCount);
    const pRadii = new Float32Array(particleCount);
    const pHeights = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      pAngles[i] = Math.random() * Math.PI * 2;
      pRadii[i] = 1.45 + Math.random() * 0.85;
      pHeights[i] = -0.7 + Math.random() * 2.5;
      pPositions[i * 3] = Math.cos(pAngles[i]) * pRadii[i];
      pPositions[i * 3 + 1] = pHeights[i];
      pPositions[i * 3 + 2] = Math.sin(pAngles[i]) * pRadii[i];
    }
    const pGeo = track(new THREE.BufferGeometry());
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pTex = track(createSoftGlowTexture());
    const pMat = track(
      new THREE.PointsMaterial({
        size: 0.16,
        map: pTex,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    // 9. Soft contact shadow beneath floating bulb
    const shadowTex = track(createShadowTexture());
    const shadowGeo = track(new THREE.PlaneGeometry(3.4, 3.4));
    const shadowMat = track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
      })
    );
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -2.55;
    scene.add(shadowPlane);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      pointerRef.current.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerRef.current.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      const w = Math.max(260, container.clientWidth);
      const h = Math.max(320, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let active = true;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!active) {
          if (sync) gl.deleteSync(sync);
          return;
        }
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
      if (!active) return;
      const delta = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      if (!reduceMotion) {
        bulbGroup.position.y = 0.15 + Math.sin(elapsed * 1.15) * 0.14;
        const targetRotY = pointerRef.current.x * 0.42 + elapsed * 0.18;
        const targetRotX = pointerRef.current.y * 0.18;
        bulbGroup.rotation.y = THREE.MathUtils.damp(bulbGroup.rotation.y, targetRotY, 3.2, delta);
        bulbGroup.rotation.x = THREE.MathUtils.damp(bulbGroup.rotation.x, targetRotX, 3.2, delta);

        brainGroup.rotation.y = -elapsed * 0.25;
        gyroRing.rotation.z = elapsed * 0.4;
        coreLight.intensity = 2.6 + Math.sin(elapsed * 2.4) * 0.5;
        shadowMat.opacity = 0.68 - Math.sin(elapsed * 1.15) * 0.12;

        const attr = pGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < particleCount; i++) {
          const ang = pAngles[i] + elapsed * (0.28 + (i % 5) * 0.05);
          attr.setXYZ(
            i,
            Math.cos(ang) * pRadii[i],
            pHeights[i] + Math.sin(elapsed * 1.2 + i) * 0.16,
            Math.sin(ang) * pRadii[i]
          );
        }
        attr.needsUpdate = true;
      }

      renderer.render(scene, camera);
      if (reduceMotion) return;
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      active = false;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      disposables.forEach((d) => d.dispose());
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (fallback) {
    return (
      <div className="flex h-full min-h-[380px] w-full items-center justify-center">
        <div className="em-float-slow relative flex h-72 w-72 items-center justify-center rounded-full border border-white/70 bg-gradient-to-br from-white/55 via-[#C4B5FD]/45 to-[#8B5CF6]/35 shadow-[0_24px_80px_rgba(139,92,246,0.3)]">
          <svg viewBox="0 0 180 220" className="h-60 w-48" fill="none">
            <path d="M90 18 C46 18 24 52 24 88 C24 120 46 138 58 158 H122 C134 138 156 120 156 88 C156 52 134 18 90 18 Z" fill="rgba(255,255,255,0.45)" stroke="#8B5CF6" strokeWidth="3" />
            <path d="M64 88 Q74 62 90 78 Q106 62 116 88 Q108 116 90 106 Q72 116 64 88 Z" stroke="#38BDF8" strokeWidth="3.5" fill="rgba(168,85,247,0.28)" />
            <circle cx="90" cy="88" r="7" fill="#38BDF8" />
            <rect x="64" y="160" width="52" height="32" rx="6" fill="#C4B5FD" stroke="#6D28D9" strokeWidth="2.5" />
          </svg>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className="h-[380px] w-full sm:h-[460px] lg:h-[540px]"
      aria-label="Interactive 3D glass light bulb containing a glowing electronic circuit brain"
    />
  );
}
