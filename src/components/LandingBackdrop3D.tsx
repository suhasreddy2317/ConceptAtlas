import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface LandingBackdrop3DProps {
  theme: 'dark' | 'light';
}

function createHorizonGridTexture(theme: 'dark' | 'light'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 1024, 1024);

  const cx = 512;
  const cy = 512;

  ctx.save();
  const maskGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 490);
  maskGrad.addColorStop(0, 'rgba(255,255,255,1)');
  maskGrad.addColorStop(0.65, 'rgba(255,255,255,0.52)');
  maskGrad.addColorStop(1, 'rgba(255,255,255,0)');

  ctx.strokeStyle =
    theme === 'dark' ? 'rgba(34, 211, 238, 0.22)' : 'rgba(8, 145, 178, 0.34)';
  ctx.lineWidth = theme === 'dark' ? 1.2 : 1.4;

  for (let i = 0; i <= 1024; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }

  for (let r = 120; r <= 440; r += 160) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle =
      theme === 'dark' ? 'rgba(245, 158, 11, 0.16)' : 'rgba(217, 119, 6, 0.24)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = maskGrad;
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const LandingBackdrop3D: React.FC<LandingBackdrop3DProps> = ({ theme }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const themeRef = useRef<'dark' | 'light'>(theme);
  const pointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const scrollRef = useRef<number>(0);
  const syncThemeRef = useRef<((next: 'dark' | 'light') => void) | null>(null);

  themeRef.current = theme;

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

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 140);
    camera.position.set(0, 1.5, 18);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const hemiLight = new THREE.HemisphereLight(0x38bdf8, 0x060a14, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1db, 1.6);
    keyLight.position.set(14, 20, 14);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x06b6d4, 1.25);
    rimLight.position.set(-18, -6, -12);
    scene.add(rimLight);

    const spaceRoot = new THREE.Group();
    scene.add(spaceRoot);

    // 1. Receding 3D Perspective Spatial Lattice Floor
    const floorMat = new THREE.MeshBasicMaterial({
      map: createHorizonGridTexture(themeRef.current),
      transparent: true,
      opacity: themeRef.current === 'dark' ? 0.58 : 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(66, 66), floorMat);
    floorMesh.rotation.x = -Math.PI / 2.25;
    floorMesh.position.set(0, -8.5, -10);
    spaceRoot.add(floorMesh);

    // 2. Wide Gossamer 3D Meridian Rings spanning depth space
    const meridian1Geo = new THREE.TorusGeometry(20, 0.028, 8, 96);
    const meridian2Geo = new THREE.TorusGeometry(25, 0.022, 8, 112);
    const meridian1Mat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.16,
    });
    const meridian2Mat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.14,
    });
    const meridian1 = new THREE.Mesh(meridian1Geo, meridian1Mat);
    meridian1.position.set(0, -1, -12);
    meridian1.rotation.set(Math.PI / 2.8, 0.35, 0);
    const meridian2 = new THREE.Mesh(meridian2Geo, meridian2Mat);
    meridian2.position.set(0, 1, -15);
    meridian2.rotation.set(-Math.PI / 3.2, -0.45, 0.2);
    spaceRoot.add(meridian1, meridian2);

    // 3. Floating Translucent 3D Geometric Polyhedra across Depth Layers
    const octGeo = new THREE.OctahedronGeometry(0.65, 0);
    const icoGeo = new THREE.IcosahedronGeometry(0.58, 0);
    const tetGeo = new THREE.TetrahedronGeometry(0.62, 0);
    const octEdges = new THREE.EdgesGeometry(octGeo);
    const icoEdges = new THREE.EdgesGeometry(icoGeo);
    const tetEdges = new THREE.EdgesGeometry(tetGeo);

    interface DepthShard {
      mesh: THREE.Mesh;
      mat: THREE.MeshStandardMaterial;
      wireMat: THREE.LineBasicMaterial;
      amber: boolean;
      basePos: THREE.Vector3;
      rotSpeed: THREE.Vector3;
      phase: number;
    }

    const shards: DepthShard[] = [];
    const shardSpecs: Array<{
      pos: [number, number, number];
      scale: number;
      kind: number;
      amber: boolean;
    }> = [
      { pos: [-14, 6.2, -10], scale: 1.25, kind: 0, amber: false },
      { pos: [-11, -4.5, -14], scale: 0.95, kind: 1, amber: true },
      { pos: [-16, 0.5, -17], scale: 1.45, kind: 2, amber: false },
      { pos: [14, 7.0, -15], scale: 1.3, kind: 1, amber: false },
      { pos: [15.5, -4.8, -12], scale: 1.05, kind: 0, amber: true },
      { pos: [-6, 8.2, -18], scale: 0.85, kind: 2, amber: true },
      { pos: [4, -7.2, -16], scale: 1.1, kind: 0, amber: false },
      { pos: [-18, -7.0, -19], scale: 1.5, kind: 1, amber: false },
      { pos: [18, 1.5, -20], scale: 1.4, kind: 2, amber: true },
      { pos: [0, 9.4, -22], scale: 1.2, kind: 0, amber: false },
    ];

    shardSpecs.forEach((spec, idx) => {
      const geo = spec.kind === 0 ? octGeo : spec.kind === 1 ? icoGeo : tetGeo;
      const edgeGeo = spec.kind === 0 ? octEdges : spec.kind === 1 ? icoEdges : tetEdges;
      const hex = spec.amber ? 0xf59e0b : 0x06b6d4;
      const wireHex = spec.amber ? 0xfbbf24 : 0x22d3ee;

      const mat = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.16,
        roughness: 0.25,
        metalness: 0.25,
        transparent: true,
        opacity: 0.28,
      });
      const mesh = new THREE.Mesh(geo, mat);
      const wireMat = new THREE.LineBasicMaterial({
        color: wireHex,
        transparent: true,
        opacity: 0.42,
      });
      const wire = new THREE.LineSegments(edgeGeo, wireMat);
      mesh.add(wire);
      mesh.position.set(...spec.pos);
      mesh.scale.setScalar(spec.scale);
      spaceRoot.add(mesh);

      shards.push({
        mesh,
        mat,
        wireMat,
        amber: spec.amber,
        basePos: new THREE.Vector3(...spec.pos),
        rotSpeed: new THREE.Vector3(
          0.08 + (idx % 3) * 0.04,
          0.11 + (idx % 4) * 0.03,
          0.06
        ),
        phase: idx * 0.9,
      });
    });

    // 4. Instanced 3D Depth Particle Constellation
    const dustCount = 140;
    const dustGeo = new THREE.OctahedronGeometry(0.065, 0);
    const dustMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: themeRef.current === 'dark' ? 0.72 : 0.92,
      toneMapped: themeRef.current === 'dark',
    });
    const dust = new THREE.InstancedMesh(dustGeo, dustMat, dustCount);
    const dummy = new THREE.Object3D();
    const palDark = [
      new THREE.Color(0x22d3ee),
      new THREE.Color(0x0284c7),
      new THREE.Color(0xfbbf24),
      new THREE.Color(0x475569),
    ];
    const palLight = [
      new THREE.Color(0x0b192c),
      new THREE.Color(0x0e7490),
      new THREE.Color(0x0369a1),
      new THREE.Color(0x92400e),
    ];

    const applyDustTheme = (isDark: boolean) => {
      dustMat.toneMapped = isDark;
      dustMat.opacity = isDark ? 0.72 : 0.92;
      dustMat.needsUpdate = true;
      const pal = isDark ? palDark : palLight;
      const scaleMult = isDark ? 1.0 : 1.32;
      for (let i = 0; i < dustCount; i++) {
        const x = (((i * 73) % 44) - 22) * 1.1;
        const y = (((i * 41) % 24) - 12) * 1.05;
        const z = -4 - (i % 18) * 1.3;
        dummy.position.set(x, y, z);
        const s = (0.65 + (i % 4) * 0.28) * scaleMult;
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        dust.setMatrixAt(i, dummy.matrix);
        dust.setColorAt(i, pal[i % pal.length]);
      }
      dust.instanceMatrix.needsUpdate = true;
      if (dust.instanceColor) dust.instanceColor.needsUpdate = true;
    };

    applyDustTheme(themeRef.current === 'dark');
    spaceRoot.add(dust);

    const syncTheme = (nextTheme: 'dark' | 'light') => {
      const isDark = nextTheme === 'dark';
      hemiLight.groundColor.setHex(isDark ? 0x060a14 : 0xdceff8);
      floorMat.opacity = isDark ? 0.58 : 0.78;
      meridian1Mat.color.setHex(isDark ? 0x06b6d4 : 0x08bfd2);
      meridian1Mat.opacity = isDark ? 0.16 : 0.28;
      meridian2Mat.color.setHex(isDark ? 0xf59e0b : 0xe9b83f);
      meridian2Mat.opacity = isDark ? 0.14 : 0.26;

      for (const s of shards) {
        if (isDark) {
          s.mat.color.setHex(s.amber ? 0xf59e0b : 0x06b6d4);
          s.mat.emissive.setHex(s.amber ? 0xf59e0b : 0x06b6d4);
          s.mat.opacity = 0.28;
          s.wireMat.color.setHex(s.amber ? 0xfbbf24 : 0x22d3ee);
          s.wireMat.opacity = 0.42;
        } else {
          s.mat.color.setHex(s.amber ? 0xeab308 : 0x08bfd2);
          s.mat.emissive.setHex(s.amber ? 0xd97706 : 0x0891b2);
          s.mat.opacity = 0.4;
          s.wireMat.color.setHex(s.amber ? 0xb45309 : 0x0369a1);
          s.wireMat.opacity = 0.72;
        }
      }

      const oldMap = floorMat.map;
      floorMat.map = createHorizonGridTexture(nextTheme);
      floorMat.needsUpdate = true;
      oldMap?.dispose();

      applyDustTheme(isDark);
    };
    syncTheme(themeRef.current);
    syncThemeRef.current = syncTheme;

    const onPointerMove = (e: PointerEvent) => {
      const w = Math.max(window.innerWidth, 1);
      const h = Math.max(window.innerHeight, 1);
      pointerRef.current.x = THREE.MathUtils.clamp((e.clientX / w) * 2 - 1, -1, 1);
      pointerRef.current.y = THREE.MathUtils.clamp(-(e.clientY / h) * 2 + 1, -1, 1);
    };

    const onScroll = () => {
      scrollRef.current = THREE.MathUtils.clamp(window.scrollY / 900, 0, 1);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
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
          frameId = window.setTimeout(cb, 90);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      if (!prefersReduced) {
        meridian1.rotation.z += delta * 0.04;
        meridian2.rotation.x -= delta * 0.03;
        dust.rotation.y += delta * 0.015;

        for (let i = 0; i < shards.length; i++) {
          const s = shards[i];
          s.mesh.rotation.x += delta * s.rotSpeed.x;
          s.mesh.rotation.y += delta * s.rotSpeed.y;
          s.mesh.position.y = s.basePos.y + Math.sin(elapsed * 0.7 + s.phase) * 0.32;
        }

        const targetCamX = pointerRef.current.x * 1.25;
        const targetCamY = 1.5 + pointerRef.current.y * 0.85 - scrollRef.current * 2.8;
        const targetRotY = pointerRef.current.x * 0.06;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 3.0, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 3.0, delta);
        spaceRoot.rotation.y = THREE.MathUtils.damp(spaceRoot.rotation.y, targetRotY, 2.5, delta);
        camera.lookAt(0, -scrollRef.current * 2.2, -10);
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

      spaceRoot.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          if (
            obj.geometry !== octGeo &&
            obj.geometry !== icoGeo &&
            obj.geometry !== tetGeo &&
            obj.geometry !== octEdges &&
            obj.geometry !== icoEdges &&
            obj.geometry !== tetEdges
          ) {
            obj.geometry.dispose();
          }
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      octGeo.dispose();
      icoGeo.dispose();
      tetGeo.dispose();
      octEdges.dispose();
      icoEdges.dispose();
      tetEdges.dispose();
      floorMat.map?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    syncThemeRef.current?.(theme);
  }, [theme]);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
    />
  );
};
