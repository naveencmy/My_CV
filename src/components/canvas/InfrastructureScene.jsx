import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import PlanetaryHorizon from './PlanetaryHorizon';
import TopologyFallback from './TopologyFallback';
import TopologyRig from './TopologyRig';
import WebGLErrorBoundary from './WebGLErrorBoundary';

/**
 * Generates a lightweight offline PMREM environment baked in < 5ms on GPU
 * so Nidavellir Uru metal & forged iron Dyson rings catch warm stellar & molten
 * highlights with zero external HDRI network latency.
 */
function ProceduralForgeEnvironment() {
  const { gl, scene } = useThree();

  useEffect(() => {
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#050506');

    const panelGeo = new THREE.PlaneGeometry(1, 1);
    const keyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(5.2, 4.1, 2.7), side: THREE.DoubleSide });
    const emberMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 1.8, 0.45), side: THREE.DoubleSide });
    const coolMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 0.48, 0.18), side: THREE.DoubleSide });

    const keyPanel = new THREE.Mesh(panelGeo, keyMat);
    keyPanel.position.set(-8, 1.5, 2.5);
    keyPanel.scale.set(6, 6, 1);
    keyPanel.lookAt(0, 0, 0);

    const moltenPanel = new THREE.Mesh(panelGeo, emberMat);
    moltenPanel.position.set(6, -3, 3);
    moltenPanel.scale.set(8, 5, 1);
    moltenPanel.lookAt(0, 0, 0);

    const rimPanel = new THREE.Mesh(panelGeo, coolMat);
    rimPanel.position.set(4, 6, -6);
    rimPanel.scale.set(7, 4, 1);
    rimPanel.lookAt(0, 0, 0);

    envScene.add(keyPanel, moltenPanel, rimPanel);

    const pmrem = new THREE.PMREMGenerator(gl);
    const envTarget = pmrem.fromScene(envScene, 0.04);
    const prevEnv = scene.environment;
    scene.environment = envTarget.texture;

    panelGeo.dispose();
    keyMat.dispose();
    emberMat.dispose();
    coolMat.dispose();
    pmrem.dispose();

    return () => {
      if (scene.environment === envTarget.texture) {
        scene.environment = prevEnv;
      }
      envTarget.dispose();
    };
  }, [gl, scene]);

  return null;
}

/**
 * Clean, high-contrast deep-space cosmic nebula & multi-layer pinpoint starfield
 * adapted from NEBULA_FRAG onto a fast single-draw sky sphere (#050506 deep void,
 * sharp dark dust lanes, subtle warm center glow — zero muddy grey/brown mist).
 */
function GalaxyBackdropDome({ scrollRef, reducedMotion, isPaused, isMobile, qualityTier }) {
  const matRef = useRef(null);

  const { geometry, material } = useMemo(() => {
    const segW = qualityTier === 'low' ? 16 : isMobile ? 20 : 32;
    const segH = qualityTier === 'low' ? 12 : isMobile ? 14 : 20;
    const geo = new THREE.SphereGeometry(72, segW, segH);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSpaceDepth: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uSpaceDepth;
        varying vec3 vDir;

        float hash31(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }

        float noise3(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float n000 = hash31(i);
          float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
          float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
          float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
          float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
          float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
          float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
          float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
          float nx00 = mix(n000, n100, f.x);
          float nx10 = mix(n010, n110, f.x);
          float nx01 = mix(n001, n101, f.x);
          float nx11 = mix(n011, n111, f.x);
          float nxy0 = mix(nx00, nx10, f.y);
          float nxy1 = mix(nx01, nx11, f.y);
          return mix(nxy0, nxy1, f.z);
        }

        float fbm4(vec3 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise3(p);
            p = p * 2.05 + vec3(1.7, -2.3, 0.9);
            a *= 0.5;
          }
          return v;
        }

        vec3 starField(vec3 d, float t) {
          vec3 col = vec3(0.0);
          for (int layer = 0; layer < 2; layer++) {
            float scale = layer == 0 ? 155.0 : 310.0;
            vec3 p = d * scale;
            vec3 cell = floor(p);
            vec3 f = fract(p) - 0.5;
            float h = hash31(cell + float(layer) * 17.0);
            if (h > 0.985) {
              vec3 jitter = vec3(
                hash31(cell + 1.3),
                hash31(cell + 2.7),
                hash31(cell + 5.1)
              ) - 0.5;
              float dist = length(f - jitter * 0.55);
              float b = pow(hash31(cell + 9.1), 4.5) * 1.35 + 0.08;
              float tw = 0.8 + 0.2 * sin(t * (0.9 + h * 1.4) + h * 80.0);
              vec3 tint = mix(vec3(0.76, 0.82, 0.96), vec3(0.961, 0.788, 0.510), hash31(cell + 3.3));
              col += exp(-dist * dist * 85.0) * b * tw * tint;
            }
          }
          return col;
        }

        void main() {
          vec3 d = normalize(vDir);
          vec3 q = d * 2.1 + vec3(uTime * 0.002, 0.0, 0.0);
          vec3 w = vec3(
            fbm4(q + vec3(1.7, 9.2, 3.1)),
            fbm4(q + vec3(8.3, 2.8, 5.5)),
            fbm4(q + vec3(4.1, 6.3, 1.2))
          );
          float n = fbm4(q + w * 1.4);
          float n2 = fbm4(q * 2.1 + w * 2.0 + vec3(7.0));
          float clouds = smoothstep(0.26, 0.88, n);
          float wisps = smoothstep(0.35, 0.9, n2);

          float c = max(dot(d, normalize(vec3(0.24, 0.04, -1.0))), 0.0);
          float warm = pow(c, 70.0);
          float warmWide = pow(c, 18.0);
          float side = d.x / max(-d.z, 0.28);
          float left = smoothstep(0.05, -0.75, side);
          float right = smoothstep(-0.05, 0.75, side);

          // True linear HDR space values so ACES + sRGB OutputPass renders deep crisp #050506 cosmic black (no beige wash)
          vec3 col = vec3(0.0005, 0.0005, 0.0008);
          col += vec3(0.003, 0.003, 0.007) * clouds;
          col += vec3(0.016, 0.004, 0.022) * wisps * clouds * (0.15 + left * 0.55);
          col += vec3(0.014, 0.009, 0.005) * wisps * clouds * (0.2 + right * 0.55);
          col += vec3(0.028, 0.012, 0.004) * clouds * warmWide * 0.35;
          col += vec3(0.085, 0.036, 0.010) * warm * (0.3 + clouds * 0.6);

          // Crisp dark dust rifts to prevent milky fog buildup; transition to pure star-studded deep space in Dispatch
          float lanes = smoothstep(0.32, 0.76, fbm4(q * 3.0 + w * 2.4 + vec3(3.3)));
          col *= (1.0 - lanes * 0.72) * (1.0 - uSpaceDepth * 0.88);
          col += starField(d, uTime) * (1.0 - clouds * 0.22 * (1.0 - uSpaceDepth));

          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    return { geometry: geo, material: mat };
  }, [isMobile, qualityTier]);

  useEffect(() => {
    matRef.current = material;
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(({ clock }) => {
    if (isPaused || !matRef.current) return;
    if (!reducedMotion) {
      matRef.current.uniforms.uTime.value = clock.getElapsedTime();
    }
    const dispatchP = THREE.MathUtils.clamp(scrollRef?.current?.dispatchProgress ?? 0, 0, 1);
    matRef.current.uniforms.uSpaceDepth.value = THREE.MathUtils.lerp(
      matRef.current.uniforms.uSpaceDepth.value,
      dispatchP,
      0.08
    );
  });

  return <mesh geometry={geometry} material={material} renderOrder={-10} />;
}

/**
 * Crisp pinpoint 3D parallax starfield drifting smoothly across all scroll sections (#050506).
 */
function VolcanicStarDust({ reducedMotion, isPaused, isMobile, qualityTier }) {
  const pointsRef = useRef(null);

  const { geometry, material } = useMemo(() => {
    const count = qualityTier === 'low' ? 240 : isMobile ? 420 : 720;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);

    let seed = 2077;
    const rand = () => {
      seed = (seed + 0x6d2b79f5) >>> 0;
      let t = seed;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const tmpCol = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const r = 12 + rand() * 38;
      const th = rand() * Math.PI * 2;
      const ph = Math.acos(2 * rand() - 1);
      positions[i * 3 + 0] = r * Math.sin(ph) * Math.cos(th);
      positions[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
      positions[i * 3 + 2] = r * Math.cos(ph) - 4;

      const pick = rand();
      if (pick < 0.32) {
        tmpCol.set('#F7F5F0');
      } else if (pick < 0.68) {
        tmpCol.set('#F5C982');
      } else if (pick < 0.88) {
        tmpCol.set('#9C8F7E');
      } else {
        tmpCol.set('#D9822B');
      }
      colors[i * 3 + 0] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;

      sizes[i] = 0.6 + Math.pow(rand(), 2.8) * 1.7;
      phases[i] = rand() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: 1 },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uPixelRatio;
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aPhase;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float tw = 0.65 + 0.35 * sin(uTime * 1.25 + aPhase);
          gl_PointSize = clamp(aSize * uPixelRatio * (22.0 / max(-mv.z, 1.0)), 1.0, 3.6);
          vColor = aColor;
          vAlpha = tw * 0.82;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec2 c = gl_PointCoord * 2.0 - 1.0;
          float r2 = dot(c, c);
          if (r2 > 1.0) discard;
          float glow = exp(-r2 * 10.5);
          gl_FragColor = vec4(vColor * glow * vAlpha, glow * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
    });

    return { geometry: geo, material: mat };
  }, [isMobile, qualityTier]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material]
  );

  useFrame((state, delta) => {
    if (reducedMotion || isPaused) return;
    material.uniforms.uTime.value = state.clock.elapsedTime;
    material.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 1.5);
    if (pointsRef.current) {
      pointsRef.current.rotation.y += Math.min(delta, 0.05) * 0.008;
    }
  });

  return <points ref={pointsRef} geometry={geometry} material={material} />;
}

/**
 * Single-canvas EffectComposer + UnrealBloomPass + OutputPass pipeline.
 */
function ForgeBloom({ isMobile, qualityTier, isPaused }) {
  const { gl, scene, camera, size } = useThree();
  const composerRef = useRef(null);

  useEffect(() => {
    if (qualityTier === 'low') {
      composerRef.current = null;
      return undefined;
    }

    const dpr = Math.min(
      typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
      isMobile ? 1.25 : 1.5
    );
    const width = Math.max(1, size.width);
    const height = Math.max(1, size.height);

    const hdrTarget = new THREE.WebGLRenderTarget(
      Math.max(1, Math.round(width * dpr)),
      Math.max(1, Math.round(height * dpr)),
      {
        type: THREE.HalfFloatType,
        samples: 0,
      }
    );

    const composer = new EffectComposer(gl, hdrTarget);
    composer.setPixelRatio(dpr);
    composer.setSize(width, height);

    const bloomDivisor = isMobile ? 4 : 2;
    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(
        Math.max(1, Math.floor(width / bloomDivisor)),
        Math.max(1, Math.floor(height / bloomDivisor))
      ),
      0.24,
      0.24,
      1.28
    );
    const outputPass = new OutputPass();

    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);
    composerRef.current = composer;

    return () => {
      composerRef.current = null;
      renderPass.dispose();
      bloomPass.dispose();
      outputPass.dispose();
      hdrTarget.dispose();
      composer.dispose();
    };
  }, [gl, scene, camera, isMobile, qualityTier]);

  useEffect(() => {
    const composer = composerRef.current;
    if (!composer) return;
    const dpr = Math.min(
      typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
      isMobile ? 1.25 : 1.5
    );
    composer.setPixelRatio(dpr);
    composer.setSize(Math.max(1, size.width), Math.max(1, size.height));
  }, [size.width, size.height, isMobile, qualityTier]);

  useFrame(() => {
    if (isPaused) return;
    if (composerRef.current) {
      composerRef.current.render();
    } else {
      gl.render(scene, camera);
    }
  }, 1);

  return null;
}

export default function InfrastructureScene({
  scrollRef,
  activeSystemIndex = 0,
  stanceFocus = 0,
  timelineFocus = { index: 0, accent: '#FFB46B' },
  surgeTrigger = 0,
  qualityTier = 'high',
  isMobile = false,
}) {
  const [webglSupported, setWebglSupported] = useState(
    () => typeof window !== 'undefined' && 'WebGLRenderingContext' in window
  );
  const [canvasReady, setCanvasReady] = useState(false);
  const [isDocumentHidden, setIsDocumentHidden] = useState(
    typeof document !== 'undefined' ? document.hidden : false
  );
  const [isInView, setIsInView] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const wrapperRef = useRef(null);
  const corePosRef = useRef(new THREE.Vector3(2.5, 0, 0));

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    if (!('WebGLRenderingContext' in window)) {
      setWebglSupported(false);
    }

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => setReducedMotion(mq.matches);
    syncMotion();
    mq.addEventListener?.('change', syncMotion);

    const handleVisibility = () => setIsDocumentHidden(document.hidden);
    document.addEventListener('visibilitychange', handleVisibility);

    let observer;
    let resizeObserver;
    let mountRafId;
    const el = wrapperRef.current;

    if (el && typeof ResizeObserver !== 'undefined') {
      // Wait for post-layout ResizeObserver entry before mounting Canvas to prevent forced mount reflow
      resizeObserver = new ResizeObserver((entries) => {
        if (entries[0]?.contentRect?.width > 0) {
          setCanvasReady(true);
          resizeObserver.disconnect();
        }
      });
      resizeObserver.observe(el);
    } else {
      mountRafId = window.requestAnimationFrame(() => setCanvasReady(true));
    }

    if (el && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        ([entry]) => {
          setIsInView(entry.isIntersecting);
        },
        { threshold: 0.01 }
      );
      observer.observe(el);
    }

    return () => {
      mq.removeEventListener?.('change', syncMotion);
      document.removeEventListener('visibilitychange', handleVisibility);
      observer?.disconnect();
      resizeObserver?.disconnect();
      if (mountRafId !== undefined) window.cancelAnimationFrame(mountRafId);
    };
  }, []);

  if (!webglSupported) {
    return <TopologyFallback />;
  }

  const maxDpr = qualityTier === 'low' ? 1 : isMobile ? 1.25 : 1.5;
  const isPaused = isDocumentHidden || !isInView;

  return (
    <WebGLErrorBoundary>
      <div
        ref={wrapperRef}
        className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden bg-[#050506]"
        aria-hidden="true"
      >
        {canvasReady && (
          <Canvas
            dpr={[1, maxDpr]}
            resize={{ scroll: false, debounce: 50 }}
            frameloop={isPaused ? 'never' : 'always'}
            onCreated={({ gl }) => {
              const nativeDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
              gl.setPixelRatio(Math.min(nativeDpr, 1.5));
            }}
            camera={{ position: [0, 0.22, 9.4], fov: 42, near: 0.1, far: 140 }}
            gl={{
              antialias: false,
              powerPreference: 'high-performance',
              alpha: false,
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.04,
            }}
          >
            <color attach="background" args={['#050506']} />
            <fogExp2 attach="fog" args={['#050506', 0.002]} />
            <ambientLight intensity={0.28} color="#2B2620" />

            <Suspense fallback={null}>
              <GalaxyBackdropDome
                scrollRef={scrollRef}
                reducedMotion={reducedMotion}
                isPaused={isPaused}
                isMobile={isMobile}
                qualityTier={qualityTier}
              />
              <ProceduralForgeEnvironment />
              <VolcanicStarDust
                reducedMotion={reducedMotion}
                isPaused={isPaused}
                isMobile={isMobile}
                qualityTier={qualityTier}
              />
              <Suspense fallback={null}>
                <PlanetaryHorizon
                  scrollRef={scrollRef}
                  corePosRef={corePosRef}
                  reducedMotion={reducedMotion}
                  isMobile={isMobile}
                  qualityTier={qualityTier}
                  isPaused={isPaused}
                />
              </Suspense>
              <TopologyRig
                scrollRef={scrollRef}
                corePosRef={corePosRef}
                activeSystemIndex={activeSystemIndex}
                stanceFocus={stanceFocus}
                timelineFocus={timelineFocus}
                surgeTrigger={surgeTrigger}
                reducedMotion={reducedMotion}
                isMobile={isMobile}
                qualityTier={qualityTier}
                isPaused={isPaused}
              />
              <ForgeBloom isMobile={isMobile} qualityTier={qualityTier} isPaused={isPaused} />
            </Suspense>
          </Canvas>
        )}
      </div>
    </WebGLErrorBoundary>
  );
}
