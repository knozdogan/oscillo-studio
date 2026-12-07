/** Open-string MIDI notes, index 0 = string 6 (thickest) … index 5 = string 1. */
export interface Tuning { id: 'standard' | 'dropD' | 'halfDown'; open: number[] }

export const TUNINGS: Tuning[] = [
  { id: 'standard', open: [40, 45, 50, 55, 59, 64] },
  { id: 'dropD', open: [38, 45, 50, 55, 59, 64] },
  { id: 'halfDown', open: [39, 44, 49, 54, 58, 63] }
];

export const STANDARD = TUNINGS[0].open;
/** Display names for strings 6..1 in standard tuning. */
export const STRING_NAMES = ['E', 'A', 'D', 'G', 'B', 'e'];
