import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { RoundedBox } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { toWorld, useU } from '../motion/useU';
import { computeUnlocks, useProgress } from '../state/useProgress';
import { useStage } from '../state/useStage';
import { stageMotion, subscribeCanvasOpacity } from './motionState';
import { getReactionVisual } from './reactions';
import { FigurePlane } from './Toy';
import { TOYS } from './toys';

let globalInvalidate: (() => void) | null = null;

export function requestStageRender(): void {
  globalInvalidate?.();
}

function CameraAndInvalidator() {
  const { camera, size, invalidate } = useThree();
  const metrics = useU();

  useEffect(() => {
    globalInvalidate = invalidate;
    return () => {
      if (globalInvalidate === invalidate) globalInvalidate = null;
    };
  }, [invalidate]);

  useEffect(() => {
    const ortho = camera as THREE.OrthographicCamera;
    if (!ortho.isOrthographicCamera) return;
    ortho.zoom = metrics.u;
    const camY = metrics.isPortrait
      ? metrics.frameHeight / 2 - metrics.vh / (2 * metrics.u)
      : 0;
    ortho.position.set(0, camY, 1000);
    ortho.updateProjectionMatrix();
    invalidate();
  }, [camera, metrics.u, metrics.vh, metrics.frameHeight, metrics.isPortrait, size.width, size.height, invalidate]);

  return null;
}

function ReportColumns3D({ lite }: { lite: boolean }) {
  const metrics = useU();
  const groupRefs = useRef<Array<THREE.Group | null>>([]);
  const matRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const liftRefs = useRef<number[]>([0, 0, 0, 0, 0]);

  useFrame((_, delta) => {
    const rc = stageMotion.reportColumns;
    if (!rc.visible) return;
    for (let i = 0; i < 5; i += 1) {
      const grp = groupRefs.current[i];
      const mat = matRefs.current[i];
      if (!grp) continue;
      const score = rc.scores[i] ?? 0;
      const prog = rc.progress[i] ?? 0;
      const targetLift = rc.hoverIndex === i ? 14 : 0;
      liftRefs.current[i] = THREE.MathUtils.lerp(
        liftRefs.current[i],
        targetLift,
        Math.min(1, delta * 14),
      );
      const h = Math.max(8, (score / 100) * rc.maxHeight * prog);
      const centerX = rc.centersX[i] ?? 760 + i * 150;
      const w = toWorld(centerX, rc.baseY - h / 2 - liftRefs.current[i], metrics);
      grp.position.set(w.x, w.y, 8);
      grp.scale.set(rc.width, h, rc.width);
      if (mat && rc.colors[i]) {
        mat.color.set(rc.colors[i]);
      }
    }
  });

  const scene = useStage((s) => s.scene);
  if (scene !== 'report') return null;

  return (
    <group rotation={[0.08, -0.06, 0]}>
      {[0, 1, 2, 3, 4].map((i) => (
        <group
          key={i}
          ref={(el) => {
            groupRefs.current[i] = el;
          }}
        >
          <RoundedBox args={[1, 1, 1]} radius={0.14} smoothness={lite ? 1 : 3}>
            <meshStandardMaterial
              ref={(el) => {
                matRefs.current[i] = el;
              }}
              color="#8CF0B4"
              roughness={0.35}
              metalness={0.05}
            />
          </RoundedBox>
        </group>
      ))}
    </group>
  );
}

function ProgressBars3D({ lite }: { lite: boolean }) {
  const metrics = useU();
  const scene = useStage((s) => s.scene);
  const rootRef = useRef<THREE.Group>(null);
  const gridRef = useRef<THREE.GridHelper>(null);
  const barRefs = useRef<Array<THREE.Group | null>>([]);
  const [barCount, setBarCount] = useState(0);

  useEffect(() => {
    if (!gridRef.current) return;
    const mat = gridRef.current.material;
    const mats = Array.isArray(mat) ? mat : [mat];
    for (const m of mats) {
      m.transparent = true;
      m.opacity = 0.18;
    }
  }, [scene, metrics.isPortrait]);

  useFrame((_, delta) => {
    const pb = stageMotion.progressBars;
    if (pb.scores.length !== barCount) {
      setBarCount(pb.scores.length);
    }
    if (!rootRef.current) return;
    rootRef.current.visible = pb.visible && scene === 'progress';
    if (!pb.visible || scene !== 'progress') return;

    const targetAz = (pb.azimuthDeg * Math.PI) / 180;
    rootRef.current.rotation.y = THREE.MathUtils.lerp(
      rootRef.current.rotation.y,
      targetAz,
      Math.min(1, delta * 10),
    );

    const n = pb.scores.length;
    const pitch = pb.width + pb.gap;
    const totalW = Math.max(0, (n - 1) * pitch);
    const centerFrameX = metrics.frameWidth / 2;

    for (let i = 0; i < n; i += 1) {
      const grp = barRefs.current[i];
      if (!grp) continue;
      const score = pb.scores[i] ?? 0;
      const prog = pb.progress[i] ?? 1;
      const h = Math.max(10, (score / 100) * pb.maxHeight * prog);
      const fx = centerFrameX - totalW / 2 + i * pitch;
      const lift = pb.hoverIndex === i ? 10 : 0;
      const w = toWorld(fx, pb.baseY - h / 2 - lift, metrics);
      grp.position.set(w.x, w.y, 12);
      grp.scale.set(pb.width, h, pb.width);
    }
  });

  if (scene !== 'progress') return null;

  const pb = stageMotion.progressBars;
  const floorPos = toWorld(metrics.frameWidth / 2, pb.baseY + 4, metrics);

  return (
    <group ref={rootRef} rotation={[0.14, 0, 0]}>
      {/* Faint floor grid */}
      <gridHelper
        ref={gridRef}
        args={[metrics.isPortrait ? 340 : 1080, 12, '#ffffff', '#ffffff']}
        position={[floorPos.x, floorPos.y, 0]}
        rotation={[0, 0, 0]}
      />

      {pb.scores.map((score, i) => (
        <group
          key={`${i}-${score}`}
          ref={(el) => {
            barRefs.current[i] = el;
          }}
        >
          <RoundedBox args={[1, 1, 1]} radius={0.14} smoothness={lite ? 1 : 3}>
            <meshStandardMaterial
              color={pb.colors[i] ?? '#8CF0B4'}
              roughness={0.34}
              metalness={0.05}
            />
          </RoundedBox>
        </group>
      ))}
    </group>
  );
}

function ShelfToys3D({
  lite,
  reduceMotion,
}: {
  lite: boolean;
  reduceMotion: boolean;
}) {
  const metrics = useU();
  const scene = useStage((s) => s.scene);
  const reports = useProgress((s) => s.reports);
  const slotRefs = useRef<Record<string, THREE.Group | null>>({});

  const unlocks = useMemo(() => computeUnlocks(reports), [reports]);

  useFrame(() => {
    const sh = stageMotion.shelf;
    if (!sh.hopSlotKey) return;
    const grp = slotRefs.current[sh.hopSlotKey];
    if (grp) {
      const basePos = grp.userData.baseWorldY as number | undefined;
      if (typeof basePos === 'number') {
        grp.position.y = basePos + sh.hopOffsetY;
      }
    }
  });

  if (scene !== 'shelf') return null;

  const isPortrait = metrics.isPortrait;
  const toySize = isPortrait ? 80 : 168;
  const colPitch = isPortrait ? 88 : 230;
  const startX = metrics.frameWidth / 2 - 1.5 * colPitch;
  const rowYs = isPortrait ? [278, 426, 574] : [300, 525, 750];

  return (
    <group>
      {TOYS.map((toy, col) => {
        const u = unlocks[toy.roundKey];
        const fx = startX + col * colPitch;

        const items = [
          {
            slotKey: `main-${col}`,
            asset: toy.figure,
            unlocked: u.main,
            gold: false,
            fy: rowYs[0],
          },
          {
            slotKey: `sidekick-${col}`,
            asset: toy.sidekick.figure,
            unlocked: u.sidekick,
            gold: false,
            fy: rowYs[1],
          },
          {
            slotKey: `gold-${col}`,
            asset: toy.figure,
            unlocked: u.gold,
            gold: true,
            fy: rowYs[2],
          },
        ];

        return items.map((item) => {
          const pos = toWorld(fx, item.fy, metrics);
          return (
            <group
              key={item.slotKey}
              ref={(el) => {
                slotRefs.current[item.slotKey] = el;
                if (el) el.userData.baseWorldY = pos.y;
              }}
              position={[pos.x, pos.y, 12]}
              scale={toySize}
            >
              <FigurePlane
                asset={item.asset}
                lite={lite}
                locked={!item.unlocked}
                gold={item.gold}
                pointerTarget={item.unlocked ? stageMotion.pointerWorld : undefined}
                reduceMotion={reduceMotion}
              />
            </group>
          );
        });
      })}
    </group>
  );
}

function StageContent({
  blurRef,
  reduceMotion,
}: {
  blurRef: React.RefObject<SVGFEGaussianBlurElement>;
  reduceMotion: boolean;
}) {
  const metrics = useU();
  const scene = useStage((s) => s.scene);
  const roundIndex = useStage((s) => s.roundIndex);
  const reaction = useStage((s) => s.reaction);
  const lite = useStage((s) => s.lite);
  const setLite = useStage((s) => s.setLite);
  const equippedGold = useProgress((s) => s.equippedGold);

  const mainGroupRef = useRef<THREE.Group>(null);
  const outgoingGroupRef = useRef<THREE.Group>(null);
  const sidekickGroupRef = useRef<THREE.Group>(null);
  const [outgoingRound, setOutgoingRound] = useState(0);
  const [mainRound, setMainRound] = useState(roundIndex);
  const [sidekickRound, setSidekickRound] = useState(roundIndex);

  const { gl, invalidate } = useThree();

  // Auto-detect slow frame times during first 2 seconds of mount
  const perfRef = useRef({ active: false, frames: 0, totalMs: 0 });
  useEffect(() => {
    try {
      if (localStorage.getItem('pp.lite') !== null) return;
    } catch {
      return;
    }
    if (lite || reduceMotion) return;
    perfRef.current = { active: true, frames: 0, totalMs: 0 };
    const timer = window.setTimeout(() => {
      const p = perfRef.current;
      p.active = false;
      if (p.frames > 8 && p.totalMs / p.frames > 25) {
        setLite(true, true);
      }
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [lite, reduceMotion, setLite]);

  useFrame((_, delta) => {
    if (perfRef.current.active) {
      perfRef.current.frames += 1;
      perfRef.current.totalMs += delta * 1000;
    }

    if (stageMotion.main.roundIndex !== mainRound) {
      setMainRound(stageMotion.main.roundIndex);
    }
    if (stageMotion.outgoing.roundIndex !== outgoingRound) {
      setOutgoingRound(stageMotion.outgoing.roundIndex);
    }
    if (stageMotion.sidekick.roundIndex !== sidekickRound) {
      setSidekickRound(stageMotion.sidekick.roundIndex);
    }

    const vis = getReactionVisual(reaction);
    const showCharacterScene = scene === 'hero' || scene === 'room' || scene === 'report';

    if (mainGroupRef.current) {
      const m = stageMotion.main;
      mainGroupRef.current.visible = m.visible && showCharacterScene;
      const w = toWorld(
        m.fx + m.offsetX,
        m.fy + m.offsetY + stageMotion.hopOffsetY - (scene === 'room' ? vis.liftY : 0),
        metrics,
      );
      mainGroupRef.current.position.set(w.x, w.y, 10);
      mainGroupRef.current.rotation.z = m.rotZ;
      const s = THREE.MathUtils.clamp(m.squash + stageMotion.hopSquash, -0.12, 0.12);
      mainGroupRef.current.scale.set(
        m.scale * (1 + s),
        m.scale * (1 - s),
        m.scale,
      );
    }

    if (outgoingGroupRef.current) {
      const o = stageMotion.outgoing;
      outgoingGroupRef.current.visible = o.visible && scene === 'hero';
      const w = toWorld(o.fx + o.offsetX, o.fy + o.offsetY, metrics);
      outgoingGroupRef.current.position.set(w.x, w.y, 6);
      outgoingGroupRef.current.rotation.z = o.rotZ;
      outgoingGroupRef.current.scale.setScalar(o.scale);
    }

    if (sidekickGroupRef.current) {
      const sk = stageMotion.sidekick;
      sidekickGroupRef.current.visible = sk.visible && (scene === 'hero' || scene === 'room');
      const w = toWorld(sk.fx + sk.offsetX, sk.fy + sk.offsetY, metrics);
      sidekickGroupRef.current.position.set(w.x, w.y, -260);
      sidekickGroupRef.current.rotation.z = sk.rotZ + stageMotion.sidekickWaveRot;
      sidekickGroupRef.current.scale.setScalar(sk.scale);
    }

    const maxBlur = Math.max(stageMotion.main.blur, stageMotion.outgoing.blur);
    const canvasEl = gl.domElement;
    if (!lite && !reduceMotion && maxBlur >= 0.4 && blurRef.current) {
      const stdY = (maxBlur * metrics.u).toFixed(2);
      blurRef.current.setAttribute('stdDeviation', `0 ${stdY}`);
      if (canvasEl.style.filter !== 'url(#vb0)') {
        canvasEl.style.filter = 'url(#vb0)';
      }
    } else if (canvasEl.style.filter) {
      canvasEl.style.filter = '';
    }

    if (lite && (maxBlur >= 0.4 || Math.abs(stageMotion.hopOffsetY) > 0.1 || Math.abs(stageMotion.hopSquash) > 0.001)) {
      invalidate();
    }
  });

  const currentSpec = TOYS[((mainRound % TOYS.length) + TOYS.length) % TOYS.length];
  const outgoingSpec = TOYS[((outgoingRound % TOYS.length) + TOYS.length) % TOYS.length];
  const sidekickSpec = TOYS[((sidekickRound % TOYS.length) + TOYS.length) % TOYS.length];
  const isGold = Boolean(equippedGold[currentSpec.roundKey]);

  return (
    <>
      <CameraAndInvalidator />

      <ambientLight intensity={0.9} />
      <directionalLight position={[-4, 8, 10]} intensity={0.9} />

      <Suspense fallback={null}>
        <group ref={outgoingGroupRef} visible={false}>
          <FigurePlane
            asset={outgoingSpec.figure}
            lite={lite}
            gold={Boolean(equippedGold[outgoingSpec.roundKey])}
            reduceMotion={reduceMotion}
          />
        </group>

        <group ref={mainGroupRef} visible={false}>
          <FigurePlane
            asset={currentSpec.figure}
            lite={lite}
            gold={isGold}
            reaction={reaction}
            pointerTarget={stageMotion.pointerWorld}
            reduceMotion={reduceMotion}
          />
        </group>

        <group ref={sidekickGroupRef} visible={false}>
          <FigurePlane
            asset={sidekickSpec.sidekick.figure}
            lite={lite}
            pointerTarget={stageMotion.pointerWorld}
            reduceMotion={reduceMotion}
            isSidekick
          />
        </group>

        <ShelfToys3D lite={lite} reduceMotion={reduceMotion} />
      </Suspense>

      <ReportColumns3D lite={lite} />
      <ProgressBars3D lite={lite} />
    </>
  );
}

export function Stage({ reduceMotion }: { reduceMotion: boolean }) {
  const metrics = useU();
  const lite = useStage((s) => s.lite);
  const roundIndex = useStage((s) => s.roundIndex);
  const reaction = useStage((s) => s.reaction);
  const scene = useStage((s) => s.scene);
  const blurRef = useRef<SVGFEGaussianBlurElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);

  const spec = TOYS[((roundIndex % TOYS.length) + TOYS.length) % TOYS.length];
  const vis = getReactionVisual(reaction);

  useEffect(() => {
    const unsub = subscribeCanvasOpacity((op) => {
      if (layerRef.current) {
        layerRef.current.style.opacity = String(op);
      }
    });
    if (layerRef.current) {
      layerRef.current.style.opacity = '1';
    }
    return unsub;
  }, [scene]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const cx = metrics.vw / 2;
      const cy = metrics.vh / 2;
      stageMotion.pointerWorld.x = (e.clientX - cx) / Math.max(0.1, metrics.u);
      stageMotion.pointerWorld.y = (cy - e.clientY) / Math.max(0.1, metrics.u);
      if (lite) requestStageRender();
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [metrics.vw, metrics.vh, metrics.u, lite]);

  return (
    <div
      ref={layerRef}
      className="stage-layer"
      style={{ zIndex: scene === 'shelf' ? 45 : 3 }}
    >
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          <filter id="vb0">
            <feGaussianBlur ref={blurRef} in="SourceGraphic" stdDeviation="0 0" />
          </filter>
        </defs>
      </svg>

      <Canvas
        orthographic
        dpr={lite ? 1 : [1, 1.5]}
        frameloop={lite ? 'demand' : 'always'}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        camera={{ position: [0, 0, 1000], near: 1, far: 3000, zoom: metrics.u }}
        role="img"
        aria-label={`${spec.name} the ${spec.roundLabel} interviewer figure, ${vis.label.toLowerCase()}`}
        style={{ width: '100%', height: '100%', display: 'block', pointerEvents: 'none' }}
      >
        <StageContent blurRef={blurRef} reduceMotion={reduceMotion} />
      </Canvas>
    </div>
  );
}
