import type { RoundKey } from '../api/types';

export type ToyId = 'mochi' | 'bolt' | 'cog' | 'echo';
export type FigureKey = 'sprout' | 'lavender' | 'mustard' | 'coral' | 'cream' | 'dino';

export interface FigureAsset {
  key: FigureKey;
  path: string;
  width: number;
  height: number;
  aspect: number;
  heightFactor: number;
}

export const FIGURE_ASSETS: Record<FigureKey, FigureAsset> = {
  coral: {
    key: 'coral',
    path: '/toys/coral.webp',
    width: 668,
    height: 719,
    aspect: 668 / 719,
    heightFactor: 1.0,
  },
  sprout: {
    key: 'sprout',
    path: '/toys/sprout.webp',
    width: 602,
    height: 771,
    aspect: 602 / 771,
    heightFactor: 1.04,
  },
  lavender: {
    key: 'lavender',
    path: '/toys/lavender.webp',
    width: 624,
    height: 697,
    aspect: 624 / 697,
    heightFactor: 0.99,
  },
  cream: {
    key: 'cream',
    path: '/toys/cream.webp',
    width: 534,
    height: 688,
    aspect: 534 / 688,
    heightFactor: 1.0,
  },
  mustard: {
    key: 'mustard',
    path: '/toys/mustard.webp',
    width: 590,
    height: 707,
    aspect: 590 / 707,
    heightFactor: 1.02,
  },
  dino: {
    key: 'dino',
    path: '/toys/dino.webp',
    width: 596,
    height: 814,
    aspect: 596 / 814,
    heightFactor: 1.03,
  },
};

export interface ToySpec {
  id: ToyId;
  roundKey: RoundKey;
  roundLabel: string;
  pageColor: string;
  name: string;
  figure: FigureAsset;
  specLine: string;
  sidekick: {
    name: string;
    figure: FigureAsset;
  };
}

export const TOYS: ToySpec[] = [
  {
    id: 'mochi',
    roundKey: 'hr_round',
    roundLabel: 'HR and behavioural',
    pageColor: '#8C78C9',
    name: 'Mochi',
    figure: FIGURE_ASSETS.coral,
    specLine: 'Collectible vinyl + Warm wave + Behavioural',
    sidekick: {
      name: 'Sprout',
      figure: FIGURE_ASSETS.sprout,
    },
  },
  {
    id: 'bolt',
    roundKey: 'software',
    roundLabel: 'Software',
    pageColor: '#3FA8A0',
    name: 'Bolt',
    figure: FIGURE_ASSETS.lavender,
    specLine: 'Collectible vinyl + Sharp eyes + Technical',
    sidekick: {
      name: 'Cuddle',
      figure: FIGURE_ASSETS.cream,
    },
  },
  {
    id: 'cog',
    roundKey: 'core_engineering',
    roundLabel: 'Core engineering',
    pageColor: '#D96B8A',
    name: 'Cog',
    figure: FIGURE_ASSETS.mustard,
    specLine: 'Collectible vinyl + Cozy fuzz + Fundamentals',
    sidekick: {
      name: 'Nori',
      figure: FIGURE_ASSETS.dino,
    },
  },
  {
    id: 'echo',
    roundKey: 'communication_round',
    roundLabel: 'Communication',
    pageColor: '#E39A4B',
    name: 'Echo',
    figure: FIGURE_ASSETS.cream,
    specLine: 'Collectible vinyl + Cloud plush + Spoken English',
    sidekick: {
      name: 'Bolt',
      figure: FIGURE_ASSETS.lavender,
    },
  },
];

export function getToyByRoundKey(roundKey: RoundKey): { toy: ToySpec; index: number } {
  const idx = TOYS.findIndex((t) => t.roundKey === roundKey);
  return { toy: TOYS[idx >= 0 ? idx : 0], index: idx >= 0 ? idx : 0 };
}
