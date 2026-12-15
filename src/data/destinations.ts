export interface Destination {
  id: string;
  index: string;
  name: string;
  descriptor: string;
  /** World position in the hero scene (camera at z=10, fov 45). */
  position: [number, number, number];
  radius: number;
  /** Procedural texture palette, darkest → lightest. */
  palette: [string, string, string, string];
  glow: string;
  banding: number;
  seed: number;
}

/**
 * The six planetary destinations, arranged on the diagonal orbital path
 * from the reference board: measured from the reference hero panel, labels to the right.
 * Descriptors are the board's own one-liners.
 */
export const destinations: Destination[] = [
  {
    id: 'creator-planet',
    index: '01',
    name: 'CREATOR PLANET',
    descriptor: 'My story, my vision.',
    position: [1.92, 2.86, 0],
    radius: 0.45,
    palette: ['#08131f', '#24425e', '#6b4a2c', '#cfa878'],
    glow: '#e8a34c',
    banding: 0.35,
    seed: 11,
  },
  {
    id: 'design-galaxy',
    index: '02',
    name: 'DESIGN GALAXY',
    descriptor: 'Graphic design work.',
    position: [2.45, 1.74, -0.2],
    radius: 0.34,
    palette: ['#160806', '#471c0e', '#8a4526', '#d99a68'],
    glow: '#e07840',
    banding: 0.55,
    seed: 23,
  },
  {
    id: 'photography-world',
    index: '03',
    name: 'PHOTOGRAPHY WORLD',
    descriptor: 'Photos that tell stories.',
    position: [2.78, 0.46, 0],
    radius: 0.41,
    palette: ['#0a121c', '#2c4256', '#6e5a40', '#b8c8d4'],
    glow: '#7fb2d9',
    banding: 0.25,
    seed: 37,
  },
  {
    id: 'motion-moon',
    index: '04',
    name: 'MOTION MOON',
    descriptor: 'Videos & motion work.',
    position: [2.45, -0.83, -0.15],
    radius: 0.34,
    palette: ['#140604', '#3f160c', '#7c3a20', '#d98a5f'],
    glow: '#fb7185',
    banding: 0.45,
    seed: 41,
  },
  {
    id: 'future-lab',
    index: '05',
    name: 'FUTURE LAB',
    descriptor: 'Experiments & concepts.',
    position: [0.99, -2.15, 0],
    radius: 0.3,
    palette: ['#04120c', '#123527', '#2c5c40', '#7fae8c'],
    glow: '#34d399',
    banding: 0.3,
    seed: 53,
  },
  {
    id: 'connection-portal',
    index: '06',
    name: 'CONNECTION PORTAL',
    descriptor: "Let's connect.",
    position: [0.38, -3.31, 0],
    radius: 0.13,
    palette: ['#100b02', '#332206', '#6e4f14', '#c9a855'],
    glow: '#eab308',
    banding: 0.2,
    seed: 67,
  },
];

export const journalEntries = [
  { index: '01', title: 'THE CREATIVE MINDSET', descriptor: 'Curiosity, observation & consistency.' },
  { index: '02', title: 'BEYOND PIXELS', descriptor: 'The meaning behind the design.' },
  { index: '03', title: 'EXPERIMENT. EVOLVE. INSPIRE.', descriptor: 'Learning, AI tools & evolving.' },
];

export const links = [
  { label: 'chetzzk07@gmail.com', href: 'mailto:chetzzk07@gmail.com' },
  { label: 'Instagram — @chetzcreates', href: 'https://instagram.com/chetzcreates' },
  { label: 'Photography — @shot.bystill', href: 'https://instagram.com/shot.bystill' },
  { label: 'Awakened Aura — @awakened._aura', href: 'https://instagram.com/awakened._aura' },
  { label: 'LinkedIn — Chetana Kamble', href: 'https://linkedin.com/in/chetana-kamble/' },
  { label: 'GitHub — chetzzk07-creator', href: 'https://github.com/chetzzk07-creator' },
];
