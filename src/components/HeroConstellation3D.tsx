import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface HeroConstellation3DProps {
  theme: 'dark' | 'light';
}

const _pulsePos = new THREE.Vector3();

function createAuraTexture(theme: 'dark' | 'light'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(256, 256, 16, 256, 256, 210);
  if (theme === 'dark') {
    grad.addColorStop(0, 'rgba(6, 182, 212, 0.28)');
    grad.addColorStop(0.45, 'rgba(14, 116, 144, 0.10)');
    grad.addColorStop(1, 'rgba(6, 10, 20, 0)');
  } else {
    grad.addColorStop(0, 'rgba(8, 191, 210, 0.30)');
    grad.addColorStop(0.46, 'rgba(66, 220, 203, 0.14)');
    grad.addColorStop(1, 'rgba(220, 239, 248, 0)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBaseDiscTexture(theme: 'dark' | 'light'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(256, 256, 14, 256, 256, 235);
  if (theme === 'dark') {
    grad.addColorStop(0, 'rgba(6, 182, 212, 0.24)');
    grad.addColorStop(0.55, 'rgba(6, 182, 212, 0.07)');
    grad.addColorStop(1, 'rgba(6, 182, 212, 0)');
  } else {
    grad.addColorStop(0, 'rgba(16, 36, 58, 0.14)');
    grad.addColorStop(0.45, 'rgba(8, 145, 178, 0.10)');
    grad.addColorStop(1, 'rgba(220, 239, 248, 0)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const HeroConstellation3D: React.FC<HeroConstellation3DProps> = ({ theme }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const themeRef = useRef<'dark' | 'light'>(theme);
  const pointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const scrollOffsetRef = useRef<number>(0);
  const [contextLost, setContextLost] = useState(false);

  themeRef.current = theme;

  const visualSyncRef = useRef<((nextTheme: 'dark' | 'light') => void) | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobile = (container.clientWidth || window.innerWidth) < 640;

    const width = container.clientWidth || 600;
    const height = container.clientHeight || 500;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 1.3, 15.6);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // 3-Point Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x38bdf8, 0x0f172a, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff3e0, 2.7);
    keyLight.position.set(10, 14, 12);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x06b6d4, 1.8);
    rimLight.position.set(-12, -4, -10);
    scene.add(rimLight);

    const amberLight = new THREE.PointLight(0xf59e0b, 3.2, 24, 1.6);
    amberLight.position.set(5, -3, 5);
    scene.add(amberLight);

    // Master Orrery Group
    const orrery = new THREE.Group();
    scene.add(orrery);

    // Soft radial backdrop aura
    const backdropMat = new THREE.SpriteMaterial({
      map: createAuraTexture(themeRef.current),
      transparent: true,
      depthWrite: false,
      opacity: 0.92,
    });
    const backdropAura = new THREE.Sprite(backdropMat);
    backdropAura.scale.set(13, 13, 1);
    backdropAura.position.set(0, 0, -4);
    scene.add(backdropAura);

    // Ambient Knowledge Dust Particles
    const particleCount = isMobile ? 55 : 100;
    const particleGeo = new THREE.OctahedronGeometry(0.048, 0);
    const particleMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: themeRef.current === 'dark' ? 1.0 : 0.92,
      toneMapped: themeRef.current === 'dark',
    });
    const particles = new THREE.InstancedMesh(particleGeo, particleMat, particleCount);
    const pDummy = new THREE.Object3D();
    const pColorsDark = [
      new THREE.Color(0x22d3ee),
      new THREE.Color(0xfbbf24),
      new THREE.Color(0x34d399),
      new THREE.Color(0x475569),
    ];
    const pColorsLight = [
      new THREE.Color(0x0b192c),
      new THREE.Color(0x92400e),
      new THREE.Color(0x065f46),
      new THREE.Color(0x0e7490),
    ];
    const applyParticleTheme = (isDark: boolean) => {
      particleMat.toneMapped = isDark;
      particleMat.opacity = isDark ? 1.0 : 0.92;
      particleMat.needsUpdate = true;
      const pal = isDark ? pColorsDark : pColorsLight;
      const scaleMult = isDark ? 1.0 : 1.28;
      for (let i = 0; i < particleCount; i++) {
        const r = 4.6 + (i % 6) * 0.9;
        const a = i * 2.39996;
        const y = ((i % 13) - 6) * 0.65;
        pDummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
        const s = (0.65 + (i % 4) * 0.25) * scaleMult;
        pDummy.scale.setScalar(s);
        pDummy.updateMatrix();
        particles.setMatrixAt(i, pDummy.matrix);
        particles.setColorAt(i, pal[i % pal.length]);
      }
      particles.instanceMatrix.needsUpdate = true;
      if (particles.instanceColor) particles.instanceColor.needsUpdate = true;
    };
    applyParticleTheme(themeRef.current === 'dark');
    orrery.add(particles);

    // Part 1: Outer Faceted Crystal Axiom Core + Crisp Wireframe Cage
    const outerCoreGeo = new THREE.IcosahedronGeometry(1.5, 0);
    const outerCoreEdgesGeo = new THREE.EdgesGeometry(outerCoreGeo);
    const outerCoreMat = new THREE.MeshPhysicalMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      emissiveIntensity: 0.22,
      roughness: 0.14,
      metalness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.78,
    });
    const outerCore = new THREE.Mesh(outerCoreGeo, outerCoreMat);
    const outerCoreWireMat = new THREE.LineBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.78,
    });
    const outerCoreWire = new THREE.LineSegments(outerCoreEdgesGeo, outerCoreWireMat);
    outerCore.add(outerCoreWire);
    orrery.add(outerCore);

    // Part 2: Inner Radiant Amber Logic Kernel
    const innerCoreGeo = new THREE.OctahedronGeometry(0.84, 0);
    const innerCoreMat = new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.68,
      roughness: 0.18,
      metalness: 0.72,
      clearcoat: 0.85,
    });
    const innerCore = new THREE.Mesh(innerCoreGeo, innerCoreMat);
    orrery.add(innerCore);

    // Part 3: Brushed Titanium & Gold Counter-Rotating Gyroscope Rings
    const ring1Geo = new THREE.TorusGeometry(2.35, 0.044, 14, 72);
    const ring2Geo = new THREE.TorusGeometry(3.15, 0.036, 14, 84);
    const ring3Geo = new THREE.TorusGeometry(4.05, 0.028, 12, 96);

    const ringMatCyan = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      roughness: 0.2,
      metalness: 0.88,
    });
    const ringMatSilver = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.24,
      metalness: 0.9,
    });
    const ringMatAmber = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.22,
      metalness: 0.86,
    });

    const ring1 = new THREE.Mesh(ring1Geo, ringMatCyan);
    ring1.rotation.set(Math.PI / 3.2, 0.4, 0);
    const ring2 = new THREE.Mesh(ring2Geo, ringMatSilver);
    ring2.rotation.set(-Math.PI / 4, Math.PI / 5, 0.3);
    const ring3 = new THREE.Mesh(ring3Geo, ringMatAmber);
    ring3.rotation.set(Math.PI / 2.2, -0.5, 0.7);
    orrery.add(ring1, ring2, ring3);

    // Part 4: Semantic Cluster Nodes + Core Arcs + Cross-Cluster Links + Flowing Pulses
    const satCount = isMobile ? 8 : 14;
    const satGeo = new THREE.OctahedronGeometry(0.28, 0);
    const satEdgesGeo = new THREE.EdgesGeometry(satGeo);
    const satCollarGeo = new THREE.TorusGeometry(0.42, 0.022, 8, 24);
    const pulseGeo = new THREE.SphereGeometry(0.088, 10, 10);

    const satGroups: THREE.Group[] = [];
    const satEntries: Array<{
      role: number;
      mat: THREE.MeshPhysicalMaterial;
      wireMat: THREE.LineBasicMaterial;
    }> = [];
    const conduitEdges: Array<{
      curve: THREE.QuadraticBezierCurve3;
      tubeMat: THREE.MeshStandardMaterial;
      pulseMesh: THREE.Mesh;
      speed: number;
      offset: number;
      isAmber: boolean;
    }> = [];

    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const satPositions: THREE.Vector3[] = [];

    const addConduit = (
      from: THREE.Vector3,
      to: THREE.Vector3,
      lift: number,
      hexColor: number,
      pulseHex: number,
      radius: number,
      speed: number,
      offset: number,
      withPulse: boolean,
      isAmber: boolean
    ) => {
      const mid = from.clone().add(to).multiplyScalar(0.5);
      mid.y += lift;
      const curve = new THREE.QuadraticBezierCurve3(from.clone(), mid, to.clone());
      const tubeGeo = new THREE.TubeGeometry(curve, 22, radius, 6, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: hexColor,
        emissive: hexColor,
        emissiveIntensity: 0.28,
        roughness: 0.35,
        metalness: 0.6,
        transparent: true,
        opacity: 0.56,
      });
      const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
      orrery.add(tubeMesh);

      const pulseMat = new THREE.MeshBasicMaterial({ color: pulseHex });
      const pulseMesh = new THREE.Mesh(pulseGeo, pulseMat);
      pulseMesh.visible = withPulse;
      orrery.add(pulseMesh);

      conduitEdges.push({
        curve,
        tubeMat,
        pulseMesh,
        speed,
        offset,
        isAmber,
      });
    };

    for (let i = 0; i < satCount; i++) {
      const t = (i + 0.5) / satCount;
      const y = (1 - 2 * t) * 2.95;
      const radius = 3.35 + (i % 3) * 0.85;
      const angle = goldenAngle * i;
      const pos = new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      satPositions.push(pos);

      const satGroup = new THREE.Group();
      satGroup.position.copy(pos);

      const role = i % 4; // 0: Amber inferred hub, 1/2: Cyan entity, 3: Emerald proof
      const nodeHex = role === 0 ? 0xf59e0b : role === 3 ? 0x10b981 : 0x06b6d4;
      const wireHex = role === 0 ? 0xfde68a : role === 3 ? 0x6ee7b7 : 0x67e8f9;

      const satMat = new THREE.MeshPhysicalMaterial({
        color: nodeHex,
        emissive: nodeHex,
        emissiveIntensity: 0.35,
        roughness: 0.18,
        metalness: 0.38,
        clearcoat: 0.9,
        transparent: true,
        opacity: 0.88,
      });
      const satMesh = new THREE.Mesh(satGeo, satMat);
      const satWireMat = new THREE.LineBasicMaterial({
        color: wireHex,
        transparent: true,
        opacity: 0.78,
      });
      const satWire = new THREE.LineSegments(satEdgesGeo, satWireMat);
      satMesh.add(satWire);

      const collarMesh = new THREE.Mesh(satCollarGeo, ringMatSilver);
      collarMesh.rotation.x = Math.PI / 2.4;
      satGroup.add(satMesh, collarMesh);
      orrery.add(satGroup);
      satGroups.push(satGroup);
      satEntries.push({ role, mat: satMat, wireMat: satWireMat });

      // Core-to-node arc
      addConduit(
        pos,
        new THREE.Vector3(0, 0, 0),
        i % 2 === 0 ? 0.85 : -0.85,
        nodeHex,
        wireHex,
        0.021,
        0.26 + (i % 4) * 0.055,
        i * 0.17,
        true,
        role === 0
      );
    }

    // Add node-to-node semantic cross-links for authentic graph topology
    for (let i = 0; i < satPositions.length; i++) {
      const nextIdx = (i + 1) % satPositions.length;
      const jumpIdx = (i + 3) % satPositions.length;
      addConduit(
        satPositions[i],
        satPositions[nextIdx],
        0.45 * (i % 2 === 0 ? 1 : -1),
        0x0891b2,
        0x22d3ee,
        0.015,
        0.22,
        i * 0.13,
        i % 2 === 0,
        false
      );
      if (i % 2 === 0) {
        addConduit(
          satPositions[i],
          satPositions[jumpIdx],
          0.6,
          0xd97706,
          0xfbbf24,
          0.014,
          0.19,
          i * 0.29,
          i % 4 === 0,
          true
        );
      }
    }

    // Grounded calibration / ambient shadow disc beneath the orrery
    const discMat = new THREE.MeshBasicMaterial({
      map: createBaseDiscTexture(themeRef.current),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const baseDisc = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), discMat);
    baseDisc.rotation.x = -Math.PI / 2;
    baseDisc.position.y = -4.35;
    orrery.add(baseDisc);

    const syncThemeVisuals = (nextTheme: 'dark' | 'light') => {
      const isDark = nextTheme === 'dark';
      hemiLight.groundColor.setHex(isDark ? 0x0f172a : 0xdceff8);

      // Core crystal + crisp wireframe cage adapted per theme
      outerCoreMat.color.setHex(isDark ? 0x06b6d4 : 0x0891b2);
      outerCoreMat.emissive.setHex(isDark ? 0x0891b2 : 0x0e7490);
      outerCoreMat.emissiveIntensity = isDark ? 0.24 : 0.26;
      outerCoreMat.opacity = isDark ? 0.76 : 0.84;

      outerCoreWireMat.color.setHex(isDark ? 0x67e8f9 : 0x0369a1);
      outerCoreWireMat.opacity = isDark ? 0.78 : 0.92;

      innerCoreMat.color.setHex(isDark ? 0xf59e0b : 0xe9b83f);
      innerCoreMat.emissive.setHex(isDark ? 0xd97706 : 0xb45309);
      innerCoreMat.emissiveIntensity = isDark ? 0.68 : 0.56;

      // Gyroscope rings adapted for clear contrast
      ringMatCyan.color.setHex(isDark ? 0x22d3ee : 0x08bfd2);
      ringMatSilver.color.setHex(isDark ? 0xcbd5e1 : 0x475569);
      ringMatAmber.color.setHex(isDark ? 0xfbbf24 : 0xd97706);

      // Satellite nodes & edges
      for (const s of satEntries) {
        if (isDark) {
          const hex = s.role === 0 ? 0xf59e0b : s.role === 3 ? 0x10b981 : 0x06b6d4;
          const wire = s.role === 0 ? 0xfde68a : s.role === 3 ? 0x6ee7b7 : 0x67e8f9;
          s.mat.color.setHex(hex);
          s.mat.emissive.setHex(hex);
          s.mat.emissiveIntensity = 0.35;
          s.wireMat.color.setHex(wire);
          s.wireMat.opacity = 0.75;
        } else {
          const hex = s.role === 0 ? 0xd97706 : s.role === 3 ? 0x059669 : 0x0284c7;
          const wire = s.role === 0 ? 0x92400e : s.role === 3 ? 0x065f46 : 0x0369a1;
          s.mat.color.setHex(hex);
          s.mat.emissive.setHex(hex);
          s.mat.emissiveIntensity = 0.24;
          s.wireMat.color.setHex(wire);
          s.wireMat.opacity = 0.92;
        }
      }

      for (const edge of conduitEdges) {
        if (isDark) {
          edge.tubeMat.color.setHex(edge.isAmber ? 0xd97706 : 0x0891b2);
          edge.tubeMat.emissive.setHex(edge.isAmber ? 0xd97706 : 0x0891b2);
          edge.tubeMat.opacity = 0.56;
        } else {
          edge.tubeMat.color.setHex(edge.isAmber ? 0xd97706 : 0x0e7490);
          edge.tubeMat.emissive.setHex(edge.isAmber ? 0xb45309 : 0x0891b2);
          edge.tubeMat.opacity = 0.64;
        }
      }

      applyParticleTheme(isDark);

      const oldAura = backdropMat.map;
      backdropMat.map = createAuraTexture(nextTheme);
      backdropMat.needsUpdate = true;
      oldAura?.dispose();

      const oldDisc = discMat.map;
      discMat.map = createBaseDiscTexture(nextTheme);
      discMat.needsUpdate = true;
      oldDisc?.dispose();
    };
    syncThemeVisuals(themeRef.current);
    visualSyncRef.current = syncThemeVisuals;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      const ny = -((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
      pointerRef.current.x = THREE.MathUtils.clamp(nx, -1, 1);
      pointerRef.current.y = THREE.MathUtils.clamp(ny, -1, 1);
    };

    const onPointerLeave = () => {
      pointerRef.current.x = 0;
      pointerRef.current.y = 0;
    };

    const onScroll = () => {
      scrollOffsetRef.current = THREE.MathUtils.clamp(window.scrollY / 600, 0, 1);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    container.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 600;
      const h = container.clientHeight || 500;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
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
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      if (!prefersReduced) {
        outerCore.rotation.y += delta * 0.22;
        outerCore.rotation.x += delta * 0.1;
        innerCore.rotation.y -= delta * 0.45;
        innerCore.rotation.z += delta * 0.2;

        ring1.rotation.z += delta * 0.34;
        ring2.rotation.x -= delta * 0.22;
        ring3.rotation.y += delta * 0.18;
        particles.rotation.y += delta * 0.04;

        for (let i = 0; i < satGroups.length; i++) {
          const sat = satGroups[i];
          sat.position.y = satPositions[i].y + Math.sin(elapsed * 1.4 + i * 0.8) * 0.12;
          sat.rotation.y += delta * 0.45;
        }

        for (const edge of conduitEdges) {
          if (edge.pulseMesh.visible) {
            const t = (elapsed * edge.speed + edge.offset) % 1;
            edge.curve.getPoint(t, _pulsePos);
            edge.pulseMesh.position.copy(_pulsePos);
          }
        }

        const targetRotY =
          pointerRef.current.x * 0.3 + elapsed * 0.07 + scrollOffsetRef.current * 0.45;
        const targetRotX = -pointerRef.current.y * 0.18 + scrollOffsetRef.current * 0.22;
        orrery.rotation.y = THREE.MathUtils.damp(orrery.rotation.y, targetRotY, 3.2, delta);
        orrery.rotation.x = THREE.MathUtils.damp(orrery.rotation.x, targetRotX, 3.2, delta);

        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          pointerRef.current.x * 0.85,
          3.0,
          delta
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          1.3 + pointerRef.current.y * 0.65 - scrollOffsetRef.current * 0.6,
          3.0,
          delta
        );
        camera.lookAt(0, 0, 0);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      container.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      orrery.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      backdropMat.map?.dispose();
      backdropMat.dispose();
      discMat.map?.dispose();
      discMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    visualSyncRef.current?.(theme);
  }, [theme]);

  return (
    <div className="relative w-full h-full min-h-[380px] sm:min-h-[460px] select-none">
      <div ref={mountRef} className="absolute inset-0" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center text-xs text-[#526B80] dark:text-slate-400">
          Restoring 3D Symbolic Core…
        </div>
      )}
    </div>
  );
};
