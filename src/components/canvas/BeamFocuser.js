import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;

/**
 * Local-space layout of the BeamFocuser along +X:
 *   X_START ── chaotic top-left swarm ── X_MOUTH ═ cone ═ X_NECK ═ barrels ═ X_B2 ── rods ── X_FLANGE ── compressed beam ── X_END (Uru core impact)
 */
const X_START = -17.5;
const X_MOUTH = -2.6;
const X_NECK = -0.55;
const X_B1 = 0.75;
const X_B2 = 2.05;
const X_FLANGE = 3.15;
const X_END = 20.2;

const S_MOUTH = 0.56;
const S_FLANGE = 0.78;

const R_MOUTH = 1.62;
const R_NECK = 0.66;
const BARREL_PINCH = 0.1;

const T_R_MOUTH = 1.14;
const T_R_CORE = 0.24;
const T_R_SPREAD = 7.4;

const CORE_X = X_NECK - 0.3;

const gNum = (n) => `(${Number.isInteger(n) ? n.toFixed(1) : String(n)})`;

const GLSL_DEFINES = /* glsl */ `
#define X_START ${gNum(X_START)}
#define X_MOUTH ${gNum(X_MOUTH)}
#define X_NECK ${gNum(X_NECK)}
#define X_B1 ${gNum(X_B1)}
#define X_B2 ${gNum(X_B2)}
#define X_FLANGE ${gNum(X_FLANGE)}
#define X_END ${gNum(X_END)}
#define S_MOUTH ${gNum(S_MOUTH)}
#define S_FLANGE ${gNum(S_FLANGE)}
#define R_MOUTH ${gNum(R_MOUTH)}
#define R_NECK ${gNum(R_NECK)}
#define T_R_MOUTH ${gNum(T_R_MOUTH)}
#define T_R_CORE ${gNum(T_R_CORE)}
#define T_R_SPREAD ${gNum(T_R_SPREAD)}
#define CORE_X ${gNum(CORE_X)}
#ifndef PI
#define PI 3.141592653589793
#endif
#ifndef TAU
#define TAU 6.283185307179586
#endif
#ifndef sq
#define sq(x) ((x) * (x))
#endif
`;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const clamp01 = (v) => Math.min(1, Math.max(0, v));

function smoothstepJS(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function latticeRadius(x) {
  if (x <= X_NECK) {
    const t = clamp01((x - X_MOUTH) / (X_NECK - X_MOUTH));
    return R_NECK + (R_MOUTH - R_NECK) * Math.pow(1 - t, 1.7);
  }
  if (x <= X_B2) {
    const [a, b] = x <= X_B1 ? [X_NECK, X_B1] : [X_B1, X_B2];
    const t = (x - a) / (b - a);
    return R_NECK - BARREL_PINCH * Math.sin(Math.PI * t);
  }
  return R_NECK;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand) {
  let u = 0;
  while (u === 0) u = rand();
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
}

// Iridescent spectrum biased toward solar amber, light gold, magma & cool accents
const PALETTE_STOPS = [
  [0.0, '#4b2bff'],
  [0.08, '#6f35ff'],
  [0.16, '#a43dff'],
  [0.24, '#e03cff'],
  [0.31, '#ff3fae'],
  [0.38, '#ff3f62'],
  [0.45, '#ff5a2a'],
  [0.52, '#ff8a2c'],
  [0.59, '#ffbe45'],
  [0.65, '#ffe27a'],
  [0.69, '#c9ff6e'],
  [0.75, '#3dffc0'],
  [0.82, '#2fe0ff'],
  [0.89, '#3aa2ff'],
  [0.95, '#4363ff'],
  [1.0, '#4b2bff'],
];

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function createPaletteTexture(size = 256) {
  const data = new Uint8Array(size * 4);
  const stops = PALETTE_STOPS.map(([t, hex]) => [t, ...hexToRgb(hex)]);
  for (let i = 0; i < size; i++) {
    const t = (i + 0.5) / size;
    let k = 0;
    while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
    const a = stops[k];
    const b = stops[k + 1];
    const f = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
    const s = f * f * (3 - 2 * f);
    data[i * 4 + 0] = Math.round(a[1] + (b[1] - a[1]) * s);
    data[i * 4 + 1] = Math.round(a[2] + (b[2] - a[2]) * s);
    data[i * 4 + 2] = Math.round(a[3] + (b[3] - a[3]) * s);
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

const NOISE_GLSL = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

vec3 snoise3(vec3 p) {
  return vec3(
    snoise(p),
    snoise(p + vec3(31.416, -47.853, 12.793)),
    snoise(p + vec3(-23.721, 19.137, 61.423))
  );
}
`;

const PATH_GLSL = /* glsl */ `
float sToX(float s) {
  if (s < S_MOUTH) return mix(X_START, X_MOUTH, s / S_MOUTH);
  if (s < S_FLANGE) return mix(X_MOUTH, X_FLANGE, (s - S_MOUTH) / (S_FLANGE - S_MOUTH));
  return mix(X_FLANGE, X_END, (s - S_FLANGE) / (1.0 - S_FLANGE));
}

float intakeU(float x) {
  return clamp((X_MOUTH - x) / (X_MOUTH - X_START), 0.0, 1.0);
}

float envelope(float x) {
  if (x < X_MOUTH) return mix(T_R_MOUTH, T_R_SPREAD, pow(intakeU(x), 1.32));
  float r = mix(T_R_MOUTH, T_R_CORE, smoothstep(X_MOUTH, X_NECK, x));
  float o = max(x - X_FLANGE, 0.0);
  return mix(r, 0.22, smoothstep(X_FLANGE, X_END, x)) + o * 0.002;
}

float heatAt(float x) {
  return smoothstep(X_MOUTH - 3.2, X_MOUTH + 0.4, x) * (1.0 - smoothstep(X_FLANGE - 0.3, X_END - 1.5, x));
}
`;

const HUE_BANDS = [
  [0.24, 0.42, 0.62], // ember orange -> gold
  [0.18, 0.0, 0.16],  // deep cosmic violet
  [0.14, 0.18, 0.34], // magenta flare
  [0.24, 0.74, 0.88], // ionized cyan / blue
  [0.1, 0.57, 0.66],  // stellar light gold
  [0.1, 0.88, 0.98],  // deep blue
];
const HUE_TOTAL = HUE_BANDS.reduce((s, b) => s + b[0], 0);

function pickHue(rand) {
  let r = rand() * HUE_TOTAL;
  for (const [w, a, b] of HUE_BANDS) {
    if (r < w) return a + rand() * (b - a);
    r -= w;
  }
  return rand();
}

function buildThreadParams(count, heroes, seed) {
  const rand = mulberry32(seed);
  const data = new Float32Array(count * 16);

  const clusterCount = Math.max(24, Math.round(count / 15));
  const clusters = Array.from({ length: clusterCount }, () => ({
    theta: rand() * TAU,
    rho: Math.sqrt(rand()) * 0.97,
    hue: pickHue(rand),
    spread: 0.025 + rand() * 0.075,
  }));

  for (let i = 0; i < count; i++) {
    const hero = i < heroes;
    const c = clusters[Math.floor(rand() * clusterCount)];
    let lx = Math.cos(c.theta) * c.rho + gaussian(rand) * c.spread;
    let ly = Math.sin(c.theta) * c.rho + gaussian(rand) * c.spread;
    const lr = Math.hypot(lx, ly);
    if (lr > 1) {
      lx /= lr;
      ly /= lr;
    }
    const theta = Math.atan2(ly, lx);
    const rho = Math.min(1, Math.hypot(lx, ly));

    const hue = (c.hue + gaussian(rand) * 0.022 + 1) % 1;
    const intensity = hero ? 0.1 + Math.pow(rand(), 2) * 0.28 : 0.016 + Math.pow(rand(), 3) * 0.085;
    const width = hero ? 1.25 + rand() * 1.75 : 0.55 + rand() * 0.45;
    const sStart = hero ? (rand() < 0.86 ? 0 : rand() * 0.28) : rand() < 0.6 ? 0 : rand() * 0.42;

    const isLoop = sStart < 0.12 && rand() < (hero ? 0.065 : 0.025);
    const loopX = -10.5 + rand() * 6.0;
    const loopHW = 0.85 + rand() * 0.7;
    const loopR = isLoop ? 0.22 + rand() * 0.36 : 0;
    const loopPlane = (rand() < 0.5 ? 0 : Math.PI) + gaussian(rand) * 0.45;

    const fray = rand() < 0.14 ? 0.45 + rand() * 0.85 : 0.03 + rand() * 0.1;
    const pulseSpeed = 1.6 + rand() * 2.5;
    const pulsePhase = rand();
    const cableVis = (hero && rand() < 0.65) || rand() < 0.08 ? 1 : 0;

    data.set(
      [
        theta, rho, rand(), rand(),
        hue, intensity, width, sStart,
        loopX, loopHW, loopR, loopPlane,
        fray, pulseSpeed, pulsePhase, cableVis,
      ],
      i * 16
    );
  }
  return data;
}

const COMPUTE_VERT = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const COMPUTE_FRAG = /* glsl */ `
${GLSL_DEFINES}
uniform sampler2D uParams;
uniform float uTime;
uniform float uFlow;
uniform float uChaos;
uniform float uSpin;
uniform float uSamples;
uniform float uSurge;
uniform vec3 uRayOrigin;
uniform vec3 uRayDir;
uniform float uPointer;

${NOISE_GLSL}
${PATH_GLSL}

void main() {
  ivec2 id = ivec2(gl_FragCoord.xy);
  int ti = id.y;
  float s = float(id.x) / (uSamples - 1.0);

  vec4 pa = texelFetch(uParams, ivec2(0, ti), 0);
  vec4 pl = texelFetch(uParams, ivec2(2, ti), 0);
  vec4 pf = texelFetch(uParams, ivec2(3, ti), 0);

  float x = sToX(s);
  float u = intakeU(x);
  float tf = uTime * uFlow;

  float wind = smoothstep(X_MOUTH - 1.6, X_NECK + 0.8, x);
  float outX = max(x - X_FLANGE, 0.0);
  float ang = pa.x + wind * (2.6 + uSpin) + outX * 0.34;
  float r = envelope(x) * pa.y;

  float front = X_START + uSurge * 10.5;
  float shock = exp(-sq((x - front) / 1.3)) * (1.0 - smoothstep(2.0, 3.2, uSurge)) * u;
  r *= 1.0 + shock * 0.24;

  vec3 pos = vec3(x, sin(ang) * r, cos(ang) * r);

  if (u > 0.0) {
    vec2 lane = vec2(cos(pa.x), sin(pa.x)) * pa.y;
    float A = uChaos * 2.35 * pow(u, 1.05);
    vec3 q = vec3(x * 0.21 - tf * 0.055, lane * 1.3);
    vec3 w = snoise3(q * 0.55 + vec3(3.1, 7.7, 1.9 + tf * 0.015));
    vec3 n = snoise3(q + w * 0.65);
    pos += vec3(n.x * 0.32, n.y + 0.22 * sin(x * 0.27 + 1.3), n.z) * A;

    float fa = uChaos * 0.68 * pow(u, 1.55);
    vec3 n2 = snoise3(vec3(x * 0.6 - tf * 0.16, pa.z * 17.0, pa.w * 11.0));
    pos += vec3(n2.x * 0.25, n2.y, n2.z) * fa;

    if (pl.z > 0.0) {
      float lt = clamp((x - (pl.x - pl.y)) / (2.0 * pl.y), 0.0, 1.0);
      float e = lt * lt * (3.0 - 2.0 * lt);
      float la = e * TAU;
      float R = pl.z * (0.82 + 0.18 * sin(tf * 0.45 + pa.z * TAU));
      vec2 lo = vec2(-sin(la) * R, (1.0 - cos(la)) * R);
      pos.x += lo.x;
      pos.y += lo.y * cos(pl.w);
      pos.z += lo.y * sin(pl.w);
    }
  }

  // Slight braid pulse on outgoing concentrated strands
  float o = smoothstep(X_FLANGE + 1.2, X_END - 0.8, x);
  if (o > 0.0) {
    vec3 n3 = snoise3(vec3(x * 0.45 - tf * 0.5, pa.z * 9.1, pa.w * 3.3));
    pos.yz += n3.yz * o * pf.x * 0.35;
  }
  pos.y += sin(x * 0.9 + tf * 0.8 + pa.z * TAU) * 0.01;

  // Interactive pointer combs through the incoming left-hand thread swarm
  float infl = 0.0;
  if (uPointer > 0.001) {
    vec3 rel = pos - uRayOrigin;
    vec3 perp = rel - uRayDir * dot(rel, uRayDir);
    float d = length(perp);
    float R = 1.65 * (0.7 + 0.6 * pa.w) * (0.85 + 0.15 * sin(x * 3.1 + pa.z * TAU + uTime * 1.3));
    float k = uPointer * (1.0 - smoothstep(X_MOUTH - 2.0, X_MOUTH + 0.3, x));
    float f = k * sq(max(1.0 - d / R, 0.0));
    vec3 dir = d > 1e-4 ? perp / d : vec3(0.0, 1.0, 0.0);
    pos += dir * f * R * 0.72;
    infl = f;
  }

  gl_FragColor = vec4(pos, infl);
}
`;

const THREADRIBBONS_VERT = /* glsl */ `
${GLSL_DEFINES}
uniform sampler2D uPath;
uniform sampler2D uParams;
uniform sampler2D uPalette;
uniform float uSamples;
uniform vec2 uResolution;
uniform float uPixelRatio;
uniform float uTime;
uniform float uFlow;
uniform float uFocus;
uniform float uAperture;
uniform float uReveal;
uniform float uDetachCut;
uniform float uSurge;
uniform float uIgnite;
uniform float uHueShift;
uniform float uIntensity;
uniform float uWidth;

varying vec3 vColor;
varying float vOffset;
varying float vSigma;

${PATH_GLSL}

void main() {
  int ti = gl_InstanceID;
  int last = int(uSamples) - 1;
  int si = int(position.x + 0.5);
  float side = position.y;

  vec4 P = texelFetch(uPath, ivec2(si, ti), 0);
  vec3 pA = texelFetch(uPath, ivec2(max(si - 1, 0), ti), 0).xyz;
  vec3 pB = texelFetch(uPath, ivec2(min(si + 1, last), ti), 0).xyz;

  vec4 mv = modelViewMatrix * vec4(P.xyz, 1.0);
  vec4 clip = projectionMatrix * mv;
  vec4 cA = projectionMatrix * (modelViewMatrix * vec4(pA, 1.0));
  vec4 cB = projectionMatrix * (modelViewMatrix * vec4(pB, 1.0));
  vec2 hres = uResolution * 0.5;
  vec2 dir = (cB.xy / cB.w - cA.xy / cA.w) * hres;
  float dl = length(dir);
  dir = dl > 1e-4 ? dir / dl : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);

  vec4 p0 = texelFetch(uParams, ivec2(0, ti), 0);
  vec4 p1 = texelFetch(uParams, ivec2(1, ti), 0);
  vec4 p3 = texelFetch(uParams, ivec2(3, ti), 0);

  float s = float(si) / float(last);
  float xs = sToX(s);

  float viewZ = max(-mv.z, 0.1);
  float persp = clamp(uFocus / viewZ, 0.55, 1.75);
  float w = p1.z * uWidth * uPixelRatio * persp;
  float coc = min(uAperture * abs(viewZ - uFocus) / viewZ * uResolution.y, 12.0 * uPixelRatio);
  float wDraw = max(w + coc, 1.35);
  float sigma = wDraw * 0.5;
  float halfW = sigma * 1.9 + 0.75;
  clip.xy += nrm * side * halfW / hres * clip.w;
  gl_Position = clip;
  vOffset = side * halfW;
  vSigma = sigma;

  float hue = p1.x + uHueShift + 0.06 * sin(xs * 0.42 + p0.z * TAU + uTime * 0.2);
  vec3 base = textureLod(uPalette, vec2(hue, 0.5), 0.0).rgb;
  float heat = heatAt(xs) * clamp(uIgnite, 0.0, 1.0);
  vec3 col = mix(base, vec3(0.961, 0.788, 0.510), heat * 0.68);

  float env = envelope(xs);
  float density = clamp(env / T_R_MOUTH, 0.14, 1.0);
  float I = p1.y * uIntensity * density * (1.0 + heat * 1.7 * uIgnite);

  float cable = smoothstep(X_FLANGE - 0.2, X_FLANGE + 2.2, xs);
  I *= mix(1.0, mix(0.12, 1.35, p3.w), cable);
  col = mix(col, mix(base, vec3(0.961, 0.788, 0.510), 0.55), cable * p3.w * 0.72);

  float ph = xs * 0.85 - uTime * uFlow * p3.y + p3.z * TAU;
  float pulse = pow(max(0.5 + 0.5 * sin(ph), 0.0), 28.0);
  I *= 1.0 + pulse * 3.0;
  I *= 1.0 + P.w * 2.2;

  I *= smoothstep(p1.w, p1.w + 0.05, s) * (1.0 - smoothstep(0.92, 1.0, s));
  I *= mix(0.35, 1.0, smoothstep(X_START, X_START + 5.5, xs));

  float vis = 1.0 - smoothstep(uReveal - 1.4, uReveal, xs);
  float fuse = exp(-sq((xs - uReveal) / 0.55));
  I = I * vis + fuse * p1.y * 2.1 * smoothstep(p1.w, p1.w + 0.05, s);

  // Clean detachment mask when leaving Hero section
  float detachMask = 1.0 - smoothstep(uDetachCut - 1.2, uDetachCut, xs);
  I *= detachMask;

  float front = X_START + uSurge * 10.5;
  float sg = exp(-sq((xs - front) / 0.9)) * (1.0 - smoothstep(3.0, 4.2, uSurge));
  I *= 1.0 + sg * 5.0;
  col = mix(col, vec3(1.0, 0.88, 0.7), sg * 0.5);

  vColor = col * I * (w / wDraw);
}
`;

const THREADRIBBONS_FRAG = /* glsl */ `
varying vec3 vColor;
varying float vOffset;
varying float vSigma;

void main() {
  float d = vOffset / vSigma;
  float a = exp(-d * d * 1.15);
  if (a < 0.002) discard;
  gl_FragColor = vec4(vColor * a, 1.0);
}
`;

const THREADSPARKS_VERT = /* glsl */ `
${GLSL_DEFINES}
attribute vec4 aSpark;
uniform sampler2D uPath;
uniform sampler2D uParams;
uniform sampler2D uPalette;
uniform float uSamples;
uniform vec2 uResolution;
uniform float uPixelRatio;
uniform float uTime;
uniform float uFlow;
uniform float uFocus;
uniform float uAperture;
uniform float uReveal;
uniform float uDetachCut;
uniform float uIgnite;
uniform float uHueShift;
uniform float uIntensity;

varying vec3 vColor;

${PATH_GLSL}

void main() {
  int ti = int(aSpark.x + 0.5);
  float s = fract(aSpark.z + uTime * uFlow * aSpark.y);
  float fs = s * (uSamples - 1.0);
  int i0 = int(floor(fs));
  int i1 = min(i0 + 1, int(uSamples) - 1);
  vec3 p = mix(texelFetch(uPath, ivec2(i0, ti), 0).xyz, texelFetch(uPath, ivec2(i1, ti), 0).xyz, fract(fs));

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;

  float viewZ = max(-mv.z, 0.1);
  float coc = min(uAperture * abs(viewZ - uFocus) / viewZ * uResolution.y, 16.0 * uPixelRatio);
  float size = aSpark.w * uPixelRatio * clamp(uFocus / viewZ, 0.5, 1.8);
  float total = max(size + coc, 1.4);
  gl_PointSize = total * 2.4;

  vec4 p1 = texelFetch(uParams, ivec2(1, ti), 0);
  float xs = sToX(s);
  float heat = heatAt(xs) * clamp(uIgnite, 0.0, 1.0);
  vec3 base = textureLod(uPalette, vec2(p1.x + uHueShift, 0.5), 0.0).rgb;
  vec3 col = mix(base, vec3(0.961, 0.788, 0.510), 0.35 + heat * 0.55);

  float fade = smoothstep(p1.w, p1.w + 0.05, s) * (1.0 - smoothstep(0.9, 1.0, s));
  float vis = 1.0 - smoothstep(uReveal - 1.4, uReveal, xs);
  float detachMask = 1.0 - smoothstep(uDetachCut - 1.2, uDetachCut, xs);
  float density = clamp(envelope(xs) / T_R_MOUTH, 0.25, 1.0);
  float energy = (size * size) / (total * total);
  vColor = col * uIntensity * fade * vis * detachMask * density * energy * (1.0 + heat * 1.4);
}
`;

const THREADSPARKS_FRAG = /* glsl */ `
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - 0.5) * 5.0;
  float a = exp(-d * d * 2.0) + exp(-d * 1.7) * 0.12;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vColor * a, 1.0);
}
`;

// ----------------------------------------------------------------------------
// Mechanical Focuser Structure (Horn + Reed + Twin Barrels + Spoked Flange)
// ----------------------------------------------------------------------------

const AX = new THREE.Vector3(1, 0, 0);
const radial = (phi) => new THREE.Vector3(0, Math.sin(phi), Math.cos(phi));
const tangent = (phi) => new THREE.Vector3(0, Math.cos(phi), -Math.sin(phi));
const onAxis = (x, r, phi) => new THREE.Vector3(x, Math.sin(phi) * r, Math.cos(phi) * r);

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _n = new THREE.Vector3();
const _cr = new THREE.Vector3();

function orient(idx, pos, nor) {
  for (let t = 0; t < idx.length; t += 3) {
    _a.fromArray(pos, idx[t] * 3);
    _b.fromArray(pos, idx[t + 1] * 3);
    _c.fromArray(pos, idx[t + 2] * 3);
    _cr.subVectors(_b, _a).cross(_c.sub(_a));
    if (_cr.lengthSq() < 1e-16) continue;
    _n.fromArray(nor, idx[t] * 3);
    if (_cr.dot(_n) < 0) {
      for (let k = 0; k < idx.length; k += 3) {
        const tmp = idx[k + 1];
        idx[k + 1] = idx[k + 2];
        idx[k + 2] = tmp;
      }
    }
    return;
  }
}

function sweep(points, ups, width, height, closed = false) {
  const n = points.length;
  const T = new THREE.Vector3();
  const frames = [];
  for (let i = 0; i < n; i++) {
    const a = closed ? points[(i - 1 + n) % n] : points[Math.max(0, i - 1)];
    const b = closed ? points[(i + 1) % n] : points[Math.min(n - 1, i + 1)];
    T.subVectors(b, a).normalize();
    const up = ups[Math.min(i, ups.length - 1)];
    const N = up.clone().addScaledVector(T, -up.dot(T)).normalize();
    const B = new THREE.Vector3().crossVectors(T, N).normalize();
    frames.push({ p: points[i], N, B, T: T.clone() });
  }
  if (closed) frames.push(frames[0]);

  const hw = width / 2;
  const hh = height / 2;
  const corners = [
    [hh, hw],
    [hh, -hw],
    [-hh, -hw],
    [-hh, hw],
  ];
  const faceNormal = [
    [1, 0],
    [0, -1],
    [-1, 0],
    [0, 1],
  ];

  const pos = [];
  const nor = [];
  const idx = [];
  const tmp = new THREE.Vector3();
  const nn = new THREE.Vector3();
  const push = (p, nrm) => {
    pos.push(p.x, p.y, p.z);
    nor.push(nrm.x, nrm.y, nrm.z);
    return pos.length / 3 - 1;
  };

  for (let f = 0; f < 4; f++) {
    const c0 = corners[f];
    const c1 = corners[(f + 1) % 4];
    const fn = faceNormal[f];
    const base = pos.length / 3;
    for (const fr of frames) {
      nn.copy(fr.N).multiplyScalar(fn[0]).addScaledVector(fr.B, fn[1]);
      for (const c of [c0, c1]) {
        tmp.copy(fr.p).addScaledVector(fr.N, c[0]).addScaledVector(fr.B, c[1]);
        push(tmp, nn);
      }
    }
    const face = [];
    for (let j = 0; j < frames.length - 1; j++) {
      const a = base + j * 2;
      face.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    orient(face, pos, nor);
    for (const v of face) idx.push(v);
  }

  if (!closed) {
    for (const end of [0, frames.length - 1]) {
      const fr = frames[end];
      const capN = fr.T.clone().multiplyScalar(end === 0 ? -1 : 1);
      const ids = corners.map((c) => {
        tmp.copy(fr.p).addScaledVector(fr.N, c[0]).addScaledVector(fr.B, c[1]);
        return push(tmp, capN);
      });
      const cap = [ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]];
      orient(cap, pos, nor);
      for (const v of cap) idx.push(v);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

function ring(x, r, axial, thickness, segments = 108) {
  const pts = [];
  const ups = [];
  for (let i = 0; i < segments; i++) {
    const phi = (i / segments) * TAU;
    pts.push(onAxis(x, r, phi));
    ups.push(radial(phi));
  }
  return sweep(pts, ups, axial, thickness, true);
}

function beam(a, b, up, width, height) {
  return sweep([a, b], [up, up], width, height, false);
}

function rib(x0, x1, phi, radiusAt, steps, width, height) {
  const pts = [];
  const ups = [];
  for (let i = 0; i <= steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps;
    pts.push(onAxis(x, radiusAt(x), phi));
    ups.push(radial(phi));
  }
  return sweep(pts, ups, width, height, false);
}

function between(geo, a, b) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, len, 1));
  return geo.applyMatrix4(m);
}

function plain(geo) {
  geo.deleteAttribute('uv');
  return geo;
}

function loomBasis(x, r, phi, size) {
  const m = new THREE.Matrix4().makeBasis(AX, tangent(phi), radial(phi));
  m.setPosition(onAxis(x, r, phi));
  return m.scale(size);
}

// LoomCore internal plasma sheath & mouth corona
const SHEATH_VERT = /* glsl */ `
varying vec3 vLocal;
varying vec3 vNormalV;
varying vec3 vViewPos;
void main() {
  vLocal = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mv.xyz;
  vNormalV = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}
`;

const SHEATH_FRAG = /* glsl */ `
${GLSL_DEFINES}
uniform float uTime;
uniform float uFlow;
uniform float uIntensity;
varying vec3 vLocal;
varying vec3 vNormalV;
varying vec3 vViewPos;
${NOISE_GLSL}
void main() {
  if (uIntensity <= 0.001) discard;
  vec3 V = normalize(vViewPos);
  float ndv = abs(dot(normalize(vNormalV), V));
  float fres = pow(1.0 - ndv, 2.4);
  float x = vLocal.x;
  vec2 around = normalize(vLocal.yz + 1e-5);
  float t = uTime * uFlow;
  float n = snoise(vec3(x * 2.2 - t * 2.8, around * 1.4 + vec2(0.0, t * 0.15)));
  float n2 = snoise(vec3(x * 5.5 - t * 5.2, around * 3.1 - vec2(t * 0.2, 0.0)));
  float streak = smoothstep(0.1, 0.95, n * 0.65 + n2 * 0.35);
  float axial = smoothstep(X_MOUTH - 0.3, X_MOUTH + 0.9, x) * (1.0 - smoothstep(X_FLANGE + 0.1, X_FLANGE + 1.3, x));
  float throat = exp(-sq((x - CORE_X) / 1.3));
  vec3 col = mix(vec3(0.851, 0.510, 0.169), vec3(0.961, 0.788, 0.510), clamp(streak * 0.6 + throat * 0.45, 0.0, 1.0));
  float I = (0.09 + fres * 0.38 + streak * 0.32) * axial * (0.55 + throat * 1.4) * uIntensity;
  gl_FragColor = vec4(col * I, 1.0);
}
`;

const CORONA_VERT = /* glsl */ `
uniform float uSize;
varying vec2 vUv;
void main() {
  vUv = uv * 2.0 - 1.0;
  vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  mv.xy += position.xy * uSize;
  gl_Position = projectionMatrix * mv;
}
`;

const CORONA_FRAG = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
varying vec2 vUv;
${NOISE_GLSL}
void main() {
  if (uIntensity <= 0.001) discard;
  float r = length(vUv);
  if (r > 1.0) discard;
  vec2 d = vUv / max(r, 1e-4);
  float n = snoise(vec3(d * 2.3, r * 3.2 + uTime * 0.85));
  float n2 = snoise(vec3(d * 5.2 + 3.7, r * 6.5 + uTime * 1.55));
  float flame = smoothstep(-0.05, 0.95, n * 0.68 + n2 * 0.32);
  float fall = exp(-r * 3.4) * smoothstep(1.0, 0.5, r);
  vec3 col = mix(vec3(0.851, 0.510, 0.169), vec3(0.961, 0.788, 0.510), flame);
  gl_FragColor = vec4(col * flame * fall * uIntensity, 1.0);
}
`;

/**
 * Full TemporalLoom-style BeamFocuser assembly:
 * - GPGPU ThreadField + 1,400 instanced ThreadRibbons + 750 ThreadSparks swirling from top-left X_START -> X_MOUTH -> X_FLANGE -> X_END
 * - LoomStructure (horn cone + 84 reed teeth + 20 prongs + twin pinched barrels + 28-spoke flange wheel + greebles + bolts + lit windows + antennas)
 * - LoomCore plasma sheath & fiery horn corona
 */
export function createBeamFocuser(renderer, opts = {}) {
  const isLow = opts.qualityTier === 'low';
  const isCompact = Boolean(opts.isCompact) || isLow;
  const focuserScale = opts.scale ?? 0.265;
  const threadCount = isLow ? 360 : isCompact ? 560 : 1050;
  const heroCount = isLow ? 70 : isCompact ? 95 : 160;
  const samples = isLow ? 64 : isCompact ? 84 : 120;
  const sparkCount = isLow ? 160 : isCompact ? 260 : 520;

  const group = new THREE.Group();
  const mouthGroup = new THREE.Group();
  const barrelGroup = new THREE.Group();
  const flangeGroup = new THREE.Group();

  const coldDark = new THREE.Color('#121110');
  const warmGlowBase = new THREE.Color('#F5C982').multiplyScalar(1.9);
  const amberGlowBase = new THREE.Color('#D9822B').multiplyScalar(1.65);

  const materials = {
    dark: new THREE.MeshStandardMaterial({
      color: '#1f1d1b',
      metalness: 0.88,
      roughness: 0.36,
      envMapIntensity: 1.5,
    }),
    mid: new THREE.MeshStandardMaterial({
      color: '#524b43',
      metalness: 0.9,
      roughness: 0.28,
      envMapIntensity: 1.7,
    }),
    bright: new THREE.MeshStandardMaterial({
      color: '#d4cbc0',
      metalness: 0.96,
      roughness: 0.16,
      envMapIntensity: 1.95,
    }),
    glow: new THREE.MeshBasicMaterial({ color: coldDark.clone() }),
    glowCool: new THREE.MeshBasicMaterial({ color: coldDark.clone() }),
    light: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  };

  const partsMouth = { dark: [], mid: [], bright: [], glow: [], glowCool: [] };
  const partsBarrel = { dark: [], mid: [], bright: [], glow: [], glowCool: [] };
  const partsFlange = { dark: [], mid: [], bright: [], glow: [], glowCool: [] };

  // --- Mouth + Horn cone + Reeds + Prongs
  const mouthSegs = isCompact ? 72 : 112;
  partsMouth.dark.push(ring(X_MOUTH, R_MOUTH, 0.16, 0.17, mouthSegs));
  partsMouth.mid.push(ring(X_MOUTH - 0.13, R_MOUTH + 0.07, 0.06, 0.09, mouthSegs));
  partsMouth.mid.push(ring(X_MOUTH + 0.15, R_MOUTH - 0.06, 0.06, 0.07, mouthSegs));
  partsMouth.bright.push(ring(X_MOUTH - 0.05, R_MOUTH + 0.095, 0.022, 0.02, mouthSegs));
  partsMouth.bright.push(ring(X_MOUTH + 0.05, R_MOUTH + 0.095, 0.022, 0.02, mouthSegs));
  partsMouth.glow.push(ring(X_MOUTH + 0.09, R_MOUTH - 0.1, 0.014, 0.012, mouthSegs));

  const reedCount = isCompact ? 48 : 72;
  for (let i = 0; i < reedCount; i++) {
    const phi = (i / reedCount) * TAU;
    partsMouth.mid.push(
      beam(onAxis(X_MOUTH + 0.02, R_MOUTH - 0.08, phi), onAxis(X_MOUTH + 0.08, R_MOUTH - 0.28, phi), AX, 0.011, 0.03)
    );
  }

  for (let i = 0; i < 20; i++) {
    const phi = ((i + 0.5) / 20) * TAU;
    const len = i % 2 === 0 ? 0.85 : 0.6;
    const a = onAxis(X_MOUTH - 0.06, R_MOUTH + 0.05, phi);
    const b = onAxis(X_MOUTH - len, R_MOUTH + len * 0.55, phi);
    partsMouth.mid.push(between(plain(new THREE.ConeGeometry(0.034, 1, 6)), a, b));
    partsMouth.glow.push(plain(new THREE.SphereGeometry(0.024, 8, 6)).translate(b.x, b.y, b.z));
    partsMouth.dark.push(beam(onAxis(X_MOUTH - 0.12, R_MOUTH + 0.03, phi), onAxis(X_MOUTH + 0.1, R_MOUTH + 0.03, phi), radial(phi), 0.07, 0.05));
  }

  const x0Cone = X_MOUTH + 0.08;
  const x1Cone = X_NECK - 0.05;
  const hoops = [0, 0.3, 0.58, 0.82, 1].map((t) => x0Cone + (x1Cone - x0Cone) * t);
  const RIBS = 18;
  for (let k = 0; k < RIBS; k++) {
    const phi = (k / RIBS) * TAU;
    partsMouth.dark.push(rib(x0Cone, x1Cone, phi, latticeRadius, 24, 0.05, 0.066));
    partsMouth.bright.push(rib(x0Cone, x1Cone, phi, (x) => latticeRadius(x) + 0.037, 24, 0.012, 0.008));
  }
  for (const x of hoops.slice(1, -1)) partsMouth.mid.push(ring(x, latticeRadius(x), 0.04, 0.05, 108));
  for (let h = 0; h < hoops.length - 1; h++) {
    const xa = hoops[h];
    const xb = hoops[h + 1];
    for (let k = 0; k < RIBS; k++) {
      const p0 = (k / RIBS) * TAU;
      const p1 = ((k + 1) / RIBS) * TAU;
      const up = radial((p0 + p1) / 2);
      const ra = latticeRadius(xa) - 0.006;
      const rb = latticeRadius(xb) - 0.006;
      partsMouth.mid.push(beam(onAxis(xa, ra, p0), onAxis(xb, rb, p1), up, 0.017, 0.02));
      partsMouth.mid.push(beam(onAxis(xa, ra, p1), onAxis(xb, rb, p0), up, 0.017, 0.02));
    }
  }

  // --- Barrels
  for (const x of [X_NECK, X_B1, X_B2]) {
    partsBarrel.dark.push(ring(x, R_NECK + 0.05, 0.2, 0.13, 108));
    partsBarrel.mid.push(ring(x - 0.13, R_NECK + 0.08, 0.04, 0.07, 108));
    partsBarrel.mid.push(ring(x + 0.13, R_NECK + 0.08, 0.04, 0.07, 108));
    partsBarrel.bright.push(ring(x, R_NECK + 0.118, 0.05, 0.012, 108));
    partsBarrel.glow.push(ring(x, R_NECK - 0.03, 0.03, 0.01, 108));
  }
  const BARREL_RIBS = 12;
  for (const [a, b] of [[X_NECK, X_B1], [X_B1, X_B2]]) {
    const x0 = a + 0.1;
    const x1 = b - 0.1;
    const xm = (a + b) / 2;
    for (let k = 0; k < BARREL_RIBS; k++) {
      const phi = ((k + 0.5) / BARREL_RIBS) * TAU;
      const heavy = k % 3 === 0;
      partsBarrel.dark.push(rib(x0, x1, phi, latticeRadius, 14, heavy ? 0.075 : 0.045, heavy ? 0.085 : 0.055));
      if (heavy) partsBarrel.bright.push(rib(x0, x1, phi, (x) => latticeRadius(x) + 0.045, 14, 0.014, 0.008));
    }
    partsBarrel.mid.push(ring(xm, latticeRadius(xm), 0.035, 0.045, 96));
    for (const [xa, xb] of [[x0, xm], [xm, x1]]) {
      for (let k = 0; k < BARREL_RIBS; k++) {
        const p0 = ((k + 0.5) / BARREL_RIBS) * TAU;
        const p1 = ((k + 1.5) / BARREL_RIBS) * TAU;
        const up = radial((p0 + p1) / 2);
        const ra = latticeRadius(xa) - 0.006;
        const rb = latticeRadius(xb) - 0.006;
        partsBarrel.mid.push(beam(onAxis(xa, ra, p0), onAxis(xb, rb, p1), up, 0.016, 0.02));
        partsBarrel.mid.push(beam(onAxis(xa, ra, p1), onAxis(xb, rb, p0), up, 0.016, 0.02));
      }
    }
  }

  // --- Spoked Flange Wheel
  const xf = X_FLANGE;
  partsFlange.dark.push(ring(xf, 0.56, 0.34, 0.24, 108));
  partsFlange.dark.push(ring(xf, 1.12, 0.075, 1.0, 144));
  partsFlange.dark.push(ring(xf, 1.73, 0.26, 0.24, 144));
  partsFlange.mid.push(ring(xf - 0.15, 1.87, 0.035, 0.05, 144));
  partsFlange.mid.push(ring(xf + 0.15, 1.87, 0.035, 0.05, 144));
  partsFlange.bright.push(ring(xf - 0.135, 1.6, 0.012, 0.018, 144));
  partsFlange.bright.push(ring(xf - 0.175, 0.62, 0.012, 0.03, 108));
  partsFlange.glow.push(ring(xf - 0.05, 0.45, 0.02, 0.012, 96));
  partsFlange.glowCool.push(ring(xf - 0.135, 1.68, 0.006, 0.006, 144));

  for (let i = 0; i < 28; i++) {
    const phi = (i / 28) * TAU;
    partsFlange.mid.push(beam(onAxis(xf - 0.072, 0.66, phi), onAxis(xf - 0.072, 1.6, phi), AX, 0.03, 0.07));
    partsFlange.mid.push(beam(onAxis(xf + 0.072, 0.66, phi), onAxis(xf + 0.072, 1.6, phi), AX, 0.03, 0.07));
  }

  for (let i = 0; i < 8; i++) {
    const phi = (i / 8) * TAU;
    for (const sgn of [-1, 1]) {
      partsFlange.mid.push(beam(onAxis(X_B2 + 0.12, R_NECK + 0.07, phi), onAxis(xf - 0.2, 1.3, phi + sgn * 0.28), radial(phi), 0.03, 0.03));
    }
  }
  partsFlange.mid.push(ring(xf - 0.2, 1.3, 0.05, 0.06, 128));

  partsFlange.dark.push(ring(xf + 0.42, 0.47, 0.5, 0.07, 96));
  partsFlange.mid.push(ring(xf + 0.3, 0.53, 0.05, 0.06, 96));
  partsFlange.bright.push(ring(xf + 0.62, 0.52, 0.04, 0.04, 96));

  for (let i = 0; i < 6; i++) {
    const phi = (i / 6) * TAU + 0.3;
    const len = 0.7 + (i % 3) * 0.38;
    const tip = onAxis(xf, 1.84 + len, phi);
    partsFlange.mid.push(beam(onAxis(xf, 1.84, phi), tip, AX, 0.022, 0.022));
    partsFlange.mid.push(beam(onAxis(xf - 0.12, 1.84 + len * 0.6, phi), onAxis(xf + 0.12, 1.84 + len * 0.6, phi), radial(phi), 0.015, 0.015));
    (i % 2 === 0 ? partsFlange.glow : partsFlange.glowCool).push(plain(new THREE.SphereGeometry(0.028, 8, 6)).translate(tip.x, tip.y, tip.z));
  }

  const addParts = (dstGroup, parts) => {
    Object.keys(parts).forEach((key) => {
      const list = parts[key];
      if (!list.length) return;
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (!merged) return;
      dstGroup.add(new THREE.Mesh(merged, materials[key]));
    });
  };
  addParts(mouthGroup, partsMouth);
  addParts(barrelGroup, partsBarrel);
  addParts(flangeGroup, partsFlange);

  // Chasing conduit lights
  const chase = [];
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const addChase = (dstGroup, x, r, count, color, speed, waves, offset) => {
    const mesh = new THREE.InstancedMesh(boxGeo, materials.light, count);
    const sz = new THREE.Vector3(0.03, 0.045, 0.012);
    for (let i = 0; i < count; i++) {
      mesh.setMatrixAt(i, loomBasis(x, r, (i / count) * TAU, sz));
      mesh.setColorAt(i, coldDark);
    }
    mesh.instanceMatrix.needsUpdate = true;
    dstGroup.add(mesh);
    chase.push({ mesh, count, color, speed, waves, offset });
  };

  const goldCol = new THREE.Color('#F5C982').multiplyScalar(1.65);
  const amberCol = new THREE.Color('#D9822B').multiplyScalar(1.75);
  addChase(mouthGroup, X_MOUTH, R_MOUTH + 0.092, 48, goldCol, 0.55, 4, 0);
  [X_NECK, X_B1, X_B2].forEach((x, idx) => {
    addChase(barrelGroup, x - 0.075, R_NECK + 0.122, 24, amberCol, -0.8, 2, idx * 0.33);
    addChase(barrelGroup, x + 0.075, R_NECK + 0.122, 24, goldCol, 0.6, 3, idx * 0.21);
  });

  // Flange greebles, bolts & lit windows
  const rand = mulberry32(99);
  const faceX = xf - 0.0375;
  const gSize = new THREE.Vector3();

  const greebleCount = 150;
  const greebles = new THREE.InstancedMesh(boxGeo, materials.mid, greebleCount);
  for (let i = 0; i < greebleCount; i++) {
    const slot = Math.floor(rand() * 28);
    const phi = ((slot + 0.5) / 28) * TAU + (rand() - 0.5) * (TAU / 28) * 0.45;
    const r = 0.72 + rand() * 0.84;
    const depth = 0.012 + rand() * 0.035;
    gSize.set(depth, 0.03 + rand() * 0.07, 0.03 + rand() * 0.12);
    greebles.setMatrixAt(i, loomBasis(faceX - depth / 2, r, phi, gSize));
  }
  greebles.instanceMatrix.needsUpdate = true;
  flangeGroup.add(greebles);

  const boltGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 8).rotateZ(Math.PI / 2);
  const bolts = new THREE.InstancedMesh(boltGeo, materials.bright, 56);
  for (let i = 0; i < 56; i++) {
    const phi = (i / 56) * TAU;
    bolts.setMatrixAt(i, loomBasis(xf - 0.14, 1.73, phi, gSize.set(0.03, 0.03, 0.03)));
  }
  bolts.instanceMatrix.needsUpdate = true;
  flangeGroup.add(bolts);

  const winCount = 112;
  const winMesh = new THREE.InstancedMesh(boxGeo, materials.light, winCount);
  const winBase = new Float32Array(winCount);
  const winRate = new Float32Array(winCount);
  const winColors = [];
  const bands = [0.8, 0.98, 1.2, 1.44];
  for (let i = 0; i < winCount; i++) {
    const slot = Math.floor(rand() * 28);
    const phi = ((slot + 0.5) / 28) * TAU + (rand() - 0.5) * 0.06;
    const r = bands[i % bands.length] + (rand() - 0.5) * 0.04;
    winMesh.setMatrixAt(i, loomBasis(faceX - 0.004, r, phi, gSize.set(0.01, 0.035 + rand() * 0.05, 0.016)));
    winBase[i] = rand() < 0.2 ? 0 : 0.6 + rand() * 1.4;
    winRate[i] = 0.3 + rand() * 2.5;
    const c = rand() < 0.3 ? goldCol.clone() : amberCol.clone();
    winColors.push(c);
    winMesh.setColorAt(i, coldDark);
  }
  winMesh.instanceMatrix.needsUpdate = true;
  flangeGroup.add(winMesh);

  // --- LoomCore internal plasma sheath + mouth corona
  const lathePts = [];
  for (let i = 0; i <= 90; i++) {
    const x = X_MOUTH - 0.2 + ((X_FLANGE + 1.4 - (X_MOUTH - 0.2)) * i) / 90;
    const k = smoothstepJS(X_MOUTH, X_NECK, x);
    const r = (T_R_MOUTH + (T_R_CORE - T_R_MOUTH) * k) * 1.2 + 0.02;
    lathePts.push(new THREE.Vector2(r, x));
  }
  const latheSteps = isCompact ? 32 : 56;
  const sheathGeo = new THREE.LatheGeometry(lathePts, latheSteps).rotateZ(-Math.PI / 2);
  const sheathMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFlow: { value: 1 },
      uIntensity: { value: 0 },
    },
    vertexShader: SHEATH_VERT,
    fragmentShader: SHEATH_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const sheathMesh = new THREE.Mesh(sheathGeo, sheathMat);
  sheathMesh.renderOrder = 2;

  const coronaGeo = new THREE.PlaneGeometry(1, 1);
  const coronaMat = new THREE.ShaderMaterial({
    uniforms: {
      uSize: { value: 2.2 * focuserScale },
      uTime: { value: 0 },
      uIntensity: { value: 0 },
    },
    vertexShader: CORONA_VERT,
    fragmentShader: CORONA_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const coronaMesh = new THREE.Mesh(coronaGeo, coronaMat);
  coronaMesh.position.set(X_MOUTH + 0.55, 0, 0);
  coronaMesh.frustumCulled = false;
  coronaMesh.renderOrder = 4;

  // --- GPGPU ThreadField + Instanced ThreadRibbons + ThreadSparks
  const paletteTex = createPaletteTexture(256);
  const paramsData = buildThreadParams(threadCount, heroCount, 20261126);
  const paramsTexture = new THREE.DataTexture(paramsData, 4, threadCount, THREE.RGBAFormat, THREE.FloatType);
  paramsTexture.minFilter = THREE.NearestFilter;
  paramsTexture.magFilter = THREE.NearestFilter;
  paramsTexture.generateMipmaps = false;
  paramsTexture.needsUpdate = true;

  const floatRenderable = renderer?.extensions?.has?.('EXT_color_buffer_float');
  const computeTarget = new THREE.WebGLRenderTarget(samples, threadCount, {
    type: floatRenderable ? THREE.FloatType : THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthBuffer: false,
    stencilBuffer: false,
    generateMipmaps: false,
  });

  const computeScene = new THREE.Scene();
  const computeCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const computeMat = new THREE.ShaderMaterial({
    uniforms: {
      uParams: { value: paramsTexture },
      uTime: { value: 0 },
      uFlow: { value: 1 },
      uChaos: { value: 1 },
      uSpin: { value: 0 },
      uSamples: { value: samples },
      uSurge: { value: 100 },
      uRayOrigin: { value: new THREE.Vector3() },
      uRayDir: { value: new THREE.Vector3(0, 0, -1) },
      uPointer: { value: 0 },
    },
    vertexShader: COMPUTE_VERT,
    fragmentShader: COMPUTE_FRAG,
    depthTest: false,
    depthWrite: false,
  });
  const computeQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), computeMat);
  computeQuad.frustumCulled = false;
  computeScene.add(computeQuad);

  // ThreadRibbons instanced strip geometry
  const ribbonPositions = new Float32Array(samples * 2 * 3);
  for (let i = 0; i < samples; i++) {
    ribbonPositions.set([i, -1, 0, i, 1, 0], i * 6);
  }
  const ribbonIdx = [];
  for (let i = 0; i < samples - 1; i++) {
    const a = i * 2;
    ribbonIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const ribbonGeo = new THREE.InstancedBufferGeometry();
  ribbonGeo.setAttribute('position', new THREE.BufferAttribute(ribbonPositions, 3));
  ribbonGeo.setIndex(ribbonIdx);
  ribbonGeo.instanceCount = threadCount;

  const ribbonMat = new THREE.ShaderMaterial({
    uniforms: {
      uPath: { value: computeTarget.texture },
      uParams: { value: paramsTexture },
      uPalette: { value: paletteTex },
      uSamples: { value: samples },
      uResolution: { value: new THREE.Vector2(1280, 720) },
      uPixelRatio: { value: 1 },
      uTime: { value: 0 },
      uFlow: { value: 1 },
      uFocus: { value: 9.1 },
      uAperture: { value: 0.0028 },
      uReveal: { value: -20 },
      uDetachCut: { value: 40 },
      uSurge: { value: 100 },
      uIgnite: { value: 0 },
      uHueShift: { value: 0 },
      uIntensity: { value: 0.92 },
      uWidth: { value: 0.58 },
    },
    vertexShader: THREADRIBBONS_VERT,
    fragmentShader: THREADRIBBONS_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const ribbonsMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbonsMesh.frustumCulled = false;
  ribbonsMesh.renderOrder = 3;

  // ThreadSparks points
  const sRand = mulberry32(7);
  const sparkAttrs = new Float32Array(sparkCount * 4);
  for (let i = 0; i < sparkCount; i++) {
    const onHero = sRand() < 0.6;
    const thread = onHero
      ? Math.floor(sRand() * heroCount)
      : heroCount + Math.floor(sRand() * Math.max(1, threadCount - heroCount));
    sparkAttrs[i * 4 + 0] = Math.min(threadCount - 1, thread);
    sparkAttrs[i * 4 + 1] = 0.04 + sRand() * 0.055;
    sparkAttrs[i * 4 + 2] = sRand();
    sparkAttrs[i * 4 + 3] = onHero ? 1.2 + sRand() * 1.6 : 0.8 + sRand() * 0.9;
  }
  const sparksGeo = new THREE.BufferGeometry();
  sparksGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sparkCount * 3), 3));
  sparksGeo.setAttribute('aSpark', new THREE.BufferAttribute(sparkAttrs, 4));
  const sparksMat = new THREE.ShaderMaterial({
    uniforms: {
      uPath: { value: computeTarget.texture },
      uParams: { value: paramsTexture },
      uPalette: { value: paletteTex },
      uSamples: { value: samples },
      uResolution: ribbonMat.uniforms.uResolution,
      uPixelRatio: ribbonMat.uniforms.uPixelRatio,
      uTime: ribbonMat.uniforms.uTime,
      uFlow: ribbonMat.uniforms.uFlow,
      uFocus: ribbonMat.uniforms.uFocus,
      uAperture: ribbonMat.uniforms.uAperture,
      uReveal: ribbonMat.uniforms.uReveal,
      uDetachCut: ribbonMat.uniforms.uDetachCut,
      uIgnite: ribbonMat.uniforms.uIgnite,
      uHueShift: ribbonMat.uniforms.uHueShift,
      uIntensity: { value: 1.25 },
    },
    vertexShader: THREADSPARKS_VERT,
    fragmentShader: THREADSPARKS_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sparksPoints = new THREE.Points(sparksGeo, sparksMat);
  sparksPoints.frustumCulled = false;
  sparksPoints.renderOrder = 7;

  // Balanced internal + front-rim lights so Focuser hardware gleams with zero whiteout haze
  const focuserLights = [
    { light: new THREE.PointLight('#ffa860', 0, 7.5, 1.6), base: 7.5, pos: [X_MOUTH + 0.35, 0, 0] },
    { light: new THREE.PointLight('#ffd2a8', 0, 7.5, 1.6), base: 10.5, pos: [CORE_X, 0, 0] },
    { light: new THREE.PointLight('#ffc898', 0, 7, 1.6), base: 6.5, pos: [(X_NECK + X_B2) / 2, 0, 0] },
    { light: new THREE.PointLight('#ffe2c4', 0, 7, 1.6), base: 5.5, pos: [X_FLANGE - 0.35, 0, 0] },
    { light: new THREE.PointLight('#F5C982', 0, 14, 1.4), base: 14, pos: [0.8, 2.2, 4.6] },
  ];
  focuserLights.forEach(({ light, pos }) => {
    light.position.set(pos[0], pos[1], pos[2]);
    group.add(light);
  });

  group.add(mouthGroup, barrelGroup, flangeGroup, sheathMesh, coronaMesh, ribbonsMesh, sparksPoints);

  const tmpColor = new THREE.Color();
  const invMat = new THREE.Matrix4();
  let spinAccum = 0;

  return {
    group,
    constants: { X_START, X_MOUTH, X_FLANGE, X_END },
    update({
      gl,
      time,
      dt,
      viewportW,
      viewportH,
      pixelRatio,
      revealX,
      detachCutX,
      focusPower,
      ignitePower,
      fadeOpacity,
      spinMult,
      surgeAge,
      pointerOriginLocal,
      pointerDirLocal,
      pointerForce,
    }) {
      mouthGroup.rotation.x += dt * 0.07 * spinMult;
      barrelGroup.rotation.x -= dt * 0.11 * spinMult;
      flangeGroup.rotation.x += dt * 0.04 * spinMult;

      const glowT = clamp01(focusPower * 0.72 + ignitePower * 0.35);
      materials.glow.color.copy(coldDark).lerp(warmGlowBase, glowT);
      materials.glowCool.color.copy(coldDark).lerp(amberGlowBase, glowT);

      const lightFlicker = 1 + Math.sin(time * 9.1) * 0.02 + Math.sin(time * 23.7) * 0.012;
      for (const item of focuserLights) {
        item.light.intensity = item.base * (0.25 * fadeOpacity + glowT * 0.75) * lightFlicker;
      }

      sheathMat.uniforms.uTime.value = time;
      sheathMat.uniforms.uIntensity.value = focusPower * 0.36 * fadeOpacity;
      coronaMat.uniforms.uTime.value = time;
      coronaMat.uniforms.uIntensity.value = focusPower * 0.42 * fadeOpacity;

      ribbonMat.uniforms.uResolution.value.set(Math.max(1, viewportW * pixelRatio), Math.max(1, viewportH * pixelRatio));
      ribbonMat.uniforms.uPixelRatio.value = pixelRatio;
      ribbonMat.uniforms.uTime.value = time;
      ribbonMat.uniforms.uReveal.value = revealX;
      ribbonMat.uniforms.uDetachCut.value = detachCutX;
      ribbonMat.uniforms.uSurge.value = surgeAge;
      ribbonMat.uniforms.uIgnite.value = focusPower;
      ribbonMat.uniforms.uIntensity.value = 0.92 * fadeOpacity;
      sparksMat.uniforms.uIntensity.value = 1.25 * fadeOpacity;

      if (gl && fadeOpacity > 0.01) {
        spinAccum += dt * 0.18 * spinMult;
        computeMat.uniforms.uTime.value = time;
        computeMat.uniforms.uSpin.value = spinAccum;
        computeMat.uniforms.uSurge.value = surgeAge;
        computeMat.uniforms.uPointer.value = pointerForce;
        if (pointerOriginLocal && pointerDirLocal) {
          computeMat.uniforms.uRayOrigin.value.copy(pointerOriginLocal);
          computeMat.uniforms.uRayDir.value.copy(pointerDirLocal);
        }

        const prevTarget = gl.getRenderTarget();
        gl.setRenderTarget(computeTarget);
        gl.render(computeScene, computeCamera);
        gl.setRenderTarget(prevTarget);
      }

      for (const c of chase) {
        for (let i = 0; i < c.count; i++) {
          const ph = (i / c.count) * c.waves - time * c.speed + c.offset;
          const wave = Math.pow(0.5 + 0.5 * Math.cos(ph * TAU), 12);
          tmpColor.copy(coldDark).lerp(c.color, (0.15 + wave * 1.45) * glowT);
          c.mesh.setColorAt(i, tmpColor);
        }
        if (c.mesh.instanceColor) c.mesh.instanceColor.needsUpdate = true;
      }

      for (let i = 0; i < winBase.length; i++) {
        const f = 0.72 + 0.28 * Math.sin(time * winRate[i] + i * 1.7);
        tmpColor.copy(coldDark).lerp(winColors[i], winBase[i] * f * glowT);
        winMesh.setColorAt(i, tmpColor);
      }
      if (winMesh.instanceColor) winMesh.instanceColor.needsUpdate = true;
    },
    getInverseMatrix(out = invMat) {
      group.updateMatrixWorld();
      return out.copy(group.matrixWorld).invert();
    },
    dispose() {
      group.traverse((o) => {
        if (o.isMesh || o.isInstancedMesh || o.isPoints) o.geometry?.dispose?.();
      });
      Object.values(materials).forEach((m) => m.dispose());
      sheathMat.dispose();
      coronaMat.dispose();
      ribbonMat.dispose();
      sparksMat.dispose();
      computeMat.dispose();
      computeQuad.geometry.dispose();
      computeTarget.dispose();
      paramsTexture.dispose();
      paletteTex.dispose();
      boltGeo.dispose();
      chase.forEach((c) => c.mesh.dispose());
      winMesh.dispose();
    },
  };
}
