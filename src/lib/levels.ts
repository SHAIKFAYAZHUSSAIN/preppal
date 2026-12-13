import type { ScoreLevel } from '../api/types';

export function levelColor(level: ScoreLevel): string {
  switch (level) {
    case 'Excellent':
      return '#8CF0B4';
    case 'Good':
      return '#C9F27A';
    case 'Developing':
      return '#FFD66B';
    case 'Needs work':
    default:
      return '#FF8F8F';
  }
}

export function categoryLabel(cat: string): string {
  switch (cat) {
    case 'strength':
      return 'Strength';
    case 'delivery':
      return 'Delivery';
    case 'language':
      return 'English';
    case 'content':
      return 'Content';
    case 'body':
      return 'Presence';
    default:
      return cat;
  }
}

export function categoryColor(cat: string): string {
  switch (cat) {
    case 'strength':
      return '#8CF0B4';
    case 'delivery':
      return '#FFD66B';
    case 'language':
      return '#9ED8EE';
    case 'content':
      return '#C9F27A';
    case 'body':
      return '#F7A8C4';
    default:
      return '#FFFFFF';
  }
}
