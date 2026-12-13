import { useEffect, useMemo, useRef } from 'react';
import { useTexture } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { ToyReaction } from '../state/useStage';
import { getReactionVisual } from './reactions';
import { FIGURE_ASSETS, type FigureAsset } from './toys';

function makeBadgeTexture(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, w = 256, h = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, w, h);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function ReactionEffects({
  reaction,
  reduceMotion,
}: {
  reaction: ToyReaction;
  reduceMotion: boolean;
}) {
  const vis = getReactionVisual(reaction);
  const sparklesRef = useRef<THREE.Group>(null);
  const confettiRef = useRef<THREE.Group>(null);
  const arrowRef = useRef<THREE.Mesh>(null);
  const sweatRef = useRef<THREE.Mesh>(null);
  const effectStartRef = useRef(0);

  const sweatTex = useMemo(
    () =>
      makeBadgeTexture((ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#9ED8EE';
        ctx.strokeStyle = '#3A1830';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(w / 2, 12);
        ctx.bezierCurveTo(w * 0.78, h * 0.45, w * 0.82, h * 0.9, w / 2, h - 10);
        ctx.bezierCurveTo(w * 0.18, h * 0.9, w * 0.22, h * 0.45, w / 2, 12);
        ctx.fill();
        ctx.stroke();
      }, 128, 160),
    [],
  );

  const shhTex = useMemo(
    () =>
      makeBadgeTexture((ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(12, 12, w - 24, h - 24, 44);
        ctx.fill();
        ctx.fillStyle = '#3A1830';
        ctx.font = '700 54px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('shh…', w / 2, h / 2 + 2);
      }, 240, 112),
    [],
  );

  const dotsTex = useMemo(
    () =>
      makeBadgeTexture((ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(12, 12, w - 24, h - 24, 44);
        ctx.fill();
        ctx.fillStyle = '#3A1830';
        for (let i = 0; i < 3; i += 1) {
          ctx.beginPath();
          ctx.arc(w / 2 + (i - 1) * 44, h / 2, 12, 0, Math.PI * 2);
          ctx.fill();
        }
      }, 220, 100),
    [],
  );

  const arrowTex = useMemo(
    () =>
      makeBadgeTexture((ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        ctx.strokeStyle = '#FFD66B';
        ctx.fillStyle = '#FFD66B';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(28, h / 2);
        ctx.lineTo(w - 42, h / 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(w - 22, h / 2);
        ctx.lineTo(w - 72, h / 2 - 36);
        ctx.lineTo(w - 72, h / 2 + 36);
        ctx.closePath();
        ctx.fill();
      }, 200, 120),
    [],
  );

  const sparkleSeeds = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const speed = 0.45 + (i % 3) * 0.18;
        return { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed + 0.25 };
      }),
    [],
  );

  const confettiSeeds = useMemo(
    () =>
      Array.from({ length: 40 }, (_, i) => {
        const a = ((i * 137.5) * Math.PI) / 180;
        const r = 0.25 + ((i * 7) % 10) * 0.08;
        const colors = ['#FFD66B', '#8CF0B4', '#FF8F8F', '#9ED8EE', '#FFFFFF'];
        return {
          vx: Math.cos(a) * r,
          vy: 0.7 + ((i * 5) % 9) * 0.08,
          spin: (i % 2 === 0 ? 1 : -1) * (3 + (i % 4)),
          color: colors[i % colors.length],
        };
      }),
    [],
  );

  useEffect(() => {
    effectStartRef.current = performance.now();
  }, [reaction]);

  useEffect(() => {
    return () => {
      sweatTex.dispose();
      shhTex.dispose();
      dotsTex.dispose();
      arrowTex.dispose();
    };
  }, [sweatTex, shhTex, dotsTex, arrowTex]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const age = (performance.now() - effectStartRef.current) / 1000;

    if (sweatRef.current && vis.showSweat) {
      sweatRef.current.position.y = 0.93 - (reduceMotion ? 0 : (t * 0.14) % 0.08);
    }

    if (arrowRef.current && vis.showCameraArrow) {
      const s = reduceMotion ? 1 : 1 + 0.15 * Math.sin(t * 7);
      arrowRef.current.scale.set(s, s, 1);
    }

    if (sparklesRef.current && vis.showSparkles) {
      const p = reduceMotion ? 0.45 : Math.min(1, age / 0.7);
      sparklesRef.current.children.forEach((child, idx) => {
        const seed = sparkleSeeds[idx];
        if (!seed) return;
        child.position.set(seed.vx * p, 0.75 + seed.vy * p, 0.08);
        const sc = Math.max(0.01, (1 - p) * 0.055);
        child.scale.setScalar(sc);
        child.rotation.z = t * 4 + idx;
      });
    }

    if (confettiRef.current && vis.showConfetti && !reduceMotion) {
      confettiRef.current.children.forEach((child, idx) => {
        const seed = confettiSeeds[idx];
        if (!seed) return;
        const x = seed.vx * age * 1.4;
        const y = 0.85 + seed.vy * age - 0.85 * age * age;
        child.position.set(x, y, 0.1);
        child.rotation.set(age * seed.spin, age * seed.spin * 0.6, age * seed.spin);
      });
    }
  });

  if (reduceMotion) return null;

  return (
    <group>
      {vis.showSweat && (
        <mesh ref={sweatRef} position={[0.25, 0.9, 0.06]}>
          <planeGeometry args={[0.1, 0.13]} />
          <meshBasicMaterial map={sweatTex} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      )}

      {vis.showShhBubble && (
        <mesh position={[0.35, 0.96, 0.06]}>
          <planeGeometry args={[0.3, 0.14]} />
          <meshBasicMaterial map={shhTex} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      )}

      {vis.showThreeDots && (
        <mesh position={[0, 1.09, 0.06]}>
          <planeGeometry args={[0.28, 0.13]} />
          <meshBasicMaterial map={dotsTex} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      )}

      {vis.showCameraArrow && (
        <mesh ref={arrowRef} position={[0.42, 0.82, 0.08]} rotation={[0, 0, 0.45]}>
          <planeGeometry args={[0.24, 0.14]} />
          <meshBasicMaterial map={arrowTex} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      )}

      {vis.showSparkles && (
        <group ref={sparklesRef}>
          {sparkleSeeds.map((_, i) => (
            <mesh key={i}>
              <octahedronGeometry args={[1, 0]} />
              <meshBasicMaterial color="#FFD66B" transparent opacity={0.95} toneMapped={false} />
            </mesh>
          ))}
        </group>
      )}

      {vis.showConfetti && (
        <group ref={confettiRef}>
          {confettiSeeds.map((seed, i) => (
            <mesh key={i}>
              <boxGeometry args={[0.032, 0.052, 0.01]} />
              <meshBasicMaterial color={seed.color} toneMapped={false} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}

export interface FigurePlaneProps {
  asset: FigureAsset;
  lite: boolean;
  locked?: boolean;
  gold?: boolean;
  reaction?: ToyReaction;
  pointerTarget?: { x: number; y: number };
  reduceMotion?: boolean;
  isSidekick?: boolean;
}

export function FigurePlane({
  asset,
  lite,
  locked = false,
  gold = false,
  reaction = 'idle',
  pointerTarget,
  reduceMotion = false,
  isSidekick = false,
}: FigurePlaneProps) {
  const { gl } = useThree();
  const texture = useTexture(asset.path);
  const animRef = useRef<THREE.Group>(null);
  const tiltRef = useRef<THREE.Group>(null);

  useEffect(() => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    texture.needsUpdate = true;
  }, [texture, gl]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const vis = getReactionVisual(reaction);

    // Idle breathing (±1.5% Y scale, anchored at the feet) + speaking/listening/fillers reactions
    if (animRef.current) {
      if (reduceMotion) {
        animRef.current.scale.set(1, 1, 1);
        animRef.current.position.set(0, 0, 0);
        animRef.current.rotation.set(0, 0, isSidekick ? 0 : vis.tiltZ);
      } else if (!isSidekick) {
        const breathY = 1 + 0.015 * Math.sin(t * 1.6);
        const speakY = vis.speakBounce ? 0.02 * Math.sin(t * Math.PI * 16) : 0;
        animRef.current.scale.set(1, breathY + speakY, 1);

        const speakRotZ = vis.speakBounce ? Math.sin(t * 7.5) * ((1.5 * Math.PI) / 180) : 0;
        const slowNodRotX = vis.slowNod ? Math.sin((t * Math.PI * 2) / 4) * 0.06 : 0;
        const swayRotZ = reaction === 'slowdown' ? Math.sin(t * 4) * 0.04 : 0;

        animRef.current.rotation.z = THREE.MathUtils.lerp(
          animRef.current.rotation.z,
          vis.tiltZ + speakRotZ + swayRotZ,
          Math.min(1, delta * 10),
        );
        animRef.current.rotation.x = THREE.MathUtils.lerp(
          animRef.current.rotation.x,
          slowNodRotX,
          Math.min(1, delta * 8),
        );

        // Filler reaction quick x shake (±6u equivalent ~ ±0.012 H, 3x)
        if (vis.fillerShake) {
          animRef.current.position.x = Math.sin(t * 28) * 0.012;
        } else {
          animRef.current.position.x = THREE.MathUtils.lerp(animRef.current.position.x, 0, Math.min(1, delta * 14));
        }
      } else {
        // Sidekick: gentle breathing, or spin on celebrate
        if (vis.sidekickSpin) {
          animRef.current.rotation.y += delta * 9;
        } else {
          animRef.current.rotation.y = THREE.MathUtils.lerp(animRef.current.rotation.y, 0, Math.min(1, delta * 10));
        }
        const breathY = lite ? 1 : 1 + 0.012 * Math.sin(t * 1.6 + 0.7);
        animRef.current.scale.set(1, breathY, 1);
      }
    }

    // Light 3D plane tilt toward pointer: up to 8° around Y and 4° around X, easing at 0.1 per frame
    if (tiltRef.current) {
      if (reduceMotion || locked || !pointerTarget) {
        tiltRef.current.rotation.y += (0 - tiltRef.current.rotation.y) * 0.1;
        tiltRef.current.rotation.x += (0 - tiltRef.current.rotation.x) * 0.1;
      } else {
        const nx = THREE.MathUtils.clamp(pointerTarget.x / 600, -1, 1);
        const ny = THREE.MathUtils.clamp(pointerTarget.y / 450, -1, 1);
        const targetY = nx * ((8 * Math.PI) / 180);
        const targetX = -ny * ((4 * Math.PI) / 180);
        tiltRef.current.rotation.y += (targetY - tiltRef.current.rotation.y) * 0.1;
        tiltRef.current.rotation.x += (targetX - tiltRef.current.rotation.x) * 0.1;
      }
    }
  });

  const h = asset.heightFactor;
  const w = asset.aspect * h;

  const tintColor = locked ? '#1A0C18' : gold ? '#F4C95D' : '#FFFFFF';
  const goldHaloRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (goldHaloRef.current && gold && !locked && !reduceMotion) {
      goldHaloRef.current.rotation.z = state.clock.elapsedTime * 0.45;
    }
  });

  return (
    <group ref={animRef}>
      {gold && !locked && (
        <mesh ref={goldHaloRef} position={[0, h * 0.52, -0.02]}>
          <ringGeometry args={[0.38, 0.44, 6]} />
          <meshBasicMaterial color="#F4C95D" transparent opacity={0.38} toneMapped={false} />
        </mesh>
      )}
      <group ref={tiltRef}>
        {/* Plane anchored so bottom center (feet) sits at local y = 0 */}
        <mesh position={[0, h / 2, 0]}>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial
            map={texture}
            color={tintColor}
            transparent
            opacity={locked ? 0.25 : 1}
            alphaTest={0.01}
            toneMapped={false}
          />
        </mesh>
      </group>

      {!isSidekick && !locked && <ReactionEffects reaction={reaction} reduceMotion={reduceMotion} />}
    </group>
  );
}

// Preload all 6 toy cutouts immediately so round switches never flicker
Object.values(FIGURE_ASSETS).forEach((asset) => {
  useTexture.preload(asset.path);
});
