import type { Group } from './lib/model';

// The one design used by all five columns. Screens take colours, spacing and
// text styles from here and never define their own.
export const color = {
  bg: '#F1F4F2',
  card: '#FFFFFF',
  sunken: '#E6EBE8',
  line: '#D9E0DC',
  ink: '#14231D',
  muted: '#55655D',
  brand: '#0E5A47',
  brandSoft: '#DCEBE5',
  onBrand: '#FFFFFF',
  today: '#F2B33D',
  danger: '#B3261E',
  dangerSoft: '#FBE9E7',
  warn: '#7A4B00',
  warnSoft: '#FDF0D5',
};

export const groupColor: Record<Group, { fg: string; bg: string }> = {
  Work: { fg: '#2F4FC4', bg: '#E4E9FB' },
  Business: { fg: '#A3195B', bg: '#FBE3EE' },
  Projects: { fg: '#7A3EA8', bg: '#F0E6F8' },
  Fitness: { fg: '#B8431C', bg: '#FBE8E0' },
  Learning: { fg: '#0B6B7C', bg: '#DDF0F3' },
  Personal: { fg: '#5B5F2A', bg: '#EDEFD9' },
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 8, md: 12, pill: 999 };

export const type = {
  title: { fontSize: 24, fontWeight: '700', color: color.ink, letterSpacing: -0.4 },
  heading: { fontSize: 18, fontWeight: '700', color: color.ink },
  body: { fontSize: 16, color: color.ink },
  strong: { fontSize: 16, fontWeight: '600', color: color.ink },
  label: { fontSize: 14, fontWeight: '600', color: color.muted },
  small: { fontSize: 13, color: color.muted },
} as const;
