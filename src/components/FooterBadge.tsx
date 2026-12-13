import { useEffect, useState } from 'react';
import { API_MODE, api } from '../api/client';
import type { HealthResponse } from '../api/types';

export function FooterBadge({ hidden = false }: { hidden?: boolean }) {
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    void api.health().then(setHealth).catch(() => {});
  }, []);

  if (hidden || !health) return null;

  return (
    <div
      className="pointer-events-none fixed left-1/2 z-20 -translate-x-1/2 whitespace-nowrap text-[11px] font-normal leading-none text-white/60"
      style={{
        bottom: 'max(4px, calc(6 * var(--u)))',
      }}
    >
      {API_MODE === 'mock' ? 'Demo data · ' : ''}
      {health.llm_mode}
    </div>
  );
}
