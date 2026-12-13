import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { computePauseStats, type PauseStats } from '../lib/speechMetrics';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export interface UseSpeechRecognitionResult {
  transcript: string;
  setTranscript: React.Dispatch<React.SetStateAction<string>>;
  interim: string;
  listening: boolean;
  supported: boolean;
  permissionDenied: boolean;
  errorMessage: string | null;
  lowConfidenceWords: string[];
  pauseStats: PauseStats;
  start: () => void;
  stop: () => void;
  reset: () => void;
}

export function useSpeechRecognition(): UseSpeechRecognitionResult {
  const supported = getSpeechRecognitionCtor() !== null;
  const [transcript, setTranscript] = useState('');
  const [interim, setInterim] = useState('');
  const [listening, setListening] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lowConfidenceWords, setLowConfidenceWords] = useState<string[]>([]);

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const shouldKeepListeningRef = useRef(false);
  const timestampsRef = useRef<number[]>([]);

  const stop = useCallback(() => {
    shouldKeepListeningRef.current = false;
    setListening(false);
    setInterim('');
    if (recRef.current) {
      try {
        recRef.current.stop();
      } catch {
        // ignore stop errors when already stopped
      }
      recRef.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    setTranscript('');
    setInterim('');
    setLowConfidenceWords([]);
    setErrorMessage(null);
    timestampsRef.current = [];
  }, []);

  const start = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setListening(false);
      setErrorMessage('Speech recognition is unavailable in this browser — type directly below while the timer runs.');
      return;
    }

    setPermissionDenied(false);
    setErrorMessage(null);
    shouldKeepListeningRef.current = true;
    timestampsRef.current = [Date.now()];

    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-IN';

    rec.onresult = (event) => {
      let interimChunk = '';
      const finalChunks: string[] = [];
      const lowWords: string[] = [];

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        const alt = res[0];
        if (!alt) continue;
        if (res.isFinal) {
          const text = alt.transcript.trim();
          if (text) {
            finalChunks.push(text);
            timestampsRef.current.push(Date.now());
            if (alt.confidence > 0 && alt.confidence < 0.72) {
              for (const w of text.split(/\s+/)) {
                const clean = w.replace(/[^\w'-]/g, '');
                if (clean.length >= 2) lowWords.push(clean);
              }
            }
          }
        } else {
          interimChunk += alt.transcript;
        }
      }

      if (finalChunks.length > 0) {
        setTranscript((prev) => {
          const base = prev.trim();
          const joined = finalChunks.join(' ');
          return base ? `${base} ${joined}` : joined;
        });
      }
      if (lowWords.length > 0) {
        setLowConfidenceWords((prev) => Array.from(new Set([...prev, ...lowWords])));
      }
      setInterim(interimChunk.trim());
    };

    rec.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setPermissionDenied(true);
        shouldKeepListeningRef.current = false;
        setListening(false);
        setErrorMessage('Microphone access was blocked — you can type your answer below while the timer runs.');
      } else if (event.error === 'network') {
        setErrorMessage('Speech recognition hit a network issue — type directly below while the timer runs.');
      }
    };

    rec.onend = () => {
      if (shouldKeepListeningRef.current) {
        try {
          rec.start();
        } catch {
          shouldKeepListeningRef.current = false;
          setListening(false);
        }
      } else {
        setListening(false);
      }
    };

    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
      setErrorMessage('Could not start speech recognition — type directly below while the timer runs.');
    }
  }, []);

  useEffect(() => {
    return () => {
      shouldKeepListeningRef.current = false;
      if (recRef.current) {
        try {
          recRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const pauseStats = useMemo(() => computePauseStats(timestampsRef.current), [transcript]);

  return useMemo(
    () => ({
      transcript,
      setTranscript,
      interim,
      listening,
      supported,
      permissionDenied,
      errorMessage,
      lowConfidenceWords,
      pauseStats,
      start,
      stop,
      reset,
    }),
    [
      transcript,
      interim,
      listening,
      supported,
      permissionDenied,
      errorMessage,
      lowConfidenceWords,
      pauseStats,
      start,
      stop,
      reset,
    ],
  );
}
