import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import type { BodyLandmarkSummary } from '../api/types';
import {
  neutralBodySummary,
  summarizeBodyLandmarks,
  type LandmarkFrameSample,
} from '../lib/bodyLanguage';

export interface UseMediaPipeLandmarksResult {
  eyeContactPct: number;
  headTiltAvgDeg: number;
  noddingCount: number;
  shoulderAlignmentPct: number;
  smileFrequencyPct: number;
  fidgetEvents: number;
  expressionStabilityPct: number;
  cameraEnabled: boolean;
  faceDetected: boolean;
  permissionDenied: boolean;
  videoRef: React.RefObject<HTMLVideoElement>;
  start: () => Promise<boolean>;
  stop: () => void;
  resetSamples: () => void;
  getSummary: () => BodyLandmarkSummary;
}

export function useMediaPipeLandmarks(): UseMediaPipeLandmarksResult {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const loopTimerRef = useRef<number | null>(null);
  const framesRef = useRef<LandmarkFrameSample[]>([]);

  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [summary, setSummary] = useState<BodyLandmarkSummary>(() => neutralBodySummary(false));
  const missCountRef = useRef(0);

  const stop = useCallback(() => {
    if (loopTimerRef.current !== null) {
      window.clearInterval(loopTimerRef.current);
      loopTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setFaceDetected(false);
    setCameraEnabled(false);
  }, []);

  const resetSamples = useCallback(() => {
    framesRef.current = [];
    setSummary(neutralBodySummary(cameraEnabled));
  }, [cameraEnabled]);

  const getSummary = useCallback((): BodyLandmarkSummary => {
    return summarizeBodyLandmarks(framesRef.current, cameraEnabled);
  }, [cameraEnabled]);

  const start = useCallback(async (): Promise<boolean> => {
    setPermissionDenied(false);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setPermissionDenied(true);
      setCameraEnabled(false);
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: 640, height: 480 },
        audio: false,
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }

      if (!landmarkerRef.current) {
        try {
          const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
          landmarkerRef.current = await FaceLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: '/mediapipe/face_landmarker.task',
            },
            outputFaceBlendshapes: true,
            runningMode: 'VIDEO',
            numFaces: 1,
          });
        } catch {
          // If WASM/WebGL fails in constrained environment, keep camera preview active with neutral fallback samples
          landmarkerRef.current = null;
        }
      }

      setCameraEnabled(true);

      if (loopTimerRef.current !== null) {
        window.clearInterval(loopTimerRef.current);
      }

      let lastVideoTime = -1;
      loopTimerRef.current = window.setInterval(() => {
        const video = videoRef.current;
        if (!video || video.readyState < 2) return;

        let sample: LandmarkFrameSample | null = null;
        const lm = landmarkerRef.current;
        if (lm && video.currentTime !== lastVideoTime) {
          lastVideoTime = video.currentTime;
          try {
            const res = lm.detectForVideo(video, performance.now());
            const face = res.faceLandmarks?.[0];
            if (face && face.length > 362) {
              const nose = face[1];
              const leftEyeOuter = face[33];
              const rightEyeOuter = face[263];
              const eyeMidX = (leftEyeOuter.x + rightEyeOuter.x) / 2;
              const eyeMidY = (leftEyeOuter.y + rightEyeOuter.y) / 2;
              const tiltDeg =
                (Math.atan2(rightEyeOuter.y - leftEyeOuter.y, rightEyeOuter.x - leftEyeOuter.x) *
                  180) /
                Math.PI;

              const yawOffset = Math.abs(nose.x - eyeMidX);
              const centered =
                Math.abs(eyeMidX - 0.5) < 0.24 &&
                Math.abs(eyeMidY - 0.45) < 0.24 &&
                yawOffset < 0.055 &&
                Math.abs(tiltDeg) < 16;

              const cats = res.faceBlendshapes?.[0]?.categories ?? [];
              const smileL = cats.find((c) => c.categoryName === 'mouthSmileLeft')?.score ?? 0;
              const smileR = cats.find((c) => c.categoryName === 'mouthSmileRight')?.score ?? 0;

              sample = {
                eyeContact: centered,
                headTiltDeg: tiltDeg,
                noseY: nose.y,
                shoulderAlignedPct: Math.max(40, Math.min(100, Math.round(98 - Math.abs(tiltDeg) * 2.5))),
                smileScore: (smileL + smileR) / 2,
                headCenterX: eyeMidX,
                headCenterY: eyeMidY,
              };
            }
          } catch {
            // ignore transient frame error
          }
        }

        if (sample) {
          missCountRef.current = 0;
          setFaceDetected(true);
          framesRef.current.push(sample);
          if (framesRef.current.length > 600) {
            framesRef.current.shift();
          }
          setSummary(summarizeBodyLandmarks(framesRef.current, true));
        } else {
          missCountRef.current += 1;
          if (missCountRef.current > 10) {
            setFaceDetected(false);
          }
        }
      }, 140);

      return true;
    } catch {
      setPermissionDenied(true);
      setCameraEnabled(false);
      return false;
    }
  }, []);

  useEffect(() => {
    return () => {
      stop();
      if (landmarkerRef.current) {
        try {
          landmarkerRef.current.close();
        } catch {
          // ignore
        }
        landmarkerRef.current = null;
      }
    };
  }, [stop]);

  return useMemo(
    () => ({
      eyeContactPct: summary.eye_contact_pct,
      headTiltAvgDeg: summary.head_tilt_avg_deg,
      noddingCount: summary.nodding_count,
      shoulderAlignmentPct: summary.shoulder_alignment_pct,
      smileFrequencyPct: summary.smile_frequency_pct,
      fidgetEvents: summary.fidget_events,
      expressionStabilityPct: summary.expression_stability_pct,
      cameraEnabled,
      faceDetected,
      permissionDenied,
      videoRef,
      start,
      stop,
      resetSamples,
      getSummary,
    }),
    [
      summary,
      cameraEnabled,
      faceDetected,
      permissionDenied,
      start,
      stop,
      resetSamples,
      getSummary,
    ],
  );
}
