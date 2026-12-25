import { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const DESKTOP_EARTH_URL = '/models/earth.glb';
const MOBILE_EARTH_URL = '/models/earth-mobile.glb';
const DRACO_PATH = '/draco/';

const PLANET_RADIUS = 22;
const PLANET_BASE_Y = -22.8;
const PLANET_HIDDEN_Y = -28.6;
const PLANET_Z = -5;

// Tilt Earth so coastal archipelagos, oceanic bays, and glowing city belts sweep across the orbital limb
const EARTH_TILT_X = 0.88;
const EARTH_ROT_Y = -1.05;
const EARTH_TILT_Z = 0.04;

// Preload only the appropriate device tier up front
if (typeof window !== 'undefined') {
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const preferMobile =
    window.innerWidth < 768 ||
    Boolean(conn?.saveData) ||
    conn?.effectiveType === 'slow-2g' ||
    conn?.effectiveType === '2g';
  useGLTF.preload(preferMobile ? MOBILE_EARTH_URL : DESKTOP_EARTH_URL, DRACO_PATH);
}

const EARTH_NOISE_GLSL = /* glsl */ `
  float eHash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float eNoise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = eHash31(i);
    float n100 = eHash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = eHash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = eHash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = eHash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = eHash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = eHash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = eHash31(i + vec3(1.0, 1.0, 1.0));
    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);
    return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
  }

  float eFbm4(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * eNoise3(p);
      p = p * 2.12 + vec3(1.7, -2.3, 1.1);
      a *= 0.5;
    }
    return v;
  }
`;

/**
 * Orbital Earth horizon driven dynamically by the Uru Core rising behind Earth:
 * The Uru Core's live 3D world position (`corePosRef`) acts as Earth's solar light
 * source — projecting golden sunrise rays, forward-scattered cloud rims, wave-rippled
 * ocean specular paths, and night city lights directly across Earth's surface.
 */
export default function PlanetaryHorizon({
  scrollRef,
  corePosRef,
  reducedMotion = false,
  isMobile = false,
  qualityTier = 'high',
  isPaused = false,
}) {
  const groupRef = useRef(null);
  const crustRef = useRef(null);
  const cloudsRef = useRef(null);
  const dawnLightRef = useRef(null);
  const fillLightRef = useRef(null);
  const flareMeshRef = useRef(null);

  const shaderUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uCorePos: { value: new THREE.Vector3(0, -1.0, -12.8) },
    }),
    []
  );

  const useMobileVariant = isMobile || qualityTier === 'low';
  const modelUrl = useMobileVariant ? MOBILE_EARTH_URL : DESKTOP_EARTH_URL;
  const { scene: rawEarthScene } = useGLTF(modelUrl, DRACO_PATH);

  const { earthRoot, normalizeScale, clonedMaterials } = useMemo(() => {
    const clone = rawEarthScene.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const normScale = (PLANET_RADIUS * 2) / maxDim;

    const mats = [];

    clone.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      const mat = child.material.clone();
      child.material = mat;
      mats.push(mat);

      const upperName = `${child.name} ${mat.name}`.toUpperCase();
      if (upperName.includes('NUAGE') || upperName.includes('CLOUD')) {
        mat.transparent = true;
        mat.opacity = 0.72;
        mat.depthWrite = false;
        mat.roughness = 0.92;
        mat.metalness = 0.0;
        mat.color = new THREE.Color('#B8D0E8');
        mat.emissive = new THREE.Color('#0A1E36');
        mat.emissiveIntensity = 0.25;
        mat.envMapIntensity = 0.18;
        if (mat.map) {
          mat.map.anisotropy = 8;
          mat.map.needsUpdate = true;
        }
        mat.onBeforeCompile = (shader) => {
          shader.uniforms.uTime = shaderUniforms.uTime;
          shader.uniforms.uCorePos = shaderUniforms.uCorePos;
          shader.vertexShader = shader.vertexShader
            .replace(
              '#include <common>',
              `#include <common>
              varying vec3 vCloudObjPos;
              varying vec3 vCloudWorldPos;
              varying vec3 vCloudWorldNormal;`
            )
            .replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
              vCloudObjPos = position;
              vec4 cwp = modelMatrix * vec4(position, 1.0);
              vCloudWorldPos = cwp.xyz;
              vCloudWorldNormal = normalize(mat3(modelMatrix) * normal);`
            );

          shader.fragmentShader = shader.fragmentShader
            .replace(
              '#include <common>',
              `#include <common>
              uniform vec3 uCorePos;
              varying vec3 vCloudObjPos;
              varying vec3 vCloudWorldPos;
              varying vec3 vCloudWorldNormal;
              ${EARTH_NOISE_GLSL}`
            )
            .replace(
              '#include <color_fragment>',
              `#include <color_fragment>
              vec3 cDir = normalize(vCloudObjPos);
              float billow = eFbm4(cDir * 68.0);
              float wisp = smoothstep(0.18, 0.78, diffuseColor.a) * smoothstep(0.18, 0.72, billow + 0.16);
              diffuseColor.a = clamp(diffuseColor.a * (0.52 + 0.62 * billow), 0.0, 0.86);

              vec3 cV = normalize(cameraPosition - vCloudWorldPos);
              vec3 cSun = normalize(uCorePos - vCloudWorldPos);
              float cNdotV = clamp(dot(normalize(vCloudWorldNormal), cV), 0.0, 1.0);
              float forwardScatter = pow(max(dot(-cV, cSun), 0.0), 3.6);
              float dawnBlend = exp(-pow((vCloudWorldPos.x - uCorePos.x) / 7.0, 2.0));
              vec3 dawnTint = mix(vec3(0.45, 0.65, 0.86), vec3(1.0, 0.84, 0.58), clamp(dawnBlend * 0.65 + forwardScatter * 0.7, 0.0, 1.0));
              diffuseColor.rgb = mix(diffuseColor.rgb * 0.35, diffuseColor.rgb * dawnTint * 1.15, wisp);
              diffuseColor.a *= smoothstep(0.015, 0.16, cNdotV);`
            );
        };
        mat.customProgramCacheKey = () => 'earth-glb-clouds-core-sun-v3';
        child.renderOrder = 2;
      } else {
        // Earth crust (`TERRE`) illuminated strictly by the Uru Core acting as Earth's sunrise behind the limb
        mat.color = new THREE.Color('#AEC0D0');
        mat.roughness = 0.72;
        mat.metalness = 0.08;
        mat.emissive = new THREE.Color('#F5C982');
        mat.emissiveIntensity = 1.75;
        mat.envMapIntensity = 0.1;
        if (mat.map) {
          mat.map.anisotropy = 8;
          mat.map.needsUpdate = true;
        }
        if (mat.roughnessMap) {
          mat.roughnessMap.anisotropy = 8;
          mat.roughnessMap.needsUpdate = true;
        }
        if (mat.emissiveMap) {
          mat.emissiveMap.anisotropy = 8;
          mat.emissiveMap.needsUpdate = true;
        }

        mat.onBeforeCompile = (shader) => {
          shader.uniforms.uTime = shaderUniforms.uTime;
          shader.uniforms.uReveal = shaderUniforms.uReveal;
          shader.uniforms.uCorePos = shaderUniforms.uCorePos;

          shader.vertexShader = shader.vertexShader
            .replace(
              '#include <common>',
              `#include <common>
              varying vec3 vEarthLocalPos;
              varying vec3 vEarthWorldPos;
              varying vec3 vEarthWorldNormal;`
            )
            .replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
              vEarthLocalPos = position;
              vec4 ewp = modelMatrix * vec4(position, 1.0);
              vEarthWorldPos = ewp.xyz;
              vEarthWorldNormal = normalize(mat3(modelMatrix) * normal);`
            );

          shader.fragmentShader = shader.fragmentShader
            .replace(
              '#include <common>',
              `#include <common>
              uniform float uReveal;
              uniform vec3 uCorePos;
              varying vec3 vEarthLocalPos;
              varying vec3 vEarthWorldPos;
              varying vec3 vEarthWorldNormal;
              ${EARTH_NOISE_GLSL}`
            )
            .replace(
              '#include <color_fragment>',
              `#include <color_fragment>
              vec3 eDir = normalize(vEarthLocalPos);
              float fineTerrain = eFbm4(eDir * 72.0);
              float ridgeGrain = eNoise3(eDir * 195.0);
              float microContrast = 0.76 + 0.36 * fineTerrain + 0.14 * (ridgeGrain - 0.5);

              float oceanHint = smoothstep(0.0, 0.18, diffuseColor.b - diffuseColor.r * 0.72);
              vec3 deepOcean = mix(vec3(0.009, 0.032, 0.062), diffuseColor.rgb * vec3(0.28, 0.58, 0.86), 0.55);
              vec3 darkContinent = diffuseColor.rgb * vec3(0.40, 0.41, 0.44) * microContrast;
              diffuseColor.rgb = mix(darkContinent, deepOcean, oceanHint);`
            )
            .replace(
              '#include <roughnessmap_fragment>',
              `#include <roughnessmap_fragment>
              vec3 rDir = normalize(vEarthLocalPos);
              float waveMicro = eNoise3(rDir * 165.0) * 0.08;
              roughnessFactor = clamp(roughnessFactor + waveMicro, 0.15, 0.94);`
            )
            .replace(
              '#include <normal_fragment_maps>',
              `#include <normal_fragment_maps>
              vec3 bDir = normalize(vEarthLocalPos);
              float hC = eFbm4(bDir * 58.0) * 0.72 + eNoise3(bDir * 160.0) * 0.28;
              vec3 reliefGrad = vec3(-dFdx(hC), -dFdy(hC), 0.0) * 28.0;
              normal = normalize(normal + reliefGrad * smoothstep(0.28, 0.82, roughnessFactor));`
            )
            .replace(
              '#include <emissivemap_fragment>',
              `#include <emissivemap_fragment>
              vec3 ewN = normalize(vEarthWorldNormal);
              vec3 eV = normalize(cameraPosition - vEarthWorldPos);

              // Uru Core positioned behind Earth IS the live sunrise vector
              vec3 coreLightVec = uCorePos - vEarthWorldPos;
              vec3 sunDir = normalize(coreLightVec);
              float rawSun = dot(ewN, sunDir);
              float duskNightMask = smoothstep(0.36, -0.05, rawSun);

              float emPeak = max(totalEmissiveRadiance.r, max(totalEmissiveRadiance.g, totalEmissiveRadiance.b));
              float cityMask = smoothstep(0.18, 0.78, emPeak);
              vec3 cityTint = mix(vec3(0.851, 0.510, 0.169), vec3(0.98, 0.84, 0.58), cityMask);
              totalEmissiveRadiance = cityTint * cityMask * 2.35 * duskNightMask;

              // Solar ocean sun-glint corridor + warm grazing sunlight across upper slopes from Uru Core behind Earth
              float isOcean = 1.0 - smoothstep(0.25, 0.56, roughnessFactor);
              vec3 wDir = normalize(vEarthLocalPos) * 170.0;
              vec3 waveOffset = vec3(
                eNoise3(wDir) - 0.5,
                eNoise3(wDir + 13.7) - 0.5,
                eNoise3(wDir + 27.1) - 0.5
              ) * 0.11;
              vec3 waveN = normalize(ewN + waveOffset);
              vec3 H = normalize(sunDir + eV);
              float ndoth = max(dot(waveN, H), 0.0);
              float tightGlint = pow(ndoth, 96.0);
              float wideGlint = pow(ndoth, 18.0);
              float solarWindow = exp(-pow((vEarthWorldPos.x - uCorePos.x) / 5.6, 2.0));
              vec3 glint = (vec3(0.851, 0.510, 0.169) * wideGlint * 0.48 + vec3(1.0, 0.92, 0.76) * tightGlint * 1.15) * isOcean * solarWindow;
              glint = clamp(glint, vec3(0.0), vec3(1.25));

              // Grazing golden sunlight impact where Core rays skim Earth's upper curved surface
              float surfaceHit = smoothstep(-0.08, 0.52, rawSun) * smoothstep(0.25, 0.92, ewN.y);
              vec3 coreWash = vec3(0.851, 0.510, 0.169) * surfaceHit * solarWindow * 0.34;

              // Crisp Rayleigh blue horizon scatter transitioning to warm golden dawn behind Uru Core
              float eNdotV = clamp(dot(ewN, eV), 0.0, 1.0);
              float outerEdge = pow(clamp(1.0 - smoothstep(0.0, 0.13, eNdotV), 0.0, 1.0), 2.4);
              vec3 limbHaze = mix(vec3(0.14, 0.46, 0.84), vec3(0.961, 0.788, 0.510), solarWindow * 0.72);

              totalEmissiveRadiance += (glint + coreWash + limbHaze * outerEdge * 0.42) * uReveal;`
            );
        };
        mat.customProgramCacheKey = () => 'earth-glb-crust-core-sun-v3';
        child.renderOrder = 1;
      }
    });

    return {
      earthRoot: clone,
      normalizeScale: normScale,
      clonedMaterials: mats,
    };
  }, [rawEarthScene, shaderUniforms]);

  useEffect(() => {
    let foundCrust = null;
    let foundClouds = null;
    earthRoot.traverse((child) => {
      if (!child.isMesh) return;
      const upperName = `${child.name} ${child.material?.name || ''}`.toUpperCase();
      if (upperName.includes('NUAGE') || upperName.includes('CLOUD')) {
        foundClouds = child;
      } else {
        foundCrust = child;
      }
    });
    crustRef.current = foundCrust;
    cloudsRef.current = foundClouds;
  }, [earthRoot]);

  const { atmoGeo, atmoMat, flareGeo, flareMat } = useMemo(() => {
    const segs = useMobileVariant ? 48 : 88;
    const aGeo = new THREE.SphereGeometry(PLANET_RADIUS, segs, segs);

    const aMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uReveal: { value: 0 },
        uCorePos: { value: new THREE.Vector3(0, -1.0, -12.8) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uReveal;
        uniform vec3 uCorePos;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;

        void main() {
          if (uReveal <= 0.001) discard;
          vec3 N = normalize(vWorldNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float rim = pow(clamp(dot(-N, V), 0.0, 1.0), 4.8);
          float topArc = smoothstep(-0.04, 0.84, N.y);
          float solarArc = exp(-pow((vWorldPos.x - uCorePos.x) / 6.0, 2.0));

          vec3 deepRayleigh = vec3(0.08, 0.42, 0.82);
          vec3 brightCyan = vec3(0.38, 0.80, 1.0);
          vec3 coreAmber = vec3(0.851, 0.510, 0.169);    // #D9822B
          vec3 lightGold = vec3(0.961, 0.788, 0.510);    // #F5C982

          vec3 blueBand = mix(deepRayleigh, brightCyan, smoothstep(0.1, 0.85, rim));
          vec3 goldBand = mix(coreAmber, lightGold, smoothstep(0.25, 0.9, rim));

          vec3 col = mix(blueBand, goldBand, solarArc * 0.82);
          float shimmer = 0.95 + 0.05 * sin(uTime * 1.1 + vWorldPos.x * 0.35);
          float alpha = rim * topArc * (0.54 + 0.46 * solarArc) * shimmer * uReveal * 1.25;
          gl_FragColor = vec4(col * alpha, clamp(alpha, 0.0, 0.92));
        }
      `,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
    });

    // Radial spherical solar corona anchored directly around the Uru Core behind Earth (`depthTest: true` so Earth eclipses cleanly, zero flat bar)
    const fGeo = new THREE.PlaneGeometry(8.5, 8.5);
    const fMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uReveal: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uReveal;
        varying vec2 vUv;

        void main() {
          if (uReveal <= 0.001) discard;
          float r2 = dot(vUv, vUv);
          if (r2 > 1.0) discard;

          float radialMask = smoothstep(1.0, 0.25, r2);
          float innerSun = exp(-r2 * 14.0);
          float softCorona = exp(-r2 * 4.2) * 0.42;
          float pulse = 0.95 + 0.05 * sin(uTime * 1.9);

          vec3 moltenShade = vec3(0.431, 0.220, 0.067);
          vec3 coreAmber = vec3(0.851, 0.510, 0.169);
          vec3 lightGold = vec3(0.961, 0.788, 0.510);

          vec3 col = mix(moltenShade, coreAmber, clamp(softCorona * 2.0 + innerSun, 0.0, 1.0));
          col = mix(col, lightGold, clamp(innerSun * 0.95, 0.0, 1.0));

          float intensity = (innerSun * 0.52 + softCorona) * radialMask * pulse * uReveal;
          gl_FragColor = vec4(col * intensity, clamp(intensity, 0.0, 0.75));
        }
      `,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
    });

    return { atmoGeo: aGeo, atmoMat: aMat, flareGeo: fGeo, flareMat: fMat };
  }, [useMobileVariant]);

  useEffect(() => {
    return () => {
      atmoGeo.dispose();
      atmoMat.dispose();
      flareGeo.dispose();
      flareMat.dispose();
      clonedMaterials.forEach((m) => m.dispose());
    };
  }, [atmoGeo, atmoMat, flareGeo, flareMat, clonedMaterials]);

  useFrame((state, delta) => {
    if (isPaused) return;
    const dt = Math.min(delta, 0.05);
    const t = reducedMotion ? 0 : state.clock.getElapsedTime();
    const dispatchP = THREE.MathUtils.clamp(scrollRef?.current?.dispatchProgress ?? 0, 0, 1);
    const reveal = THREE.MathUtils.smoothstep(dispatchP, 0.02, 0.82);

    if (corePosRef?.current) {
      shaderUniforms.uCorePos.value.copy(corePosRef.current);
      atmoMat.uniforms.uCorePos.value.copy(corePosRef.current);
      if (dawnLightRef.current) {
        dawnLightRef.current.position.set(
          corePosRef.current.x,
          corePosRef.current.y + 0.6,
          corePosRef.current.z + 1.2
        );
      }
      if (flareMeshRef.current) {
        flareMeshRef.current.visible = reveal > 0.01;
        flareMeshRef.current.position.set(
          corePosRef.current.x,
          corePosRef.current.y,
          corePosRef.current.z + 0.35
        );
        flareMeshRef.current.lookAt(state.camera.position);
      }
    }

    shaderUniforms.uTime.value = t;
    shaderUniforms.uReveal.value = reveal;
    atmoMat.uniforms.uTime.value = t;
    atmoMat.uniforms.uReveal.value = reveal;
    flareMat.uniforms.uTime.value = t;
    flareMat.uniforms.uReveal.value = reveal;

    if (groupRef.current) {
      groupRef.current.visible = reveal > 0.004;
      const targetY = THREE.MathUtils.lerp(PLANET_HIDDEN_Y, PLANET_BASE_Y, reveal);
      groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, targetY, 0.08);
    }

    if (!reducedMotion && reveal > 0.01) {
      if (crustRef.current) crustRef.current.rotation.y += dt * 0.008;
      if (cloudsRef.current) cloudsRef.current.rotation.y += dt * 0.013;
    }

    if (dawnLightRef.current) {
      dawnLightRef.current.intensity = THREE.MathUtils.lerp(
        dawnLightRef.current.intensity,
        reveal * 46,
        0.08
      );
    }
    if (fillLightRef.current) {
      fillLightRef.current.intensity = THREE.MathUtils.lerp(
        fillLightRef.current.intensity,
        reveal * 0.34,
        0.08
      );
    }
  });

  return (
    <>
      {/* Live Uru Core solar pointLight in world space behind Earth */}
      <pointLight
        ref={dawnLightRef}
        position={[0, -0.5, -11.6]}
        intensity={0}
        distance={68}
        decay={1.1}
        color="#FFE8BE"
      />

      {/* Radial sunrise solar corona anchored in world space behind Earth at live Core coordinates */}
      <mesh
        ref={flareMeshRef}
        geometry={flareGeo}
        material={flareMat}
        position={[0, -0.95, -14.45]}
        visible={false}
        renderOrder={0}
      />

      <group ref={groupRef} position={[0, PLANET_HIDDEN_Y, PLANET_Z]} visible={false}>
        <hemisphereLight
          ref={fillLightRef}
          color="#386898"
          groundColor="#030508"
          intensity={0}
        />

        {/* Normalized optimized Earth GLB (`TERRE` 4K/2K crust + `NUAGES` drifting clouds) */}
        <group rotation={[EARTH_TILT_X, EARTH_ROT_Y, EARTH_TILT_Z]} scale={normalizeScale}>
          <primitive object={earthRoot} />
        </group>

        {/* Single-pass Rayleigh Cerulean-Blue -> Dawn-Gold Atmospheric Horizon Limb */}
        <mesh geometry={atmoGeo} material={atmoMat} scale={1.016} renderOrder={3} />
      </group>
    </>
  );
}
