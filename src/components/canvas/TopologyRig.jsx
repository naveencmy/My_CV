import { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { createBeamFocuser } from './BeamFocuser';

const MODEL_URL = '/models/sovereign-core.glb';
const DRACO_PATH = '/draco/';

useGLTF.preload(MODEL_URL, DRACO_PATH);

const STANCE_PROFILES = [
  {
    camOffset: [0, 0, 0],
    rotBiasY: 0.0,
    rotBiasX: 0.08,
    spinSpeed: 0.14,
    heatBias: 1.0,
    rimColor: '#D9822B',
    rimIntensity: 24,
  },
  {
    camOffset: [-0.35, 0.25, -0.3],
    rotBiasY: 0.65,
    rotBiasX: 0.24,
    spinSpeed: 0.28,
    heatBias: 1.18,
    rimColor: '#F5C982',
    rimIntensity: 30,
  },
  {
    camOffset: [0.25, -0.2, -0.45],
    rotBiasY: -0.55,
    rotBiasX: 0.16,
    spinSpeed: 0.2,
    heatBias: 1.1,
    rimColor: '#6E3811',
    rimIntensity: 28,
  },
];

const TAIL_WAYPOINTS = [
  { camPos: [0.4, 0.3, 8.8], lookAt: [0, 0, 0], rigOffsetX: -1.6, rigOffsetY: -0.05, rotX: 0.22, scale: 2.85, fog: 0.048 },
  { camPos: [-0.4, 1.4, 9.2], lookAt: [0, 0, 0], rigOffsetX: 0.8, rigOffsetY: 0.05, rotX: 0.38, scale: 2.75, fog: 0.06 },
  { camPos: [0.8, -0.2, 8.9], lookAt: [0, 0, 0], rigOffsetX: 1.75, rigOffsetY: -0.05, rotX: 0.1, scale: 2.65, fog: 0.064 },
  { camPos: [0, 0.35, 8.4], lookAt: [0, 0, 0], rigOffsetX: 0, rigOffsetY: 0, rotX: 0.15, scale: 2.55, fog: 0.07 },
];

// Volumetric incoming star plasma beam shader (#F5C982 core with #D9822B / #6E3811 falloff + animated strike wavefront)
const PLASMA_BEAM_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewPos;

void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mv.xyz;
  vNormalV = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}
`;

const PLASMA_BEAM_FRAG = /* glsl */ `
uniform float uTime;
uniform float uBeamOpacity;
uniform float uBeamHead;
uniform float uSurge;
uniform float uCoreFactor;
uniform vec3 uColorCore;
uniform vec3 uColorMid;
uniform vec3 uColorOuter;
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewPos;

void main() {
  if (uBeamOpacity <= 0.001) discard;

  vec3 N = normalize(vNormalV);
  vec3 V = normalize(vViewPos);
  float edge = pow(abs(dot(N, V)), mix(1.65, 3.1, uCoreFactor));

  // vUv.y runs 0.0 (impact at central Uru core) -> 1.0 (star source left/back)
  // uBeamHead sweeps from 1.05 (retracted) down to 0.0 (full impact strike)
  float travelMask = smoothstep(uBeamHead - 0.12, uBeamHead + 0.06, vUv.y);
  float tipFlare = exp(-pow((vUv.y - uBeamHead) / 0.08, 2.0)) * step(0.02, uBeamHead) * 0.9;

  float flow = vUv.y * 10.0 + uTime * (4.2 + uSurge * 3.5);
  float bandA = sin(flow + sin(vUv.x * 12.56637 + uTime * 1.6));
  float bandB = cos(vUv.y * 22.0 + uTime * 6.5 - vUv.x * 6.28318);
  float streak = 0.74 + 0.26 * (bandA * 0.6 + bandB * 0.4);

  float axial = smoothstep(1.0, 0.78, vUv.y) * smoothstep(0.0, 0.05, vUv.y);
  float strike = 1.0 + exp(-vUv.y * 7.5) * (0.85 + uSurge * 1.35) * smoothstep(0.25, 0.0, uBeamHead);

  vec3 col = mix(uColorOuter, uColorMid, clamp(edge * 1.1, 0.0, 1.0));
  col = mix(col, uColorCore, clamp(edge * 0.75 + uCoreFactor * 0.45 + tipFlare * 0.4, 0.0, 1.0));

  float alpha = edge * streak * axial * travelMask * (strike + tipFlare) * uBeamOpacity * (0.68 + uCoreFactor * 0.72);
  gl_FragColor = vec4(col * alpha * (1.2 + uSurge * 0.85), clamp(alpha, 0.0, 1.0));
}
`;

// 360-degree radial volumetric god-ray light shafts shader (#F5C982 -> #D9822B -> #6E3811)
const GODRAY_VERT = /* glsl */ `
attribute float aPhase;
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewPos;
varying float vPhase;

void main() {
  vUv = uv;
  vPhase = aPhase;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mv.xyz;
  vNormalV = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}
`;

const GODRAY_FRAG = /* glsl */ `
uniform float uTime;
uniform float uScatter;
uniform float uSurge;
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewPos;
varying float vPhase;

void main() {
  if (uScatter <= 0.001) discard;

  float radialDist = 1.0 - vUv.y;
  float edge = pow(abs(dot(normalize(vNormalV), normalize(vViewPos))), 1.75);
  float fadeOut = exp(-radialDist * 2.55) * smoothstep(0.0, 0.06, radialDist) * smoothstep(1.0, 0.35, radialDist);
  float shimmer = 0.65 + 0.35 * sin(uTime * 2.4 + vPhase * 12.0 - radialDist * 6.0);

  vec3 lightGold = vec3(0.961, 0.788, 0.510);  // #F5C982
  vec3 coreAmber = vec3(0.851, 0.510, 0.169);  // #D9822B
  vec3 moltenShade = vec3(0.431, 0.220, 0.067); // #6E3811

  vec3 col = mix(lightGold, coreAmber, smoothstep(0.05, 0.45, radialDist));
  col = mix(col, moltenShade, smoothstep(0.45, 0.9, radialDist));

  float intensity = edge * fadeOut * shimmer * uScatter * (0.48 + uSurge * 0.72);
  gl_FragColor = vec4(col * intensity * 1.4, clamp(intensity, 0.0, 0.85));
}
`;

// Star-forge impact flare billboard (#F5C982 core -> #D9822B -> #6E3811)
const IMPACT_FLARE_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const IMPACT_FLARE_FRAG = /* glsl */ `
uniform float uTime;
uniform float uScatter;
uniform float uSurge;
varying vec2 vUv;

void main() {
  if (uScatter <= 0.001) discard;
  float r = length(vUv);
  if (r > 1.0) discard;

  float core = exp(-r * r * 14.0);
  float halo = exp(-r * r * 3.4) * 0.28;
  float anamorphic = exp(-vUv.y * vUv.y * 55.0) * exp(-vUv.x * vUv.x * 2.2) * 0.42;
  float pulse = 0.92 + 0.08 * sin(uTime * 3.8);

  vec3 lightGold = vec3(0.961, 0.788, 0.510);  // #F5C982
  vec3 coreAmber = vec3(0.851, 0.510, 0.169);  // #D9822B
  vec3 moltenShade = vec3(0.431, 0.220, 0.067); // #6E3811

  vec3 col = mix(moltenShade, coreAmber, clamp(halo * 2.5 + anamorphic, 0.0, 1.0));
  col = mix(col, lightGold, clamp(core * 1.35 + anamorphic * 0.7, 0.0, 1.0));

  float alpha = (core * 0.85 + halo + anamorphic) * pulse * uScatter * (1.0 + uSurge * 0.85);
  gl_FragColor = vec4(col * alpha, clamp(alpha, 0.0, 0.92));
}
`;

// Molten forge embers: orbiting along Dyson currents + 360° scattering around core on ignition
const FORGE_EMBERS_VERT = /* glsl */ `
attribute vec4 aSeed; // angle, radius/speed, phase, mode (<0.55 scatter, >=0.55 orbit)
attribute float aTilt;
uniform float uTime;
uniform float uScatter;
uniform float uSurge;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec3 pos;
  float fade;

  if (aSeed.w < 0.55) {
    float life = 1.4 + aSeed.y * 1.8;
    float age = fract(aSeed.z + uTime * (0.48 + uSurge * 0.4) / life);
    float dist = mix(0.35, 5.2, pow(age, 0.78));
    float theta = aSeed.x + age * 0.65;
    float phi = aTilt;
    pos = vec3(
      sin(phi) * cos(theta) * dist,
      cos(phi) * dist + age * 0.35,
      sin(phi) * sin(theta) * dist
    );
    fade = smoothstep(0.0, 0.12, age) * pow(1.0 - age, 1.35) * uScatter;
  } else {
    float r = 1.45 + aSeed.y * 2.2;
    float ang = aSeed.x + uTime * (0.28 + (1.0 - aSeed.y) * 0.35);
    float ct = cos(aTilt);
    float st = sin(aTilt);
    float lx = cos(ang) * r;
    float lz = sin(ang) * r;
    pos = vec3(lx, -lz * st + (aSeed.z - 0.5) * 0.35, lz * ct);
    fade = (0.2 + 0.65 * uScatter);
  }

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  float sz = mix(1.8, 4.5, fract(aSeed.z * 7.3)) * (1.0 + uSurge * 0.5);
  gl_PointSize = clamp(sz * (8.5 / max(-mv.z, 1.0)), 1.5, 10.0);

  vec3 lightGold = vec3(0.961, 0.788, 0.510);  // #F5C982
  vec3 coreAmber = vec3(0.851, 0.510, 0.169);  // #D9822B
  vec3 moltenShade = vec3(0.431, 0.220, 0.067); // #6E3811
  vColor = mix(moltenShade, mix(coreAmber, lightGold, aSeed.y), clamp(fade * 0.95, 0.0, 1.0));
  vAlpha = fade * (0.85 + uSurge * 0.65);
}
`;

const FORGE_EMBERS_FRAG = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;

void main() {
  if (vAlpha <= 0.001) discard;
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  float glow = exp(-r2 * 4.5);
  gl_FragColor = vec4(vColor * glow * vAlpha, glow * vAlpha);
}
`;

// Amber conduit pulse shader lining inner rims of Dyson rings & Beam-Focuser Iris (#D9822B + #F5C982)
const CONDUIT_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const CONDUIT_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPower;
uniform float uRingIndex;
varying vec2 vUv;

void main() {
  float flow = vUv.x * 18.84955 + uTime * (1.8 + uRingIndex * 0.65);
  float wave = 0.55 + 0.45 * sin(flow);
  float pulse = pow(wave, 2.2);

  vec3 ironDark = vec3(0.071, 0.067, 0.063);  // #121110 dormant conduit
  vec3 coreAmber = vec3(0.851, 0.510, 0.169); // #D9822B
  vec3 lightGold = vec3(0.961, 0.788, 0.510); // #F5C982
  vec3 activeCol = mix(coreAmber, lightGold, pulse * 0.62) * (0.65 + pulse * 1.4);

  vec3 col = mix(ironDark, activeCol, clamp(uPower, 0.0, 1.4));
  gl_FragColor = vec4(col, 1.0);
}
`;

/** Create orientation placing unit +Y axis along A -> B. */
function orientBetween(a, b) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.normalize()
  );
  return { position: mid, quaternion: q, length: len, dir: dir.clone() };
}

/**
 * Patch a cloned MeshStandardMaterial into state-driven Nidavellir Uru Metal:
 * - Dormant (`uCoreIgnite = 0.0`): cold matte forged iron (#121110, emissive 0)
 * - Igniting (`0.0 -> 1.0`): thermal spread outward from the beam impact point
 *   through #6E3811 (Molten Shade) -> #D9822B (Core Amber) -> #F5C982 (Light Gold)
 */
function applyUruMetalShader(mat, sharedUniforms) {
  mat.color.set('#121110');
  mat.metalness = Math.max(mat.metalness ?? 0.85, 0.86);
  mat.roughness = 0.65;
  mat.envMapIntensity = 1.15;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uForgeTime = sharedUniforms.uTime;
    shader.uniforms.uCoreIgnite = sharedUniforms.uCoreIgnite;
    shader.uniforms.uSurgeHeat = sharedUniforms.uSurgeHeat;
    shader.uniforms.uImpactDir = sharedUniforms.uImpactDir;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vUruPos;
        varying vec3 vUruWorld;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vUruPos = position;
        vUruWorld = (modelMatrix * vec4(position, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vUruPos;
        varying vec3 vUruWorld;
        uniform float uForgeTime;
        uniform float uCoreIgnite;
        uniform float uSurgeHeat;
        uniform vec3 uImpactDir;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 uruV = normalize(vViewPosition);
        vec3 uruN = normalize(normal);
        float uruFresnel = pow(1.0 - clamp(abs(dot(uruN, uruV)), 0.0, 1.0), 2.35);
        float uruEdge = clamp(length(fwidth(uruN)) * 2.4, 0.0, 1.0);

        // Procedural molten Uru veins & crevices
        float c1 = abs(sin(vUruPos.x * 17.0 + cos(vUruPos.y * 13.0 + vUruPos.z * 11.0)));
        float c2 = abs(sin(vUruPos.y * 19.0 - sin(vUruPos.z * 15.0 - vUruPos.x * 12.0)));
        float uruCrevice = pow(clamp(1.0 - min(c1, c2) * 3.7, 0.0, 1.0), 2.2);

        // Directional thermal wave spreading outward from the incoming star-beam impact side
        float beamSide = dot(normalize(vUruPos + vec3(1e-4)), normalize(uImpactDir)); // +1 facing beam, -1 opposite
        float coordWave = clamp((1.0 - beamSide) * 0.5, 0.0, 1.0); // 0 at impact face, 1 at far side
        float thermalSpread = smoothstep(coordWave - 0.25, coordWave + 0.12, uCoreIgnite * 1.25);

        float heatPulse = 0.86 + 0.14 * sin(uForgeTime * 2.5 + vUruPos.y * 7.5 + vUruPos.x * 4.0);
        float intensity = (uruFresnel * 0.72 + uruEdge * 0.94 + uruCrevice * 0.8) * thermalSpread * heatPulse * (1.0 + uSurgeHeat * 0.65);

        vec3 moltenShade = vec3(0.431, 0.220, 0.067); // #6E3811
        vec3 coreAmber   = vec3(0.851, 0.510, 0.169); // #D9822B
        vec3 lightGold   = vec3(0.961, 0.788, 0.510); // #F5C982

        vec3 uruCol = mix(moltenShade, coreAmber, smoothstep(0.18, 0.72, intensity));
        uruCol = mix(uruCol, lightGold, smoothstep(0.72, 1.45, intensity + uruEdge * 0.35));

        totalEmissiveRadiance = totalEmissiveRadiance * uCoreIgnite + uruCol * intensity * 1.45 * step(0.001, uCoreIgnite);`
      );
  };
  mat.customProgramCacheKey = () => 'nidavellir-uru-seq-v2';
  mat.needsUpdate = true;
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export default function TopologyRig({
  scrollRef,
  corePosRef,
  activeSystemIndex = 0,
  stanceFocus = 0,
  timelineFocus = { index: 0, accent: '#D9822B' },
  surgeTrigger = 0,
  reducedMotion = false,
  isMobile = false,
  qualityTier = 'high',
  isPaused = false,
}) {
  const { scene: gltfScene } = useGLTF(MODEL_URL, DRACO_PATH);
  const { scene, viewport, gl, size } = useThree();

  const initialRigX = isMobile ? 0.45 : 4.35;
  const rigRef = useRef(null);
  const modelPivotRef = useRef(null);
  const ringPivotRef = useRef(null);
  const ring1Ref = useRef(null);
  const ring2Ref = useRef(null);
  const ring3Ref = useRef(null);
  const launcherGroupRef = useRef(null);
  const focuserGroupRef = useRef(null);
  const godRaysGroupRef = useRef(null);
  const beamKeyLightRef = useRef(null);
  const rimLightRef = useRef(null);

  const mouseRef = useRef({ x: 0, y: 0, movedAt: -10 });
  const spinAngleRef = useRef(0);
  const ignitionElapsedRef = useRef(0);
  const lastSurgeTriggerRef = useRef(surgeTrigger);
  const lastSurgeClockRef = useRef(-100);
  const surgePendingRef = useRef(false);
  const surgeEnergyRef = useRef(0);
  const pointerForceRef = useRef(0);
  const stanceStableRef = useRef(0);

  // Incoming star beam direction in Uru space (comes gracefully from top-left)
  const uruUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uCoreIgnite: { value: reducedMotion ? 1.0 : 0.0 },
      uSurgeHeat: { value: 0.0 },
      uImpactDir: { value: new THREE.Vector3(-16.0, 2.15, -2.2).normalize() },
    }),
    [reducedMotion]
  );

  // Clone GLB mesh, center geometry cleanly, measure radius, and apply state-driven Uru shader
  const { monolithScene, uruMaterials, modelRadius } = useMemo(() => {
    const root = gltfScene.clone(true);
    const box = new THREE.Box3().setFromObject(root);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const radius = Math.max(0.35, Math.max(size.x, size.y, size.z) * 0.5);
    const mats = [];

    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.position.sub(center);
        obj.castShadow = false;
        obj.receiveShadow = false;
        if (obj.material) {
          const mat = obj.material.clone();
          applyUruMetalShader(mat, uruUniforms);
          obj.material = mat;
          mats.push(mat);
        }
      }
    });

    return { monolithScene: root, uruMaterials: mats, modelRadius: radius };
  }, [gltfScene, uruUniforms]);

  useEffect(() => {
    if (surgeTrigger !== lastSurgeTriggerRef.current) {
      lastSurgeTriggerRef.current = surgeTrigger;
      surgeEnergyRef.current = 1.0;
      surgePendingRef.current = true;
    }
  }, [surgeTrigger]);

  // Procedural Forge Rings + Beam-Focuser Iris Aperture + Star Beam + 360° God Rays + Embers
  const forgeAssets = useMemo(() => {
    // Shared dark forged iron (#121110) and warm bronze-gunmetal bevel (#2B2620) materials
    const ironMat = new THREE.MeshStandardMaterial({
      color: '#121110',
      metalness: 0.9,
      roughness: 0.42,
      envMapIntensity: 1.2,
    });
    const bevelMat = new THREE.MeshStandardMaterial({
      color: '#2B2620',
      metalness: 0.88,
      roughness: 0.3,
      envMapIntensity: 1.35,
    });

    // 1. Existing 3 Concentric Dyson Forge Rings (world positions & radii preserved)
    const compactScene = isMobile || qualityTier !== 'high';
    const ringSpecs = [
      { r: 1.72, tube: 0.048, tilt: [0.52, 0.18, 0.32], radialSegs: compactScene ? 36 : 56 },
      { r: 2.15, tube: 0.056, tilt: [-0.46, -0.32, 0.58], radialSegs: compactScene ? 40 : 64 },
      { r: 2.58, tube: 0.044, tilt: [0.28, 0.68, -0.38], radialSegs: compactScene ? 44 : 72 },
    ];

    const ringGeos = ringSpecs.map((spec, idx) => {
      const outerTorus = new THREE.TorusGeometry(spec.r, spec.tube, 10, spec.radialSegs);
      outerTorus.deleteAttribute('uv');
      const parts = [outerTorus];
      const bracketCount = idx === 0 ? 6 : 8;
      const baseAngle = idx === 2 ? 0.2 : 0;
      for (let k = 0; k < bracketCount; k++) {
        const a = (k / bracketCount) * Math.PI * 2 + baseAngle;
        const b = new THREE.BoxGeometry(spec.tube * 2.3, spec.tube * 2.8, spec.tube * 1.4);
        b.deleteAttribute('uv');
        b.rotateZ(a);
        b.translate(Math.cos(a) * spec.r, Math.sin(a) * spec.r, 0);
        parts.push(b);
      }
      const outer = mergeGeometries(parts, false) || outerTorus;
      parts.forEach((p) => {
        if (p !== outer) p.dispose();
      });
      const conduit = new THREE.TorusGeometry(spec.r - spec.tube * 0.95, spec.tube * 0.32, 8, spec.radialSegs);
      const conduitMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPower: { value: 0 },
          uRingIndex: { value: idx },
        },
        vertexShader: CONDUIT_VERT,
        fragmentShader: CONDUIT_FRAG,
        transparent: false,
      });
      return { outer, conduit, conduitMat, ...spec };
    });

    // 2. Incoming Top-Left Multi-Strand Loom Focuser & Wide Open-Space Concentrated Strike Vector
    const starOrigin = new THREE.Vector3(-16.8, 2.25, -2.2);
    const beamEnd = new THREE.Vector3(0, 0, 0);
    const beamDir = new THREE.Vector3().subVectors(beamEnd, starOrigin).normalize();

    // Extended open-space plasma beam shooting cleanly out of the Flange exit across wide gap into Uru core
    const beamStart = new THREE.Vector3().lerpVectors(beamEnd, starOrigin, 0.222);
    const beamXform = orientBetween(beamStart, beamEnd);

    // GPGPU ThreadField + LoomStructure + LoomCore Focuser spaced well clear of both Hero text and Core rings
    const isCompactInit = isMobile || qualityTier !== 'high';
    const focuserScale = 0.22;
    const focuser = createBeamFocuser(gl, { isCompact: isCompactInit, qualityTier, scale: focuserScale });
    const focuserPos = new THREE.Vector3().lerpVectors(beamEnd, starOrigin, 0.265);
    const focuserQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), beamDir);

    const beamCoreGeo = new THREE.CylinderGeometry(0.018, 0.044, beamXform.length, 24, 1, true);
    const beamOuterGeo = new THREE.CylinderGeometry(0.068, 0.13, beamXform.length, 24, 1, true);

    const beamCoreMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBeamOpacity: { value: 0 },
        uBeamHead: { value: 1.05 },
        uSurge: { value: 0 },
        uCoreFactor: { value: 1.0 },
        uColorCore: { value: new THREE.Color('#F5C982') },
        uColorMid: { value: new THREE.Color('#D9822B') },
        uColorOuter: { value: new THREE.Color('#6E3811') },
      },
      vertexShader: PLASMA_BEAM_VERT,
      fragmentShader: PLASMA_BEAM_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    const beamOuterMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBeamOpacity: { value: 0 },
        uBeamHead: { value: 1.05 },
        uSurge: { value: 0 },
        uCoreFactor: { value: 0.08 },
        uColorCore: { value: new THREE.Color('#F5C982') },
        uColorMid: { value: new THREE.Color('#D9822B') },
        uColorOuter: { value: new THREE.Color('#6E3811') },
      },
      vertexShader: PLASMA_BEAM_VERT,
      fragmentShader: PLASMA_BEAM_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    // 3. 360-Degree Volumetric Radial God Rays fanning outward in Fibonacci sphere directions
    const rayCount = qualityTier === 'low' ? 8 : isMobile ? 10 : 14;
    const rayPositions = [];
    const rayNormals = [];
    const rayUvs = [];
    const rayPhases = [];
    const rayIndices = [];
    const baseCone = new THREE.ConeGeometry(0.42, 4.8, compactScene ? 6 : 8, 1, true);
    baseCone.translate(0, -2.4, 0);
    baseCone.rotateX(Math.PI);

    const bPos = baseCone.attributes.position;
    const bNor = baseCone.attributes.normal;
    const bUv = baseCone.attributes.uv;
    const bIdx = baseCone.index;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const qRay = new THREE.Quaternion();
    const upVec = new THREE.Vector3(0, 1, 0);
    const vTmp = new THREE.Vector3();
    const nTmp = new THREE.Vector3();

    for (let r = 0; r < rayCount; r++) {
      const y = 1 - (r / (rayCount - 1)) * 2;
      const rad = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * r;
      const dir = new THREE.Vector3(Math.cos(theta) * rad, y, Math.sin(theta) * rad).normalize();
      qRay.setFromUnitVectors(upVec, dir);
      const scaleLen = 0.85 + ((r * 37) % 10) * 0.04;
      const baseVertexOffset = rayPositions.length / 3;

      for (let v = 0; v < bPos.count; v++) {
        vTmp.fromBufferAttribute(bPos, v);
        vTmp.y *= scaleLen;
        vTmp.applyQuaternion(qRay);
        rayPositions.push(vTmp.x, vTmp.y, vTmp.z);

        nTmp.fromBufferAttribute(bNor, v).applyQuaternion(qRay).normalize();
        rayNormals.push(nTmp.x, nTmp.y, nTmp.z);

        rayUvs.push(bUv.getX(v), bUv.getY(v));
        rayPhases.push(r / rayCount);
      }
      for (let k = 0; k < bIdx.count; k++) {
        rayIndices.push(baseVertexOffset + bIdx.getX(k));
      }
    }
    baseCone.dispose();

    const godRaysGeo = new THREE.BufferGeometry();
    godRaysGeo.setAttribute('position', new THREE.Float32BufferAttribute(rayPositions, 3));
    godRaysGeo.setAttribute('normal', new THREE.Float32BufferAttribute(rayNormals, 3));
    godRaysGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rayUvs, 2));
    godRaysGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(rayPhases, 1));
    godRaysGeo.setIndex(rayIndices);

    const godRaysMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uScatter: { value: 0 },
        uSurge: { value: 0 },
      },
      vertexShader: GODRAY_VERT,
      fragmentShader: GODRAY_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    // 4. Center Starburst / Lens Flare at Impact Core
    const impactFlareMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uScatter: { value: 0 },
        uSurge: { value: 0 },
      },
      vertexShader: IMPACT_FLARE_VERT,
      fragmentShader: IMPACT_FLARE_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });

    // 5. Orbiting & 360° Scattering Molten Embers (scaled for device tier)
    const emberCount = qualityTier === 'low' ? 160 : isMobile ? 280 : 480;
    const emberPos = new Float32Array(emberCount * 3);
    const emberSeeds = new Float32Array(emberCount * 4);
    const emberTilts = new Float32Array(emberCount);
    let seed = 7331;
    const rand = () => {
      seed = (seed + 0x6d2b79f5) >>> 0;
      let t = seed;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = 0; i < emberCount; i++) {
      const mode = rand();
      emberSeeds.set([rand() * Math.PI * 2, rand(), rand(), mode], i * 4);
      emberTilts[i] =
        mode < 0.55 ? Math.acos(2 * rand() - 1) : (rand() - 0.5) * 1.4;
    }
    const embersGeo = new THREE.BufferGeometry();
    embersGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    embersGeo.setAttribute('aSeed', new THREE.BufferAttribute(emberSeeds, 4));
    embersGeo.setAttribute('aTilt', new THREE.BufferAttribute(emberTilts, 1));

    const embersMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uScatter: { value: 0 },
        uSurge: { value: 0 },
      },
      vertexShader: FORGE_EMBERS_VERT,
      fragmentShader: FORGE_EMBERS_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    return {
      ironMat,
      bevelMat,
      ringGeos,
      beamXform,
      focuser,
      focuserScale,
      focuserPos,
      focuserQuat,
      beamCoreGeo,
      beamOuterGeo,
      beamCoreMat,
      beamOuterMat,
      godRaysGeo,
      godRaysMat,
      impactFlareMat,
      embersGeo,
      embersMat,
    };
  }, [gl, isMobile, qualityTier]);

  useEffect(() => {
    return () => {
      uruMaterials.forEach((m) => m.dispose());
      forgeAssets.ironMat.dispose();
      forgeAssets.bevelMat.dispose();
      forgeAssets.ringGeos.forEach((rg) => {
        rg.outer.dispose();
        rg.conduit.dispose();
        rg.conduitMat.dispose();
      });
      forgeAssets.focuser.dispose();
      forgeAssets.beamCoreGeo.dispose();
      forgeAssets.beamOuterGeo.dispose();
      forgeAssets.beamCoreMat.dispose();
      forgeAssets.beamOuterMat.dispose();
      forgeAssets.godRaysGeo.dispose();
      forgeAssets.godRaysMat.dispose();
      forgeAssets.impactFlareMat.dispose();
      forgeAssets.embersGeo.dispose();
      forgeAssets.embersMat.dispose();
    };
  }, [uruMaterials, forgeAssets]);

  const sizeRef = useRef({ width: 1280, height: 720 });
  sizeRef.current.width = size.width;
  sizeRef.current.height = size.height;

  useEffect(() => {
    const onPointerMove = (e) => {
      const w = Math.max(1, sizeRef.current.width);
      const h = Math.max(1, sizeRef.current.height);
      mouseRef.current.x = (e.clientX / w) * 2 - 1;
      mouseRef.current.y = -(e.clientY / h) * 2 + 1;
      mouseRef.current.movedAt = performance.now() * 0.001;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, [gl, isMobile, qualityTier]);

  const scratch = useMemo(
    () => ({
      targetCam: new THREE.Vector3(),
      lookTarget: new THREE.Vector3(),
      currentLook: new THREE.Vector3(),
      rimColor: new THREE.Color('#D9822B'),
      ndc: new THREE.Vector2(),
      raycaster: new THREE.Raycaster(),
      invMat: new THREE.Matrix4(),
      rayOrigLocal: new THREE.Vector3(),
      rayDirLocal: new THREE.Vector3(),
    }),
    []
  );

  useFrame((state, delta) => {
    if (isPaused) return;
    const dt = Math.min(delta, 0.05);
    const t = reducedMotion ? 0 : state.clock.getElapsedTime();

    if (surgePendingRef.current) {
      surgePendingRef.current = false;
      lastSurgeClockRef.current = t;
    }

    // Advance Cold Shutdown -> Top-Left Multi-Beam Funnel -> Focuser -> Beam Strike -> Core Ignition sequence
    if (reducedMotion) {
      ignitionElapsedRef.current = 4.6;
    } else {
      ignitionElapsedRef.current = Math.min(4.6, ignitionElapsedRef.current + dt);
    }
    const elapsed = ignitionElapsedRef.current;

    // 0.0 -> 0.45s: Dormant shut-down cold Uru core
    // 0.45 -> 1.50s: 1,350 small beams sweep in from top-left (-17.5 -> -2.6 X_MOUTH)
    // 1.50 -> 1.90s: Focused inside Horn/Barrels/Flange (-2.6 -> 3.15 X_FLANGE)
    // 1.90 -> 2.45s: Concentrated beam shoots across open gap (3.15 -> 17.0 X_END) to strike Core
    // 2.40 -> 4.10s: Core ignites ONLY after beam strikes, spins up & powers Dyson rings
    let revealX = -19.5;
    if (elapsed >= 0.45 && elapsed < 1.5) {
      const k = smoothstep(0.45, 1.5, elapsed);
      revealX = THREE.MathUtils.lerp(-19.5, -2.6, k);
    } else if (elapsed >= 1.5 && elapsed < 1.9) {
      const k = (elapsed - 1.5) / 0.4;
      revealX = THREE.MathUtils.lerp(-2.6, 3.15, k);
    } else if (elapsed >= 1.9 && elapsed < 2.65) {
      const k = smoothstep(1.9, 2.65, elapsed);
      revealX = THREE.MathUtils.lerp(3.15, 24.0, k);
    } else if (elapsed >= 2.65) {
      revealX = 100.0;
    }

    const focusT = smoothstep(1.2, 1.9, elapsed);
    const beamTravelT = smoothstep(1.82, 2.48, elapsed);
    const igniteT = smoothstep(2.4, 4.05, elapsed);
    const scatterT = smoothstep(2.44, 3.95, elapsed);
    const ignitionProgress = clamp01((elapsed - 0.45) / 3.7);

    surgeEnergyRef.current = Math.max(0, surgeEnergyRef.current - dt * 0.82);
    const surgeE = surgeEnergyRef.current * igniteT;
    const surgeAge = lastSurgeClockRef.current < 0 ? 100 : Math.max(0, t - lastSurgeClockRef.current);

    const scrollState = scrollRef?.current ?? {
      progress: 0,
      introProgress: 0,
      introEndProgress: 0.35,
      heroOutProgress: 0,
      dispatchProgress: 0,
    };
    const introP = scrollState.introProgress ?? 0;
    const globalP = scrollState.progress ?? 0;
    const introEndP = scrollState.introEndProgress ?? 0.35;
    const heroOutP = clamp01(scrollState.heroOutProgress ?? 0);
    const stanceTargetW = clamp01(scrollState.stanceWeight ?? 0);
    stanceStableRef.current = THREE.MathUtils.lerp(stanceStableRef.current, stanceTargetW, 0.06);
    const stanceStability = stanceStableRef.current;
    const dispatchP = clamp01(scrollState.dispatchProgress ?? 0);

    // The instant scrolling starts (heroOutP > 0.008), shut down the BeamFocuser & detach the plasma beam cleanly;
    // the powered Uru Core + Dyson Rings travel alone down all sections cleanly.
    const shutdownT = THREE.MathUtils.smoothstep(heroOutP, 0.008, 0.22);
    const heroWeight = 1 - shutdownT;
    const detachT = THREE.MathUtils.smoothstep(heroOutP, 0.005, 0.18);

    const aspect = Math.max(0.45, size.width / Math.max(1, size.height));
    const isCompactViewport = aspect < 1.05 || viewport.width < 6.4;
    const mouseX = reducedMotion ? 0 : mouseRef.current.x;
    const mouseY = reducedMotion ? 0 : mouseRef.current.y;
    const profile = STANCE_PROFILES[stanceFocus] ?? STANCE_PROFILES[0];

    const narrowFactor = aspect < 1.55 ? Math.min(1.45, Math.pow(1.55 / aspect, 0.55)) : 1.0;
    const heroCamZ = (isCompactViewport ? 10.6 : 10.4) * narrowFactor;
    const frustumH = 2 * heroCamZ * Math.tan((42 * Math.PI) / 360);
    const halfW = (frustumH * aspect) * 0.5;
    const heroRigX = isCompactViewport ? 0.45 : Math.min(4.35, Math.max(2.35, halfW * 0.62));
    const heroBaseScale = isCompactViewport ? 1.72 : THREE.MathUtils.clamp(halfW / 3.4, 1.68, 2.02);

    let targetRigX = heroRigX;
    let targetRigY = -0.04;
    let targetRigZ = 0;
    let targetScale = heroBaseScale;
    let targetCamPos = [0, 0.22, heroCamZ];
    let targetLook = [0, 0, 0];
    let targetRotX = 0.24;
    const targetFog = 0.002;

    if (globalP <= introEndP || introP < 0.995) {
      const stateBT = THREE.MathUtils.smoothstep(introP, 0.32, 0.98);
      targetRigX = THREE.MathUtils.lerp(
        heroRigX,
        isCompactViewport ? 0.45 : Math.min(3.15, halfW * 0.5),
        stateBT
      );
      targetRigY = THREE.MathUtils.lerp(-0.04, 0.06, stateBT);
      targetScale = THREE.MathUtils.lerp(
        heroBaseScale,
        isCompactViewport ? 2.15 : Math.min(2.85, heroBaseScale * 1.2),
        stateBT
      );
      targetCamPos = [
        THREE.MathUtils.lerp(0, -0.35, stateBT) + profile.camOffset[0] * stateBT,
        THREE.MathUtils.lerp(0.22, 0.48, stateBT) + profile.camOffset[1] * stateBT,
        THREE.MathUtils.lerp(heroCamZ, isCompactViewport ? 9.1 : 8.2, stateBT) +
        profile.camOffset[2] * stateBT,
      ];
      targetLook = [THREE.MathUtils.lerp(0, 0.45, stateBT), 0, 0];
      targetRotX = THREE.MathUtils.lerp(0.24, 0.38, stateBT) + profile.rotBiasX * stateBT;
    } else {
      const tailSpan = Math.max(0.05, 1 - introEndP);
      const tailNorm = Math.min(1, Math.max(0, (globalP - introEndP) / tailSpan));
      const scaled = tailNorm * (TAIL_WAYPOINTS.length - 1);
      const iA = Math.min(TAIL_WAYPOINTS.length - 1, Math.floor(scaled));
      const iB = Math.min(TAIL_WAYPOINTS.length - 1, iA + 1);
      const f = scaled - iA;
      const wpA = TAIL_WAYPOINTS[iA];
      const wpB = TAIL_WAYPOINTS[iB];

      targetRigX = THREE.MathUtils.lerp(wpA.rigOffsetX, wpB.rigOffsetX, f);
      targetRigY = THREE.MathUtils.lerp(wpA.rigOffsetY, wpB.rigOffsetY, f);
      targetScale = THREE.MathUtils.lerp(wpA.scale, wpB.scale, f);
      targetCamPos = [
        THREE.MathUtils.lerp(wpA.camPos[0], wpB.camPos[0], f),
        THREE.MathUtils.lerp(wpA.camPos[1], wpB.camPos[1], f),
        THREE.MathUtils.lerp(wpA.camPos[2], wpB.camPos[2], f),
      ];
      targetLook = [
        THREE.MathUtils.lerp(wpA.lookAt[0], wpB.lookAt[0], f),
        THREE.MathUtils.lerp(wpA.lookAt[1], wpB.lookAt[1], f),
        0,
      ];
      targetRotX = THREE.MathUtils.lerp(wpA.rotX, wpB.rotX, f);

      // Scroll-linked orbital descent: Uru Core glides deep behind Earth's horizon to illuminate it like a rising sun
      if (dispatchP > 0.001) {
        const d = THREE.MathUtils.smoothstep(dispatchP, 0.0, 1.0);
        const dispatchCamZ = isCompactViewport ? 11.2 : 8.2;
        targetRigX = THREE.MathUtils.lerp(targetRigX, 0, d);
        targetRigY = THREE.MathUtils.lerp(targetRigY, isCompactViewport ? -0.65 : -0.95, d);
        targetRigZ = THREE.MathUtils.lerp(targetRigZ, -14.8, d);
        targetScale = THREE.MathUtils.lerp(targetScale, isCompactViewport ? 2.25 : 2.65, d);
        targetRotX = THREE.MathUtils.lerp(targetRotX, 0.14, d);
        targetCamPos = [
          THREE.MathUtils.lerp(targetCamPos[0], 0, d),
          THREE.MathUtils.lerp(targetCamPos[1], isCompactViewport ? 0.42 : 0.32, d),
          THREE.MathUtils.lerp(targetCamPos[2], dispatchCamZ, d),
        ];
        targetLook = [
          THREE.MathUtils.lerp(targetLook[0], 0, d),
          THREE.MathUtils.lerp(targetLook[1], isCompactViewport ? -1.65 : -1.95, d),
          THREE.MathUtils.lerp(targetLook[2], -2.5, d),
        ];
      }
    }

    if (scene.fog && scene.fog.isFogExp2) {
      scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, targetFog, 0.08);
    }

    scratch.targetCam.set(
      targetCamPos[0] + mouseX * 0.42,
      targetCamPos[1] + mouseY * 0.25,
      targetCamPos[2]
    );
    state.camera.position.lerp(scratch.targetCam, 0.05);
    scratch.lookTarget.set(targetLook[0], targetLook[1], targetLook[2] ?? 0);
    scratch.currentLook.lerp(scratch.lookTarget, 0.05);
    state.camera.lookAt(scratch.currentLook);

    // Core inertia: nearly motionless in Stage 0 -> accelerates smoothly to active speed in Stage 2
    const inertiaFactor = THREE.MathUtils.lerp(0.06, 1.0, igniteT);
    if (!reducedMotion) {
      spinAngleRef.current += dt * (profile.spinSpeed * inertiaFactor + surgeE * 0.75);
    }

    const bob = reducedMotion ? 0 : Math.sin(t * 0.85) * 0.045 * (0.35 + 0.65 * igniteT);
    if (rigRef.current) {
      rigRef.current.visible = true;
      rigRef.current.position.x = THREE.MathUtils.lerp(rigRef.current.position.x, targetRigX, 0.06);
      rigRef.current.position.y = THREE.MathUtils.lerp(rigRef.current.position.y, targetRigY + bob, 0.06);
      rigRef.current.position.z = THREE.MathUtils.lerp(rigRef.current.position.z, targetRigZ, 0.06);
      if (corePosRef?.current) {
        corePosRef.current.copy(rigRef.current.position);
      }
    }

    // BeamLauncher (Focuser + Incoming Plasma Beam) locks vertically to Hero and detaches before Section 02
    if (launcherGroupRef.current) {
      launcherGroupRef.current.visible = heroWeight > 0.015;
      launcherGroupRef.current.position.x = heroRigX;
      launcherGroupRef.current.position.y = -0.04 + heroOutP * frustumH * 1.06;
    }

    if (modelPivotRef.current) {
      const s = THREE.MathUtils.lerp(modelPivotRef.current.scale.x, targetScale, 0.05);
      modelPivotRef.current.scale.setScalar(s);
      if (ringPivotRef.current) {
        ringPivotRef.current.scale.setScalar(baseRingScale * (s / 2.9));
      }

      const timelineBias = globalP > 0.6 ? (timelineFocus?.index ?? 0) * 0.18 : 0;
      const desiredRotY =
        (reducedMotion ? 0.45 : spinAngleRef.current) +
        introP * 0.95 +
        profile.rotBiasY +
        activeSystemIndex * 0.35 +
        timelineBias +
        mouseX * 0.3;
      const desiredRotX = targetRotX - mouseY * 0.16;
      const desiredRotZ = -mouseX * 0.06;

      modelPivotRef.current.rotation.y = THREE.MathUtils.lerp(modelPivotRef.current.rotation.y, desiredRotY, 0.05);
      modelPivotRef.current.rotation.x = THREE.MathUtils.lerp(modelPivotRef.current.rotation.x, desiredRotX, 0.05);
      modelPivotRef.current.rotation.z = THREE.MathUtils.lerp(modelPivotRef.current.rotation.z, desiredRotZ, 0.05);
    }

    // Concentric tilted Dyson rings accelerate seamlessly with ignition & stabilize during 02 / ENGINEERING STANCE
    const stanceSpeedScale = THREE.MathUtils.lerp(1.0, 0.28, stanceStability);
    const stanceAxisScale = THREE.MathUtils.lerp(1.0, 0.12, stanceStability);
    const speedMult = reducedMotion ? 0 : (0.12 + 0.88 * igniteT) * (1 + surgeE * 1.1) * stanceSpeedScale;
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z += dt * 0.19 * speedMult;
      ring1Ref.current.rotation.y += dt * 0.06 * speedMult * stanceAxisScale;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z -= dt * 0.14 * speedMult;
      ring2Ref.current.rotation.x += dt * 0.05 * speedMult * stanceAxisScale;
    }
    if (ring3Ref.current) {
      ring3Ref.current.rotation.z += dt * 0.11 * speedMult;
      ring3Ref.current.rotation.y -= dt * 0.08 * speedMult * stanceAxisScale;
    }

    // Horn + Twin Barrels + Spoked Flange Wheel Focuser + 1,350-strand GPGPU ThreadField update
    const nowSec = performance.now() * 0.001;
    const pointerIdle = nowSec - mouseRef.current.movedAt;
    const targetForce = !reducedMotion && heroWeight > 0.05 && pointerIdle < 1.8 ? heroWeight : 0;
    pointerForceRef.current = THREE.MathUtils.lerp(pointerForceRef.current, targetForce, 0.12);

    scratch.ndc.set(mouseX, mouseY);
    scratch.raycaster.setFromCamera(scratch.ndc, state.camera);
    const invMat = forgeAssets.focuser.getInverseMatrix(scratch.invMat);
    scratch.rayOrigLocal.copy(scratch.raycaster.ray.origin).applyMatrix4(invMat);
    scratch.rayDirLocal.copy(scratch.raycaster.ray.direction).transformDirection(invMat).normalize();

    const detachCutX = THREE.MathUtils.lerp(22.0, 2.75, detachT);
    const focuserSpin = reducedMotion ? 0 : 0.3 + 0.7 * focusT + surgeE * 0.8;
    forgeAssets.focuser.update({
      gl,
      time: t,
      dt,
      viewportW: size.width,
      viewportH: size.height,
      pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
      revealX,
      detachCutX,
      focusPower: focusT * heroWeight,
      ignitePower: igniteT * heroWeight,
      fadeOpacity: heroWeight,
      spinMult: focuserSpin,
      surgeAge,
      pointerOriginLocal: scratch.rayOrigLocal,
      pointerDirLocal: scratch.rayDirLocal,
      pointerForce: pointerForceRef.current,
    });
    if (focuserGroupRef.current) {
      focuserGroupRef.current.visible = heroWeight > 0.015;
    }

    if (godRaysGroupRef.current && !reducedMotion) {
      godRaysGroupRef.current.rotation.y += dt * 0.12 * igniteT;
      godRaysGroupRef.current.rotation.x = Math.sin(t * 0.35) * 0.08 * igniteT;
    }

    // Keep Uru metal & Dyson ring conduits powered and glowing as core travels solo down all sections
    const activeRoughness = THREE.MathUtils.lerp(0.65, 0.34, igniteT);
    for (let i = 0; i < uruMaterials.length; i++) {
      uruMaterials[i].roughness = activeRoughness;
    }
    uruUniforms.uTime.value = t;
    uruUniforms.uCoreIgnite.value = igniteT * profile.heatBias * (0.82 + 0.18 * heroWeight);
    uruUniforms.uSurgeHeat.value = surgeE * heroWeight;

    const ringPower = igniteT * (0.62 + heroWeight * 0.45) * profile.heatBias + surgeE * 0.7;
    forgeAssets.ringGeos.forEach((rg) => {
      rg.conduitMat.uniforms.uTime.value = t;
      rg.conduitMat.uniforms.uPower.value = ringPower;
    });

    // Beam shoots cleanly from Flange exit (1.05) -> Uru core (0.0), then snaps back on scroll shutdown
    const beamOpacity = smoothstep(1.8, 2.02, elapsed) * heroWeight * 0.78;
    const ignitedHead = THREE.MathUtils.lerp(1.05, 0.0, beamTravelT);
    const beamHead = THREE.MathUtils.lerp(ignitedHead, 1.05, detachT);

    forgeAssets.beamCoreMat.uniforms.uTime.value = t;
    forgeAssets.beamCoreMat.uniforms.uBeamOpacity.value = beamOpacity;
    forgeAssets.beamCoreMat.uniforms.uBeamHead.value = beamHead;
    forgeAssets.beamCoreMat.uniforms.uSurge.value = surgeE;

    forgeAssets.beamOuterMat.uniforms.uTime.value = t;
    forgeAssets.beamOuterMat.uniforms.uBeamOpacity.value = beamOpacity;
    forgeAssets.beamOuterMat.uniforms.uBeamHead.value = beamHead;
    forgeAssets.beamOuterMat.uniforms.uSurge.value = surgeE;

    const scatterAmount = scatterT * heroWeight;
    forgeAssets.godRaysMat.uniforms.uTime.value = t;
    forgeAssets.godRaysMat.uniforms.uScatter.value = scatterAmount;
    forgeAssets.godRaysMat.uniforms.uSurge.value = surgeE;

    forgeAssets.impactFlareMat.uniforms.uTime.value = t;
    forgeAssets.impactFlareMat.uniforms.uScatter.value = scatterAmount;
    forgeAssets.impactFlareMat.uniforms.uSurge.value = surgeE;

    forgeAssets.embersMat.uniforms.uTime.value = t;
    forgeAssets.embersMat.uniforms.uScatter.value = scatterAmount;
    forgeAssets.embersMat.uniforms.uSurge.value = surgeE;

    if (beamKeyLightRef.current) {
      const targetKey = (4 + 34 * igniteT * (0.45 + 0.55 * heroWeight)) * (1 + surgeE * 0.7);
      beamKeyLightRef.current.intensity = THREE.MathUtils.lerp(
        beamKeyLightRef.current.intensity,
        targetKey,
        0.1
      );
    }

    if (rimLightRef.current) {
      scratch.rimColor.set(profile.rimColor);
      rimLightRef.current.color.lerp(scratch.rimColor, 0.08);
      const targetRim = 4 + profile.rimIntensity * igniteT * (0.72 + 0.28 * heroWeight) * (1 + surgeE * 0.4);
      rimLightRef.current.intensity = THREE.MathUtils.lerp(
        rimLightRef.current.intensity,
        targetRim,
        0.08
      );
    }
  });

  const baseRingScale = Math.max(1.05, modelRadius * 2.16);

  return (
    <>
      {/* Powered Uru Core + Concentric Dyson Forge Rings traveling smoothly across all sections */}
      <group ref={rigRef} position={[initialRigX, -0.04, 0]}>
        {/* Main lighting setup preserved cleanly */}
        <pointLight
          ref={beamKeyLightRef}
          position={[-3.2, 0.55, 0.8]}
          intensity={4}
          distance={14}
          decay={1.5}
          color="#F5C982"
        />

        <pointLight
          ref={rimLightRef}
          position={[1.8, -0.7, 2.2]}
          intensity={4}
          distance={11}
          decay={1.6}
          color="#D9822B"
        />
        <pointLight position={[0.4, 2.0, -2.4]} intensity={12} distance={10} decay={1.7} color="#D9822B" />

        {/* Central Uru Metal .glb Artifact */}
        <group ref={modelPivotRef} scale={2.35}>
          <primitive object={monolithScene} />
        </group>

        {/* Existing 3 Concentric Industrial Dark-Iron Dyson Forge Rings */}
        <group ref={ringPivotRef} scale={baseRingScale}>
          <group ref={ring1Ref} rotation={forgeAssets.ringGeos[0].tilt}>
            <mesh geometry={forgeAssets.ringGeos[0].outer} material={forgeAssets.ironMat} />
            <mesh geometry={forgeAssets.ringGeos[0].conduit} material={forgeAssets.ringGeos[0].conduitMat} />
          </group>

          <group ref={ring2Ref} rotation={forgeAssets.ringGeos[1].tilt}>
            <mesh geometry={forgeAssets.ringGeos[1].outer} material={forgeAssets.ironMat} />
            <mesh geometry={forgeAssets.ringGeos[1].conduit} material={forgeAssets.ringGeos[1].conduitMat} />
          </group>

          <group ref={ring3Ref} rotation={forgeAssets.ringGeos[2].tilt}>
            <mesh geometry={forgeAssets.ringGeos[2].outer} material={forgeAssets.ironMat} />
            <mesh geometry={forgeAssets.ringGeos[2].conduit} material={forgeAssets.ringGeos[2].conduitMat} />
          </group>
        </group>

        {/* 3. 360-Degree Volumetric Radial God-Ray Shafts piercing outward from core during Hero strike */}
        <group ref={godRaysGroupRef}>
          <mesh geometry={forgeAssets.godRaysGeo} material={forgeAssets.godRaysMat} renderOrder={9} />
        </group>

        {/* Center Strike Flare */}
        <mesh position={[0, 0, 0.35]} scale={[4.6, 3.4, 1]} renderOrder={10}>
          <planeGeometry args={[1, 1]} />
          <primitive object={forgeAssets.impactFlareMat} attach="material" />
        </mesh>

        {/* Orbiting & 360° Erupting Molten Ember Particles */}
        <points
          geometry={forgeAssets.embersGeo}
          material={forgeAssets.embersMat}
          frustumCulled={false}
          renderOrder={11}
        />
      </group>

      {/* Hero-Exclusive BeamFocuser + Incoming Volumetric Star Plasma Beam (detaches cleanly at end of #hero) */}
      <group ref={launcherGroupRef} position={[initialRigX, -0.04, 0]}>
        <group
          ref={focuserGroupRef}
          position={forgeAssets.focuserPos}
          quaternion={forgeAssets.focuserQuat}
          scale={forgeAssets.focuserScale}
        >
          <primitive object={forgeAssets.focuser.group} />
        </group>

        <group position={forgeAssets.beamXform.position} quaternion={forgeAssets.beamXform.quaternion}>
          <mesh geometry={forgeAssets.beamOuterGeo} material={forgeAssets.beamOuterMat} renderOrder={7} />
          <mesh geometry={forgeAssets.beamCoreGeo} material={forgeAssets.beamCoreMat} renderOrder={8} />
        </group>
      </group>
    </>
  );
}
