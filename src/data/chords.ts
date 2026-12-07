/**
 * Chord shapes. Arrays are indexed by string, 0 = string 6 (low E) … 5 = string 1 (high e).
 * fr: fret per string (-1 = don't play, 0 = open). fi: finger (1 index, 2 middle, 3 ring, 4 pinky, 0 none).
 * Verified against Rocksmith+, JustinGuitar, Guitar World and Wikibooks (see the technical spec §1.4).
 */
export interface Chord {
  id: string;
  name: { en: string; tr: string };
  fr: number[];
  fi: number[];
  /** Optional alternative fingering for the same frets (G: 3-2-4). */
  alt?: number[];
  group: 'open' | 'power';
}

export const CHORDS: Chord[] = [
  { id: 'C', name: { en: 'C major', tr: 'Do majör' }, fr: [-1, 3, 2, 0, 1, 0], fi: [0, 3, 2, 0, 1, 0], group: 'open' },
  { id: 'D', name: { en: 'D major', tr: 'Re majör' }, fr: [-1, -1, 0, 2, 3, 2], fi: [0, 0, 0, 1, 3, 2], group: 'open' },
  { id: 'E', name: { en: 'E major', tr: 'Mi majör' }, fr: [0, 2, 2, 1, 0, 0], fi: [0, 2, 3, 1, 0, 0], group: 'open' },
  { id: 'G', name: { en: 'G major', tr: 'Sol majör' }, fr: [3, 2, 0, 0, 0, 3], fi: [2, 1, 0, 0, 0, 3], alt: [3, 2, 0, 0, 0, 4], group: 'open' },
  { id: 'A', name: { en: 'A major', tr: 'La majör' }, fr: [-1, 0, 2, 2, 2, 0], fi: [0, 0, 1, 2, 3, 0], group: 'open' },
  { id: 'Am', name: { en: 'A minor', tr: 'La minör' }, fr: [-1, 0, 2, 2, 1, 0], fi: [0, 0, 2, 3, 1, 0], group: 'open' },
  { id: 'Em', name: { en: 'E minor', tr: 'Mi minör' }, fr: [0, 2, 2, 0, 0, 0], fi: [0, 2, 3, 0, 0, 0], group: 'open' },
  { id: 'Dm', name: { en: 'D minor', tr: 'Re minör' }, fr: [-1, -1, 0, 2, 3, 1], fi: [0, 0, 0, 2, 3, 1], group: 'open' },
  { id: 'E5', name: { en: 'E power chord', tr: 'Mi power akor' }, fr: [0, 2, 2, -1, -1, -1], fi: [0, 1, 2, 0, 0, 0], group: 'power' },
  { id: 'A5', name: { en: 'A power chord', tr: 'La power akor' }, fr: [-1, 0, 2, 2, -1, -1], fi: [0, 0, 1, 2, 0, 0], group: 'power' }
];

export const chordById = (id: string): Chord => {
  const c = CHORDS.find((x) => x.id === id);
  if (!c) throw new Error('Unknown chord ' + id);
  return c;
};

/** One-minute-changes pairs (Justin Sandercoe's method). */
export const PAIRS: [string, string][] = [['A', 'D'], ['E', 'Am'], ['G', 'Em'], ['Am', 'C'], ['C', 'G']];

export const PROGRESSIONS: { chords: string[]; style: 's0' | 's1' | 's2' | 's3' }[] = [
  { chords: ['G', 'C', 'D', 'Em'], style: 's0' },
  { chords: ['C', 'Am', 'Dm', 'G'], style: 's1' },
  { chords: ['E5', 'A5', 'E5', 'A5'], style: 's2' },
  { chords: ['A', 'D', 'E', 'A'], style: 's3' }
];
