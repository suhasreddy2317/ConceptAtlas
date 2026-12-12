import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { KnowledgeBase, KnowledgeNode, KnowledgeTriple } from '../types/kb';

interface KnowledgeGraph3DProps {
  kb: KnowledgeBase;
  theme: 'dark' | 'light';
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string | null) => void;
  activeNodeIds: string[];
  activeTripleIds: string[];
  pulseTrigger: number;
  onAskAboutNode?: (nodeLabel: string) => void;
}

type EdgeFilterMode = 'all' | 'explicit' | 'inferred';

// Reusable scratch math objects (zero GC inside animation loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _tangent = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _targetFocus = new THREE.Vector3();
const _cameraGoal = new THREE.Vector3();
const _bgDark = new THREE.Color(0x060a14);
const _bgLight = new THREE.Color(0xdceff8);

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Semantic clustering 3D layout:
 * Groups nodes into balanced 3D sectors based on their primary source section or taxonomic hub,
 * then refines spacing via spring-repulsion relaxation so nodes & labels stay readable without overlap.
 */
function computeSemanticClusterLayout(
  nodes: KnowledgeNode[],
  triples: KnowledgeTriple[]
): Map<string, THREE.Vector3> {
  const positions = new Map<string, THREE.Vector3>();
  const count = nodes.length;
  if (count === 0) return positions;

  const degree = new Map<string, number>();
  for (const n of nodes) degree.set(n.id, 0);
  for (const t of triples) {
    degree.set(t.subjectId, (degree.get(t.subjectId) ?? 0) + 1);
    degree.set(t.objectId, (degree.get(t.objectId) ?? 0) + 1);
  }

  // Determine cluster key for each node (prefer primary section, fall back to taxonomic target or category)
  const parentMap = new Map<string, string>();
  for (const t of triples) {
    if (t.predicate === 'is_a' && !parentMap.has(t.subjectId)) {
      parentMap.set(t.subjectId, t.objectId);
    }
  }

  const clusterKeys = Array.from(
    new Set(
      nodes.map(
        (n) =>
          n.sourceSections[0] ??
          (parentMap.get(n.id) ? `hub:${parentMap.get(n.id)}` : n.category)
      )
    )
  );
  const clusterIndexMap = new Map<string, number>();
  clusterKeys.forEach((k, idx) => clusterIndexMap.set(k, idx));
  const clusterCount = Math.max(clusterKeys.length, 1);

  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const clusterCenters = new Map<string, THREE.Vector3>();
  clusterKeys.forEach((key, idx) => {
    if (clusterCount === 1) {
      clusterCenters.set(key, new THREE.Vector3(0, 0, 0));
      return;
    }
    const angle = (idx / clusterCount) * Math.PI * 2;
    const radius = Math.min(11.5, 6.2 + clusterCount * 0.65);
    const yBand = ((idx % 3) - 1) * 2.8;
    clusterCenters.set(
      key,
      new THREE.Vector3(Math.cos(angle) * radius, yBand, Math.sin(angle) * radius)
    );
  });

  nodes.forEach((n, idx) => {
    const clusterKey =
      n.sourceSections[0] ??
      (parentMap.get(n.id) ? `hub:${parentMap.get(n.id)}` : n.category);
    const center = clusterCenters.get(clusterKey) ?? new THREE.Vector3();
    const deg = degree.get(n.id) ?? 1;

    const localAngle = goldenAngle * idx + (hashString(n.id) % 100) * 0.01;
    const localT = ((idx % 11) + 0.5) / 11;
    const localY = (1 - 2 * localT) * 4.8 + (n.category === 'concept' ? 1.8 : 0);
    const localRadius = Math.max(2.8, 7.6 - Math.min(deg, 5) * 0.85);

    positions.set(
      n.id,
      new THREE.Vector3(
        center.x + Math.cos(localAngle) * localRadius,
        center.y + localY,
        center.z + Math.sin(localAngle) * localRadius
      )
    );
  });

  const vel = new Map<string, THREE.Vector3>();
  nodes.forEach((n) => vel.set(n.id, new THREE.Vector3()));

  const nodeCluster = new Map<string, number>();
  nodes.forEach((n) => {
    const k =
      n.sourceSections[0] ??
      (parentMap.get(n.id) ? `hub:${parentMap.get(n.id)}` : n.category);
    nodeCluster.set(n.id, clusterIndexMap.get(k) ?? 0);
  });

  for (let iter = 0; iter < 56; iter++) {
    for (let i = 0; i < count; i++) {
      const n1 = nodes[i];
      const p1 = positions.get(n1.id)!;
      const v1 = vel.get(n1.id)!;

      for (let j = i + 1; j < count; j++) {
        const n2 = nodes[j];
        const p2 = positions.get(n2.id)!;
        const v2 = vel.get(n2.id)!;

        _vecA.subVectors(p1, p2);
        const distSq = Math.max(_vecA.lengthSq(), 0.25);
        const minGap = 5.4;
        if (distSq < minGap * minGap * 4) {
          const force = 22.0 / distSq;
          _vecA.normalize().multiplyScalar(force * 0.085);
          v1.add(_vecA);
          v2.sub(_vecA);
        }
      }
    }

    for (const t of triples) {
      const p1 = positions.get(t.subjectId);
      const p2 = positions.get(t.objectId);
      if (!p1 || !p2) continue;
      _vecA.subVectors(p2, p1);
      const dist = _vecA.length();
      const sameCluster = nodeCluster.get(t.subjectId) === nodeCluster.get(t.objectId);
      const targetLen = t.isInferred ? 8.8 : sameCluster ? 6.2 : 8.2;
      const strength = t.isInferred ? 0.018 : 0.042;
      if (dist > 0.01) {
        const pull = (dist - targetLen) * strength;
        _vecA.normalize().multiplyScalar(pull);
        vel.get(t.subjectId)?.add(_vecA);
        vel.get(t.objectId)?.sub(_vecA);
      }
    }

    for (const n of nodes) {
      const p = positions.get(n.id)!;
      const v = vel.get(n.id)!;
      // Gentle pull toward global origin so graph stays framed in observatory
      v.addScaledVector(p, -0.011);
      v.multiplyScalar(0.8);
      p.add(v);
      p.y = THREE.MathUtils.clamp(p.y, -11.5, 14.0);
    }
  }

  return positions;
}

function createLabelSprite(
  text: string,
  accentHex: string,
  theme: 'dark' | 'light'
): THREE.Sprite {
  const isDark = theme === 'dark';
  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const display = text.length > 26 ? `${text.slice(0, 24)}…` : text;
  ctx.font = isDark
    ? '600 28px "Plus Jakarta Sans", system-ui, sans-serif'
    : '700 29px "Plus Jakarta Sans", system-ui, sans-serif';
  const measured = ctx.measureText(display).width;
  const boxWidth = Math.min(524, measured + 66);
  const rx = (canvas.width - boxWidth) / 2;

  const resolvedAccent = isDark
    ? accentHex
    : accentHex === '#F59E0B'
    ? '#B45309'
    : '#0E7490';

  ctx.save();
  if (!isDark) {
    ctx.shadowColor = 'rgba(11, 25, 44, 0.22)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 3;
  }
  ctx.fillStyle = isDark ? 'rgba(8, 13, 25, 0.90)' : 'rgba(255, 255, 255, 0.97)';
  ctx.beginPath();
  ctx.roundRect(rx, 22, boxWidth, 60, 14);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = resolvedAccent;
  ctx.lineWidth = isDark ? 2.2 : 3.2;
  ctx.beginPath();
  ctx.roundRect(rx, 22, boxWidth, 60, 14);
  ctx.stroke();

  // Accent indicator dot on left of label
  ctx.fillStyle = resolvedAccent;
  ctx.beginPath();
  ctx.arc(rx + 23, 52, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isDark ? '#F1F5F9' : '#071726';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(display, rx + 40, 53);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    opacity: isDark ? 0.96 : 1.0,
    depthWrite: false,
    depthTest: true,
    fog: isDark,
    toneMapped: isDark,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(isDark ? 5.0 : 5.35, isDark ? 0.96 : 1.04, 1);
  return sprite;
}

function createObservatoryFloorTexture(theme: 'dark' | 'light'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 1024, 1024);

  const cx = 512;
  const cy = 512;

  // Soft radial floor aura
  const aura = ctx.createRadialGradient(cx, cy, 20, cx, cy, 480);
  if (theme === 'dark') {
    aura.addColorStop(0, 'rgba(6, 182, 212, 0.16)');
    aura.addColorStop(0.5, 'rgba(14, 116, 144, 0.06)');
    aura.addColorStop(1, 'rgba(6, 10, 20, 0)');
  } else {
    aura.addColorStop(0, 'rgba(8, 191, 210, 0.22)');
    aura.addColorStop(0.55, 'rgba(66, 220, 203, 0.09)');
    aura.addColorStop(1, 'rgba(220, 239, 248, 0)');
  }
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle cartesian grid masked within radial disc
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 480, 0, Math.PI * 2);
  ctx.clip();

  ctx.strokeStyle =
    theme === 'dark' ? 'rgba(56, 189, 248, 0.065)' : 'rgba(8, 145, 178, 0.13)';
  ctx.lineWidth = 1;
  for (let i = 32; i < 1024; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }
  ctx.restore();

  // Concentric calibration rings
  for (let r = 80; r <= 480; r += 80) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    if (theme === 'dark') {
      ctx.strokeStyle = r % 160 === 0 ? 'rgba(34, 211, 238, 0.24)' : 'rgba(148, 163, 184, 0.11)';
    } else {
      ctx.strokeStyle = r % 160 === 0 ? 'rgba(8, 145, 178, 0.34)' : 'rgba(82, 107, 128, 0.18)';
    }
    ctx.lineWidth = r % 160 === 0 ? 2 : 1.2;
    ctx.stroke();
  }

  // Radial azimuth axes
  for (let deg = 0; deg < 360; deg += 30) {
    const rad = (deg * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * 80, cy + Math.sin(rad) * 80);
    ctx.lineTo(cx + Math.cos(rad) * 480, cy + Math.sin(rad) * 480);
    ctx.strokeStyle =
      deg % 90 === 0
        ? theme === 'dark'
          ? 'rgba(34, 211, 238, 0.18)'
          : 'rgba(8, 145, 178, 0.28)'
        : theme === 'dark'
        ? 'rgba(148, 163, 184, 0.08)'
        : 'rgba(82, 107, 128, 0.14)';
    ctx.lineWidth = deg % 90 === 0 ? 1.8 : 1;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHaloTexture(theme: 'dark' | 'light'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(256, 256, 12, 256, 256, 256);
  if (theme === 'dark') {
    grad.addColorStop(0, 'rgba(6, 182, 212, 0.20)');
    grad.addColorStop(0.45, 'rgba(14, 116, 144, 0.08)');
    grad.addColorStop(1, 'rgba(6, 10, 20, 0)');
  } else {
    grad.addColorStop(0, 'rgba(8, 191, 210, 0.24)');
    grad.addColorStop(0.48, 'rgba(66, 220, 203, 0.10)');
    grad.addColorStop(1, 'rgba(220, 239, 248, 0)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const KnowledgeGraph3D: React.FC<KnowledgeGraph3DProps> = ({
  kb,
  theme,
  selectedNodeId,
  onSelectNode,
  activeNodeIds,
  activeTripleIds,
  pulseTrigger,
  onAskAboutNode,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [edgeFilter, setEdgeFilter] = useState<EdgeFilterMode>('all');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [hoveredNode, setHoveredNode] = useState<KnowledgeNode | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const onSelectNodeRef = useRef(onSelectNode);
  onSelectNodeRef.current = onSelectNode;

  const activeNodeSetRef = useRef<Set<string>>(new Set(activeNodeIds));
  const activeTripleSetRef = useRef<Set<string>>(new Set(activeTripleIds));
  const selectedNodeRef = useRef<string | null>(selectedNodeId);
  const hoveredNodeIdRef = useRef<string | null>(null);
  const edgeFilterRef = useRef<EdgeFilterMode>(edgeFilter);
  const themeRef = useRef<'dark' | 'light'>(theme);
  const pulseTimerRef = useRef<number>(0);

  activeNodeSetRef.current = new Set(activeNodeIds);
  activeTripleSetRef.current = new Set(activeTripleIds);
  selectedNodeRef.current = selectedNodeId;
  edgeFilterRef.current = edgeFilter;
  themeRef.current = theme;

  const selectedNode = useMemo(
    () => kb.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [kb.nodes, selectedNodeId]
  );

  const selectedConnections = useMemo(() => {
    if (!selectedNodeId) return [];
    return kb.triples
      .filter((t) => {
        if (edgeFilter === 'explicit' && t.isInferred) return false;
        if (edgeFilter === 'inferred' && !t.isInferred) return false;
        return t.subjectId === selectedNodeId || t.objectId === selectedNodeId;
      })
      .slice(0, 8);
  }, [kb.triples, selectedNodeId, edgeFilter]);

  const cameraActionRef = useRef<{
    reset: () => void;
    focusNode: (id: string) => void;
    focusActive: () => void;
    replayPulse: () => void;
    rebuildGraph: (nextKb: KnowledgeBase) => void;
    syncVisualStates: () => void;
    syncTheme: (nextTheme: 'dark' | 'light') => void;
  } | null>(null);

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

    const width = container.clientWidth || 900;
    const height = container.clientHeight || 600;

    const initialBg = themeRef.current === 'dark' ? _bgDark.clone() : _bgLight.clone();
    const scene = new THREE.Scene();
    scene.background = initialBg.clone();
    scene.fog = new THREE.FogExp2(
      initialBg.getHex(),
      themeRef.current === 'dark' ? 0.0085 : 0.0075
    );

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 240);
    camera.position.set(0, 12.5, 36);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = false;
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // Studio & Atmospheric Lighting
    const hemiLight = new THREE.HemisphereLight(0x38bdf8, 0x060a14, 1.05);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.3);
    keyLight.position.set(20, 30, 18);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x06b6d4, 1.4);
    rimLight.position.set(-22, 12, -20);
    scene.add(rimLight);

    const amberFill = new THREE.PointLight(0xf59e0b, 1.8, 45, 1.6);
    amberFill.position.set(12, -6, 12);
    scene.add(amberFill);

    // Soft Radial Backdrop Aura Sprite
    const haloMat = new THREE.SpriteMaterial({
      map: createHaloTexture(themeRef.current),
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    });
    const haloSprite = new THREE.Sprite(haloMat);
    haloSprite.scale.set(44, 44, 1);
    haloSprite.position.set(0, 0, -14);
    scene.add(haloSprite);

    // Instanced Floating Ambient Data Particles / Stars
    const starCount = 180;
    const starGeo = new THREE.OctahedronGeometry(0.085, 0);
    const starMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: themeRef.current === 'dark' ? 1.0 : 0.92,
      fog: themeRef.current === 'dark',
      toneMapped: themeRef.current === 'dark',
    });
    const stars = new THREE.InstancedMesh(starGeo, starMat, starCount);
    const dummy = new THREE.Object3D();
    const starPaletteDark = [
      new THREE.Color(0x22d3ee),
      new THREE.Color(0x38bdf8),
      new THREE.Color(0xfbbf24),
      new THREE.Color(0x475569),
    ];
    const starPaletteLight = [
      new THREE.Color(0x0b192c),
      new THREE.Color(0x0e7490),
      new THREE.Color(0x1e3a8a),
      new THREE.Color(0x92400e),
    ];

    const applyStarTheme = (isDark: boolean) => {
      starMat.fog = isDark;
      starMat.toneMapped = isDark;
      starMat.opacity = isDark ? 1.0 : 0.92;
      starMat.needsUpdate = true;
      const pal = isDark ? starPaletteDark : starPaletteLight;
      const scaleMult = isDark ? 1.0 : 1.32;
      for (let i = 0; i < starCount; i++) {
        const r = 22 + (i % 9) * 3.8;
        const a = i * 2.39996;
        const y = ((i % 19) - 9) * 2.2;
        dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
        const s = (0.65 + (i % 5) * 0.25) * scaleMult;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        stars.setMatrixAt(i, dummy.matrix);
        stars.setColorAt(i, pal[i % pal.length]);
      }
      stars.instanceMatrix.needsUpdate = true;
      if (stars.instanceColor) stars.instanceColor.needsUpdate = true;
    };

    applyStarTheme(themeRef.current === 'dark');
    stars.computeBoundingSphere();
    scene.add(stars);

    // Perspective Spatial Floor Grid
    const discMat = new THREE.MeshBasicMaterial({
      map: createObservatoryFloorTexture(themeRef.current),
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const gridDisc = new THREE.Mesh(new THREE.PlaneGeometry(66, 66), discMat);
    gridDisc.rotation.x = -Math.PI / 2;
    gridDisc.position.y = -14.5;
    scene.add(gridDisc);

    // Concentric Tilted Orbital Reference Rings around the Graph
    const orbitRing1Geo = new THREE.TorusGeometry(21.5, 0.032, 10, 96);
    const orbitRing2Geo = new THREE.TorusGeometry(24.5, 0.024, 10, 112);
    const orbitRing3Geo = new THREE.TorusGeometry(18.5, 0.022, 10, 84);

    const orbitMatCyan = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      roughness: 0.3,
      metalness: 0.85,
      transparent: true,
      opacity: 0.28,
    });
    const orbitMatAmber = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.35,
      metalness: 0.85,
      transparent: true,
      opacity: 0.22,
    });
    const orbitMatSlate = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.35,
      metalness: 0.85,
      transparent: true,
      opacity: 0.24,
    });

    const orbitRing1 = new THREE.Mesh(orbitRing1Geo, orbitMatCyan);
    orbitRing1.rotation.set(Math.PI / 2.6, 0.28, 0);
    const orbitRing2 = new THREE.Mesh(orbitRing2Geo, orbitMatSlate);
    orbitRing2.rotation.set(-Math.PI / 3.1, -0.45, 0.25);
    const orbitRing3 = new THREE.Mesh(orbitRing3Geo, orbitMatAmber);
    orbitRing3.rotation.set(Math.PI / 2.1, 0.6, -0.35);
    scene.add(orbitRing1, orbitRing2, orbitRing3);

    const graphRoot = new THREE.Group();
    scene.add(graphRoot);

    const nodesGroup = new THREE.Group();
    const edgesGroup = new THREE.Group();
    const pulsesGroup = new THREE.Group();
    graphRoot.add(edgesGroup, nodesGroup, pulsesGroup);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 8;
    controls.maxDistance = 72;
    controls.autoRotate = !isSoftwareGl && !prefersReduced;
    controls.autoRotateSpeed = 0.28;

    let cameraAnimating = false;
    const desiredCamPos = new THREE.Vector3(0, 12.5, 36);
    const desiredTarget = new THREE.Vector3(0, 0, 0);

    controls.addEventListener('start', () => {
      cameraAnimating = false;
      controls.autoRotate = false;
    });

    // Shared Node & Edge Geometries (never recreated per node, safely disposed at unmount)
    const entityShellGeo = new THREE.IcosahedronGeometry(0.92, 0);
    const conceptShellGeo = new THREE.OctahedronGeometry(1.08, 0);
    const entityEdgesGeo = new THREE.EdgesGeometry(entityShellGeo);
    const conceptEdgesGeo = new THREE.EdgesGeometry(conceptShellGeo);
    const innerPrismGeo = new THREE.OctahedronGeometry(0.46, 0);
    const ringGeo = new THREE.TorusGeometry(1.3, 0.042, 10, 36);
    const haloRingGeo = new THREE.RingGeometry(1.42, 1.62, 36);
    const pinGeo = new THREE.ConeGeometry(0.12, 0.36, 6);
    const hitSphereGeo = new THREE.SphereGeometry(1.65, 12, 12);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const arrowConeGeo = new THREE.ConeGeometry(0.14, 0.38, 8);
    const pulseSphereGeo = new THREE.SphereGeometry(0.22, 10, 10);

    interface NodeSceneEntry {
      node: KnowledgeNode;
      group: THREE.Group;
      shellMesh: THREE.Mesh;
      wireLines: THREE.LineSegments;
      innerCore: THREE.Mesh;
      ringMesh: THREE.Mesh;
      selectionHalo: THREE.Mesh;
      sprite: THREE.Sprite;
      hitMesh: THREE.Mesh;
      basePos: THREE.Vector3;
      accentHex: string;
      targetScale: number;
      targetLabelOpacity: number;
    }

    interface EdgeSceneEntry {
      triple: KnowledgeTriple;
      mesh: THREE.Mesh;
      arrowMesh: THREE.Mesh;
      curve: THREE.QuadraticBezierCurve3;
      pulseMesh: THREE.Mesh;
    }

    let nodeEntries: NodeSceneEntry[] = [];
    let edgeEntries: EdgeSceneEntry[] = [];
    const clickableMeshes: THREE.Object3D[] = [];
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    let currentKbRef = kb;

    const clearGroup = (grp: THREE.Group) => {
      while (grp.children.length > 0) {
        const child = grp.children[0];
        grp.remove(child);
        child.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            if (
              obj.geometry !== entityShellGeo &&
              obj.geometry !== conceptShellGeo &&
              obj.geometry !== innerPrismGeo &&
              obj.geometry !== ringGeo &&
              obj.geometry !== haloRingGeo &&
              obj.geometry !== pinGeo &&
              obj.geometry !== hitSphereGeo &&
              obj.geometry !== arrowConeGeo &&
              obj.geometry !== pulseSphereGeo
            ) {
              obj.geometry.dispose();
            }
            if (obj.material !== hitMat) {
              if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
              else obj.material.dispose();
            }
          } else if (obj instanceof THREE.LineSegments) {
            if (obj.geometry !== entityEdgesGeo && obj.geometry !== conceptEdgesGeo) {
              obj.geometry.dispose();
            }
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material.dispose();
          } else if (obj instanceof THREE.Sprite) {
            obj.material.map?.dispose();
            obj.material.dispose();
          }
        });
      }
    };

    const rebuildGraph = (targetKb: KnowledgeBase) => {
      currentKbRef = targetKb;
      clearGroup(nodesGroup);
      clearGroup(edgesGroup);
      clearGroup(pulsesGroup);
      nodeEntries = [];
      edgeEntries = [];
      clickableMeshes.length = 0;

      const degree = new Map<string, number>();
      targetKb.triples.forEach((t) => {
        degree.set(t.subjectId, (degree.get(t.subjectId) ?? 0) + 1);
        degree.set(t.objectId, (degree.get(t.objectId) ?? 0) + 1);
      });

      const visibleNodes = [...targetKb.nodes]
        .sort((a, b) => (degree.get(b.id) ?? 0) - (degree.get(a.id) ?? 0))
        .slice(0, 56);
      const visibleNodeIds = new Set(visibleNodes.map((n) => n.id));
      const visibleTriples = targetKb.triples.filter(
        (t) => visibleNodeIds.has(t.subjectId) && visibleNodeIds.has(t.objectId)
      );

      const layout = computeSemanticClusterLayout(visibleNodes, visibleTriples);

      visibleNodes.forEach((node) => {
        const pos = layout.get(node.id) ?? new THREE.Vector3();
        const group = new THREE.Group();
        group.position.copy(pos);

        const isHub = node.category === 'concept' || node.category === 'rule_hub';
        const isInferredOnly = Boolean(node.isInferredOnly);
        const baseColor = isHub || isInferredOnly ? 0xf59e0b : 0x06b6d4;
        const accentHex = isHub || isInferredOnly ? '#F59E0B' : '#06B6D4';

        // 1. Translucent Faceted Crystalline Glass Shell
        const shellMat = new THREE.MeshPhysicalMaterial({
          color: baseColor,
          emissive: baseColor,
          emissiveIntensity: 0.14,
          roughness: 0.14,
          metalness: 0.12,
          clearcoat: 1.0,
          clearcoatRoughness: 0.08,
          transparent: true,
          opacity: 0.72,
        });
        const shellMesh = new THREE.Mesh(
          isHub ? conceptShellGeo : entityShellGeo,
          shellMat
        );
        group.add(shellMesh);

        // 2. Crisp Metallic Wireframe Cage
        const wireMat = new THREE.LineBasicMaterial({
          color: isHub || isInferredOnly ? 0xfbbf24 : 0x22d3ee,
          transparent: true,
          opacity: 0.65,
        });
        const wireLines = new THREE.LineSegments(
          isHub ? conceptEdgesGeo : entityEdgesGeo,
          wireMat
        );
        shellMesh.add(wireLines);

        // 3. Glowing Inner Prism Kernel
        const innerMat = new THREE.MeshStandardMaterial({
          color: isHub || isInferredOnly ? 0xfde68a : 0x67e8f9,
          emissive: isHub || isInferredOnly ? 0xf59e0b : 0x06b6d4,
          emissiveIntensity: 0.9,
          roughness: 0.2,
          metalness: 0.5,
        });
        const innerCore = new THREE.Mesh(innerPrismGeo, innerMat);
        group.add(innerCore);

        // 4. Gimbal Orbital Collar Ring
        const ringMat = new THREE.MeshStandardMaterial({
          color: isHub ? 0xfbbf24 : 0x94a3b8,
          roughness: 0.22,
          metalness: 0.88,
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.rotation.x = Math.PI / 2.5;
        ringMesh.rotation.y = (node.id.length % 5) * 0.42;
        group.add(ringMesh);

        // 5. Polar Anchor Pins
        const pinMat = new THREE.MeshStandardMaterial({
          color: 0xcbd5e1,
          roughness: 0.3,
          metalness: 0.85,
        });
        const northPin = new THREE.Mesh(pinGeo, pinMat);
        northPin.position.y = 1.24;
        const southPin = new THREE.Mesh(pinGeo, pinMat);
        southPin.rotation.z = Math.PI;
        southPin.position.y = -1.24;
        group.add(northPin, southPin);

        // 6. Equatorial Selection / Active Halo Ring
        const selectionHaloMat = new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0,
        });
        const selectionHalo = new THREE.Mesh(haloRingGeo, selectionHaloMat);
        selectionHalo.rotation.x = -Math.PI / 2;
        group.add(selectionHalo);

        // 7. Crisp Floating Label Sprite
        const sprite = createLabelSprite(node.label, accentHex, themeRef.current);
        if (sprite.material.map) {
          sprite.material.map.anisotropy = maxAnisotropy;
        }
        sprite.position.set(0, 2.08, 0);
        group.add(sprite);

        // 8. Invisible Raycast Hit Sphere (Layer 1)
        const hitMesh = new THREE.Mesh(hitSphereGeo, hitMat);
        hitMesh.layers.set(1);
        hitMesh.userData.nodeId = node.id;
        group.add(hitMesh);
        clickableMeshes.push(hitMesh);

        nodesGroup.add(group);
        nodeEntries.push({
          node,
          group,
          shellMesh,
          wireLines,
          innerCore,
          ringMesh,
          selectionHalo,
          sprite,
          hitMesh,
          basePos: pos.clone(),
          accentHex,
          targetScale: 1.0,
          targetLabelOpacity: 0.96,
        });
      });

      visibleTriples.forEach((triple, idx) => {
        const p1 = layout.get(triple.subjectId);
        const p2 = layout.get(triple.objectId);
        if (!p1 || !p2 || p1.distanceToSquared(p2) < 0.05) return;

        const mid = _vecA.addVectors(p1, p2).multiplyScalar(0.5);
        const offsetSign = idx % 2 === 0 ? 1 : -1;
        const arcLift = triple.isInferred ? 2.1 * offsetSign : 1.05 * offsetSign;
        mid.y += arcLift;
        mid.x += ((idx % 3) - 1) * 0.55;

        const curve = new THREE.QuadraticBezierCurve3(p1.clone(), mid.clone(), p2.clone());
        const tubeGeo = new THREE.TubeGeometry(
          curve,
          20,
          triple.isInferred ? 0.036 : 0.046,
          6,
          false
        );
        const tubeMat = new THREE.MeshStandardMaterial({
          color: triple.isInferred ? 0xf59e0b : 0x0e7490,
          emissive: triple.isInferred ? 0xf59e0b : 0x06b6d4,
          emissiveIntensity: triple.isInferred ? 0.2 : 0.12,
          roughness: 0.35,
          metalness: 0.55,
          transparent: true,
          opacity: triple.isInferred ? 0.54 : 0.72,
        });
        const edgeMesh = new THREE.Mesh(tubeGeo, tubeMat);
        edgesGroup.add(edgeMesh);

        // Directional Arrowhead Cone oriented along tangent near target node
        const arrowMat = new THREE.MeshBasicMaterial({
          color: triple.isInferred ? 0xfbbf24 : 0x22d3ee,
          transparent: true,
          opacity: 0.85,
        });
        const arrowMesh = new THREE.Mesh(arrowConeGeo, arrowMat);
        curve.getPoint(0.84, _vecB);
        curve.getTangent(0.84, _tangent).normalize();
        arrowMesh.position.copy(_vecB);
        arrowMesh.quaternion.setFromUnitVectors(_upAxis, _tangent);
        edgesGroup.add(arrowMesh);

        // Flowing Signal Particle Sphere
        const pulseMat = new THREE.MeshBasicMaterial({
          color: triple.isInferred ? 0xfbbf24 : 0x22d3ee,
        });
        const pulseMesh = new THREE.Mesh(pulseSphereGeo, pulseMat);
        pulseMesh.visible = false;
        pulsesGroup.add(pulseMesh);

        edgeEntries.push({
          triple,
          mesh: edgeMesh,
          arrowMesh,
          curve,
          pulseMesh,
        });
      });

      syncVisualStates();
    };

    const syncVisualStates = () => {
      const activeNodes = activeNodeSetRef.current;
      const activeTriples = activeTripleSetRef.current;
      const selectedId = selectedNodeRef.current;
      const hoveredId = hoveredNodeIdRef.current;
      const mode = edgeFilterRef.current;
      const hasActiveHighlight = activeNodes.size > 0 || selectedId !== null;
      const isDark = themeRef.current === 'dark';

      // Collect neighbors of selected node so connected nodes remain crisp
      const selectedNeighborIds = new Set<string>();
      if (selectedId) {
        selectedNeighborIds.add(selectedId);
        for (const e of edgeEntries) {
          if (e.triple.subjectId === selectedId) selectedNeighborIds.add(e.triple.objectId);
          if (e.triple.objectId === selectedId) selectedNeighborIds.add(e.triple.subjectId);
        }
      }

      for (const entry of nodeEntries) {
        const isSelected = entry.node.id === selectedId;
        const isHovered = entry.node.id === hoveredId;
        const isActive = activeNodes.has(entry.node.id);
        const isNeighbor = selectedNeighborIds.has(entry.node.id);

        const shellMat = entry.shellMesh.material as THREE.MeshPhysicalMaterial;
        const wireMat = entry.wireLines.material as THREE.LineBasicMaterial;
        const innerMat = entry.innerCore.material as THREE.MeshStandardMaterial;
        const ringMat = entry.ringMesh.material as THREE.MeshStandardMaterial;
        const haloRingMat = entry.selectionHalo.material as THREE.MeshBasicMaterial;

        const isAmberNode =
          entry.node.category === 'concept' ||
          entry.node.category === 'rule_hub' ||
          Boolean(entry.node.isInferredOnly);

        if (isSelected) {
          shellMat.color.setHex(isDark ? 0x06b6d4 : 0x0891b2);
          shellMat.emissive.setHex(isDark ? 0x06b6d4 : 0x0e7490);
          shellMat.emissiveIntensity = isDark ? 0.52 : 0.36;
          shellMat.opacity = 0.9;
          wireMat.color.setHex(isDark ? 0x67e8f9 : 0x0369a1);
          wireMat.opacity = 0.96;
          innerMat.emissive.setHex(isDark ? 0x22d3ee : 0x08bfd2);
          innerMat.emissiveIntensity = 1.6;
          ringMat.color.setHex(isDark ? 0x22d3ee : 0x0891b2);
          haloRingMat.color.setHex(isDark ? 0x22d3ee : 0x0891b2);
          haloRingMat.opacity = 0.84;
          entry.targetScale = 1.32;
          entry.targetLabelOpacity = 1.0;
        } else if (isActive) {
          shellMat.color.setHex(isDark ? 0x10b981 : 0x059669);
          shellMat.emissive.setHex(isDark ? 0x10b981 : 0x047857);
          shellMat.emissiveIntensity = isDark ? 0.48 : 0.34;
          shellMat.opacity = 0.88;
          wireMat.color.setHex(isDark ? 0x6ee7b7 : 0x065f46);
          wireMat.opacity = 0.94;
          innerMat.emissive.setHex(isDark ? 0x34d399 : 0x10b981);
          innerMat.emissiveIntensity = 1.45;
          ringMat.color.setHex(isDark ? 0x34d399 : 0x059669);
          haloRingMat.color.setHex(isDark ? 0x34d399 : 0x059669);
          haloRingMat.opacity = 0.74;
          entry.targetScale = isHovered ? 1.28 : 1.18;
          entry.targetLabelOpacity = 1.0;
        } else if (isHovered) {
          const hoverHex = isAmberNode
            ? isDark
              ? 0xf59e0b
              : 0xd97706
            : isDark
            ? 0x06b6d4
            : 0x0284c7;
          shellMat.color.setHex(hoverHex);
          shellMat.emissive.setHex(hoverHex);
          shellMat.emissiveIntensity = isDark ? 0.45 : 0.32;
          shellMat.opacity = 0.86;
          wireMat.color.setHex(
            isAmberNode ? (isDark ? 0xfde68a : 0x92400e) : isDark ? 0x67e8f9 : 0x0369a1
          );
          wireMat.opacity = 0.94;
          innerMat.emissiveIntensity = 1.35;
          haloRingMat.color.setHex(isAmberNode ? 0xd97706 : 0x0891b2);
          haloRingMat.opacity = 0.58;
          entry.targetScale = 1.22;
          entry.targetLabelOpacity = 1.0;
        } else if (hasActiveHighlight && !isNeighbor) {
          // Gracefully dim unrelated nodes when inspecting a node or active proof
          const defaultHex = isAmberNode
            ? isDark
              ? 0xf59e0b
              : 0xd97706
            : isDark
            ? 0x06b6d4
            : 0x0891b2;
          shellMat.color.setHex(defaultHex);
          shellMat.emissive.setHex(defaultHex);
          shellMat.emissiveIntensity = 0.06;
          shellMat.opacity = isDark ? 0.36 : 0.44;
          wireMat.color.setHex(
            isAmberNode ? (isDark ? 0xfbbf24 : 0x92400e) : isDark ? 0x22d3ee : 0x0369a1
          );
          wireMat.opacity = isDark ? 0.24 : 0.36;
          innerMat.emissive.setHex(defaultHex);
          innerMat.emissiveIntensity = 0.35;
          ringMat.color.setHex(isDark ? 0x475569 : 0x64748b);
          haloRingMat.opacity = 0;
          entry.targetScale = 0.84;
          entry.targetLabelOpacity = isDark ? 0.42 : 0.62;
        } else {
          const defaultHex = isAmberNode
            ? isDark
              ? 0xf59e0b
              : 0xd97706
            : isDark
            ? 0x06b6d4
            : 0x0891b2;
          shellMat.color.setHex(defaultHex);
          shellMat.emissive.setHex(defaultHex);
          shellMat.emissiveIntensity = isDark ? 0.16 : 0.18;
          shellMat.opacity = isNeighbor ? 0.86 : isDark ? 0.72 : 0.82;
          wireMat.color.setHex(
            isAmberNode ? (isDark ? 0xfbbf24 : 0x92400e) : isDark ? 0x22d3ee : 0x0369a1
          );
          wireMat.opacity = isNeighbor ? 0.9 : isDark ? 0.62 : 0.88;
          innerMat.emissive.setHex(defaultHex);
          innerMat.emissiveIntensity = isNeighbor ? 1.15 : 0.85;
          ringMat.color.setHex(
            isAmberNode ? (isDark ? 0xfbbf24 : 0xb45309) : isDark ? 0x94a3b8 : 0x475569
          );
          haloRingMat.opacity = 0;
          entry.targetScale = isNeighbor ? 1.08 : 1.0;
          entry.targetLabelOpacity = isDark ? 0.96 : 1.0;
        }
      }

      for (const edge of edgeEntries) {
        const isInferred = edge.triple.isInferred;
        const isActiveEdge = activeTriples.has(edge.triple.id);
        const hiddenByFilter =
          (mode === 'explicit' && isInferred && !isActiveEdge) ||
          (mode === 'inferred' && !isInferred && !isActiveEdge);

        if (hiddenByFilter) {
          edge.mesh.visible = false;
          edge.arrowMesh.visible = false;
          edge.pulseMesh.visible = false;
          continue;
        }
        edge.mesh.visible = true;
        edge.arrowMesh.visible = true;

        const isConnectedToSelected =
          selectedId !== null &&
          (edge.triple.subjectId === selectedId || edge.triple.objectId === selectedId);
        const isConnectedToHovered =
          hoveredId !== null &&
          (edge.triple.subjectId === hoveredId || edge.triple.objectId === hoveredId);

        const mat = edge.mesh.material as THREE.MeshStandardMaterial;
        const arrowMat = edge.arrowMesh.material as THREE.MeshBasicMaterial;
        const pulseMat = edge.pulseMesh.material as THREE.MeshBasicMaterial;

        if (isActiveEdge) {
          mat.color.setHex(isDark ? 0x10b981 : 0x059669);
          mat.emissive.setHex(isDark ? 0x34d399 : 0x10b981);
          mat.emissiveIntensity = isDark ? 1.05 : 0.72;
          mat.opacity = 1.0;
          arrowMat.color.setHex(isDark ? 0x34d399 : 0x047857);
          arrowMat.opacity = 1.0;
          pulseMat.color.setHex(isDark ? 0x6ee7b7 : 0x10b981);
          edge.pulseMesh.visible = true;
        } else if (isConnectedToSelected || isConnectedToHovered) {
          const edgeHex = isInferred ? (isDark ? 0xf59e0b : 0xd97706) : isDark ? 0x06b6d4 : 0x0369a1;
          const brightHex = isInferred ? (isDark ? 0xfbbf24 : 0xb45309) : isDark ? 0x22d3ee : 0x0891b2;
          mat.color.setHex(edgeHex);
          mat.emissive.setHex(brightHex);
          mat.emissiveIntensity = 0.65;
          mat.opacity = 0.96;
          arrowMat.color.setHex(brightHex);
          arrowMat.opacity = 0.96;
          pulseMat.color.setHex(brightHex);
          edge.pulseMesh.visible = isConnectedToSelected;
        } else {
          mat.color.setHex(
            isInferred ? (isDark ? 0xb45309 : 0xb45309) : isDark ? 0x1e4e68 : 0x0369a1
          );
          mat.emissive.setHex(isInferred ? 0xd97706 : 0x0891b2);
          mat.emissiveIntensity = hasActiveHighlight ? 0.04 : isInferred ? 0.18 : 0.14;
          mat.opacity = hasActiveHighlight ? (isDark ? 0.14 : 0.22) : isInferred ? (isDark ? 0.48 : 0.64) : isDark ? 0.66 : 0.72;
          arrowMat.color.setHex(isInferred ? (isDark ? 0xf59e0b : 0xb45309) : isDark ? 0x0ea5e9 : 0x0369a1);
          arrowMat.opacity = hasActiveHighlight ? 0.2 : isDark ? 0.72 : 0.88;
          edge.pulseMesh.visible = false;
        }
      }
    };

    const syncTheme = (nextTheme: 'dark' | 'light') => {
      const isDark = nextTheme === 'dark';
      hemiLight.groundColor.setHex(isDark ? 0x060a14 : 0xdceff8);
      orbitMatCyan.color.setHex(isDark ? 0x22d3ee : 0x0891b2);
      orbitMatCyan.opacity = isDark ? 0.28 : 0.34;
      orbitMatAmber.color.setHex(isDark ? 0xfbbf24 : 0xd97706);
      orbitMatAmber.opacity = isDark ? 0.22 : 0.28;
      orbitMatSlate.color.setHex(isDark ? 0x64748b : 0x475569);
      orbitMatSlate.opacity = isDark ? 0.24 : 0.28;

      applyStarTheme(isDark);

      const oldDiscMap = discMat.map;
      discMat.map = createObservatoryFloorTexture(nextTheme);
      discMat.needsUpdate = true;
      oldDiscMap?.dispose();

      const oldHaloMap = haloMat.map;
      haloMat.map = createHaloTexture(nextTheme);
      haloMat.needsUpdate = true;
      oldHaloMap?.dispose();

      for (const entry of nodeEntries) {
        const nextSprite = createLabelSprite(entry.node.label, entry.accentHex, nextTheme);
        if (nextSprite.material.map) {
          nextSprite.material.map.anisotropy = maxAnisotropy;
        }
        nextSprite.position.copy(entry.sprite.position);
        entry.group.remove(entry.sprite);
        entry.sprite.material.map?.dispose();
        entry.sprite.material.dispose();
        entry.group.add(nextSprite);
        entry.sprite = nextSprite;
      }
      syncVisualStates();
    };

    const focusOnNodes = (ids: string[]) => {
      if (ids.length === 0) return;
      _targetFocus.set(0, 0, 0);
      let matched = 0;
      for (const id of ids) {
        const found = nodeEntries.find((e) => e.node.id === id);
        if (found) {
          _targetFocus.add(found.basePos);
          matched++;
        }
      }
      if (matched === 0) return;
      _targetFocus.divideScalar(matched);
      desiredTarget.copy(_targetFocus);
      const offsetDist = matched === 1 ? 13.5 : 21;
      _cameraGoal.set(
        _targetFocus.x + offsetDist * 0.42,
        _targetFocus.y + offsetDist * 0.36,
        _targetFocus.z + offsetDist
      );
      desiredCamPos.copy(_cameraGoal);
      cameraAnimating = true;
    };

    cameraActionRef.current = {
      reset: () => {
        desiredTarget.set(0, 0, 0);
        desiredCamPos.set(0, 12.5, 36);
        cameraAnimating = true;
      },
      focusNode: (id: string) => {
        focusOnNodes([id]);
      },
      focusActive: () => {
        if (activeNodeSetRef.current.size > 0) {
          focusOnNodes(Array.from(activeNodeSetRef.current));
        } else if (selectedNodeRef.current) {
          focusOnNodes([selectedNodeRef.current]);
        }
      },
      replayPulse: () => {
        pulseTimerRef.current = 0;
      },
      rebuildGraph,
      syncVisualStates,
      syncTheme,
    };

    rebuildGraph(currentKbRef);
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverTime = 0;

    const updatePointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (Math.hypot(dx, dy) > 6) return;

      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.nodeId as string;
        onSelectNodeRef.current(hitId);
        focusOnNodes([hitId]);
      } else {
        onSelectNodeRef.current(null);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 45) return;
      lastHoverTime = now;

      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.nodeId as string;
        if (hoveredNodeIdRef.current !== hitId) {
          hoveredNodeIdRef.current = hitId;
          const entry = nodeEntries.find((n) => n.node.id === hitId);
          setHoveredNode(entry?.node ?? null);
          syncVisualStates();
        }
        renderer.domElement.style.cursor = 'pointer';
      } else {
        if (hoveredNodeIdRef.current !== null) {
          hoveredNodeIdRef.current = null;
          setHoveredNode(null);
          syncVisualStates();
        }
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };

    const canvasEl = renderer.domElement;
    canvasEl.style.cursor = 'grab';
    canvasEl.addEventListener('pointerdown', onPointerDown);
    canvasEl.addEventListener('pointerup', onPointerUp);
    canvasEl.addEventListener('pointermove', onPointerMove);
    canvasEl.addEventListener('webglcontextlost', onContextLost);
    canvasEl.addEventListener('webglcontextrestored', onContextRestored);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 900;
      const h = container.clientHeight || 600;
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
      pulseTimerRef.current += delta * 0.58;

      // Smoothly lerp WebGL background & fog between Light and Dark themes
      const isDark = themeRef.current === 'dark';
      const targetBg = isDark ? _bgDark : _bgLight;
      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(targetBg, 1 - Math.exp(-7 * delta));
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.copy(scene.background);
          scene.fog.density = THREE.MathUtils.damp(
            scene.fog.density,
            isDark ? 0.0085 : 0.0068,
            6,
            delta
          );
        }
      }

      if (!prefersReduced) {
        orbitRing1.rotation.z += delta * 0.055;
        orbitRing2.rotation.x -= delta * 0.04;
        orbitRing3.rotation.y += delta * 0.045;
        stars.rotation.y += delta * 0.015;
      }

      for (let i = 0; i < nodeEntries.length; i++) {
        const entry = nodeEntries[i];
        if (!prefersReduced) {
          entry.group.position.y = entry.basePos.y + Math.sin(elapsed * 1.15 + i * 0.7) * 0.14;
          entry.shellMesh.rotation.y += delta * 0.24;
          entry.innerCore.rotation.y -= delta * 0.45;
          entry.innerCore.rotation.x += delta * 0.2;
          entry.ringMesh.rotation.z += delta * 0.5;
        }
        const curScale = entry.group.scale.x;
        const nextScale = THREE.MathUtils.damp(curScale, entry.targetScale, 8, delta);
        entry.group.scale.setScalar(nextScale);

        entry.sprite.material.opacity = THREE.MathUtils.damp(
          entry.sprite.material.opacity,
          entry.targetLabelOpacity,
          8,
          delta
        );
      }

      let activeIdx = 0;
      for (const edge of edgeEntries) {
        if (edge.pulseMesh.visible) {
          const t = (pulseTimerRef.current + activeIdx * 0.21) % 1;
          edge.curve.getPoint(t, _vecC);
          edge.pulseMesh.position.copy(_vecC);
          activeIdx++;
        }
      }

      if (cameraAnimating) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPos.x, 4.5, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPos.y, 4.5, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPos.z, 4.5, delta);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, desiredTarget.x, 5.0, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, desiredTarget.y, 5.0, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredTarget.z, 5.0, delta);

        if (
          camera.position.distanceTo(desiredCamPos) < 0.08 &&
          controls.target.distanceTo(desiredTarget) < 0.05
        ) {
          cameraAnimating = false;
        }
      }

      controls.update();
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
      canvasEl.removeEventListener('pointerdown', onPointerDown);
      canvasEl.removeEventListener('pointerup', onPointerUp);
      canvasEl.removeEventListener('pointermove', onPointerMove);
      canvasEl.removeEventListener('webglcontextlost', onContextLost);
      canvasEl.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();

      clearGroup(nodesGroup);
      clearGroup(edgesGroup);
      clearGroup(pulsesGroup);
      entityShellGeo.dispose();
      conceptShellGeo.dispose();
      entityEdgesGeo.dispose();
      conceptEdgesGeo.dispose();
      innerPrismGeo.dispose();
      ringGeo.dispose();
      haloRingGeo.dispose();
      pinGeo.dispose();
      hitSphereGeo.dispose();
      hitMat.dispose();
      arrowConeGeo.dispose();
      pulseSphereGeo.dispose();
      orbitRing1Geo.dispose();
      orbitRing2Geo.dispose();
      orbitRing3Geo.dispose();
      orbitMatCyan.dispose();
      orbitMatAmber.dispose();
      orbitMatSlate.dispose();
      starGeo.dispose();
      starMat.dispose();
      discMat.map?.dispose();
      discMat.dispose();
      haloMat.map?.dispose();
      haloMat.dispose();

      renderer.dispose();
      if (canvasEl.parentNode === container) {
        container.removeChild(canvasEl);
      }
    };
  }, []);

  useEffect(() => {
    cameraActionRef.current?.rebuildGraph(kb);
  }, [kb]);

  useEffect(() => {
    cameraActionRef.current?.syncVisualStates();
    if (selectedNodeId) {
      cameraActionRef.current?.focusNode(selectedNodeId);
    }
  }, [selectedNodeId, activeNodeIds, activeTripleIds, edgeFilter]);

  useEffect(() => {
    cameraActionRef.current?.syncTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (pulseTrigger > 0 && activeNodeIds.length > 0) {
      cameraActionRef.current?.replayPulse();
      cameraActionRef.current?.focusActive();
    }
  }, [pulseTrigger, activeNodeIds]);

  return (
    <div className="relative w-full h-full min-h-[460px] bg-[#DCEFF8] dark:bg-[#060A14] overflow-hidden select-none transition-colors duration-300">
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="absolute inset-0" />

      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#DCEFF8] dark:bg-[#060A14] text-[#10243A] dark:text-slate-300 text-sm">
          3D WebGL context paused — restoring visualization layer.
        </div>
      )}

      {/* Top-Left Legend & Hover Readout (Crisp translucent rgba, zero backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute top-4 left-4 z-10 flex flex-col gap-2 max-w-xs">
        <div className="bg-[#EAF5FC]/92 dark:bg-[#0B111E]/92 border border-[rgba(65,150,180,0.30)] dark:border-white/12 rounded-xl px-3.5 py-2.5 text-xs text-[#526B80] dark:text-slate-300 shadow-[0_12px_32px_-8px_rgba(16,36,58,0.16)] dark:shadow-lg">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-medium text-[#10243A] dark:text-slate-200">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-xs bg-[#0891B2] dark:bg-cyan-400" />
              Explicit Fact
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-xs bg-[#D97706] dark:bg-amber-400" />
              Inferred / Hub
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-xs bg-emerald-600 dark:bg-emerald-400" />
              Active Proof
            </span>
          </div>
          <div className="mt-1.5 text-[11px] text-[#526B80] dark:text-slate-400">
            Drag to orbit · Scroll to zoom · Click any 3D crystal to inspect
          </div>
        </div>

        {hoveredNode && hoveredNode.id !== selectedNodeId && (
          <div className="bg-[#EAF5FC]/95 dark:bg-[#0F172A]/95 border border-[#08BFD2]/50 rounded-xl px-3.5 py-2 text-xs shadow-[0_10px_28px_-6px_rgba(16,36,58,0.18)]">
            <div className="font-semibold text-[#10243A] dark:text-slate-100">
              {hoveredNode.label}
            </div>
            <div className="mt-0.5 text-[11px] font-mono text-[#526B80] dark:text-slate-400">
              {hoveredNode.category} · {hoveredNode.sourceSections[0] ?? 'Knowledge Base'}
            </div>
          </div>
        )}
      </div>

      {/* Top-Right Selected-Node Inspector Overlay (Zero backdrop-filter over WebGL) */}
      {selectedNode && (
        <div className="absolute top-4 right-4 z-10 w-[290px] sm:w-[320px] max-w-[calc(100vw-2rem)] bg-[#EAF5FC]/94 dark:bg-[#0B111E]/94 border border-[#08BFD2]/45 rounded-2xl p-4 shadow-[0_18px_42px_-12px_rgba(16,36,58,0.22)] dark:shadow-2xl text-xs text-[#10243A] dark:text-slate-200">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-mono text-[#0891B2] dark:text-cyan-400">
                Selected Node · {selectedNode.category}
              </div>
              <h3 className="mt-0.5 text-sm font-semibold text-[#10243A] dark:text-slate-50 truncate">
                {selectedNode.label}
              </h3>
              <div className="mt-0.5 text-[11px] text-[#526B80] dark:text-slate-400 truncate">
                {selectedNode.sourceSections.join(', ') || 'Knowledge Base'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectNode(null)}
              aria-label="Close node inspector"
              className="p-1 rounded-lg text-[#526B80] hover:text-[#10243A] dark:text-slate-400 dark:hover:text-white hover:bg-cyan-500/12 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {Object.keys(selectedNode.attributes).length > 0 && (
            <div className="mt-3 pt-2.5 border-t border-[rgba(65,150,180,0.22)] dark:border-white/10 space-y-1 font-mono text-[11px]">
              {Object.entries(selectedNode.attributes)
                .slice(0, 3)
                .map(([key, vals]) => (
                  <div key={key} className="truncate">
                    <span className="text-[#526B80] dark:text-slate-400">{key}:</span>{' '}
                    <span className="text-[#10243A] dark:text-slate-200">{vals.join(', ')}</span>
                  </div>
                ))}
            </div>
          )}

          {selectedConnections.length > 0 && (
            <div className="mt-3 pt-2.5 border-t border-[rgba(65,150,180,0.22)] dark:border-white/10 space-y-1.5">
              <div className="text-[11px] font-medium text-[#526B80] dark:text-slate-400">
                Connected Relations ({selectedConnections.length})
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                {selectedConnections.map((t) => {
                  const isOutbound = t.subjectId === selectedNode.id;
                  const neighborId = isOutbound ? t.objectId : t.subjectId;
                  const neighborLabel = isOutbound ? t.objectLabel : t.subjectLabel;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onSelectNode(neighborId)}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg bg-[#DCEFF8]/85 dark:bg-white/5 hover:bg-cyan-500/15 border border-[rgba(65,150,180,0.22)] dark:border-white/8 hover:border-[#08BFD2]/55 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="min-w-0 truncate font-mono text-[11px]">
                        <span
                          className={
                            t.isInferred
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-[#0891B2] dark:text-cyan-400'
                          }
                        >
                          {isOutbound ? t.predicate : `← ${t.predicate}`}
                        </span>{' '}
                        <span className="text-[#10243A] dark:text-slate-100 font-medium">
                          {neighborLabel}
                        </span>
                      </span>
                      <ArrowRight className="w-3 h-3 text-[#526B80] shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {onAskAboutNode && (
            <button
              type="button"
              onClick={() => onAskAboutNode(selectedNode.label)}
              className="mt-3 w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-[#061829] bg-gradient-to-r from-[#08BFD2] to-[#42DCCB] hover:brightness-105 shadow-sm transition-all cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Reason About {selectedNode.label}
            </button>
          )}
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (Zero backdrop-filter over WebGL) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center max-w-[94vw]">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#EAF5FC]/92 dark:bg-[#0B111E]/92 border border-[rgba(65,150,180,0.30)] dark:border-white/12 text-[11px] font-medium text-[#526B80] dark:text-slate-300 hover:text-[#10243A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 shadow-sm cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              Show Controls
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              Hide Controls
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-2xl bg-[#EAF5FC]/94 dark:bg-[#0B111E]/92 border border-[rgba(65,150,180,0.30)] dark:border-white/12 shadow-[0_14px_34px_-10px_rgba(16,36,58,0.20)] dark:shadow-xl">
            <button
              type="button"
              onClick={() => cameraActionRef.current?.reset()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#10243A] dark:text-slate-200 bg-[#DCEFF8] dark:bg-[#131A29] border border-[rgba(65,150,180,0.28)] dark:border-slate-700/80 hover:border-[#08BFD2]/70 hover:text-[#0891B2] dark:hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Camera
            </button>

            <div
              role="group"
              aria-label="Filter relationship visibility"
              className="inline-flex items-center p-0.5 rounded-lg bg-[#DCEFF8] dark:bg-[#131A29] border border-[rgba(65,150,180,0.28)] dark:border-slate-700/80"
            >
              {(
                [
                  ['all', 'All Links'],
                  ['explicit', 'Explicit'],
                  ['inferred', 'Inferred'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setEdgeFilter(mode)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    edgeFilter === mode
                      ? mode === 'inferred'
                        ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                        : 'bg-white/95 dark:bg-[#1E293B] text-[#0891B2] dark:text-cyan-300 shadow-xs'
                      : 'text-[#526B80] dark:text-slate-400 hover:text-[#10243A] dark:hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {selectedNodeId && (
              <button
                type="button"
                onClick={() => cameraActionRef.current?.focusNode(selectedNodeId)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#0891B2] dark:text-cyan-300 bg-cyan-500/14 border border-[#08BFD2]/45 hover:bg-cyan-500/22 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5" />
                Center Node
              </button>
            )}

            {activeNodeIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  cameraActionRef.current?.replayPulse();
                  cameraActionRef.current?.focusActive();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 border border-emerald-500/45 hover:bg-emerald-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Replay Pulse
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
