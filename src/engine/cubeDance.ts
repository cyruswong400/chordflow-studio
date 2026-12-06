import { Note } from 'tonal';

export type CubeNodeQuality = 'major' | 'minor' | 'augmented';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface CubeDanceNode {
  id: string;
  /** Display label matching Douthett & Steinbach (uppercase Major, lowercase minor, aug) */
  label: string;
  /** Tonal-compatible symbol */
  symbol: string;
  quality: CubeNodeQuality;
  /** Unordered pitch-class set (3 pitch classes in 0..11) */
  pcs: [number, number, number];
  /** Pitch-class sum modulo 12 (0..11; 0 displayed as 0 / 12 at Ab aug) */
  pcSum: number;
  /** Quadrant index 0=NE, 1=SE, 2=SW, 3=NW, or -1 for the 4 augmented poles */
  quadrant: number;
  /** 3D position in world coordinates */
  pos: Vec3;
  /** Prefer flat spelling when formatting note names */
  preferFlats: boolean;
}

export interface CubeDanceEdge {
  id: string;
  from: string;
  to: string;
  /** True for inner hexatonic cube edges (drawn bolder), false for spoke edges to augmented poles */
  isCubeEdge: boolean;
  /** Direction from `from` -> `to`: 'cw' = -1 semitone (sum decreases), 'ccw' = +1 semitone (sum increases) */
  directionFromTo: 'cw' | 'ccw';
}

export interface CubeDanceSumLabel {
  value: number;
  pos: Vec3;
}

export interface CubeVoiceStep {
  fromMidi: number;
  toMidi: number;
  fromName: string;
  toName: string;
  delta: number;
}

export interface CubeTransitionResult {
  node: CubeDanceNode;
  midi: [number, number, number];
  noteNames: [string, string, string];
  commonMidi: number[];
  movedVoices: CubeVoiceStep[];
  allVoices: CubeVoiceStep[];
  totalSemitones: number;
  direction: 'ccw' | 'cw' | 'jump' | 'init';
  isAdjacent: boolean;
}

// 3D layout constants carefully tuned to match the classic Douthett & Steinbach (1998) figure
// with an outward radial 3D tilt (theta = 0.35 rad) so all 4 cubes show true 3D depth with
// zero node overlap in both classic front view (0, 0) and rotated 3D orbit views.
const POLE_R = 2.15; // Distance of the 4 augmented poles from center
const CUBE_C = 1.05; // Quadrant cube center offset (x, y)
const H = 0.36;      // Half side-length of each 3D cube
const RADIAL_TILT = 0.35;

function cubeVertex(
  sx: 1 | -1,
  sy: 1 | -1,
  vx: 1 | -1,
  vy: 1 | -1,
  vz: 1 | -1
): Vec3 {
  const lx = vx * H;
  const ly = vy * H;
  const lz = vz * H;
  const ux = sx / Math.SQRT2;
  const uy = sy / Math.SQRT2;
  const r = lx * ux + ly * uy;
  const t = -lx * uy + ly * ux;
  const r2 = r * Math.cos(RADIAL_TILT) + lz * Math.sin(RADIAL_TILT);
  const z2 = -r * Math.sin(RADIAL_TILT) + lz * Math.cos(RADIAL_TILT);
  return {
    x: sx * CUBE_C + r2 * ux - t * uy,
    y: sy * CUBE_C + r2 * uy + t * ux,
    z: z2,
  };
}

export const CUBE_DANCE_NODES: CubeDanceNode[] = [
  // 4 Augmented Poles (compass vertices, sums 0, 9, 6, 3)
  {
    id: 'Abaug',
    label: 'A♭ aug',
    symbol: 'Abaug',
    quality: 'augmented',
    pcs: [0, 4, 8],
    pcSum: 0,
    quadrant: -1,
    pos: { x: 0, y: -POLE_R, z: 0 },
    preferFlats: true,
  },
  {
    id: 'Baug',
    label: 'B aug',
    symbol: 'Baug',
    quality: 'augmented',
    pcs: [3, 7, 11],
    pcSum: 9,
    quadrant: -1,
    pos: { x: POLE_R, y: 0, z: 0 },
    preferFlats: false,
  },
  {
    id: 'Daug',
    label: 'D aug',
    symbol: 'Daug',
    quality: 'augmented',
    pcs: [2, 6, 10],
    pcSum: 6,
    quadrant: -1,
    pos: { x: 0, y: POLE_R, z: 0 },
    preferFlats: false,
  },
  {
    id: 'Faug',
    label: 'F aug',
    symbol: 'Faug',
    quality: 'augmented',
    pcs: [1, 5, 9],
    pcSum: 3,
    quadrant: -1,
    pos: { x: -POLE_R, y: 0, z: 0 },
    preferFlats: true,
  },

  // NE Hexatonic Cube (between Ab aug [0] and B aug [9]): sums 11 (Major) & 10 (Minor)
  {
    id: 'C',
    label: 'C',
    symbol: 'C',
    quality: 'major',
    pcs: [0, 4, 7],
    pcSum: 11,
    quadrant: 0,
    pos: cubeVertex(1, -1, 1, -1, -1),
    preferFlats: false,
  },
  {
    id: 'Ab',
    label: 'A♭',
    symbol: 'Ab',
    quality: 'major',
    pcs: [8, 0, 3],
    pcSum: 11,
    quadrant: 0,
    pos: cubeVertex(1, -1, -1, -1, 1),
    preferFlats: true,
  },
  {
    id: 'E',
    label: 'E',
    symbol: 'E',
    quality: 'major',
    pcs: [4, 8, 11],
    pcSum: 11,
    quadrant: 0,
    pos: cubeVertex(1, -1, -1, 1, -1),
    preferFlats: false,
  },
  {
    id: 'c',
    label: 'c',
    symbol: 'Cm',
    quality: 'minor',
    pcs: [0, 3, 7],
    pcSum: 10,
    quadrant: 0,
    pos: cubeVertex(1, -1, 1, -1, 1),
    preferFlats: true,
  },
  {
    id: 'e',
    label: 'e',
    symbol: 'Em',
    quality: 'minor',
    pcs: [4, 7, 11],
    pcSum: 10,
    quadrant: 0,
    pos: cubeVertex(1, -1, 1, 1, -1),
    preferFlats: false,
  },
  {
    id: 'ab',
    label: 'a♭',
    symbol: 'Abm',
    quality: 'minor',
    pcs: [8, 11, 3],
    pcSum: 10,
    quadrant: 0,
    pos: cubeVertex(1, -1, -1, 1, 1),
    preferFlats: true,
  },

  // SE Hexatonic Cube (between B aug [9] and D aug [6]): sums 8 (Major) & 7 (Minor)
  {
    id: 'B',
    label: 'B',
    symbol: 'B',
    quality: 'major',
    pcs: [11, 3, 6],
    pcSum: 8,
    quadrant: 1,
    pos: cubeVertex(1, 1, -1, -1, -1),
    preferFlats: false,
  },
  {
    id: 'Eb',
    label: 'E♭',
    symbol: 'Eb',
    quality: 'major',
    pcs: [3, 7, 10],
    pcSum: 8,
    quadrant: 1,
    pos: cubeVertex(1, 1, 1, -1, 1),
    preferFlats: true,
  },
  {
    id: 'G',
    label: 'G',
    symbol: 'G',
    quality: 'major',
    pcs: [7, 11, 2],
    pcSum: 8,
    quadrant: 1,
    pos: cubeVertex(1, 1, 1, 1, -1),
    preferFlats: false,
  },
  {
    id: 'eb',
    label: 'e♭',
    symbol: 'Ebm',
    quality: 'minor',
    pcs: [3, 6, 10],
    pcSum: 7,
    quadrant: 1,
    pos: cubeVertex(1, 1, -1, -1, 1),
    preferFlats: true,
  },
  {
    id: 'g',
    label: 'g',
    symbol: 'Gm',
    quality: 'minor',
    pcs: [7, 10, 2],
    pcSum: 7,
    quadrant: 1,
    pos: cubeVertex(1, 1, 1, 1, 1),
    preferFlats: true,
  },
  {
    id: 'b',
    label: 'b',
    symbol: 'Bm',
    quality: 'minor',
    pcs: [11, 2, 6],
    pcSum: 7,
    quadrant: 1,
    pos: cubeVertex(1, 1, -1, 1, -1),
    preferFlats: false,
  },

  // SW Hexatonic Cube (between D aug [6] and F aug [3]): sums 5 (Major) & 4 (Minor)
  {
    id: 'D',
    label: 'D',
    symbol: 'D',
    quality: 'major',
    pcs: [2, 6, 9],
    pcSum: 5,
    quadrant: 2,
    pos: cubeVertex(-1, 1, 1, -1, 1),
    preferFlats: false,
  },
  {
    id: 'Fs',
    label: 'F♯',
    symbol: 'F#',
    quality: 'major',
    pcs: [6, 10, 1],
    pcSum: 5,
    quadrant: 2,
    pos: cubeVertex(-1, 1, 1, 1, -1),
    preferFlats: false,
  },
  {
    id: 'Bb',
    label: 'B♭',
    symbol: 'Bb',
    quality: 'major',
    pcs: [10, 2, 5],
    pcSum: 5,
    quadrant: 2,
    pos: cubeVertex(-1, 1, -1, 1, 1),
    preferFlats: true,
  },
  {
    id: 'fs',
    label: 'f♯',
    symbol: 'F#m',
    quality: 'minor',
    pcs: [6, 9, 1],
    pcSum: 4,
    quadrant: 2,
    pos: cubeVertex(-1, 1, 1, -1, -1),
    preferFlats: false,
  },
  {
    id: 'd',
    label: 'd',
    symbol: 'Dm',
    quality: 'minor',
    pcs: [2, 5, 9],
    pcSum: 4,
    quadrant: 2,
    pos: cubeVertex(-1, 1, -1, -1, 1),
    preferFlats: true,
  },
  {
    id: 'bb',
    label: 'b♭',
    symbol: 'Bbm',
    quality: 'minor',
    pcs: [10, 1, 5],
    pcSum: 4,
    quadrant: 2,
    pos: cubeVertex(-1, 1, -1, 1, -1),
    preferFlats: true,
  },

  // NW Hexatonic Cube (between F aug [3] and Ab aug [0]): sums 2 (Major) & 1 (Minor)
  {
    id: 'F',
    label: 'F',
    symbol: 'F',
    quality: 'major',
    pcs: [5, 9, 0],
    pcSum: 2,
    quadrant: 3,
    pos: cubeVertex(-1, -1, -1, -1, 1),
    preferFlats: true,
  },
  {
    id: 'Db',
    label: 'D♭',
    symbol: 'Db',
    quality: 'major',
    pcs: [1, 5, 8],
    pcSum: 2,
    quadrant: 3,
    pos: cubeVertex(-1, -1, -1, 1, -1),
    preferFlats: true,
  },
  {
    id: 'A',
    label: 'A',
    symbol: 'A',
    quality: 'major',
    pcs: [9, 1, 4],
    pcSum: 2,
    quadrant: 3,
    pos: cubeVertex(-1, -1, 1, 1, 1),
    preferFlats: false,
  },
  {
    id: 'f',
    label: 'f',
    symbol: 'Fm',
    quality: 'minor',
    pcs: [5, 8, 0],
    pcSum: 1,
    quadrant: 3,
    pos: cubeVertex(-1, -1, -1, -1, -1),
    preferFlats: true,
  },
  {
    id: 'a',
    label: 'a',
    symbol: 'Am',
    quality: 'minor',
    pcs: [9, 0, 4],
    pcSum: 1,
    quadrant: 3,
    pos: cubeVertex(-1, -1, 1, -1, 1),
    preferFlats: false,
  },
  {
    id: 'db',
    label: 'd♭',
    symbol: 'Dbm',
    quality: 'minor',
    pcs: [1, 4, 8],
    pcSum: 1,
    quadrant: 3,
    pos: cubeVertex(-1, -1, 1, 1, -1),
    preferFlats: true,
  },
];

/** Outer boxed pitch-class sum badges positioned around the 4 quadrants as in Douthett & Steinbach */
export const CUBE_DANCE_SUM_LABELS: CubeDanceSumLabel[] = [
  { value: 11, pos: { x: 1.72, y: -2.06, z: 0 } },
  { value: 10, pos: { x: 2.26, y: -1.42, z: 0 } },
  { value: 8, pos: { x: 2.26, y: 1.42, z: 0 } },
  { value: 7, pos: { x: 1.72, y: 2.06, z: 0 } },
  { value: 5, pos: { x: -1.72, y: 2.06, z: 0 } },
  { value: 4, pos: { x: -2.26, y: 1.42, z: 0 } },
  { value: 2, pos: { x: -2.26, y: -1.42, z: 0 } },
  { value: 1, pos: { x: -1.72, y: -2.06, z: 0 } },
];

export const CUBE_DANCE_NODE_MAP: Record<string, CubeDanceNode> =
  Object.fromEntries(CUBE_DANCE_NODES.map((n) => [n.id, n]));

/**
 * Check if two 3-note pitch-class sets differ by strictly ONE voice moving ±1 semitone.
 * Returns 'ccw' (+1 semitone), 'cw' (-1 semitone), or null if not adjacent.
 */
function singleSemitoneRelation(
  a: [number, number, number],
  b: [number, number, number]
): 'ccw' | 'cw' | null {
  const setA = new Set(a);
  const setB = new Set(b);
  const onlyA = a.filter((p) => !setB.has(p));
  const onlyB = b.filter((p) => !setA.has(p));
  if (onlyA.length !== 1 || onlyB.length !== 1) return null;
  const diff = ((onlyB[0] - onlyA[0]) % 12 + 12) % 12;
  if (diff === 1) return 'ccw'; // +1 semitone (counter-clockwise)
  if (diff === 11) return 'cw'; // -1 semitone (clockwise)
  return null;
}

/** Auto-derive all 48 exact single-semitone edges mathematically from the 28 pitch-class sets */
export const CUBE_DANCE_EDGES: CubeDanceEdge[] = (() => {
  const edges: CubeDanceEdge[] = [];
  for (let i = 0; i < CUBE_DANCE_NODES.length; i++) {
    for (let j = i + 1; j < CUBE_DANCE_NODES.length; j++) {
      const nA = CUBE_DANCE_NODES[i];
      const nB = CUBE_DANCE_NODES[j];
      const rel = singleSemitoneRelation(nA.pcs, nB.pcs);
      if (rel) {
        const isCubeEdge =
          nA.quality !== 'augmented' && nB.quality !== 'augmented';
        edges.push({
          id: `${nA.id}--${nB.id}`,
          from: nA.id,
          to: nB.id,
          isCubeEdge,
          directionFromTo: rel,
        });
      }
    }
  }
  return edges;
})();

/** Map nodeId -> adjacent neighbors tagged by direction ('ccw' = +1, 'cw' = -1) */
export const CUBE_DANCE_ADJACENCY: Record<
  string,
  Array<{ id: string; direction: 'ccw' | 'cw'; isCubeEdge: boolean }>
> = (() => {
  const map: Record<
    string,
    Array<{ id: string; direction: 'ccw' | 'cw'; isCubeEdge: boolean }>
  > = {};
  for (const n of CUBE_DANCE_NODES) map[n.id] = [];
  for (const e of CUBE_DANCE_EDGES) {
    map[e.from].push({
      id: e.to,
      direction: e.directionFromTo,
      isCubeEdge: e.isCubeEdge,
    });
    map[e.to].push({
      id: e.from,
      direction: e.directionFromTo === 'ccw' ? 'cw' : 'ccw',
      isCubeEdge: e.isCubeEdge,
    });
  }
  return map;
})();

/** Format a MIDI pitch cleanly for a CubeDanceNode */
function formatNodeMidi(midi: number, preferFlats: boolean): string {
  return preferFlats ? Note.fromMidi(midi) : Note.fromMidiSharps(midi);
}

/** Build comfortable centered initial voicing for any CubeDanceNode around C4 (MIDI 60) */
export function buildInitialCubeVoicing(
  node: CubeDanceNode
): [number, number, number] {
  const [p0, p1, p2] = node.pcs;
  // Stack starting from octave 4 around C4 (60)
  const m0 = 60 + p0;
  let m1 = Math.floor(m0 / 12) * 12 + p1;
  while (m1 <= m0) m1 += 12;
  let m2 = Math.floor(m1 / 12) * 12 + p2;
  while (m2 <= m1) m2 += 12;
  const triad = [m0, m1, m2];
  // Re-center so average is comfortably near MIDI 63 (Eb4) inside C3–C5
  const mean = (triad[0] + triad[1] + triad[2]) / 3;
  if (mean > 68) {
    return [triad[0] - 12, triad[1] - 12, triad[2] - 12];
  }
  return [triad[0], triad[1], triad[2]];
}

/**
 * Core Highlight — Smart Parsimonious Voice Leading on Cube Dance:
 *
 * - If `target` is adjacent to `prevNode` (connected by an edge in Cube Dance),
 *   keep the 2 common MIDI pitches 100% FIXED and move ONLY the single voice
 *   that differs by ±1 semitone!
 * - If `target` is non-adjacent (user jumped across the 3D graph),
 *   find the optimal Tymoczko L1/L2 close-position voicing closest to `prevMidi`.
 */
export function computeCubeTransition(
  prevMidi: [number, number, number] | null,
  prevNode: CubeDanceNode | null,
  target: CubeDanceNode
): CubeTransitionResult {
  if (!prevMidi || !prevNode) {
    const initial = buildInitialCubeVoicing(target);
    const sorted = [...initial].sort((a, b) => a - b) as [number, number, number];
    const names = sorted.map((m) =>
      formatNodeMidi(m, target.preferFlats)
    ) as [string, string, string];
    return {
      node: target,
      midi: sorted,
      noteNames: names,
      commonMidi: [],
      movedVoices: [],
      allVoices: sorted.map((m, idx) => ({
        fromMidi: m,
        toMidi: m,
        fromName: names[idx],
        toName: names[idx],
        delta: 0,
      })),
      totalSemitones: 0,
      direction: 'init',
      isAdjacent: false,
    };
  }

  // Same node clicked again -> replay current voicing
  if (prevNode.id === target.id) {
    const sorted = [...prevMidi].sort((a, b) => a - b) as [number, number, number];
    const names = sorted.map((m) =>
      formatNodeMidi(m, target.preferFlats)
    ) as [string, string, string];
    return {
      node: target,
      midi: sorted,
      noteNames: names,
      commonMidi: [...sorted],
      movedVoices: [],
      allVoices: sorted.map((m, idx) => ({
        fromMidi: m,
        toMidi: m,
        fromName: names[idx],
        toName: names[idx],
        delta: 0,
      })),
      totalSemitones: 0,
      direction: 'init',
      isAdjacent: false,
    };
  }

  // Check for exact 1-semitone parsimonious adjacency!
  const adjRel = singleSemitoneRelation(prevNode.pcs, target.pcs);
  if (adjRel) {
    const targetPcSet = new Set(target.pcs);
    const delta = adjRel === 'ccw' ? 1 : -1;

    // Move ONLY the single voice whose pitch class is not in `target.pcs`!
    const rawVoices: CubeVoiceStep[] = prevMidi.map((m) => {
      const pc = ((m % 12) + 12) % 12;
      if (targetPcSet.has(pc)) {
        const name = formatNodeMidi(m, target.preferFlats);
        return {
          fromMidi: m,
          toMidi: m,
          fromName: formatNodeMidi(m, prevNode.preferFlats),
          toName: name,
          delta: 0,
        };
      }
      const nextM = m + delta;
      return {
        fromMidi: m,
        toMidi: nextM,
        fromName: formatNodeMidi(m, prevNode.preferFlats),
        toName: formatNodeMidi(nextM, target.preferFlats),
        delta,
      };
    });

    // Gentle register guard if user spirals CW/CCW many full revolutions off C3–C5
    let nextMidi = rawVoices.map((v) => v.toMidi);
    const mean = (nextMidi[0] + nextMidi[1] + nextMidi[2]) / 3;
    let octaveShift = 0;
    if (mean < 52) octaveShift = 12;
    else if (mean > 74) octaveShift = -12;

    if (octaveShift !== 0) {
      nextMidi = nextMidi.map((m) => m + octaveShift);
      for (const v of rawVoices) {
        v.toMidi += octaveShift;
        v.toName = formatNodeMidi(v.toMidi, target.preferFlats);
      }
    }

    const sortedVoices = [...rawVoices].sort((a, b) => a.toMidi - b.toMidi);
    const sortedMidi = sortedVoices.map((v) => v.toMidi) as [
      number,
      number,
      number,
    ];
    const sortedNames = sortedVoices.map((v) => v.toName) as [
      string,
      string,
      string,
    ];
    const commonMidi = sortedVoices
      .filter((v) => v.delta === 0)
      .map((v) => v.toMidi);
    const movedVoices = sortedVoices.filter((v) => v.delta !== 0);

    return {
      node: target,
      midi: sortedMidi,
      noteNames: sortedNames,
      commonMidi,
      movedVoices,
      allVoices: sortedVoices,
      totalSemitones: 1,
      direction: adjRel,
      isAdjacent: true,
    };
  }

  // Non-adjacent jump: evaluate all close-position voicings in [48, 76] via Tymoczko L1/L2 metric
  const prevSorted = [...prevMidi].sort((a, b) => a - b);
  const candidates: [number, number, number][] = [];
  for (let inv = 0; inv < 3; inv++) {
    const rot = [
      target.pcs[inv],
      target.pcs[(inv + 1) % 3],
      target.pcs[(inv + 2) % 3],
    ];
    for (let oct = 2; oct <= 6; oct++) {
      const m0 = oct * 12 + rot[0];
      let m1 = Math.floor(m0 / 12) * 12 + rot[1];
      while (m1 <= m0) m1 += 12;
      let m2 = Math.floor(m1 / 12) * 12 + rot[2];
      while (m2 <= m1) m2 += 12;
      if (m0 >= 48 && m2 <= 76) {
        candidates.push([m0, m1, m2]);
      }
    }
  }

  const prevSet = new Set(prevSorted);
  let best = candidates[0] ?? buildInitialCubeVoicing(target);
  let bestScore = Infinity;

  for (const cand of candidates) {
    const deltas = [
      cand[0] - prevSorted[0],
      cand[1] - prevSorted[1],
      cand[2] - prevSorted[2],
    ];
    const l1 = Math.abs(deltas[0]) + Math.abs(deltas[1]) + Math.abs(deltas[2]);
    const l2 = Math.sqrt(
      deltas[0] * deltas[0] + deltas[1] * deltas[1] + deltas[2] * deltas[2]
    );
    const common = cand.filter((m) => prevSet.has(m)).length;
    const mean = (cand[0] + cand[1] + cand[2]) / 3;
    const score = l1 - common * 0.45 + l2 * 0.25 + Math.abs(mean - 62) * 0.05;
    if (score < bestScore) {
      bestScore = score;
      best = cand;
    }
  }

  const allVoices: CubeVoiceStep[] = prevSorted.map((from, i) => ({
    fromMidi: from,
    toMidi: best[i],
    fromName: formatNodeMidi(from, prevNode.preferFlats),
    toName: formatNodeMidi(best[i], target.preferFlats),
    delta: best[i] - from,
  }));

  const commonMidi = best.filter((m) => prevSet.has(m));
  const movedVoices = allVoices.filter((v) => v.delta !== 0);
  const totalSemitones = allVoices.reduce((s, v) => s + Math.abs(v.delta), 0);

  return {
    node: target,
    midi: best,
    noteNames: best.map((m) => formatNodeMidi(m, target.preferFlats)) as [
      string,
      string,
      string,
    ],
    commonMidi,
    movedVoices,
    allVoices,
    totalSemitones,
    direction: 'jump',
    isAdjacent: false,
  };
}

/** Curated musical tours on Cube Dance for 1-click guided listening */
export const CUBE_DANCE_TOURS = [
  {
    id: 'hex-ne',
    name: '六聲循環 (C↔c↔A♭↔a♭↔E↔e)',
    nodeIds: ['C', 'c', 'Ab', 'ab', 'E', 'e', 'C'],
  },
  {
    id: 'cw-full',
    name: '順時針降半音環遊 (12步)',
    nodeIds: [
      'Abaug',
      'C',
      'c',
      'Baug',
      'Eb',
      'g',
      'Daug',
      'Bb',
      'd',
      'Faug',
      'F',
      'f',
      'Abaug',
    ],
  },
  {
    id: 'ccw-full',
    name: '逆時針升半音環遊 (12步)',
    nodeIds: [
      'Abaug',
      'a',
      'A',
      'Faug',
      'fs',
      'D',
      'Daug',
      'b',
      'G',
      'Baug',
      'e',
      'C',
      'Abaug',
    ],
  },
  {
    id: 'film-chromatic',
    name: '電影奇幻三度進行 (C→A♭→E→C)',
    nodeIds: ['C', 'Abaug', 'Ab', 'ab', 'E', 'e', 'C'],
  },
] as const;
