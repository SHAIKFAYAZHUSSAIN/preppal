import type { BodyLandmarkSummary } from '../api/types';

export interface LandmarkFrameSample {
  eyeContact: boolean;
  headTiltDeg: number;
  noseY: number;
  shoulderAlignedPct: number;
  smileScore: number;
  headCenterX: number;
  headCenterY: number;
}

export function neutralBodySummary(cameraEnabled = false): BodyLandmarkSummary {
  return {
    eye_contact_pct: cameraEnabled ? 75 : 0,
    head_tilt_avg_deg: 0,
    nodding_count: 0,
    shoulder_alignment_pct: cameraEnabled ? 80 : 0,
    smile_frequency_pct: 0,
    fidget_events: 0,
    expression_stability_pct: cameraEnabled ? 82 : 0,
    camera_enabled: cameraEnabled,
  };
}

export function summarizeBodyLandmarks(
  frames: LandmarkFrameSample[],
  cameraEnabled: boolean,
): BodyLandmarkSummary {
  if (!cameraEnabled || frames.length === 0) {
    return neutralBodySummary(false);
  }

  const n = frames.length;
  const eyeHits = frames.filter((f) => f.eyeContact).length;
  const eye_contact_pct = Math.round((eyeHits / n) * 100);

  const head_tilt_avg_deg = Number(
    (frames.reduce((acc, f) => acc + Math.abs(f.headTiltDeg), 0) / n).toFixed(1),
  );

  const shoulder_alignment_pct = Math.round(
    frames.reduce((acc, f) => acc + f.shoulderAlignedPct, 0) / n,
  );

  const smileHits = frames.filter((f) => f.smileScore >= 0.25).length;
  const smile_frequency_pct = Math.round((smileHits / n) * 100);

  // Count nods (meaningful vertical nose oscillations) and fidget events (abrupt lateral jumps)
  let nodding_count = 0;
  let fidget_events = 0;
  let lastNodDir = 0;
  let nodCooldown = 0;
  let fidgetCooldown = 0;
  let jitterSum = 0;

  for (let i = 1; i < n; i += 1) {
    const prev = frames[i - 1];
    const cur = frames[i];
    const dy = cur.noseY - prev.noseY;
    const dx = cur.headCenterX - prev.headCenterX;
    const moveMag = Math.hypot(dx, cur.headCenterY - prev.headCenterY);
    jitterSum += moveMag;

    if (nodCooldown > 0) nodCooldown -= 1;
    if (fidgetCooldown > 0) fidgetCooldown -= 1;

    if (Math.abs(dy) > 0.012) {
      const dir = dy > 0 ? 1 : -1;
      if (lastNodDir !== 0 && dir !== lastNodDir && nodCooldown === 0) {
        nodding_count += 1;
        nodCooldown = 6;
      }
      lastNodDir = dir;
    }

    if (moveMag > 0.045 && fidgetCooldown === 0) {
      fidget_events += 1;
      fidgetCooldown = 10;
    }
  }

  const avgJitter = n > 1 ? jitterSum / (n - 1) : 0;
  const expression_stability_pct = Math.max(
    25,
    Math.min(98, Math.round(96 - avgJitter * 900)),
  );

  return {
    eye_contact_pct,
    head_tilt_avg_deg,
    nodding_count,
    shoulder_alignment_pct,
    smile_frequency_pct,
    fidget_events,
    expression_stability_pct,
    camera_enabled: true,
  };
}
