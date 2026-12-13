import { live } from './live';
import { mock } from './mock';

export const API_MODE: 'mock' | 'live' =
  import.meta.env.VITE_API_MODE === 'live' ? 'live' : 'mock';

export const api = API_MODE === 'live' ? live : mock;

export type * from './types';
