import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

export interface NeuralExpressive3DProps {
  variant?: 'hero' | 'compact';
  className?: string;
}

const AGENT_COLORS = [
  '#3478F6', // Intake
  '#00D5FF', // Investigation
  '#855BFF', // Routing
  '#16D6B0', // Coordination
  '#22C98B', // Verification
  '#FF5B6E', // Escalation
] as const;

interface AgentOrbRuntime {
  ringGroup: THREE.Group;
  angle: number;
  speed: number;
  radius: number;
  nodeGroup: THREE.Group;
  haloSprite: THREE.Sprite;
  baseScale: number;
  pulsePhase: number;
  synapseLine: THREE.Line;
  synapsePositions: Float32Array;
  outboundPacket: THREE.Sprite;
  inboundPacket: THREE.Sprite;
  packetSpeed: number;
  packetOffset: number;
}

function createGlowTexture(innerHex: string, midHex: string): THREE.CanvasTexture | null {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.22, innerHex);
  grad.addColorStop(0.5, midHex);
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

function NeuralFallbackVisual({ variant }: { variant: 'hero' | 'compact' }) {
  const size = variant === 'compact' ? 220 : 280;
  return (
    <div
      className="flex h-full w-full items-center justify-center"
      role="img"
      aria-label="3D Earth globe orchestrator visualization (vector fallback)"
    >
      <svg viewBox="0 0 320 320" width={size} height={size} className="max-h-full max-w-full">
        <defs>
          <radialGradient id="earthFallback" cx="40%" cy="35%" r="60%">
            <stop offset="0%" stopColor="#4CE1FF" stopOpacity="0.85" />
            <stop offset="45%" stopColor="#1D56A8" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#0A1B3D" stopOpacity="0.95" />
          </radialGradient>
        </defs>
        <ellipse cx="160" cy="160" rx="126" ry="52" transform="rotate(-24 160 160)" fill="none" stroke="#00D5FF" strokeOpacity="0.45" strokeWidth="1.5" />
        <ellipse cx="160" cy="160" rx="132" ry="48" transform="rotate(32 160 160)" fill="none" stroke="#855BFF" strokeOpacity="0.45" strokeWidth="1.5" />
        <circle cx="160" cy="160" r="80" fill="url(#earthFallback)" stroke="#4CE1FF" strokeOpacity="0.65" strokeWidth="1.5" />
      </svg>
    </div>
  );
}

export function NeuralExpressive3D({
  variant = 'hero',
  className = '',
}: NeuralExpressive3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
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
    const trackTex = (t: THREE.Texture | null): THREE.Texture | null => {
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
      renderer.toneMappingExposure = isCompact ? 1.1 : 1.25;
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

    // Crisp sunlight + cyan/violet atmospheric rim lighting for Earth textures
    const ambientLight = new THREE.AmbientLight('#b8d4ff', isCompact ? 1.15 : 1.3);
    const sunLight = new THREE.DirectionalLight('#ffffff', isCompact ? 2.1 : 2.6);
    sunLight.position.set(4.5, 3.2, 5.2);
    const cyanRim = new THREE.DirectionalLight('#00D5FF', isCompact ? 1.0 : 1.4);
    cyanRim.position.set(-4.5, 1.2, -2.5);
    const violetFill = new THREE.DirectionalLight('#855BFF', isCompact ? 0.7 : 0.95);
    violetFill.position.set(0, -4.0, 2.0);
    scene.add(ambientLight, sunLight, cyanRim, violetFill);

    // Earth container tilted slightly to Earth's axial tilt (23.4°)
    const earthTiltGroup = new THREE.Group();
    earthTiltGroup.rotation.z = THREE.MathUtils.degToRad(16);
    rootGroup.add(earthTiltGroup);

    // Subtle glowing cyan atmospheric halo around Earth
    const atmoGeo = trackGeo(new THREE.SphereGeometry(1.34, 36, 36));
    const atmoMat = trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uOpacity: { value: isCompact ? 0.42 : 0.58 },
          uColorA: { value: new THREE.Color('#00D5FF') },
          uColorB: { value: new THREE.Color('#3478F6') },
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
          uniform vec3 uColorA;
          uniform vec3 uColorB;
          varying vec3 vNormalView;
          varying vec3 vViewPos;
          void main() {
            float ndotv = clamp(dot(normalize(vNormalView), normalize(vViewPos)), 0.0, 1.0);
            float fresnel = pow(1.0 - ndotv, 2.6);
            vec3 col = mix(uColorB, uColorA, fresnel);
            gl_FragColor = vec4(col * 1.2, fresnel * uOpacity);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    earthTiltGroup.add(new THREE.Mesh(atmoGeo, atmoMat));

    // Load the user's Draco-compressed Earth 3D GLB model locally from /models/earth_globe.glb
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
        const targetDiameter = 2.48; // radius ~1.24 fits snugly inside orbital rings (1.9 / 2.15)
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
        color: '#00D5FF',
        transparent: true,
        opacity: isCompact ? 0.34 : 0.48,
        blending: THREE.AdditiveBlending,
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
        color: '#855BFF',
        transparent: true,
        opacity: isCompact ? 0.3 : 0.44,
        blending: THREE.AdditiveBlending,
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

    AGENT_COLORS.forEach((hex, idx) => {
      const onRing1 = idx % 2 === 0;
      const ringGroup = onRing1 ? ring1Group : ring2Group;
      const radius = onRing1 ? ring1Radius : ring2Radius;
      const slot = Math.floor(idx / 2);
      const angle = (slot / 3) * Math.PI * 2 + (onRing1 ? 0.2 : Math.PI / 3);
      const speed = onRing1 ? 0.24 : -0.19;

      const nodeGroup = new THREE.Group();
      const coreMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: isCompact ? 1.4 : 1.85,
          roughness: 0.2,
          metalness: 0.15,
        }),
      );
      nodeGroup.add(new THREE.Mesh(sharedNodeGeo, coreMat));

      const ringletMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.65,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const ringletMesh = new THREE.Mesh(sharedRingletGeo, ringletMat);
      ringletMesh.rotation.set(Math.PI / 2.2, idx * 0.4, 0);
      nodeGroup.add(ringletMesh);

      const haloTex = trackTex(createGlowTexture(hexToRgba(hex, 0.85), hexToRgba(hex, 0.2)));
      const haloMat = trackMat(
        new THREE.SpriteMaterial({
          map: haloTex || undefined,
          transparent: true,
          opacity: isCompact ? 0.72 : 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const haloSprite = new THREE.Sprite(haloMat);
      const baseScale = isCompact ? 0.44 : 0.54;
      haloSprite.scale.set(baseScale, baseScale, 1);
      nodeGroup.add(haloSprite);

      nodeGroup.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
      ringGroup.add(nodeGroup);

      const synapsePositions = new Float32Array((splineSegments + 1) * 3);
      const synapseGeo = trackGeo(new THREE.BufferGeometry());
      synapseGeo.setAttribute('position', new THREE.BufferAttribute(synapsePositions, 3));
      const synapseMat = trackMat(
        new THREE.LineBasicMaterial({
          color: hex,
          transparent: true,
          opacity: isCompact ? 0.34 : 0.52,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const synapseLine = new THREE.Line(synapseGeo, synapseMat);
      synapseLine.frustumCulled = false;
      rootGroup.add(synapseLine);

      const packetTex = trackTex(createGlowTexture('rgba(255,255,255,0.95)', hexToRgba(hex, 0.42)));
      const packetSize = isCompact ? 0.14 : 0.19;
      const outboundPacket = new THREE.Sprite(
        trackMat(
          new THREE.SpriteMaterial({
            map: packetTex || undefined,
            transparent: true,
            opacity: isCompact ? 0.68 : 0.92,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        ),
      );
      outboundPacket.scale.set(packetSize, packetSize, 1);
      rootGroup.add(outboundPacket);

      const inboundPacket = new THREE.Sprite(
        trackMat(
          new THREE.SpriteMaterial({
            map: packetTex || undefined,
            transparent: true,
            opacity: isCompact ? 0.56 : 0.82,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        ),
      );
      inboundPacket.scale.set(packetSize * 0.84, packetSize * 0.84, 1);
      rootGroup.add(inboundPacket);

      agentOrbs.push({
        ringGroup,
        angle,
        speed,
        radius,
        nodeGroup,
        haloSprite,
        baseScale,
        pulsePhase: idx * 1.05,
        synapseLine,
        synapsePositions,
        outboundPacket,
        inboundPacket,
        packetSpeed: 0.28 + (idx % 3) * 0.06,
        packetOffset: idx * 0.17,
      });
    });

    // Subtle ambient star/dust field
    const dustCount = isCompact ? 110 : 150;
    const dustPositions = new Float32Array(dustCount * 3);
    const dustColors = new Float32Array(dustCount * 3);
    const palette = ['#00D5FF', '#3478F6', '#855BFF', '#16D6B0', '#DCEBFF'].map(
      (c) => new THREE.Color(c),
    );
    for (let i = 0; i < dustCount; i++) {
      const u = ((i * 0.61803398875) % 1) * 2 - 1;
      const theta = i * 2.399963229728653;
      const rad = 1.85 + ((i * 0.37) % 1) * 1.85;
      const s = Math.sqrt(Math.max(0, 1 - u * u));
      dustPositions[i * 3] = rad * s * Math.cos(theta);
      dustPositions[i * 3 + 1] = rad * u * 0.85;
      dustPositions[i * 3 + 2] = rad * s * Math.sin(theta);
      const c = palette[i % palette.length];
      dustColors[i * 3] = c.r;
      dustColors[i * 3 + 1] = c.g;
      dustColors[i * 3 + 2] = c.b;
    }
    const dustGeo = trackGeo(new THREE.BufferGeometry());
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    dustGeo.setAttribute('color', new THREE.BufferAttribute(dustColors, 3));
    const dustTex = trackTex(createGlowTexture('rgba(255,255,255,0.9)', 'rgba(0,213,255,0.28)'));
    const dustField = new THREE.Points(
      dustGeo,
      trackMat(
        new THREE.PointsMaterial({
          size: isCompact ? 0.06 : 0.075,
          map: dustTex || undefined,
          vertexColors: true,
          transparent: true,
          opacity: isCompact ? 0.42 : 0.62,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          sizeAttenuation: true,
        }),
      ),
    );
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

      if (earthPivot) {
        earthPivot.rotation.y = t * 0.22;
      }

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

  if (fallbackActive) {
    return (
      <div className={`relative h-full w-full ${className}`}>
        <NeuralFallbackVisual variant={variant} />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative h-full w-full ${className}`}
      role="img"
      aria-label="Rotating 3D Earth globe with 6 orbiting CIVIX AI agent nodes"
    />
  );
}
