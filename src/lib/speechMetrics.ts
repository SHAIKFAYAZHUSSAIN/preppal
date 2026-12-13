export const FILLER_WORDS = [
  'you know',
  'sort of',
  'kind of',
  'basically',
  'actually',
  'um',
  'uh',
  'like',
] as const;

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function computeWpm(text: string, durationSeconds: number): number {
  const words = countWords(text);
  if (words === 0) return 0;
  const mins = Math.max(durationSeconds / 60, 1 / 60);
  return Math.round(words / mins);
}

export function countFillers(text: string): {
  total: number;
  breakdown: Record<string, number>;
} {
  const lower = ` ${text.toLowerCase()} `;
  const breakdown: Record<string, number> = {};
  let total = 0;

  for (const term of FILLER_WORDS) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
    const matches = lower.match(regex);
    if (matches && matches.length > 0) {
      breakdown[term] = matches.length;
      total += matches.length;
    }
  }
  return { total, breakdown };
}

export interface PauseStats {
  pause_count: number;
  longest_pause_sec: number;
}

export function computePauseStats(speechTimestampsMs: number[], silenceThresholdMs = 1300): PauseStats {
  if (speechTimestampsMs.length < 2) {
    return { pause_count: 0, longest_pause_sec: 0 };
  }
  let pauseCount = 0;
  let longestMs = 0;
  for (let i = 1; i < speechTimestampsMs.length; i += 1) {
    const gap = speechTimestampsMs[i] - speechTimestampsMs[i - 1];
    if (gap >= silenceThresholdMs) {
      pauseCount += 1;
      if (gap > longestMs) longestMs = gap;
    }
  }
  return {
    pause_count: pauseCount,
    longest_pause_sec: Number((longestMs / 1000).toFixed(1)),
  };
}

function stdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / values.length;
  return Math.sqrt(variance);
}

/**
 * Samples Web Audio AnalyserNode time-domain & frequency data over active frames
 * and normalizes volume_variation and pitch_variation to [0, 1].
 */
export function computeAudioVariationFromSamples(
  rmsSamples: number[],
  centroidSamples: number[],
): { volume_variation: number; pitch_variation: number } {
  const activeRms = rmsSamples.filter((v) => v > 0.012);
  const activeCentroids = centroidSamples.filter((_, idx) => (rmsSamples[idx] ?? 0) > 0.012);

  if (activeRms.length < 4) {
    return { volume_variation: 0.35, pitch_variation: 0.35 };
  }

  const rmsMean = Math.max(0.02, activeRms.reduce((a, b) => a + b, 0) / activeRms.length);
  const rmsCv = stdDev(activeRms) / rmsMean;
  const volume_variation = Number(Math.min(1, Math.max(0, rmsCv * 1.4)).toFixed(2));

  const centMean = Math.max(
    1,
    activeCentroids.reduce((a, b) => a + b, 0) / Math.max(1, activeCentroids.length),
  );
  const centCv = stdDev(activeCentroids) / centMean;
  const pitch_variation = Number(Math.min(1, Math.max(0, centCv * 1.6)).toFixed(2));

  return { volume_variation, pitch_variation };
}

export function sampleAnalyserFrame(analyser: AnalyserNode): { rms: number; centroid: number } {
  const timeBuf = new Uint8Array(analyser.fftSize);
  analyser.getByteTimeDomainData(timeBuf);
  let sumSq = 0;
  for (let i = 0; i < timeBuf.length; i += 1) {
    const norm = (timeBuf[i] - 128) / 128;
    sumSq += norm * norm;
  }
  const rms = Math.sqrt(sumSq / timeBuf.length);

  const freqBuf = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(freqBuf);
  let weighted = 0;
  let totalEnergy = 0;
  for (let i = 1; i < freqBuf.length; i += 1) {
    const e = freqBuf[i];
    weighted += i * e;
    totalEnergy += e;
  }
  const centroid = totalEnergy > 0 ? weighted / totalEnergy : 0;
  return { rms, centroid };
}
