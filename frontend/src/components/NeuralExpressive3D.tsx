import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { useTheme } from '../context/ThemeContext';

export interface NeuralExpressive3DProps {
  variant?: 'hero' | 'compact';
  className?: string;
}

const AGENT_COLORS_DARK = [
  '#3478F6', // Intake
  '#00D5FF', // Investigation
  '#855BFF', // Routing
  '#16D6B0', // Coordination
  '#22C98B', // Verification
  '#FF5B6E', // Escalation
] as const;

const AGENT_COLORS_LIGHT = [
  '#1D4ED8', // Intake
  '#0284C7', // Investigation
  '#6D28D9', // Routing
  '#0F766E', // Coordination
  '#047857', // Verification
  '#BE123C', // Escalation
] as const;

interface AgentOrbRuntime {
  ringGroup: THREE.Group;
  angle: number;
  speed: number;
  radius: number;
  nodeGroup: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  ringletMat: THREE.MeshBasicMaterial;
  haloSprite: THREE.Sprite;
  haloMat: THREE.SpriteMaterial;
  haloTexDark: THREE.CanvasTexture | null;
  haloTexLight: THREE.CanvasTexture | null;
  baseScale: number;
  pulsePhase: number;
  synapseLine: THREE.Line;
  synapseMat: THREE.LineBasicMaterial;
  synapsePositions: Float32Array;
  outboundPacket: THREE.Sprite;
  outboundMat: THREE.SpriteMaterial;
  inboundPacket: THREE.Sprite;
  inboundMat: THREE.SpriteMaterial;
  packetTexDark: THREE.CanvasTexture | null;
  packetTexLight: THREE.CanvasTexture | null;
  packetSpeed: number;
  packetOffset: number;
}

function createGlowTexture(
  centerColor: string,
  innerColor: string,
  midColor: string,
): THREE.CanvasTexture | null {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, centerColor);
  grad.addColorStop(0.24, innerColor);
  grad.addColorStop(0.55, midColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return `rgba(${(num >> 16) & 255},${(num >> 8) & 255},${num & 255},${alpha})`;
}

function detectWebGLSupport(): boolean {
  try {
    const testCanvas = document.createElement('canvas');
    return Boolean(testCanvas.getContext('webgl2') || testCanvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function disposeObjectTree(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => {
        Object.values(m).forEach((v) => {
          if (v instanceof THREE.Texture) v.dispose();
        });
        m.dispose();
      });
    } else if (mat) {
      Object.values(mat).forEach((v) => {
        if (v instanceof THREE.Texture) v.dispose();
      });
      mat.dispose();
    }
  });
}

function EarthFallbackVisual({ variant, isDark }: { variant: 'hero' | 'compact'; isDark: boolean }) {
  const size = variant === 'compact' ? 220 : 280;
  const ringA = isDark ? '#00D5FF' : '#1D4ED8';
  const ringB = isDark ? '#855BFF' : '#4F46E5';
  const colors = isDark ? AGENT_COLORS_DARK : AGENT_COLORS_LIGHT;

  return (
    <div
      className="flex h-full w-full items-center justify-center"
      role="img"
      aria-label="3D Earth globe orchestrator visualization"
    >
      <svg viewBox="0 0 320 320" width={size} height={size} className="max-h-full max-w-full">
        <defs>
          <radialGradient id={`earthFallback-${variant}`} cx="40%" cy="35%" r="60%">
            <stop offset="0%" stopColor={isDark ? '#4CE1FF' : '#60A5FA'} stopOpacity="0.9" />
            <stop offset="48%" stopColor={isDark ? '#1D56A8' : '#1D4ED8'} stopOpacity="0.95" />
            <stop offset="100%" stopColor={isDark ? '#0A1B3D' : '#1E3A8A'} stopOpacity="0.98" />
          </radialGradient>
        </defs>
        <ellipse
          cx="160"
          cy="160"
          rx="126"
          ry="52"
          transform="rotate(-24 160 160)"
          fill="none"
          stroke={ringA}
          strokeOpacity={isDark ? 0.45 : 0.55}
          strokeWidth="1.5"
        />
        <ellipse
          cx="160"
          cy="160"
          rx="132"
          ry="48"
          transform="rotate(32 160 160)"
          fill="none"
          stroke={ringB}
          strokeOpacity={isDark ? 0.45 : 0.48}
          strokeWidth="1.5"
        />
        <circle
          cx="160"
          cy="160"
          r="80"
          fill={`url(#earthFallback-${variant})`}
          stroke={ringA}
          strokeOpacity="0.65"
          strokeWidth="1.5"
        />
        {colors.map((color, idx) => {
          const theta = (idx / colors.length) * Math.PI * 2 - Math.PI / 6;
          const x = 160 + Math.cos(theta) * (idx % 2 === 0 ? 116 : 122);
          const y = 160 + Math.sin(theta) * (idx % 2 === 0 ? 82 : 94);
          return <circle key={color} cx={x} cy={y} r="6" fill={color} />;
        })}
      </svg>
    </div>
  );
}

export function NeuralExpressive3D({
  variant = 'hero',
  className = '',
}: NeuralExpressive3DProps) {
  const { isDark } = useTheme();
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const applyThemeRef = useRef<((dark: boolean) => void) | null>(null);
  const [fallbackActive, setFallbackActive] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (!detectWebGLSupport()) {
      setFallbackActive(true);
      return;
    }

    const isCompact = variant === 'compact';
    let renderer: THREE.WebGLRenderer | null = null;
    let canvas: HTMLCanvasElement | null = null;
    let earthPivot: THREE.Group | null = null;
    let frameId = 0;
    let contextLost = false;
    let disposed = false;

    const disposableTextures: THREE.Texture[] = [];
    const disposableGeometries: THREE.BufferGeometry[] = [];
    const disposableMaterials: THREE.Material[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      disposableGeometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      disposableMaterials.push(m);
      return m;
    };
    const trackTex = <T extends THREE.Texture | null>(t: T): T => {
      if (t) disposableTextures.push(t);
      return t;
    };

    try {
      canvas = document.createElement('canvas');
      canvas.style.display = 'block';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.setAttribute('aria-hidden', 'true');
      container.appendChild(canvas);

      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setClearColor(0x000000, 0);
    } catch {
      if (canvas && canvas.parentNode === container) container.removeChild(canvas);
      setFallbackActive(true);
      return;
    }

    const scene = new THREE.Scene();
    const initialRect = container.getBoundingClientRect();
    const initW = Math.max(initialRect.width, 1);
    const initH = Math.max(initialRect.height, 1);
    renderer.setSize(initW, initH, false);

    const baseCameraZ = isCompact ? 5.65 : 5.85;
    const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.1, 60);
    camera.position.set(0, 0.22, baseCameraZ);

    const rootGroup = new THREE.Group();
    if (isCompact) rootGroup.scale.setScalar(0.9);
    scene.add(rootGroup);

    // Theme-adaptive studio daylight (Light Mode) vs space rim lighting (Dark Mode)
    const ambientLight = new THREE.AmbientLight('#dce8fb', 1.3);
    const hemiLight = new THREE.HemisphereLight('#f8fbff', '#cbd5e1', 0.9);
    const sunLight = new THREE.DirectionalLight('#fffdf7', 2.4);
    sunLight.position.set(4.5, 3.2, 5.2);
    const rimPrimary = new THREE.DirectionalLight('#2563EB', 1.2);
    rimPrimary.position.set(-4.5, 1.2, -2.5);
    const rimSecondary = new THREE.DirectionalLight('#475569', 0.7);
    rimSecondary.position.set(0, -4.0, 2.0);
    scene.add(ambientLight, hemiLight, sunLight, rimPrimary, rimSecondary);

    // Earth container tilted slightly to Earth's axial tilt
    const earthTiltGroup = new THREE.Group();
    earthTiltGroup.rotation.z = THREE.MathUtils.degToRad(16);
    rootGroup.add(earthTiltGroup);

    // Atmospheric Fresnel halo around Earth
    const atmoGeo = trackGeo(new THREE.SphereGeometry(1.34, 36, 36));
    const atmoMat = trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uOpacity: { value: isCompact ? 0.36 : 0.48 },
          uColorA: { value: new THREE.Color('#2563EB') },
          uColorB: { value: new THREE.Color('#0284C7') },
          uGain: { value: 1.0 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vNormalView;
          varying vec3 vViewPos;
          void main() {
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            vViewPos = -mvPosition.xyz;
            vNormalView = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uOpacity;
          uniform float uGain;
          uniform vec3 uColorA;
          uniform vec3 uColorB;
          varying vec3 vNormalView;
          varying vec3 vViewPos;
          void main() {
            float ndotv = clamp(dot(normalize(vNormalView), normalize(vViewPos)), 0.0, 1.0);
            float fresnel = pow(1.0 - ndotv, 2.55);
            vec3 col = mix(uColorB, uColorA, fresnel);
            gl_FragColor = vec4(col * uGain, fresnel * uOpacity);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
      }),
    );
    earthTiltGroup.add(new THREE.Mesh(atmoGeo, atmoMat));

    // Load the Draco-compressed Earth 3D GLB model locally from /models/earth_globe.glb
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);

    gltfLoader.load(
      '/models/earth_globe.glb',
      (gltf) => {
        if (disposed) {
          disposeObjectTree(gltf.scene);
          return;
        }
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const targetDiameter = 2.48;
        const scale = targetDiameter / maxDim;
        model.position.sub(center);

        const wrapper = new THREE.Group();
        wrapper.scale.setScalar(scale);
        wrapper.add(model);

        earthPivot = wrapper;
        earthTiltGroup.add(wrapper);

        if (prefersReduced) {
          renderFrame(1.4);
        }
      },
      undefined,
      () => {
        if (!disposed) setFallbackActive(true);
      },
    );

    // Two tilted gyroscopic torus orbital rings around Earth
    const ring1Radius = 1.9;
    const ring2Radius = 2.15;

    const ring1Group = new THREE.Group();
    ring1Group.rotation.set(0.55, 0.24, -0.32);
    const ring1Geo = trackGeo(new THREE.TorusGeometry(ring1Radius, 0.012, 10, 96));
    const ring1Mat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#1D4ED8',
        transparent: true,
        opacity: isCompact ? 0.42 : 0.56,
        blending: THREE.NormalBlending,
        depthWrite: false,
      }),
    );
    ring1Group.add(new THREE.Mesh(ring1Geo, ring1Mat));
    rootGroup.add(ring1Group);

    const ring2Group = new THREE.Group();
    ring2Group.rotation.set(-0.62, 0.42, 0.46);
    const ring2Geo = trackGeo(new THREE.TorusGeometry(ring2Radius, 0.01, 10, 96));
    const ring2Mat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#4F46E5',
        transparent: true,
        opacity: isCompact ? 0.34 : 0.48,
        blending: THREE.NormalBlending,
        depthWrite: false,
      }),
    );
    ring2Group.add(new THREE.Mesh(ring2Geo, ring2Mat));
    rootGroup.add(ring2Group);

    // 6 orbiting agent satellites + curved synapse splines + bidirectional pulses
    const sharedNodeGeo = trackGeo(new THREE.SphereGeometry(0.088, 14, 14));
    const sharedRingletGeo = trackGeo(new THREE.TorusGeometry(0.14, 0.008, 8, 24));
    const splineSegments = 18;
    const agentOrbs: AgentOrbRuntime[] = [];

    AGENT_COLORS_DARK.forEach((darkHex, idx) => {
      const lightHex = AGENT_COLORS_LIGHT[idx];
      const onRing1 = idx % 2 === 0;
      const ringGroup = onRing1 ? ring1Group : ring2Group;
      const radius = onRing1 ? ring1Radius : ring2Radius;
      const slot = Math.floor(idx / 2);
      const angle = (slot / 3) * Math.PI * 2 + (onRing1 ? 0.2 : Math.PI / 3);
      const speed = onRing1 ? 0.24 : -0.19;

      const nodeGroup = new THREE.Group();
      const coreMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: lightHex,
          emissive: lightHex,
          emissiveIntensity: 0.45,
          roughness: 0.22,
          metalness: 0.12,
        }),
      );
      nodeGroup.add(new THREE.Mesh(sharedNodeGeo, coreMat));

      const ringletMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: lightHex,
          transparent: true,
          opacity: 0.65,
          blending: THREE.NormalBlending,
          depthWrite: false,
        }),
      );
      const ringletMesh = new THREE.Mesh(sharedRingletGeo, ringletMat);
      ringletMesh.rotation.set(Math.PI / 2.2, idx * 0.4, 0);
      nodeGroup.add(ringletMesh);

      const haloTexDark = trackTex(
        createGlowTexture('rgba(255,255,255,1)', hexToRgba(darkHex, 0.85), hexToRgba(darkHex, 0.2)),
      );
      const haloTexLight = trackTex(
        createGlowTexture(
          hexToRgba(lightHex, 0.88),
          hexToRgba(lightHex, 0.42),
          hexToRgba(lightHex, 0.08),
        ),
      );
      const haloMat = trackMat(
        new THREE.SpriteMaterial({
          map: haloTexLight || undefined,
          transparent: true,
          opacity: isCompact ? 0.55 : 0.72,
          blending: THREE.NormalBlending,
          depthWrite: false,
        }),
      );
      const haloSprite = new THREE.Sprite(haloMat);
      const baseScale = isCompact ? 0.42 : 0.5;
      haloSprite.scale.set(baseScale, baseScale, 1);
      nodeGroup.add(haloSprite);

      nodeGroup.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
      ringGroup.add(nodeGroup);

      const synapsePositions = new Float32Array((splineSegments + 1) * 3);
      const synapseGeo = trackGeo(new THREE.BufferGeometry());
      synapseGeo.setAttribute('position', new THREE.BufferAttribute(synapsePositions, 3));
      const synapseMat = trackMat(
        new THREE.LineBasicMaterial({
          color: lightHex,
          transparent: true,
          opacity: isCompact ? 0.34 : 0.48,
          blending: THREE.NormalBlending,
          depthWrite: false,
        }),
      );
      const synapseLine = new THREE.Line(synapseGeo, synapseMat);
      synapseLine.frustumCulled = false;
      rootGroup.add(synapseLine);

      const packetTexDark = trackTex(
        createGlowTexture('rgba(255,255,255,0.95)', 'rgba(255,255,255,0.75)', hexToRgba(darkHex, 0.42)),
      );
      const packetTexLight = trackTex(
        createGlowTexture(
          hexToRgba(lightHex, 1),
          hexToRgba(lightHex, 0.7),
          hexToRgba(lightHex, 0.14),
        ),
      );
      const packetSize = isCompact ? 0.13 : 0.17;
      const outboundMat = trackMat(
        new THREE.SpriteMaterial({
          map: packetTexLight || undefined,
          transparent: true,
          opacity: isCompact ? 0.7 : 0.9,
          blending: THREE.NormalBlending,
          depthWrite: false,
        }),
      );
      const outboundPacket = new THREE.Sprite(outboundMat);
      outboundPacket.scale.set(packetSize, packetSize, 1);
      rootGroup.add(outboundPacket);

      const inboundMat = trackMat(
        new THREE.SpriteMaterial({
          map: packetTexLight || undefined,
          transparent: true,
          opacity: isCompact ? 0.58 : 0.78,
          blending: THREE.NormalBlending,
          depthWrite: false,
        }),
      );
      const inboundPacket = new THREE.Sprite(inboundMat);
      inboundPacket.scale.set(packetSize * 0.84, packetSize * 0.84, 1);
      rootGroup.add(inboundPacket);

      agentOrbs.push({
        ringGroup,
        angle,
        speed,
        radius,
        nodeGroup,
        coreMat,
        ringletMat,
        haloSprite,
        haloMat,
        haloTexDark,
        haloTexLight,
        baseScale,
        pulsePhase: idx * 1.05,
        synapseLine,
        synapseMat,
        synapsePositions,
        outboundPacket,
        outboundMat,
        inboundPacket,
        inboundMat,
        packetTexDark,
        packetTexLight,
        packetSpeed: 0.28 + (idx % 3) * 0.06,
        packetOffset: idx * 0.17,
      });
    });

    // Subtle ambient particle dust field
    const dustCount = isCompact ? 105 : 140;
    const dustPositions = new Float32Array(dustCount * 3);
    const dustColors = new Float32Array(dustCount * 3);
    const lightPalette = ['#1D4ED8', '#0284C7', '#4F46E5', '#0F766E', '#64748B'].map(
      (c) => new THREE.Color(c),
    );
    const darkPalette = ['#00D5FF', '#3478F6', '#855BFF', '#16D6B0', '#DCEBFF'].map(
      (c) => new THREE.Color(c),
    );

    for (let i = 0; i < dustCount; i++) {
      const u = ((i * 0.61803398875) % 1) * 2 - 1;
      const theta = i * 2.399963229728653;
      const rad = 1.88 + ((i * 0.37) % 1) * 1.82;
      const s = Math.sqrt(Math.max(0, 1 - u * u));
      dustPositions[i * 3] = rad * s * Math.cos(theta);
      dustPositions[i * 3 + 1] = rad * u * 0.85;
      dustPositions[i * 3 + 2] = rad * s * Math.sin(theta);
    }

    const dustGeo = trackGeo(new THREE.BufferGeometry());
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustColorAttr = new THREE.BufferAttribute(dustColors, 3);
    dustGeo.setAttribute('color', dustColorAttr);

    const dustTexDark = trackTex(
      createGlowTexture('rgba(255,255,255,0.9)', 'rgba(220,235,255,0.65)', 'rgba(0,213,255,0.22)'),
    );
    const dustTexLight = trackTex(
      createGlowTexture('rgba(255,255,255,0.95)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0.12)'),
    );
    const dustMat = trackMat(
      new THREE.PointsMaterial({
        size: isCompact ? 0.056 : 0.068,
        map: dustTexLight || undefined,
        vertexColors: true,
        transparent: true,
        opacity: isCompact ? 0.32 : 0.44,
        blending: THREE.NormalBlending,
        depthWrite: false,
        sizeAttenuation: true,
      }),
    );
    const dustField = new THREE.Points(dustGeo, dustMat);
    rootGroup.add(dustField);

    // Pre-allocated scratch math objects
    const targetPointer = new THREE.Vector2(0, 0);
    const smoothPointer = new THREE.Vector2(0, 0);
    const nodeWorldPos = new THREE.Vector3();
    const nodeRootPos = new THREE.Vector3();
    const startPos = new THREE.Vector3();
    const ctrl1 = new THREE.Vector3();
    const ctrl2 = new THREE.Vector3();
    const archAxis = new THREE.Vector3();
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const sampled = new THREE.Vector3();
    const upRef = new THREE.Vector3(0, 1, 0);
    const sideRef = new THREE.Vector3(1, 0, 0);

    const renderFrame = (t: number) => {
      if (!renderer || contextLost || disposed) return;

      if (earthPivot) earthPivot.rotation.y = t * 0.22;

      ring1Group.rotation.x = 0.55 + Math.sin(t * 0.22) * 0.07;
      ring1Group.rotation.y = 0.24 + t * 0.09;
      ring2Group.rotation.x = -0.62 + Math.cos(t * 0.19) * 0.08;
      ring2Group.rotation.y = 0.42 - t * 0.075;
      dustField.rotation.y = t * 0.04;

      rootGroup.updateMatrixWorld(true);
      agentOrbs.forEach((orb, idx) => {
        const liveAngle = orb.angle + t * orb.speed;
        orb.nodeGroup.position.set(
          Math.cos(liveAngle) * orb.radius,
          Math.sin(liveAngle) * orb.radius,
          0,
        );
        orb.nodeGroup.rotation.z = t * (idx % 2 === 0 ? 0.9 : -0.9);
        const s = orb.baseScale * (1 + Math.sin(t * 2.3 + orb.pulsePhase) * 0.14);
        orb.haloSprite.scale.set(s, s, 1);

        orb.nodeGroup.getWorldPosition(nodeWorldPos);
        nodeRootPos.copy(nodeWorldPos);
        rootGroup.worldToLocal(nodeRootPos);

        startPos.copy(nodeRootPos).normalize().multiplyScalar(1.24);
        archAxis.crossVectors(startPos, Math.abs(startPos.y) < 0.85 ? upRef : sideRef).normalize();

        const bend = Math.sin(t * 0.8 + orb.pulsePhase) * 0.1 + 0.3;
        const archSign = idx % 2 === 0 ? 1 : -1;
        ctrl1.copy(startPos).lerp(nodeRootPos, 0.33).addScaledVector(archAxis, bend * archSign);
        ctrl2.copy(startPos).lerp(nodeRootPos, 0.68).addScaledVector(archAxis, -bend * 0.55 * archSign);

        curve.points[0].copy(startPos);
        curve.points[1].copy(ctrl1);
        curve.points[2].copy(ctrl2);
        curve.points[3].copy(nodeRootPos);

        const buf = orb.synapsePositions;
        for (let sIdx = 0; sIdx <= splineSegments; sIdx++) {
          curve.getPoint(sIdx / splineSegments, sampled);
          const b3 = sIdx * 3;
          buf[b3] = sampled.x;
          buf[b3 + 1] = sampled.y;
          buf[b3 + 2] = sampled.z;
        }
        (orb.synapseLine.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;

        const outU = Math.min(1, Math.max(0, ((t * orb.packetSpeed + orb.packetOffset) % 1 + 1) % 1));
        const inU = Math.min(
          1,
          Math.max(0, 1 - (((t * orb.packetSpeed * 0.82 + orb.packetOffset + 0.45) % 1 + 1) % 1)),
        );
        curve.getPoint(outU, orb.outboundPacket.position);
        curve.getPoint(inU, orb.inboundPacket.position);
      });

      const driftX = isCompact ? 0.32 : 0.62;
      const driftY = isCompact ? 0.2 : 0.38;
      smoothPointer.x += (targetPointer.x - smoothPointer.x) * 0.06;
      smoothPointer.y += (targetPointer.y - smoothPointer.y) * 0.06;

      camera.position.x = smoothPointer.x * driftX;
      camera.position.y = 0.22 + smoothPointer.y * driftY;
      camera.position.z = baseCameraZ;
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);
    };

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReduced = reducedMotionQuery.matches;

    const applyTheme = (dark: boolean) => {
      if (!renderer || disposed) return;
      const blend = dark ? THREE.AdditiveBlending : THREE.NormalBlending;

      renderer.toneMappingExposure = dark
        ? isCompact ? 1.1 : 1.24
        : isCompact ? 1.04 : 1.12;

      ambientLight.color.set(dark ? '#b8d4ff' : '#e2ecfb');
      ambientLight.intensity = dark ? (isCompact ? 1.15 : 1.3) : isCompact ? 1.4 : 1.6;
      hemiLight.color.set(dark ? '#a5c8ff' : '#ffffff');
      hemiLight.groundColor.set(dark ? '#172554' : '#cbd5e1');
      hemiLight.intensity = dark ? 0.55 : 0.95;
      sunLight.color.set(dark ? '#ffffff' : '#fffdf6');
      sunLight.intensity = dark ? (isCompact ? 2.1 : 2.6) : isCompact ? 2.45 : 2.9;
      rimPrimary.color.set(dark ? '#00D5FF' : '#2563EB');
      rimPrimary.intensity = dark ? (isCompact ? 1.0 : 1.35) : isCompact ? 1.0 : 1.3;
      rimSecondary.color.set(dark ? '#855BFF' : '#475569');
      rimSecondary.intensity = dark ? (isCompact ? 0.68 : 0.9) : isCompact ? 0.45 : 0.65;

      atmoMat.uniforms.uColorA.value.set(dark ? '#00D5FF' : '#2563EB');
      atmoMat.uniforms.uColorB.value.set(dark ? '#3478F6' : '#0284C7');
      atmoMat.uniforms.uOpacity.value = dark
        ? isCompact ? 0.4 : 0.56
        : isCompact ? 0.3 : 0.44;
      atmoMat.uniforms.uGain.value = dark ? 1.2 : 1.0;
      atmoMat.blending = blend;
      atmoMat.needsUpdate = true;

      ring1Mat.color.set(dark ? '#00D5FF' : '#1D4ED8');
      ring1Mat.opacity = dark ? (isCompact ? 0.34 : 0.48) : isCompact ? 0.4 : 0.56;
      ring1Mat.blending = blend;
      ring1Mat.needsUpdate = true;

      ring2Mat.color.set(dark ? '#855BFF' : '#4F46E5');
      ring2Mat.opacity = dark ? (isCompact ? 0.3 : 0.44) : isCompact ? 0.32 : 0.46;
      ring2Mat.blending = blend;
      ring2Mat.needsUpdate = true;

      agentOrbs.forEach((orb, idx) => {
        const hex = dark ? AGENT_COLORS_DARK[idx] : AGENT_COLORS_LIGHT[idx];
        orb.coreMat.color.set(hex);
        orb.coreMat.emissive.set(hex);
        orb.coreMat.emissiveIntensity = dark ? (isCompact ? 1.35 : 1.75) : 0.45;

        orb.ringletMat.color.set(hex);
        orb.ringletMat.opacity = dark ? 0.62 : 0.68;
        orb.ringletMat.blending = blend;
        orb.ringletMat.needsUpdate = true;

        orb.haloMat.map = (dark ? orb.haloTexDark : orb.haloTexLight) || null;
        orb.haloMat.opacity = dark ? (isCompact ? 0.72 : 0.88) : isCompact ? 0.5 : 0.65;
        orb.haloMat.blending = blend;
        orb.haloMat.needsUpdate = true;

        orb.synapseMat.color.set(hex);
        orb.synapseMat.opacity = dark ? (isCompact ? 0.34 : 0.52) : isCompact ? 0.32 : 0.46;
        orb.synapseMat.blending = blend;
        orb.synapseMat.needsUpdate = true;

        const pTex = (dark ? orb.packetTexDark : orb.packetTexLight) || null;
        orb.outboundMat.map = pTex;
        orb.outboundMat.opacity = dark ? (isCompact ? 0.68 : 0.92) : isCompact ? 0.68 : 0.88;
        orb.outboundMat.blending = blend;
        orb.outboundMat.needsUpdate = true;

        orb.inboundMat.map = pTex;
        orb.inboundMat.opacity = dark ? (isCompact ? 0.56 : 0.82) : isCompact ? 0.55 : 0.76;
        orb.inboundMat.blending = blend;
        orb.inboundMat.needsUpdate = true;
      });

      const activePalette = dark ? darkPalette : lightPalette;
      for (let i = 0; i < dustCount; i++) {
        const c = activePalette[i % activePalette.length];
        dustColors[i * 3] = c.r;
        dustColors[i * 3 + 1] = c.g;
        dustColors[i * 3 + 2] = c.b;
      }
      dustColorAttr.needsUpdate = true;
      dustMat.map = (dark ? dustTexDark : dustTexLight) || null;
      dustMat.size = dark ? (isCompact ? 0.06 : 0.075) : isCompact ? 0.052 : 0.064;
      dustMat.opacity = dark ? (isCompact ? 0.42 : 0.6) : isCompact ? 0.28 : 0.4;
      dustMat.blending = blend;
      dustMat.needsUpdate = true;

      if (prefersReduced) {
        renderFrame(1.4);
      }
    };

    applyThemeRef.current = applyTheme;
    applyTheme(isDarkRef.current);

    let isVisible = true;
    let pageVisible = document.visibilityState !== 'hidden';
    const startMs = performance.now();

    const shouldRun = () => !disposed && !contextLost && !prefersReduced && isVisible && pageVisible;
    const startLoop = () => {
      window.cancelAnimationFrame(frameId);
      if (shouldRun()) frameId = window.requestAnimationFrame(loop);
    };
    const loop = (nowMs: number) => {
      if (!shouldRun()) return;
      renderFrame((nowMs - startMs) * 0.001);
      frameId = window.requestAnimationFrame(loop);
    };

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((e) => e.isIntersecting);
        if (isVisible) startLoop();
        else window.cancelAnimationFrame(frameId);
      },
      { threshold: 0.05 },
    );
    io.observe(container);

    const handleVisibilityChange = () => {
      pageVisible = document.visibilityState !== 'hidden';
      if (pageVisible) startLoop();
      else window.cancelAnimationFrame(frameId);
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const handleMotionChange = (e: MediaQueryListEvent) => {
      prefersReduced = e.matches;
      window.cancelAnimationFrame(frameId);
      if (prefersReduced) renderFrame(1.4);
      else startLoop();
    };
    reducedMotionQuery.addEventListener?.('change', handleMotionChange);

    const hoverTarget = (container.closest('[data-neural-stage]') as HTMLElement | null) || container;
    const handlePointerMove = (e: PointerEvent) => {
      if (prefersReduced) return;
      const rect = hoverTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      targetPointer.set(
        Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1)),
        Math.max(-1, Math.min(1, -(((e.clientY - rect.top) / rect.height) * 2 - 1))),
      );
    };
    const handlePointerLeave = () => targetPointer.set(0, 0);
    hoverTarget.addEventListener('pointermove', handlePointerMove, { passive: true });
    hoverTarget.addEventListener('pointerleave', handlePointerLeave, { passive: true });

    const resizeObserver = new ResizeObserver((entries) => {
      if (!renderer || disposed || contextLost) return;
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(Math.round(entry.contentRect.width), 1);
      const h = Math.max(Math.round(entry.contentRect.height), 1);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (prefersReduced) renderFrame(1.4);
    });
    resizeObserver.observe(container);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      window.cancelAnimationFrame(frameId);
      setFallbackActive(true);
    };
    const handleContextRestored = () => {
      contextLost = false;
      setFallbackActive(false);
      if (prefersReduced) renderFrame(1.4);
      else startLoop();
    };
    canvas.addEventListener('webglcontextlost', handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

    if (prefersReduced) renderFrame(1.4);
    else {
      renderFrame(0.6);
      startLoop();
    }

    return () => {
      disposed = true;
      applyThemeRef.current = null;
      window.cancelAnimationFrame(frameId);
      io.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      resizeObserver.disconnect();
      hoverTarget.removeEventListener('pointermove', handlePointerMove);
      hoverTarget.removeEventListener('pointerleave', handlePointerLeave);
      reducedMotionQuery.removeEventListener?.('change', handleMotionChange);
      if (canvas) {
        canvas.removeEventListener('webglcontextlost', handleContextLost, false);
        canvas.removeEventListener('webglcontextrestored', handleContextRestored, false);
      }
      dracoLoader.dispose();
      if (earthPivot) disposeObjectTree(earthPivot);
      disposableGeometries.forEach((g) => g.dispose());
      disposableMaterials.forEach((m) => m.dispose());
      disposableTextures.forEach((t) => t.dispose());
      if (renderer) {
        renderer.dispose();
        renderer = null;
      }
      if (canvas && canvas.parentNode === container) container.removeChild(canvas);
    };
  }, [variant]);

  useEffect(() => {
    applyThemeRef.current?.(isDark);
  }, [isDark]);

  if (fallbackActive) {
    return (
      <div className={`relative h-full w-full ${className}`}>
        <EarthFallbackVisual variant={variant} isDark={isDark} />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative h-full w-full ${className}`}
      role="img"
      aria-label="Rotating 3D Earth globe with six orbiting CIVIX AI agent nodes"
    />
  );
}
