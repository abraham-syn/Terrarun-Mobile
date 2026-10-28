/**
 * The quiet bed under the street: a low filtered chord that breathes, so the
 * map has a room tone instead of dead silence between cues.
 */
export const ambientBed = {
  // A2, E3, A3 — an open fifth with no leading tone, so it never feels finished.
  notes: [110, 164.81, 220],
  filter: 620,
  gain: 0.022,
  swell: 0.007,
  period: 11,
};
