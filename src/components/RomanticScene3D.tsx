import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface IntroPhaseState {
  active: boolean;
  progress: number;
  converging: boolean;
}

export interface SceneTimelineState {
  elapsedMs: number;
  stage: string;
  runKey: number;
}

interface RomanticScene3DProps {
  sceneAct?: 1 | 2 | 3;
  isClimax?: boolean;
  isPaused?: boolean;
  beatLevelRef?: React.MutableRefObject<number>;
  introPhaseRef?: React.MutableRefObject<IntroPhaseState>;
  timelineRef?: React.MutableRefObject<SceneTimelineState>;
}

interface FloatingHeartData {
  x: number;
  y: number;
  z: number;
  scale: number;
  speedY: number;
  swayAmp: number;
  swayFreq: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  rotSpeedX: number;
  rotSpeedY: number;
  phase: number;
}

interface PetalData {
  x: number;
  y: number;
  z: number;
  scale: number;
  speedY: number;
  swayAmp: number;
  swayFreq: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  rotSpeedX: number;
  rotSpeedY: number;
  rotSpeedZ: number;
  phase: number;
}

interface StardustData {
  cx: number;
  y: number;
  cz: number;
  radius: number;
  angle: number;
  angularSpeed: number;
  speedY: number;
  phase: number;
  r: number;
  g: number;
  b: number;
}

interface BokehData {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  phase: number;
  r: number;
  g: number;
  b: number;
}

interface TwinkleStarData {
  phase: number;
  speed: number;
  r: number;
  g: number;
  b: number;
}

interface ShootingStarData {
  active: boolean;
  cooldown: number;
  age: number;
  life: number;
  startX: number;
  startY: number;
  z: number;
  vx: number;
  vy: number;
  angle: number;
  length: number;
}

interface BurstParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  spinY: number;
  spinZ: number;
  age: number;
  life: number;
  baseScale: number;
}

interface RippleData {
  active: boolean;
  x: number;
  y: number;
  z: number;
  age: number;
  delay: number;
  life: number;
  maxScale: number;
  baseOpacity: number;
}

interface TrailStarData {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  r: number;
  g: number;
  b: number;
}

interface TrailHeartData {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  spinY: number;
  age: number;
  life: number;
  baseScale: number;
}

interface GlowHalo {
  active: boolean;
  x: number;
  y: number;
  z: number;
  age: number;
  life: number;
  maxScale: number;
}

interface RainHeartData {
  x: number;
  y: number;
  z: number;
  scale: number;
  speedY: number;
  swayAmp: number;
  swayFreq: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  rotSpeedY: number;
  phase: number;
}

interface CrystalBubbleData {
  x: number;
  y: number;
  z: number;
  radius: number;
  speedY: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
}

// Pre-allocated math helpers outside render loop (Zero GC)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _vec3 = new THREE.Vector3();
const _ndc = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _normalWarm = new THREE.Color(0xffd0c4);
const _climaxWarm = new THREE.Color(0xffc399);
const _peachSerene = new THREE.Color(0xffccb4);

// Balanced particle counts for crisp 60fps on mobile & desktop
const AMBIENT_HEART_COUNT = 46;
const PETAL_COUNT = 22;
const STARDUST_COUNT = 130;
const BOKEH_COUNT = 28;
const TWINKLE_STAR_COUNT = 105;
const CRYSTAL_BUBBLE_COUNT = 16;
const SHOOTING_STAR_COUNT = 3;
const BURST_POOL_SIZE = 140;
const RIPPLE_POOL_SIZE = 10;
const TRAIL_STAR_POOL_SIZE = 72;
const TRAIL_HEART_POOL_SIZE = 40;
const HALO_POOL_SIZE = 6;
const CLIMAX_RAIN_COUNT = 42;

function createHeartGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.28);
  shape.bezierCurveTo(0, 0.28, -0.05, 0.56, -0.34, 0.56);
  shape.bezierCurveTo(-0.68, 0.56, -0.68, 0.14, -0.68, 0.14);
  shape.bezierCurveTo(-0.68, -0.14, -0.36, -0.44, 0, -0.66);
  shape.bezierCurveTo(0.36, -0.44, 0.68, -0.14, 0.68, 0.14);
  shape.bezierCurveTo(0.68, 0.14, 0.68, 0.56, 0.34, 0.56);
  shape.bezierCurveTo(0.05, 0.56, 0, 0.28, 0, 0.28);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.085,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

function createPetalGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.42);
  shape.bezierCurveTo(0.24, -0.22, 0.32, 0.14, 0.08, 0.42);
  shape.bezierCurveTo(0.02, 0.46, -0.02, 0.46, -0.08, 0.42);
  shape.bezierCurveTo(-0.32, 0.14, -0.24, -0.22, 0, -0.42);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.014,
    bevelSegments: 2,
    curveSegments: 9,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

function createSoftGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.26, 'rgba(255, 226, 238, 0.86)');
    grad.addColorStop(0.62, 'rgba(255, 174, 206, 0.28)');
    grad.addColorStop(1, 'rgba(255, 174, 206, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStardustTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Soft luminous halo core
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 60);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.18, 'rgba(255, 244, 232, 0.9)');
    grad.addColorStop(0.45, 'rgba(255, 198, 224, 0.32)');
    grad.addColorStop(1, 'rgba(255, 198, 224, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    // Subtle 4-point fairy sparkle cross
    ctx.save();
    ctx.translate(64, 64);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.ellipse(0, 0, 44, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(Math.PI / 2);
    }
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBokehTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
    grad.addColorStop(0.58, 'rgba(255, 234, 244, 0.24)');
    grad.addColorStop(0.8, 'rgba(255, 245, 250, 0.72)');
    grad.addColorStop(0.9, 'rgba(255, 214, 232, 0.42)');
    grad.addColorStop(1, 'rgba(255, 214, 232, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRippleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 26, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255, 210, 228, 0)');
    grad.addColorStop(0.42, 'rgba(255, 210, 228, 0.12)');
    grad.addColorStop(0.7, 'rgba(255, 245, 250, 0.92)');
    grad.addColorStop(0.84, 'rgba(255, 198, 222, 0.55)');
    grad.addColorStop(1, 'rgba(255, 180, 212, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createShootingStarTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 40;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const hGrad = ctx.createLinearGradient(0, 20, 244, 20);
    hGrad.addColorStop(0, 'rgba(255, 192, 220, 0)');
    hGrad.addColorStop(0.45, 'rgba(255, 186, 214, 0.28)');
    hGrad.addColorStop(0.82, 'rgba(255, 222, 184, 0.82)');
    hGrad.addColorStop(0.95, 'rgba(255, 250, 232, 1)');
    hGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.moveTo(4, 20);
    ctx.quadraticCurveTo(180, 12, 240, 15);
    ctx.arc(240, 20, 5, -Math.PI / 2, Math.PI / 2);
    ctx.quadraticCurveTo(180, 28, 4, 20);
    ctx.fill();

    // Luminous head flare
    const flare = ctx.createRadialGradient(236, 20, 0, 236, 20, 18);
    flare.addColorStop(0, 'rgba(255, 255, 245, 1)');
    flare.addColorStop(0.35, 'rgba(255, 218, 188, 0.72)');
    flare.addColorStop(1, 'rgba(255, 190, 218, 0)');
    ctx.fillStyle = flare;
    ctx.beginPath();
    ctx.arc(236, 20, 18, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Không gian 3D hồng pastel lãng mạn & lung linh bằng Three.js:
 * - Trái tim 3D nổi khối nhiều lớp chiều sâu, cánh hoa rơi nhẹ
 * - Hạt bụi tiên lấp lánh (stardust) bay theo quỹ đạo xoắn nhẹ phía sau khung ảnh
 * - Vòng sáng bokeh mờ ảo ở lớp nền xa + sao băng ánh hồng vàng lướt chậm thưa thớt
 * - Tương tác chạm: bung chùm trái tim 3D + gợn sóng ánh sáng (ripple) lan tỏa từ điểm chạm
 * - Tương tác di chuyển / vuốt: dải bụi sao & tim li ti bay theo đường di chuyển rồi tan biến
 * - Cao trào 10 giây cuối: mưa tim 3D ấm áp + ánh sáng dịu dàng rực rỡ
 */
export const RomanticScene3D: React.FC<RomanticScene3DProps> = ({
  sceneAct = 1,
  isClimax = false,
  isPaused = false,
  beatLevelRef,
  introPhaseRef,
  timelineRef,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ sceneAct, isClimax, isPaused });
  const beatRefProp = useRef(beatLevelRef);
  beatRefProp.current = beatLevelRef;
  const introPhaseRefProp = useRef(introPhaseRef);
  introPhaseRefProp.current = introPhaseRef;
  const timelineRefProp = useRef(timelineRef);
  timelineRefProp.current = timelineRef;
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    stateRef.current.sceneAct = sceneAct;
    stateRef.current.isClimax = isClimax;
    stateRef.current.isPaused = isPaused;
  }, [sceneAct, isClimax, isPaused]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xffe1ee, 0.024);

    const camera = new THREE.PerspectiveCamera(
      48,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.1,
      80
    );
    camera.position.set(0, 0, 10.5);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Hệ thống ánh sáng lãng mạn dịu nhẹ
    const hemiLight = new THREE.HemisphereLight(0xfff5f8, 0xffc7d9, 1.25);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff0e5, 1.35);
    keyLight.position.set(5, 7, 8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xff9dc4, 0.9);
    rimLight.position.set(-6, -3, -4);
    scene.add(rimLight);

    const warmCenterLight = new THREE.PointLight(0xffd0c4, 1.6, 24, 1.5);
    warmCenterLight.position.set(0, 0, 3.8);
    scene.add(warmCenterLight);

    // Textures (đều tạo bằng Canvas 2D trong code, đặt SRGBColorSpace)
    const glowTex = createSoftGlowTexture();
    const stardustTex = createStardustTexture();
    const bokehTex = createBokehTexture();
    const rippleTex = createRippleTexture();
    const shootingStarTex = createShootingStarTexture();

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    shootingStarTex.anisotropy = maxAniso;

    // 0. Dải ngân hà ánh sáng hồng - vàng mịn màng uốn lượn cực chậm ở lớp nền sâu
    const milkyWayGeo = new THREE.PlaneGeometry(54, 30);
    const milkyWayMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uClimax: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision mediump float;
        varying vec2 vUv;
        uniform float uTime;
        uniform float uClimax;

        float cloudWave(vec2 p, float t) {
          float n = sin(p.x * 2.1 + t * 0.14) * cos(p.y * 2.4 - t * 0.11);
          n += 0.55 * sin(p.x * 4.3 - p.y * 2.7 + t * 0.18);
          n += 0.3 * cos(p.x * 6.8 + p.y * 5.2 - t * 0.12);
          return n * 0.5 + 0.5;
        }

        void main() {
          vec2 p = vUv - 0.5;
          // Xoay dải ngân hà chéo nhẹ mềm mại qua nền
          float ca = 0.94;
          float sa = -0.34;
          vec2 rp = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);

          // Độ cong uốn lượn dịu của dải mây thiên hà
          float arch = rp.y - 0.06 * sin(rp.x * 4.2 + uTime * 0.08);
          float bandMask = exp(-arch * arch * 18.0);
          float edgeFade = smoothstep(0.68, 0.14, length(p));

          float w1 = cloudWave(rp * 2.6, uTime);
          float w2 = cloudWave(rp * 4.1 + vec2(1.7, -0.9), uTime * 1.15);
          float nebula = smoothstep(0.24, 0.88, w1 * 0.62 + w2 * 0.38);

          // Vầng ánh vàng nhạt ấm áp tỏa nhẹ ở lõi dải ngân hà & quanh vùng trung tâm
          float coreGlow = exp(-arch * arch * 36.0) * smoothstep(0.55, 0.0, abs(rp.x));
          float centerAura = exp(-dot(p, p) * 11.0);

          vec3 pastelPink = vec3(1.0, 0.75, 0.88);
          vec3 peachCloud = vec3(1.0, 0.83, 0.76);
          vec3 warmGold = vec3(1.0, 0.92, 0.74);

          vec3 col = mix(pastelPink, peachCloud, w2);
          col = mix(col, warmGold, clamp(coreGlow * 0.75 + centerAura * (0.35 + uClimax * 0.32), 0.0, 1.0));

          float baseAlpha = bandMask * edgeFade * (0.18 + nebula * 0.32);
          float climaxBoost = 1.0 + uClimax * 0.36;
          float alpha = clamp((baseAlpha + centerAura * (0.14 + uClimax * 0.16)) * climaxBoost, 0.0, 0.68);

          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      toneMapped: false,
    });
    const milkyWayMesh = new THREE.Mesh(milkyWayGeo, milkyWayMat);
    milkyWayMesh.position.set(0, 0, -18.5);
    scene.add(milkyWayMesh);

    // 0b. Các ngôi sao lấp lánh (Twinkling stars) sáng tắt nhẹ nhàng theo nhịp chậm rãi
    const twinkleGeo = new THREE.BufferGeometry();
    const twinklePos = new Float32Array(TWINKLE_STAR_COUNT * 3);
    const twinkleColors = new Float32Array(TWINKLE_STAR_COUNT * 3);
    const twinkleStars: TwinkleStarData[] = [];
    const twinklePalette = [0xfff5d6, 0xffffff, 0xffd7ea, 0xffe4c4];

    for (let i = 0; i < TWINKLE_STAR_COUNT; i++) {
      const alongBand = i < TWINKLE_STAR_COUNT * 0.65;
      const sx = (Math.random() - 0.5) * 32;
      const bandCenterY = sx * 0.28 + Math.sin(sx * 0.35) * 1.1;
      const sy = alongBand
        ? bandCenterY + (Math.random() - 0.5) * 6.5
        : (Math.random() - 0.5) * 18;
      const sz = -17.4 + Math.random() * 7.2;
      _color.setHex(twinklePalette[i % twinklePalette.length]);

      twinklePos[i * 3] = sx;
      twinklePos[i * 3 + 1] = sy;
      twinklePos[i * 3 + 2] = sz;
      twinkleColors[i * 3] = _color.r;
      twinkleColors[i * 3 + 1] = _color.g;
      twinkleColors[i * 3 + 2] = _color.b;

      twinkleStars.push({
        phase: Math.random() * Math.PI * 2,
        speed: 0.55 + Math.random() * 0.75,
        r: _color.r,
        g: _color.g,
        b: _color.b,
      });
    }
    twinkleGeo.setAttribute('position', new THREE.BufferAttribute(twinklePos, 3));
    twinkleGeo.setAttribute('color', new THREE.BufferAttribute(twinkleColors, 3));

    const twinkleMat = new THREE.PointsMaterial({
      size: 0.36,
      map: stardustTex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      sizeAttenuation: true,
    });
    const twinklePoints = new THREE.Points(twinkleGeo, twinkleMat);
    twinklePoints.frustumCulled = false;
    scene.add(twinklePoints);

    // 0c. Vầng sáng 3D tỏa dịu phía sau khung ảnh trung tâm
    const centerAuraMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffe4d4,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const centerAuraSprite = new THREE.Sprite(centerAuraMat);
    centerAuraSprite.position.set(0, 0, -2.2);
    centerAuraSprite.scale.set(7.4, 7.4, 1);
    scene.add(centerAuraSprite);

    // 1. Trái tim 3D nổi khối nhiều lớp chiều sâu (InstancedMesh)
    const heartGeo = createHeartGeometry();
    const heartMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.24,
      metalness: 0.1,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
      transparent: true,
      opacity: 0.88,
    });
    const heartInstanced = new THREE.InstancedMesh(heartGeo, heartMat, AMBIENT_HEART_COUNT);
    heartInstanced.frustumCulled = false;

    const heartPalette = [0xec4884, 0xf472a4, 0xfb9cbe, 0xe12d6c, 0xffb3cd, 0xf5829b];
    const floatingHearts: FloatingHeartData[] = [];

    for (let i = 0; i < AMBIENT_HEART_COUNT; i++) {
      let x = (Math.random() - 0.5) * 22;
      const y = (Math.random() - 0.5) * 16;
      const z = -12 + Math.random() * 14.5;
      if (z > -2 && Math.abs(x) < 3.4) {
        x += x >= 0 ? 3.8 : -3.8;
      }
      const scale = z > 0 ? 0.21 + Math.random() * 0.22 : 0.34 + Math.random() * 0.45;

      floatingHearts.push({
        x,
        y,
        z,
        scale,
        speedY: 0.26 + Math.random() * 0.4,
        swayAmp: 0.25 + Math.random() * 0.45,
        swayFreq: 0.45 + Math.random() * 0.55,
        rotX: (Math.random() - 0.5) * 0.4,
        rotY: Math.random() * Math.PI * 2,
        rotZ: (Math.random() - 0.5) * 0.35,
        rotSpeedX: (Math.random() - 0.5) * 0.25,
        rotSpeedY: (Math.random() > 0.5 ? 1 : -1) * (0.25 + Math.random() * 0.4),
        phase: Math.random() * Math.PI * 2,
      });

      _color.setHex(heartPalette[i % heartPalette.length]);
      heartInstanced.setColorAt(i, _color);
    }
    if (heartInstanced.instanceColor) heartInstanced.instanceColor.needsUpdate = true;
    scene.add(heartInstanced);

    // 2. Cánh hoa 3D rơi nhẹ nhiều độ sâu
    const petalGeo = createPetalGeometry();
    const petalMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.52,
      metalness: 0.04,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    });
    const petalInstanced = new THREE.InstancedMesh(petalGeo, petalMat, PETAL_COUNT);
    petalInstanced.frustumCulled = false;

    const petalPalette = [0xffc4db, 0xffdae8, 0xffe2dc, 0xffb3cf];
    const petals: PetalData[] = [];

    for (let i = 0; i < PETAL_COUNT; i++) {
      petals.push({
        x: (Math.random() - 0.5) * 20,
        y: (Math.random() - 0.5) * 15,
        z: -9 + Math.random() * 11,
        scale: 0.24 + Math.random() * 0.25,
        speedY: 0.34 + Math.random() * 0.4,
        swayAmp: 0.45 + Math.random() * 0.65,
        swayFreq: 0.65 + Math.random() * 0.6,
        rotX: Math.random() * Math.PI,
        rotY: Math.random() * Math.PI,
        rotZ: Math.random() * Math.PI,
        rotSpeedX: (Math.random() - 0.5) * 0.9,
        rotSpeedY: (Math.random() - 0.5) * 0.85,
        rotSpeedZ: (Math.random() - 0.5) * 0.7,
        phase: Math.random() * Math.PI * 2,
      });
      _color.setHex(petalPalette[i % petalPalette.length]);
      petalInstanced.setColorAt(i, _color);
    }
    if (petalInstanced.instanceColor) petalInstanced.instanceColor.needsUpdate = true;
    scene.add(petalInstanced);

    // 3. Hạt bụi tiên lấp lánh (Stardust) bay theo quỹ đạo xoắn nhẹ phía sau khung ảnh
    const stardustGeo = new THREE.BufferGeometry();
    const stardustPos = new Float32Array(STARDUST_COUNT * 3);
    const stardustColors = new Float32Array(STARDUST_COUNT * 3);
    const stardustList: StardustData[] = [];
    const stardustPalette = [0xfff6ea, 0xffd2e6, 0xffe2c8, 0xffffff];

    for (let i = 0; i < STARDUST_COUNT; i++) {
      const cx = (Math.random() - 0.5) * 17;
      const y = (Math.random() - 0.5) * 14;
      const cz = -10.5 + Math.random() * 8.4; // Phía sau khung ảnh
      const radius = 0.45 + Math.random() * 1.45;
      const angle = Math.random() * Math.PI * 2;
      _color.setHex(stardustPalette[i % stardustPalette.length]);

      stardustList.push({
        cx,
        y,
        cz,
        radius,
        angle,
        angularSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.28 + Math.random() * 0.45),
        speedY: 0.14 + Math.random() * 0.22,
        phase: Math.random() * Math.PI * 2,
        r: _color.r,
        g: _color.g,
        b: _color.b,
      });

      stardustPos[i * 3] = cx + Math.cos(angle) * radius;
      stardustPos[i * 3 + 1] = y;
      stardustPos[i * 3 + 2] = cz + Math.sin(angle) * radius * 0.65;
      stardustColors[i * 3] = _color.r;
      stardustColors[i * 3 + 1] = _color.g;
      stardustColors[i * 3 + 2] = _color.b;
    }
    stardustGeo.setAttribute('position', new THREE.BufferAttribute(stardustPos, 3));
    stardustGeo.setAttribute('color', new THREE.BufferAttribute(stardustColors, 3));

    const stardustMat = new THREE.PointsMaterial({
      size: 0.42,
      map: stardustTex,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      sizeAttenuation: true,
    });
    const stardustPoints = new THREE.Points(stardustGeo, stardustMat);
    stardustPoints.frustumCulled = false;
    scene.add(stardustPoints);

    // 4. Các vòng sáng bokeh mờ ảo ở lớp nền xa để tăng chiều sâu 3D
    const bokehGeo = new THREE.BufferGeometry();
    const bokehPos = new Float32Array(BOKEH_COUNT * 3);
    const bokehColors = new Float32Array(BOKEH_COUNT * 3);
    const bokehList: BokehData[] = [];
    const bokehPalette = [0xffbfd8, 0xffd7c2, 0xffeaf4, 0xffaacb];

    for (let i = 0; i < BOKEH_COUNT; i++) {
      const x = (Math.random() - 0.5) * 28;
      const y = (Math.random() - 0.5) * 18;
      const z = -15.5 + Math.random() * 8.5;
      _color.setHex(bokehPalette[i % bokehPalette.length]);

      bokehList.push({
        x,
        y,
        z,
        vx: (Math.random() - 0.5) * 0.14,
        vy: 0.06 + Math.random() * 0.12,
        phase: Math.random() * Math.PI * 2,
        r: _color.r,
        g: _color.g,
        b: _color.b,
      });

      bokehPos[i * 3] = x;
      bokehPos[i * 3 + 1] = y;
      bokehPos[i * 3 + 2] = z;
      bokehColors[i * 3] = _color.r * 0.7;
      bokehColors[i * 3 + 1] = _color.g * 0.7;
      bokehColors[i * 3 + 2] = _color.b * 0.7;
    }
    bokehGeo.setAttribute('position', new THREE.BufferAttribute(bokehPos, 3));
    bokehGeo.setAttribute('color', new THREE.BufferAttribute(bokehColors, 3));

    const bokehMat = new THREE.PointsMaterial({
      size: 2.35,
      map: bokehTex,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      sizeAttenuation: true,
    });
    const bokehPoints = new THREE.Points(bokehGeo, bokehMat);
    bokehPoints.frustumCulled = false;
    scene.add(bokehPoints);

    // 4b. Bong bóng pha lê trong suốt ánh cầu vồng hồng phấn bay chậm ở lớp nền xa
    const bubbleGeo = new THREE.SphereGeometry(1, 24, 18);
    const bubbleMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.06,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      iridescence: 1.0,
      iridescenceIOR: 1.33,
      iridescenceThicknessRange: [180, 540],
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      envMapIntensity: 1.45,
    });
    const bubbleInstanced = new THREE.InstancedMesh(bubbleGeo, bubbleMat, CRYSTAL_BUBBLE_COUNT);
    bubbleInstanced.frustumCulled = false;
    const bubblePalette = [0xffd6ec, 0xffe6f2, 0xffe2d6, 0xf6d8ff];
    const crystalBubbles: CrystalBubbleData[] = [];

    for (let i = 0; i < CRYSTAL_BUBBLE_COUNT; i++) {
      let bx = (Math.random() - 0.5) * 23;
      const by = (Math.random() - 0.5) * 16;
      const bz = -13.2 + Math.random() * 8.4;
      if (bz > -7 && Math.abs(bx) < 3.6) {
        bx += bx >= 0 ? 4.2 : -4.2;
      }
      crystalBubbles.push({
        x: bx,
        y: by,
        z: bz,
        radius: 0.32 + Math.random() * 0.46,
        speedY: 0.16 + Math.random() * 0.2,
        swayAmp: 0.3 + Math.random() * 0.45,
        swayFreq: 0.38 + Math.random() * 0.42,
        phase: Math.random() * Math.PI * 2,
      });
      _color.setHex(bubblePalette[i % bubblePalette.length]);
      bubbleInstanced.setColorAt(i, _color);
    }
    if (bubbleInstanced.instanceColor) bubbleInstanced.instanceColor.needsUpdate = true;
    scene.add(bubbleInstanced);

    // 5. Sao băng ánh hồng vàng để lại vệt sáng mờ lướt chậm thưa thớt qua nền
    const shootingStarGeo = new THREE.PlaneGeometry(3.6, 0.28);
    const shootingStarMeshes: THREE.Mesh[] = [];
    const shootingStars: ShootingStarData[] = [];

    for (let i = 0; i < SHOOTING_STAR_COUNT; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: shootingStarTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: 0xffe4d6,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(shootingStarGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      shootingStarMeshes.push(mesh);
      shootingStars.push({
        active: false,
        cooldown: 2.0 + i * 3.8 + Math.random() * 2.2,
        age: 0,
        life: 2.8,
        startX: 0,
        startY: 0,
        z: -7,
        vx: 0,
        vy: 0,
        angle: 0,
        length: 1,
      });
    }

    // 6. Mưa tim 3D cao trào trong 10 giây cuối (InstancedMesh)
    const climaxRainMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.2,
      metalness: 0.14,
      clearcoat: 0.92,
      emissive: 0x7c153c,
      emissiveIntensity: 0.22,
      transparent: true,
      opacity: 0.92,
    });
    const climaxRainInstanced = new THREE.InstancedMesh(
      heartGeo,
      climaxRainMat,
      CLIMAX_RAIN_COUNT
    );
    climaxRainInstanced.frustumCulled = false;
    climaxRainInstanced.visible = false;

    const climaxPalette = [0xf43f7e, 0xff7aa8, 0xffb3c8, 0xffc79e, 0xec4884, 0xffd1dc];
    const rainHearts: RainHeartData[] = [];
    for (let i = 0; i < CLIMAX_RAIN_COUNT; i++) {
      rainHearts.push({
        x: (Math.random() - 0.5) * 20,
        y: -8 + Math.random() * 16.5,
        z: -6 + Math.random() * 9.5,
        scale: 0.18 + Math.random() * 0.24,
        speedY: 1.55 + Math.random() * 1.35,
        swayAmp: 0.35 + Math.random() * 0.45,
        swayFreq: 1.2 + Math.random() * 0.9,
        rotX: (Math.random() - 0.5) * 0.35,
        rotY: Math.random() * Math.PI * 2,
        rotZ: (Math.random() - 0.5) * 0.3,
        rotSpeedY: (Math.random() > 0.5 ? 1 : -1) * (0.9 + Math.random() * 1.4),
        phase: Math.random() * Math.PI * 2,
      });
      _color.setHex(climaxPalette[i % climaxPalette.length]);
      climaxRainInstanced.setColorAt(i, _color);
    }
    if (climaxRainInstanced.instanceColor) climaxRainInstanced.instanceColor.needsUpdate = true;
    scene.add(climaxRainInstanced);

    // 7. Hồ bơi trái tim 3D bung tỏa tại điểm chạm (Zero GC)
    const burstMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.18,
      metalness: 0.12,
      clearcoat: 0.95,
      emissive: 0x6b1035,
      emissiveIntensity: 0.25,
    });
    const burstInstanced = new THREE.InstancedMesh(heartGeo, burstMat, BURST_POOL_SIZE);
    burstInstanced.frustumCulled = false;

    const burstPalette = [0xd6336c, 0xff3b82, 0xff70a6, 0xffa6c9, 0xe11d48, 0xffb3c6];
    const burstPool: BurstParticle[] = Array.from({ length: BURST_POOL_SIZE }, (_, i) => {
      _dummy.position.set(0, 0, -100);
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      burstInstanced.setMatrixAt(i, _dummy.matrix);
      _color.setHex(burstPalette[i % burstPalette.length]);
      burstInstanced.setColorAt(i, _color);
      return {
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        spinY: 0,
        spinZ: 0,
        age: 0,
        life: 1,
        baseScale: 0.2,
      };
    });
    if (burstInstanced.instanceColor) burstInstanced.instanceColor.needsUpdate = true;
    scene.add(burstInstanced);

    // 8. Gợn sóng ánh sáng (Ripple) lan tỏa tại vị trí chạm
    const rippleGeo = new THREE.PlaneGeometry(1, 1);
    const rippleMeshes: THREE.Mesh[] = [];
    const ripplePool: RippleData[] = [];

    for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: rippleTex,
        color: 0xffd6e6,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(rippleGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      rippleMeshes.push(mesh);
      ripplePool.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        age: 0,
        delay: 0,
        life: 0.9,
        maxScale: 2.2,
        baseOpacity: 0.8,
      });
    }

    // 9. Dải bụi sao & tim li ti bay theo đường di chuyển chuột / vuốt chạm
    const trailStarGeo = new THREE.BufferGeometry();
    const trailStarPos = new Float32Array(TRAIL_STAR_POOL_SIZE * 3);
    const trailStarColors = new Float32Array(TRAIL_STAR_POOL_SIZE * 3);
    const trailStarPool: TrailStarData[] = Array.from({ length: TRAIL_STAR_POOL_SIZE }, (_, i) => {
      trailStarPos[i * 3 + 2] = -100;
      return {
        active: false,
        x: 0,
        y: 0,
        z: -100,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 0.8,
        r: 1,
        g: 0.85,
        b: 0.92,
      };
    });
    trailStarGeo.setAttribute('position', new THREE.BufferAttribute(trailStarPos, 3));
    trailStarGeo.setAttribute('color', new THREE.BufferAttribute(trailStarColors, 3));

    const trailStarMat = new THREE.PointsMaterial({
      size: 0.28,
      map: stardustTex,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      sizeAttenuation: true,
    });
    const trailStarPoints = new THREE.Points(trailStarGeo, trailStarMat);
    trailStarPoints.frustumCulled = false;
    scene.add(trailStarPoints);

    const trailHeartMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.22,
      metalness: 0.1,
      clearcoat: 0.9,
      emissive: 0x70143b,
      emissiveIntensity: 0.22,
    });
    const trailHeartInstanced = new THREE.InstancedMesh(
      heartGeo,
      trailHeartMat,
      TRAIL_HEART_POOL_SIZE
    );
    trailHeartInstanced.frustumCulled = false;
    const trailHeartPool: TrailHeartData[] = Array.from(
      { length: TRAIL_HEART_POOL_SIZE },
      (_, i) => {
        _dummy.position.set(0, 0, -100);
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        trailHeartInstanced.setMatrixAt(i, _dummy.matrix);
        _color.setHex(burstPalette[i % burstPalette.length]);
        trailHeartInstanced.setColorAt(i, _color);
        return {
          active: false,
          x: 0,
          y: 0,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          rotX: 0,
          rotY: 0,
          rotZ: 0,
          spinY: 0,
          age: 0,
          life: 0.9,
          baseScale: 0.08,
        };
      }
    );
    if (trailHeartInstanced.instanceColor) trailHeartInstanced.instanceColor.needsUpdate = true;
    scene.add(trailHeartInstanced);

    // 10. Vòng tỏa sáng 3D khi chạm đúp
    const haloSprites: THREE.Sprite[] = [];
    const haloPool: GlowHalo[] = [];
    for (let i = 0; i < HALO_POOL_SIZE; i++) {
      const mat = new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffcce0,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      scene.add(sprite);
      haloSprites.push(sprite);
      haloPool.push({ active: false, x: 0, y: 0, z: 0, age: 0, life: 0.9, maxScale: 3.4 });
    }

    let burstCursor = 0;
    let rippleCursor = 0;
    let trailStarCursor = 0;
    let trailHeartCursor = 0;
    let haloCursor = 0;

    let lastTapTime = 0;
    let lastTapX = -999;
    let lastTapY = -999;

    let lastTrailTime = 0;
    let lastTrailX = -999;
    let lastTrailY = -999;

    const projectScreenToPlane = (clientX: number, clientY: number, targetZ: number) => {
      const width = window.innerWidth || 1;
      const height = window.innerHeight || 1;
      _ndc.set((clientX / width) * 2 - 1, -(clientY / height) * 2 + 1, 0.5);
      _ndc.unproject(camera);
      _dir.copy(_ndc).sub(camera.position).normalize();
      const t = (targetZ - camera.position.z) / (_dir.z || -1);
      _vec3.copy(camera.position).addScaledVector(_dir, t);
    };

    const spawnBurstAtScreen = (clientX: number, clientY: number, isDouble: boolean) => {
      projectScreenToPlane(clientX, clientY, 3.2);

      // Bung chùm trái tim 3D
      const count = isDouble ? 26 : 12;
      for (let i = 0; i < count; i++) {
        const p = burstPool[burstCursor];
        burstCursor = (burstCursor + 1) % BURST_POOL_SIZE;

        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const speed = isDouble ? 2.4 + Math.random() * 3.4 : 1.5 + Math.random() * 2.1;

        p.active = true;
        p.x = _vec3.x;
        p.y = _vec3.y;
        p.z = _vec3.z + (Math.random() - 0.5) * 0.85;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed + (isDouble ? 1.4 : 0.9);
        p.vz = (Math.random() - 0.5) * (isDouble ? 3.1 : 1.7);
        p.rotX = (Math.random() - 0.5) * 0.5;
        p.rotY = Math.random() * Math.PI * 2;
        p.rotZ = (Math.random() - 0.5) * 0.5;
        p.spinY = (Math.random() > 0.5 ? 1 : -1) * (2.5 + Math.random() * 4);
        p.spinZ = (Math.random() - 0.5) * 3;
        p.age = 0;
        p.life = isDouble ? 1.05 + Math.random() * 0.45 : 0.78 + Math.random() * 0.35;
        p.baseScale = isDouble ? 0.21 + Math.random() * 0.19 : 0.14 + Math.random() * 0.13;
      }

      // Hiệu ứng gợn sóng ánh sáng (ripple) lan tỏa từ vị trí chạm
      const rippleCount = isDouble ? 2 : 1;
      for (let r = 0; r < rippleCount; r++) {
        const rp = ripplePool[rippleCursor];
        rippleCursor = (rippleCursor + 1) % RIPPLE_POOL_SIZE;
        rp.active = true;
        rp.x = _vec3.x;
        rp.y = _vec3.y;
        rp.z = _vec3.z - 0.08;
        rp.age = 0;
        rp.delay = r * 0.14;
        rp.life = isDouble ? 1.05 : 0.82;
        rp.maxScale = isDouble ? 3.2 + r * 0.9 : 2.1;
        rp.baseOpacity = isDouble ? 0.85 - r * 0.2 : 0.72;
      }

      if (isDouble) {
        const halo = haloPool[haloCursor];
        haloCursor = (haloCursor + 1) % HALO_POOL_SIZE;
        halo.active = true;
        halo.x = _vec3.x;
        halo.y = _vec3.y;
        halo.z = _vec3.z - 0.2;
        halo.age = 0;
        halo.life = 0.85;
        halo.maxScale = 3.6;
      }
    };

    const trailPalette = [0xfff4de, 0xffc6df, 0xffd9b8, 0xffffff];
    const spawnTrailAtScreen = (clientX: number, clientY: number) => {
      if (prefersReducedMotion) return;
      const now = performance.now();
      const dist = Math.hypot(clientX - lastTrailX, clientY - lastTrailY);
      if (now - lastTrailTime < 28 || dist < 8) return;
      lastTrailTime = now;
      lastTrailX = clientX;
      lastTrailY = clientY;

      projectScreenToPlane(clientX, clientY, 3.35);

      // 2 hạt bụi sao lấp lánh dọc đường di chuyển
      for (let s = 0; s < 2; s++) {
        const st = trailStarPool[trailStarCursor];
        trailStarCursor = (trailStarCursor + 1) % TRAIL_STAR_POOL_SIZE;
        _color.setHex(trailPalette[(trailStarCursor + s) % trailPalette.length]);

        st.active = true;
        st.x = _vec3.x + (Math.random() - 0.5) * 0.14;
        st.y = _vec3.y + (Math.random() - 0.5) * 0.14;
        st.z = _vec3.z + (Math.random() - 0.5) * 0.25;
        st.vx = (Math.random() - 0.5) * 0.42;
        st.vy = 0.35 + Math.random() * 0.52;
        st.vz = (Math.random() - 0.5) * 0.3;
        st.age = 0;
        st.life = 0.62 + Math.random() * 0.32;
        st.r = _color.r;
        st.g = _color.g;
        st.b = _color.b;
      }

      // 1 trái tim li ti bay lên rồi tan biến mượt mà
      const th = trailHeartPool[trailHeartCursor];
      trailHeartCursor = (trailHeartCursor + 1) % TRAIL_HEART_POOL_SIZE;
      th.active = true;
      th.x = _vec3.x + (Math.random() - 0.5) * 0.1;
      th.y = _vec3.y + (Math.random() - 0.5) * 0.1;
      th.z = _vec3.z + (Math.random() - 0.5) * 0.2;
      th.vx = (Math.random() - 0.5) * 0.45;
      th.vy = 0.48 + Math.random() * 0.55;
      th.vz = (Math.random() - 0.5) * 0.35;
      th.rotX = (Math.random() - 0.5) * 0.35;
      th.rotY = Math.random() * Math.PI * 2;
      th.rotZ = (Math.random() - 0.5) * 0.4;
      th.spinY = (Math.random() > 0.5 ? 1 : -1) * (2.2 + Math.random() * 2.5);
      th.age = 0;
      th.life = 0.72 + Math.random() * 0.32;
      th.baseScale = 0.068 + Math.random() * 0.055;
    };

    // Theo dõi chuyển động chuột / chạm / nghiêng thiết bị cho camera parallax
    let targetCamX = 0;
    let targetCamY = 0;

    const updateParallaxFromClient = (clientX: number, clientY: number) => {
      if (prefersReducedMotion) return;
      const nx = (clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      targetCamX = THREE.MathUtils.clamp(nx * 0.95, -0.95, 0.95);
      targetCamY = THREE.MathUtils.clamp(-ny * 0.55, -0.55, 0.55);
    };

    const onPointerMove = (e: PointerEvent) => {
      updateParallaxFromClient(e.clientX, e.clientY);
      spawnTrailAtScreen(e.clientX, e.clientY);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        const touch = e.touches[0];
        updateParallaxFromClient(touch.clientX, touch.clientY);
        spawnTrailAtScreen(touch.clientX, touch.clientY);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const now = performance.now();
      const dist = Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY);
      const isDouble = now - lastTapTime < 340 && dist < 56;
      lastTapTime = isDouble ? 0 : now;
      lastTapX = e.clientX;
      lastTapY = e.clientY;

      updateParallaxFromClient(e.clientX, e.clientY);
      spawnBurstAtScreen(e.clientX, e.clientY, isDouble);
    };

    const onDeviceOrientation = (e: DeviceOrientationEvent) => {
      if (prefersReducedMotion) return;
      if (typeof e.gamma === 'number' && typeof e.beta === 'number') {
        const gx = THREE.MathUtils.clamp(e.gamma / 30, -1, 1);
        const by = THREE.MathUtils.clamp((e.beta - 40) / 30, -1, 1);
        targetCamX = gx * 0.85;
        targetCamY = -by * 0.5;
      }
    };

    const onResize = () => {
      const w = window.innerWidth;
      const h = Math.max(1, window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    };

    let contextLost = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });
    window.addEventListener('resize', onResize);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let elapsedTotal = 0;
    let sweetnessBlend = 0;
    let climaxBlend = 0;
    let sereneBlend = 0;
    let convergeBlend = 0;
    let lastRunKey = timelineRefProp.current?.current?.runKey ?? 0;
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (gl && typeof gl.fenceSync === 'function') {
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
          return;
        }
      } catch {
        // Fallback nếu không hỗ trợ fenceSync
      }
      frameId = window.setTimeout(cb, 80);
    }

    const tick = () => {
      if (disposed) return;
      const rawDelta = Math.min(0.05, clock.getDelta());
      const {
        sceneAct: activeAct,
        isClimax: climaxActive,
        isPaused: pausedActive,
      } = stateRef.current;

      const timelineState = timelineRefProp.current?.current;
      if (timelineState && timelineState.runKey !== lastRunKey) {
        lastRunKey = timelineState.runKey;
        sweetnessBlend = 0;
        climaxBlend = 0;
        sereneBlend = 0;
        convergeBlend = 0;
        climaxRainInstanced.visible = false;
      }

      const isPlayingTimeline = timelineState?.stage === 'playing';
      const isFinishedTimeline = timelineState?.stage === 'finished';
      const sereneTarget = isPlayingTimeline
        ? THREE.MathUtils.clamp((timelineState.elapsedMs - 55_000) / 5_000, 0, 1)
        : isFinishedTimeline
          ? 0.65
          : 0;

      // Dừng chuẩn xác mọi hiệu ứng không gian khi tạm dừng; chậm rãi thư thái dần ở 5 giây cuối (00:55 -> 01:00)
      if (!pausedActive) {
        sweetnessBlend = THREE.MathUtils.damp(
          sweetnessBlend,
          activeAct >= 2 || isFinishedTimeline ? 1 : 0,
          1.8,
          rawDelta
        );
        climaxBlend = THREE.MathUtils.damp(climaxBlend, climaxActive ? 1 : 0, 2.2, rawDelta);
        sereneBlend = THREE.MathUtils.damp(sereneBlend, sereneTarget, 1.9, rawDelta);
      }

      const introState = introPhaseRefProp.current?.current;
      convergeBlend = THREE.MathUtils.damp(
        convergeBlend,
        introState?.converging ? 1 : 0,
        3.8,
        rawDelta
      );

      const sereneSlowFactor = 1 - sereneBlend * 0.62;
      const worldFactor = prefersReducedMotion
        ? 0.15
        : pausedActive
          ? 0
          : sereneSlowFactor;
      const worldDelta = rawDelta * worldFactor;
      elapsedTotal += worldDelta;

      // Damping mượt mà cho góc nhìn camera + chuyển động tiến chậm điện ảnh trong phần dạo đầu
      const targetCamZ = introState?.active
        ? 12.6 - THREE.MathUtils.clamp(introState.progress, 0, 1) * 2.1
        : 10.5;
      if (!pausedActive) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 3.2, rawDelta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 3.2, rawDelta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 2.2, rawDelta);
      }
      camera.lookAt(0, 0, -2.5);

      const currentBeat = pausedActive
        ? 0
        : beatRefProp.current
          ? beatRefProp.current.current
          : 0;

      warmCenterLight.intensity =
        1.6 +
        sweetnessBlend * 0.42 +
        climaxBlend * 1.45 +
        sereneBlend * 0.72 +
        currentBeat * 0.75 +
        convergeBlend * 2.3;
      warmCenterLight.color
        .copy(_normalWarm)
        .lerp(_climaxWarm, Math.max(sweetnessBlend * 0.28, climaxBlend, convergeBlend * 0.6))
        .lerp(_peachSerene, sereneBlend * 0.68);

      // 0. Cập nhật dải ngân hà hồng - vàng, các ngôi sao lấp lánh & vầng sáng hồng đào ấm áp ở 5 giây cuối
      milkyWayMat.uniforms.uTime.value = elapsedTotal;
      milkyWayMat.uniforms.uClimax.value = Math.max(
        sweetnessBlend * 0.25,
        climaxBlend,
        sereneBlend * 1.15,
        convergeBlend * 0.85
      );

      const twColAttr = twinkleGeo.attributes.color as THREE.BufferAttribute;
      for (let i = 0; i < TWINKLE_STAR_COUNT; i++) {
        const ts = twinkleStars[i];
        const glow = 0.22 + 0.78 * (0.5 + 0.5 * Math.sin(elapsedTotal * ts.speed + ts.phase));
        const starBoost =
          glow *
          (1.0 +
            sweetnessBlend * 0.22 +
            climaxBlend * 0.45 +
            sereneBlend * 0.25 +
            currentBeat * 0.18 +
            convergeBlend * 0.5);
        twColAttr.setXYZ(i, ts.r * starBoost, ts.g * starBoost, ts.b * starBoost);
      }
      twColAttr.needsUpdate = true;

      const auraPulse =
        7.4 +
        Math.sin(elapsedTotal * 1.15) * 0.42 +
        sweetnessBlend * 0.55 +
        climaxBlend * 1.55 +
        sereneBlend * 2.25 +
        currentBeat * 0.95 +
        convergeBlend * 3.8;
      centerAuraSprite.scale.set(auraPulse, auraPulse, 1);
      centerAuraMat.opacity = Math.min(
        0.94,
        0.28 +
          Math.sin(elapsedTotal * 1.15) * 0.04 +
          sweetnessBlend * 0.08 +
          climaxBlend * 0.24 +
          sereneBlend * 0.18 +
          currentBeat * 0.2 +
          convergeBlend * 0.36
      );

      // 0d. Bong bóng pha lê ánh cầu vồng hồng phấn trôi chậm ở lớp nền xa
      for (let i = 0; i < CRYSTAL_BUBBLE_COUNT; i++) {
        const cb = crystalBubbles[i];
        cb.y += cb.speedY * worldDelta;
        if (cb.y > 9.0) cb.y = -9.0;
        const swayX = Math.sin(elapsedTotal * cb.swayFreq + cb.phase) * cb.swayAmp;
        const breathe = 1 + 0.045 * Math.sin(elapsedTotal * 1.3 + cb.phase);
        _dummy.position.set(cb.x + swayX, cb.y, cb.z);
        _dummy.rotation.set(elapsedTotal * 0.12 + cb.phase, elapsedTotal * 0.16, 0);
        _dummy.scale.setScalar(cb.radius * breathe);
        _dummy.updateMatrix();
        bubbleInstanced.setMatrixAt(i, _dummy.matrix);
      }
      bubbleInstanced.instanceMatrix.needsUpdate = true;

      // 1. Trái tim 3D bay lơ lửng (tăng nhẹ độ nổi khối ở Hồi 2 & Hồi 3)
      for (let i = 0; i < AMBIENT_HEART_COUNT; i++) {
        const h = floatingHearts[i];
        h.y += h.speedY * worldDelta;
        if (h.y > 8.5) h.y = -8.5;
        h.rotX += h.rotSpeedX * worldDelta;
        h.rotY += h.rotSpeedY * worldDelta;

        const swayX = Math.sin(elapsedTotal * h.swayFreq + h.phase) * h.swayAmp;
        _dummy.position.set(h.x + swayX, h.y, h.z);
        _dummy.rotation.set(h.rotX, h.rotY, h.rotZ);
        _dummy.scale.setScalar(h.scale * (1 + sweetnessBlend * 0.13));
        _dummy.updateMatrix();
        heartInstanced.setMatrixAt(i, _dummy.matrix);
      }
      heartInstanced.instanceMatrix.needsUpdate = true;

      // 2. Cánh hoa 3D rơi nhẹ (hội tụ nhẹ vào trung tâm ở giây cuối của phần dạo đầu)
      for (let i = 0; i < PETAL_COUNT; i++) {
        const p = petals[i];
        p.y -= p.speedY * worldDelta;
        if (p.y < -8.0) p.y = 8.0;
        p.rotX += p.rotSpeedX * worldDelta;
        p.rotY += p.rotSpeedY * worldDelta;
        p.rotZ += p.rotSpeedZ * worldDelta;

        const swayX = Math.sin(elapsedTotal * p.swayFreq + p.phase) * p.swayAmp;
        const pullP = 1 - convergeBlend * 0.45;
        _dummy.position.set((p.x + swayX) * pullP, p.y * pullP, p.z);
        _dummy.rotation.set(p.rotX, p.rotY, p.rotZ);
        _dummy.scale.setScalar(p.scale * (1 + convergeBlend * 0.15));
        _dummy.updateMatrix();
        petalInstanced.setMatrixAt(i, _dummy.matrix);
      }
      petalInstanced.instanceMatrix.needsUpdate = true;

      // 3. Bụi tiên (Stardust) bay theo quỹ đạo xoắn nhẹ phía sau khung ảnh (tăng sáng Hồi 2, hội tụ khi chuyển cảnh)
      const sdPosAttr = stardustGeo.attributes.position as THREE.BufferAttribute;
      const sdColAttr = stardustGeo.attributes.color as THREE.BufferAttribute;
      for (let i = 0; i < STARDUST_COUNT; i++) {
        const s = stardustList[i];
        s.angle += s.angularSpeed * worldDelta;
        s.y += s.speedY * worldDelta;
        if (s.y > 7.5) s.y = -7.5;

        const pullS = 1 - convergeBlend * 0.56;
        const sx = (s.cx + Math.cos(s.angle) * s.radius) * pullS;
        const sy = s.y * pullS;
        const sz = s.cz + Math.sin(s.angle) * s.radius * 0.65 * pullS;
        sdPosAttr.setXYZ(i, sx, sy, sz);

        const twinkle = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(elapsedTotal * 2.4 + s.phase));
        const boost = 1 + sweetnessBlend * 0.28 + climaxBlend * 0.25 + convergeBlend * 0.65;
        sdColAttr.setXYZ(i, s.r * twinkle * boost, s.g * twinkle * boost, s.b * twinkle * boost);
      }
      sdPosAttr.needsUpdate = true;
      sdColAttr.needsUpdate = true;

      // 4. Vòng sáng bokeh mờ ảo ở lớp nền xa
      const bkPosAttr = bokehGeo.attributes.position as THREE.BufferAttribute;
      const bkColAttr = bokehGeo.attributes.color as THREE.BufferAttribute;
      for (let i = 0; i < BOKEH_COUNT; i++) {
        const b = bokehList[i];
        b.x += b.vx * worldDelta;
        b.y += b.vy * worldDelta;
        if (b.y > 9.5) b.y = -9.5;
        if (b.x > 15) b.x = -15;
        if (b.x < -15) b.x = 15;
        bkPosAttr.setXYZ(i, b.x, b.y, b.z);

        const pulse = 0.45 + 0.35 * Math.sin(elapsedTotal * 0.9 + b.phase);
        bkColAttr.setXYZ(i, b.r * pulse, b.g * pulse, b.b * pulse);
      }
      bkPosAttr.needsUpdate = true;
      bkColAttr.needsUpdate = true;

      // 5. Sao băng ánh hồng vàng lướt chậm thưa thớt qua nền
      for (let i = 0; i < SHOOTING_STAR_COUNT; i++) {
        const st = shootingStars[i];
        const mesh = shootingStarMeshes[i];
        if (!st.active) {
          st.cooldown -= worldDelta;
          if (st.cooldown <= 0 && !prefersReducedMotion) {
            st.active = true;
            st.age = 0;
            st.life = 2.4 + Math.random() * 1.1;
            st.startX = -11 - Math.random() * 4;
            st.startY = 2.2 + Math.random() * 4.5;
            st.z = -8.5 + Math.random() * 3.0;
            const speed = 5.4 + Math.random() * 2.4;
            const glideAngle = -0.32 - Math.random() * 0.24; // Lướt chéo nhẹ từ trái trên xuống phải
            st.vx = Math.cos(glideAngle) * speed;
            st.vy = Math.sin(glideAngle) * speed;
            st.angle = glideAngle;
            st.length = 0.85 + Math.random() * 0.45;
          }
          if (mesh.visible) mesh.visible = false;
          continue;
        }

        st.age += worldDelta;
        if (st.age >= st.life) {
          st.active = false;
          st.cooldown = 4.2 + Math.random() * 5.8;
          mesh.visible = false;
          continue;
        }

        const t = st.age / st.life;
        const alpha = Math.sin(Math.PI * t);
        mesh.visible = true;
        mesh.position.set(st.startX + st.vx * st.age, st.startY + st.vy * st.age, st.z);
        mesh.rotation.set(0, 0, st.angle);
        mesh.scale.set(st.length * (0.75 + 0.35 * Math.sin(Math.PI * t)), 1, 1);
        (mesh.material as THREE.MeshBasicMaterial).opacity = alpha * 0.78;
      }

      // 6. Mưa tim 3D ở 10 giây cao trào cuối
      if (climaxBlend > 0.008) {
        climaxRainInstanced.visible = true;
        for (let i = 0; i < CLIMAX_RAIN_COUNT; i++) {
          const rh = rainHearts[i];
          rh.y -= rh.speedY * worldDelta;
          if (rh.y < -8.5) {
            rh.y = 8.5;
            rh.x = (Math.random() - 0.5) * 20;
          }
          rh.rotY += rh.rotSpeedY * worldDelta;
          const swayX = Math.sin(elapsedTotal * rh.swayFreq + rh.phase) * rh.swayAmp;
          _dummy.position.set(rh.x + swayX, rh.y, rh.z);
          _dummy.rotation.set(rh.rotX, rh.rotY, rh.rotZ);
          _dummy.scale.setScalar(rh.scale * climaxBlend);
          _dummy.updateMatrix();
          climaxRainInstanced.setMatrixAt(i, _dummy.matrix);
        }
        climaxRainInstanced.instanceMatrix.needsUpdate = true;
      } else if (climaxRainInstanced.visible) {
        climaxRainInstanced.visible = false;
      }

      // 7. Chùm trái tim 3D bung tại điểm chạm
      let burstNeedsUpdate = false;
      for (let i = 0; i < BURST_POOL_SIZE; i++) {
        const b = burstPool[i];
        if (!b.active) continue;
        burstNeedsUpdate = true;
        b.age += rawDelta;

        if (b.age >= b.life) {
          b.active = false;
          _dummy.position.set(0, 0, -100);
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          burstInstanced.setMatrixAt(i, _dummy.matrix);
          continue;
        }

        const progress = b.age / b.life;
        const drag = Math.exp(-2.2 * rawDelta);
        b.vx *= drag;
        b.vy = b.vy * drag + 0.55 * rawDelta;
        b.vz *= drag;

        b.x += b.vx * rawDelta;
        b.y += b.vy * rawDelta;
        b.z += b.vz * rawDelta;
        b.rotY += b.spinY * rawDelta;
        b.rotZ += b.spinZ * rawDelta;

        const scaleCurve =
          progress < 0.2
            ? THREE.MathUtils.lerp(0.2, 1.15, progress / 0.2)
            : THREE.MathUtils.lerp(1.15, 0.0, (progress - 0.2) / 0.8);

        _dummy.position.set(b.x, b.y, b.z);
        _dummy.rotation.set(b.rotX, b.rotY, b.rotZ);
        _dummy.scale.setScalar(b.baseScale * Math.max(0.001, scaleCurve));
        _dummy.updateMatrix();
        burstInstanced.setMatrixAt(i, _dummy.matrix);
      }
      if (burstNeedsUpdate) burstInstanced.instanceMatrix.needsUpdate = true;

      // 8. Gợn sóng ánh sáng (Ripple) lan tỏa tại vị trí chạm
      for (let i = 0; i < RIPPLE_POOL_SIZE; i++) {
        const rp = ripplePool[i];
        const mesh = rippleMeshes[i];
        if (!rp.active) {
          if (mesh.visible) mesh.visible = false;
          continue;
        }
        rp.age += rawDelta;
        if (rp.age < rp.delay) {
          mesh.visible = false;
          continue;
        }
        const activeAge = rp.age - rp.delay;
        if (activeAge >= rp.life) {
          rp.active = false;
          mesh.visible = false;
          continue;
        }
        const t = activeAge / rp.life;
        const easeOut = 1 - Math.pow(1 - t, 2.2);
        const s = THREE.MathUtils.lerp(0.18, rp.maxScale, easeOut);
        mesh.visible = true;
        mesh.position.set(rp.x, rp.y, rp.z);
        mesh.scale.set(s, s, 1);
        mesh.lookAt(camera.position);
        (mesh.material as THREE.MeshBasicMaterial).opacity =
          Math.pow(1 - t, 1.5) * rp.baseOpacity;
      }

      // 9. Dải bụi sao & tim li ti bay theo đường di chuyển / vuốt
      const tsPosAttr = trailStarGeo.attributes.position as THREE.BufferAttribute;
      const tsColAttr = trailStarGeo.attributes.color as THREE.BufferAttribute;
      let tsDirty = false;
      for (let i = 0; i < TRAIL_STAR_POOL_SIZE; i++) {
        const st = trailStarPool[i];
        if (!st.active) continue;
        tsDirty = true;
        st.age += rawDelta;
        if (st.age >= st.life) {
          st.active = false;
          tsPosAttr.setXYZ(i, 0, 0, -100);
          tsColAttr.setXYZ(i, 0, 0, 0);
          continue;
        }
        const t = st.age / st.life;
        st.x += st.vx * rawDelta;
        st.y += st.vy * rawDelta;
        st.z += st.vz * rawDelta;
        const fade = Math.pow(1 - t, 1.4);
        tsPosAttr.setXYZ(i, st.x, st.y, st.z);
        tsColAttr.setXYZ(i, st.r * fade, st.g * fade, st.b * fade);
      }
      if (tsDirty) {
        tsPosAttr.needsUpdate = true;
        tsColAttr.needsUpdate = true;
      }

      let thDirty = false;
      for (let i = 0; i < TRAIL_HEART_POOL_SIZE; i++) {
        const th = trailHeartPool[i];
        if (!th.active) continue;
        thDirty = true;
        th.age += rawDelta;
        if (th.age >= th.life) {
          th.active = false;
          _dummy.position.set(0, 0, -100);
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          trailHeartInstanced.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const t = th.age / th.life;
        th.x += th.vx * rawDelta;
        th.y += th.vy * rawDelta;
        th.z += th.vz * rawDelta;
        th.rotY += th.spinY * rawDelta;
        const sc =
          t < 0.2
            ? THREE.MathUtils.lerp(0.3, 1.1, t / 0.2)
            : THREE.MathUtils.lerp(1.1, 0, (t - 0.2) / 0.8);
        _dummy.position.set(th.x, th.y, th.z);
        _dummy.rotation.set(th.rotX, th.rotY, th.rotZ);
        _dummy.scale.setScalar(th.baseScale * Math.max(0.001, sc));
        _dummy.updateMatrix();
        trailHeartInstanced.setMatrixAt(i, _dummy.matrix);
      }
      if (thDirty) trailHeartInstanced.instanceMatrix.needsUpdate = true;

      // 10. Vòng sáng 3D khi chạm đúp
      for (let i = 0; i < HALO_POOL_SIZE; i++) {
        const halo = haloPool[i];
        const sprite = haloSprites[i];
        if (!halo.active) {
          if (sprite.visible) sprite.visible = false;
          continue;
        }
        halo.age += rawDelta;
        if (halo.age >= halo.life) {
          halo.active = false;
          sprite.visible = false;
          continue;
        }
        const t = halo.age / halo.life;
        sprite.visible = true;
        sprite.position.set(halo.x, halo.y, halo.z);
        const s = THREE.MathUtils.lerp(0.5, halo.maxScale, 1 - Math.pow(1 - t, 2));
        sprite.scale.set(s, s, 1);
        (sprite.material as THREE.SpriteMaterial).opacity = (1 - t) * 0.78;
      }

      if (!contextLost) {
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = window.requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('deviceorientation', onDeviceOrientation);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      milkyWayGeo.dispose();
      milkyWayMat.dispose();
      twinkleGeo.dispose();
      twinkleMat.dispose();
      centerAuraMat.dispose();
      heartGeo.dispose();
      heartMat.dispose();
      petalGeo.dispose();
      petalMat.dispose();
      stardustGeo.dispose();
      stardustMat.dispose();
      bokehGeo.dispose();
      bokehMat.dispose();
      bubbleGeo.dispose();
      bubbleMat.dispose();
      shootingStarGeo.dispose();
      shootingStarMeshes.forEach((m) => (m.material as THREE.MeshBasicMaterial).dispose());
      climaxRainMat.dispose();
      burstMat.dispose();
      rippleGeo.dispose();
      rippleMeshes.forEach((m) => (m.material as THREE.MeshBasicMaterial).dispose());
      trailStarGeo.dispose();
      trailStarMat.dispose();
      trailHeartMat.dispose();
      glowTex.dispose();
      stardustTex.dispose();
      bokehTex.dispose();
      rippleTex.dispose();
      shootingStarTex.dispose();
      haloSprites.forEach((s) => (s.material as THREE.SpriteMaterial).dispose());
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none"
      aria-hidden="true"
    >
      {/* Lớp nền gradient hồng pastel - hồng đào mượt mà làm nền cho không gian 3D */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, #FFF3F7 0%, #FFE2EE 38%, #FFD6E5 72%, #FFE0D8 100%)',
        }}
      />

      {/* Khung gắn WebGL Three.js độc lập */}
      {!webglFailed && <div ref={mountRef} className="absolute inset-0" />}
    </div>
  );
};
