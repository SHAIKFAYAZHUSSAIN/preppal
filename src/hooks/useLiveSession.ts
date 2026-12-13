import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/client';
import type { LiveClientFrame, LiveConnection, LiveServerMessage } from '../api/types';
import { computeWpm, countFillers, countWords } from '../lib/speechMetrics';

export interface UseLiveSessionResult {
  wordCount: number;
  liveWpm: number;
  fillerCount: number;
  liveNudge: string;
  livePaused: boolean;
  connect: (sessionId: string) => void;
  sendFrame: (frame: LiveClientFrame) => void;
  disconnect: () => void;
  resetMetrics: () => void;
}

export function useLiveSession(simulateFailure = false): UseLiveSessionResult {
  const connRef = useRef<LiveConnection | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const retryCountRef = useRef(0);
  const activeRef = useRef(false);
  const simulateRef = useRef(simulateFailure);
  simulateRef.current = simulateFailure;

  const [wordCount, setWordCount] = useState(0);
  const [liveWpm, setLiveWpm] = useState(0);
  const [fillerCount, setFillerCount] = useState(0);
  const [liveNudge, setLiveNudge] = useState('');
  const [livePaused, setLivePaused] = useState(false);

  const clearRetry = () => {
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  };

  const handleMessage = useCallback((msg: LiveServerMessage) => {
    setWordCount(msg.word_count);
    setLiveWpm(msg.live_wpm);
    setFillerCount(msg.filler_count);
    setLiveNudge(msg.live_nudge);
    setLivePaused(false);
    retryCountRef.current = 0;
  }, []);

  const attemptOpen = useCallback(
    (sessionId: string) => {
      if (!activeRef.current) return;
      clearRetry();
      try {
        if (simulateRef.current) {
          throw new Error('Simulated live stream disconnection');
        }
        connRef.current?.close();
        connRef.current = api.openLive(sessionId, handleMessage);
        setLivePaused(false);
      } catch {
        connRef.current = null;
        setLivePaused(true);
        setLiveNudge('Live tips paused');
        if (retryCountRef.current < 5 && activeRef.current) {
          retryCountRef.current += 1;
          retryTimerRef.current = window.setTimeout(() => {
            attemptOpen(sessionId);
          }, 3000);
        }
      }
    },
    [handleMessage],
  );

  const connect = useCallback(
    (sessionId: string) => {
      sessionIdRef.current = sessionId;
      activeRef.current = true;
      retryCountRef.current = 0;
      attemptOpen(sessionId);
    },
    [attemptOpen],
  );

  const disconnect = useCallback(() => {
    activeRef.current = false;
    clearRetry();
    connRef.current?.close();
    connRef.current = null;
  }, []);

  const resetMetrics = useCallback(() => {
    setWordCount(0);
    setLiveWpm(0);
    setFillerCount(0);
    setLiveNudge('');
  }, []);

  const sendFrame = useCallback(
    (frame: LiveClientFrame) => {
      if (simulateRef.current || !connRef.current) {
        // Local fallback calculation when stream is paused/disconnected
        const wc = countWords(frame.transcript);
        const wpm = computeWpm(frame.transcript, frame.elapsed_seconds);
        const fillers = countFillers(frame.transcript).total;
        setWordCount(wc);
        setLiveWpm(wpm);
        setFillerCount(fillers);

        if (simulateRef.current && !livePaused && sessionIdRef.current && activeRef.current) {
          connRef.current?.close();
          connRef.current = null;
          setLivePaused(true);
          setLiveNudge('Live tips paused');
          if (retryCountRef.current < 5) {
            retryCountRef.current += 1;
            clearRetry();
            retryTimerRef.current = window.setTimeout(() => {
              if (sessionIdRef.current) attemptOpen(sessionIdRef.current);
            }, 3000);
          }
        }
        return;
      }

      try {
        connRef.current.send(frame);
      } catch {
        connRef.current = null;
        setLivePaused(true);
        setLiveNudge('Live tips paused');
        if (retryCountRef.current < 5 && sessionIdRef.current && activeRef.current) {
          retryCountRef.current += 1;
          clearRetry();
          const sid = sessionIdRef.current;
          retryTimerRef.current = window.setTimeout(() => attemptOpen(sid), 3000);
        }
      }
    },
    [attemptOpen, livePaused],
  );

  // Trigger recovery automatically when simulateFailure switches back off
  useEffect(() => {
    if (!simulateFailure && livePaused && activeRef.current && sessionIdRef.current) {
      attemptOpen(sessionIdRef.current);
    }
  }, [simulateFailure, livePaused, attemptOpen]);

  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return useMemo(
    () => ({
      wordCount,
      liveWpm,
      fillerCount,
      liveNudge,
      livePaused,
      connect,
      sendFrame,
      disconnect,
      resetMetrics,
    }),
    [
      wordCount,
      liveWpm,
      fillerCount,
      liveNudge,
      livePaused,
      connect,
      sendFrame,
      disconnect,
      resetMetrics,
    ],
  );
}
