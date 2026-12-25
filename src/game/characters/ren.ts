/** REN: original human ronin. Model, material and equipment details live alongside this moveset. */
import type { CharacterDef, CineScript, Keyframe, MoveDef, PoseDelta } from '../types';
import { strike } from './common';
import { REN_MODEL } from './ren/model';

const stance: PoseDelta = {
  hips: [0, -0.075, 0], hipsR: [0.025, -0.25, 0], spine: [0.025, 0.02, 0],
  chest: [0.025, 0.1, 0], neck: [0, 0.04, 0], head: [0, 0.13, 0],
  handR: [0.28, -0.34, 0.58], handL: [-0.4, -0.38, 0.4],
  elbowR: [-0.8, -0.8, -0.3], elbowL: [0.8, -0.8, -0.3],
  footL: [0.19, 0, 0.25], footR: [-0.23, 0, -0.23],
  kneeL: [0.2, 0, 1], kneeR: [-0.4, 0, 1], footLR: [0, 0.06, 0], footRR: [0, -0.5, 0],
  blade: [-0.48, -0.08, 0.06], grip: [1, 1, 0],
};

const crouch: PoseDelta = {
  hips: [0, -0.42, -0.04], hipsR: [0.12, -0.24, 0], spine: [0.22, 0, 0],
  chest: [0.12, 0.06, 0], head: [-0.27, 0.16, 0],
  handR: [0.32, -0.23, 0.63], handL: [-0.36, -0.3, 0.4],
  footL: [0.3, 0, 0.3], footR: [-0.35, 0, -0.22],
  kneeL: [0.62, 0, 1], kneeR: [-0.8, 0, 1], blade: [-0.42, 0.15, 0.1], grip: [1, 1, 0],
};

const guard: PoseDelta = {
  hips: [0, -0.12, -0.05], chest: [-0.03, 0.02, 0], head: [0.08, 0.2, 0],
  handR: [0.3, 0.06, 0.56], handL: [-0.42, 0.02, 0.4],
  elbowL: [0.8, -0.7, -0.2], elbowR: [-0.8, -0.7, -0.2],
  blade: [-1.16, 0.48, 0.6], grip: [1, 1, 0],
};

const quiet: PoseDelta = {
  hips: [0, -0.025, 0], hipsR: [0, -0.15, 0], spine: [0, 0, 0], chest: [0, 0, 0],
  head: [0.13, 0.12, 0], handR: [0.54, -0.69, 0.25], handL: [0.01, -0.73, 0.17],
  footL: [0.2, 0, 0.06], footR: [-0.2, 0, -0.06], blade: [1.08, 0.65, -0.15], grip: [0, 1, 0],
};

const intro: Keyframe[] = [
  { f: 0, p: { ...quiet, handR: [0.65, -0.6, 0.12], head: [0.26, -0.06, 0], grip: [0, 0, 0] } },
  { f: 26, p: { ...quiet, handR: [0.67, -0.54, 0.16], handL: [0.05, -0.7, 0.1], head: [0.07, 0.05, 0], blade: [0, 1.3, 0], grip: [0, 0, 0] }, e: 'inOut' },
  { f: 39, p: { ...quiet, handR: [-0.22, -0.18, 0.78], handL: [0.05, -0.65, -0.15], blade: [-0.14, -0.9, -0.22], grip: [0, 1, 0] }, e: 'in' },
  { f: 61, p: { ...quiet, handR: [0.22, 0.25, 0.56], blade: [-1.48, 0.12, 0.08], head: [0, 0.15, 0], grip: [0, 1, 0] }, e: 'out' },
  { f: 89, p: { ...quiet, handR: [0.22, 0.25, 0.56], blade: [-1.48, 0.12, 0.08], head: [0, 0.15, 0], grip: [0, 1, 0] } },
  { f: 126, p: {}, e: 'inOut' },
];

const win: Keyframe[] = [
  { f: 0, p: {} },
  { f: 25, p: { ...quiet, blade: [0.75, -0.6, -0.18] }, e: 'out' },
  { f: 49, p: { ...quiet, handR: [0.06, -0.37, 0.6], blade: [0.14, 1.1, 0.05], head: [0.08, -0.2, 0] }, e: 'inOut' },
  { f: 78, p: { ...quiet, handR: [0.6, -0.6, 0.16], blade: [0.24, 1.3, 0], grip: [0, 1, 0] }, e: 'inOut' },
  { f: 93, p: { ...quiet, handR: [0.62, -0.6, 0.14], grip: [0, 0, 0] }, e: 'out' },
  { f: 125, p: { ...quiet, handR: [-0.03, -0.91, 0.04], head: [0.18, 0.16, 0], grip: [0, 0, 0] }, e: 'inOut' },
  { f: 600, p: { ...quiet, handR: [-0.03, -0.91, 0.04], head: [0.17, 0.16, 0], grip: [0, 0, 0] } },
];

const moves: MoveDef[] = [
  strike({
    id: 'jab', name: 'Open Palm', notation: '1', input: { dir: 'n', btn: 'lp' }, level: 'high',
    startup: 10, active: 2, recovery: 15, damage: 7, adv: { block: 1, hit: 7 }, weight: 'light',
    reach: 0.99, height: [1.28, 1.82], limb: 'handL', follow: { lp: 'hilt', rp: 'return' },
    wind: { handL: [-0.12, 0.05, 0.35], grip: [0, 1, 0], handR: [-0.03, -0.45, 0.2], blade: [0.62, -0.6, 0] },
    hit: { handL: [-0.32, 0.04, 1.06], chest: [0.06, -0.26, 0], hips: [0, -0.08, 0.1], head: [0, 0.42, 0], grip: [0, 1, 0], handR: [-0.12, -0.46, 0.22], blade: [0.7, -0.75, 0] },
  }),
  strike({
    id: 'hilt', name: 'Tsuka Check', notation: '1,1', level: 'high',
    startup: 12, active: 2, recovery: 18, damage: 9, adv: { block: -3, hit: 5 }, weight: 'medium',
    reach: 1.03, height: [1.25, 1.8], limb: 'handR', follow: { rp: 'return' },
    wind: { handR: [0.15, -0.06, 0.27], chest: [0.03, -0.2, 0], blade: [0.08, 2.7, 0], grip: [0, 1, 0] },
    hit: { handR: [0.4, -0.08, 0.97], chest: [0.12, 0.35, 0], hips: [0, -0.12, 0.13], blade: [0.12, 2.84, 0], handL: [-0.12, 0.1, 0.4], grip: [0, 1, 0] },
  }),
  strike({
    id: 'return', name: 'Returning Light', notation: '1,2 / 1,1,2', level: 'mid',
    startup: 17, active: 3, recovery: 25, damage: 16, adv: { block: -9, hit: 5 }, weight: 'heavy', chKnockdown: true,
    reach: 1.55, height: [0.7, 1.75], limb: 'weapon', fx: 'sword', advance: [8, 17, 0.17],
    wind: { handR: [-0.15, 0.16, 0.2], blade: [-0.7, -1.3, -0.7], chest: [-0.03, -0.28, 0], grip: [1, 1, 0] },
    hit: { handR: [0.4, -0.18, 0.8], blade: [0.12, 0.48, 0.32], chest: [0.15, 0.3, 0], hips: [0, -0.13, 0.16], grip: [1, 1, 0] },
  }),
  strike({
    id: 'cut', name: 'First Light', notation: '2', input: { dir: 'n', btn: 'rp' }, level: 'high',
    startup: 15, active: 3, recovery: 23, damage: 13, adv: { block: -7, hit: 5 }, weight: 'medium',
    reach: 1.57, height: [1.12, 1.86], limb: 'weapon', fx: 'sword', follow: { rp: 'crosscut', lp: 'hilt' },
    wind: { handR: [-0.22, -0.03, 0.26], blade: [-0.35, -1.2, -0.2], chest: [0.02, -0.33, 0] },
    hit: { handR: [0.4, -0.12, 0.76], blade: [-0.12, 0.35, 0.12], chest: [0.08, 0.3, 0], hips: [0, -0.09, 0.1] },
  }),
  strike({
    id: 'crosscut', name: 'Crossing Rivers', notation: '2,2', level: 'mid',
    startup: 18, active: 3, recovery: 26, damage: 17, adv: { block: -12, hit: 0 }, weight: 'heavy', knockdown: true,
    reach: 1.59, height: [0.65, 1.7], limb: 'weapon', fx: 'sword',
    wind: { handR: [0.6, 0.23, 0.2], blade: [-0.9, 1.25, 0.8], chest: [-0.06, 0.4, 0] },
    hit: { handR: [-0.12, -0.25, 0.75], blade: [0.3, -0.44, -0.3], chest: [0.22, -0.43, 0], hips: [0, -0.14, 0.1] },
  }),
  strike({
    id: 'front', name: 'Gatekeeper Kick', notation: '3', input: { dir: 'n', btn: 'lk' }, level: 'mid',
    startup: 14, active: 3, recovery: 20, damage: 13, adv: { block: -5, hit: 5 }, weight: 'medium',
    reach: 1.19, height: [0.75, 1.28], limb: 'footL', follow: { rk: 'heel' },
    wind: { footL: [0.15, 0.5, 0.22], hips: [0, -0.05, -0.04], blade: [-0.9, 0.2, 0.1] },
    hit: { footL: [0.08, 0.87, 1.04], kneeL: [0.1, 1, 0.4], footLR: [-0.6, 0, 0], hipsR: [-0.16, -0.21, 0], hips: [0, -0.02, 0.07], chest: [-0.13, 0, 0], blade: [-1.1, -0.25, -0.2] },
  }),
  strike({
    id: 'heel', name: 'Temple Bell', notation: '4 / 3,4', input: { dir: 'n', btn: 'rk' }, level: 'high',
    startup: 18, active: 3, recovery: 25, damage: 20, adv: { block: -8, hit: 7 }, weight: 'heavy', chKnockdown: true,
    reach: 1.25, height: [1.25, 1.95], limb: 'footR',
    wind: { footR: [-0.4, 0.5, -0.1], kneeR: [-1, 0.6, 0.2], blade: [-1.3, -1.0, -0.4], handR: [-0.25, -0.12, 0.18], grip: [0, 1, 0] },
    hit: { footR: [0.05, 1.56, 0.91], kneeR: [-1, 0.7, 0.1], hipsR: [-0.1, 0.9, -0.4], spine: [-0.05, -0.2, -0.2], chest: [0, -0.3, -0.15], head: [0.05, -0.4, 0.2], handR: [-0.3, -0.45, -0.1], handL: [0.15, 0.2, 0.3], blade: [-1.0, -1.4, -0.5], grip: [0, 1, 0], footLR: [0, 0.85, 0] },
  }),
  strike({
    id: 'poke', name: 'Reed Palm', notation: 'df+1', input: { dir: 'df', btn: 'lp' }, level: 'mid',
    startup: 13, active: 2, recovery: 19, damage: 11, adv: { block: -2, hit: 7 }, weight: 'light',
    reach: 1.05, height: [0.75, 1.35], limb: 'handL',
    wind: { handL: [-0.05, -0.26, 0.25], grip: [0, 1, 0], hips: [0, -0.2, 0], blade: [-1.0, -0.7, 0] },
    hit: { handL: [-0.34, -0.39, 1.01], chest: [0.23, -0.28, 0], hips: [0, -0.24, 0.14], head: [-0.2, 0.38, 0], grip: [0, 1, 0], blade: [-0.9, -0.65, 0] },
  }),
  strike({
    id: 'rising', name: 'Rising Dawn', notation: 'df+2', input: { dir: 'df', btn: 'rp' }, level: 'mid',
    startup: 17, active: 3, recovery: 28, damage: 17, adv: { block: -15, hit: 0 }, weight: 'heavy', launch: 0.15,
    reach: 1.49, height: [0.35, 2.05], limb: 'weapon', fx: 'sword', advance: [8, 17, 0.25],
    wind: { hips: [0, -0.32, 0], chest: [0.22, -0.24, 0], head: [-0.27, 0.32, 0], handR: [0.05, -0.74, 0.28], blade: [1.0, -0.4, -0.2] },
    hit: { hips: [0, 0, 0.13], chest: [-0.16, 0.3, 0], head: [-0.1, -0.25, 0], handR: [0.35, 0.1, 0.84], blade: [-0.88, 0.08, -0.15] },
    settle: { hips: [0, 0.02, 0.11], chest: [-0.2, 0.22, 0], handR: [0.3, 0.43, 0.55], blade: [-1.18, 0.3, 0], head: [-0.1, -0.2, 0] },
  }),
  strike({
    id: 'lowpalm', name: 'Hidden Hand', notation: 'd+1', input: { dir: 'd', btn: 'lp' }, level: 'mid',
    startup: 11, active: 2, recovery: 17, damage: 6, adv: { block: -5, hit: 5 }, weight: 'light',
    reach: 0.98, height: [0.45, 1.1], limb: 'handL', highCrush: [3, 23],
    wind: { ...crouch, handL: [-0.1, -0.3, 0.3], grip: [0, 1, 0] },
    hit: { ...crouch, handL: [-0.33, -0.36, 0.99], chest: [0.26, -0.2, 0], head: [-0.3, 0.3, 0], grip: [0, 1, 0] },
  }),
  strike({
    id: 'lowkick', name: 'Gravel Step', notation: 'd+3', input: { dir: 'd', btn: 'lk' }, level: 'low',
    startup: 16, active: 3, recovery: 24, damage: 10, adv: { block: -12, hit: 2 }, weight: 'medium',
    reach: 1.16, height: [0, 0.45], limb: 'footL', highCrush: [7, 30],
    wind: { ...crouch, footL: [0.36, 0.12, 0.18] },
    hit: { ...crouch, footL: [0.03, 0.025, 1.08], kneeL: [0.6, 1, 0.1], footLR: [0.3, 0, 0], hips: [0, -0.4, 0.04], blade: [-1.0, 0.25, 0.1] },
  }),
  strike({
    id: 'sweep', name: 'Fallen Leaves', notation: 'd+4', input: { dir: 'd', btn: 'rk' }, level: 'low',
    startup: 25, active: 3, recovery: 30, damage: 19, adv: { block: -23, hit: 0 }, weight: 'heavy', knockdown: true,
    reach: 1.58, height: [0, 0.5], limb: 'weapon', fx: 'sword', highCrush: [9, 38],
    wind: { ...crouch, hips: [0, -0.48, -0.03], handR: [-0.15, -0.68, 0.1], blade: [0.3, -1.25, -0.1], chest: [0.26, -0.4, 0] },
    hit: { ...crouch, hips: [0, -0.51, 0.08], handR: [0.38, -0.77, 0.77], blade: [0.2, 0.28, 0], chest: [0.28, 0.4, 0], head: [-0.32, -0.25, 0] },
  }),
  strike({
    id: 'dawnstep', name: 'Dawnstep', notation: 'f+2', input: { dir: 'f', btn: 'rp' }, level: 'mid',
    startup: 22, active: 3, recovery: 27, damage: 20, adv: { block: -12, hit: 5 }, weight: 'heavy', chKnockdown: true,
    reach: 1.54, height: [0.75, 1.8], limb: 'weapon', fx: 'sword', advance: [11, 22, 0.9],
    wind: { hips: [0, -0.27, -0.08], chest: [0.22, -0.25, 0], head: [-0.23, 0.3, 0], handR: [-0.1, -0.42, 0.18], blade: [-0.3, -1.3, -0.3] },
    hit: { hips: [0, -0.15, 0.2], hipsR: [0.1, 0.15, 0], chest: [0.15, 0.4, 0], handR: [0.4, -0.28, 0.8], blade: [0.05, 0.33, 0.2], footL: [0.22, 0, 0.48], head: [-0.1, -0.38, 0] },
  }),
  strike({
    id: 'hiltstrike', name: 'Bronze Bell', notation: 'f+1', input: { dir: 'f', btn: 'lp' }, level: 'high',
    startup: 14, active: 3, recovery: 21, damage: 13, adv: { block: -7, hit: 7 }, weight: 'medium',
    reach: 1.08, height: [1.25, 1.8], limb: 'handR', advance: [6, 14, 0.34],
    wind: { handR: [0.18, -0.08, 0.2], blade: [0.1, 2.85, 0], grip: [0, 1, 0] },
    hit: { handR: [0.35, 0.01, 1.0], chest: [0.1, 0.25, 0], hips: [0, -0.1, 0.14], blade: [0.1, 3.0, 0], grip: [0, 1, 0], handL: [-0.15, 0.1, 0.4] },
  }),
  strike({
    id: 'wheel', name: 'Autumn Wheel', notation: 'b+2', input: { dir: 'b', btn: 'rp' }, level: 'high',
    startup: 22, active: 4, recovery: 28, damage: 19, adv: { block: -9, hit: 6 }, weight: 'heavy', homing: true, chKnockdown: true,
    reach: 1.62, height: [1.05, 1.9], limb: 'weapon', fx: 'sword',
    wind: { chest: [0, -0.5, 0], handR: [-0.14, 0.05, 0.14], blade: [-0.14, -1.75, -0.15], hipsR: [0, -0.6, 0] },
    hit: { chest: [0.1, 0.42, 0], handR: [0.44, -0.08, 0.76], blade: [-0.12, 0.55, 0.12], hipsR: [0.1, 0.2, 0], hips: [0, -0.1, 0.12], head: [0, -0.42, 0] },
    settle: { chest: [0.1, 0.62, 0], handR: [0.7, -0.12, 0.45], blade: [-0.08, 1.3, 0.2], hipsR: [0.1, 0.3, 0], head: [0, -0.5, 0] },
  }),
  strike({
    id: 'reedguard', name: 'Iron Reed', notation: 'b+1', input: { dir: 'b', btn: 'lp' }, level: 'mid',
    startup: 20, active: 3, recovery: 29, damage: 17, adv: { block: -12, hit: 4 }, weight: 'heavy', armor: [8, 20],
    reach: 1.03, height: [0.8, 1.5], limb: 'handL',
    wind: { ...guard, handL: [-0.3, 0.12, 0.32], grip: [0, 1, 0] },
    hit: { handL: [-0.42, -0.26, 1.0], handR: [0.3, 0.1, 0.3], blade: [-1.4, -0.2, 0.2], chest: [0.18, -0.3, 0], hips: [0, -0.16, 0.18], grip: [0, 1, 0] },
  }),
  strike({
    id: 'divide', name: 'Mountain Divide', notation: '1+2', input: { dir: 'n', btn: '12' }, level: 'mid',
    startup: 27, active: 3, recovery: 29, damage: 26, adv: { block: -14, hit: 0 }, weight: 'heavy', knockdown: true,
    reach: 1.52, height: [0.25, 2.05], limb: 'weapon', fx: 'sword', armor: [10, 24], advance: [16, 27, 0.32],
    wind: { handR: [0.2, 0.75, 0.06], blade: [-2.22, 0, 0], hips: [0, 0.02, -0.04], hipsR: [0, 0, 0], chest: [-0.2, 0, 0], head: [0.06, 0, 0] },
    hit: { handR: [0.3, -0.45, 0.81], blade: [0.65, 0, 0], hips: [0, -0.2, 0.16], hipsR: [0.14, 0, 0], chest: [0.28, 0, 0], head: [-0.25, 0, 0] },
  }),
  strike({
    id: 'heron', name: 'Heron Rise', notation: 'b+4', input: { dir: 'b', btn: 'rk' }, level: 'mid',
    startup: 18, active: 4, recovery: 25, damage: 19, adv: { block: -10, hit: 6 }, weight: 'heavy', chKnockdown: true,
    reach: 1.12, height: [0.6, 1.6], limb: 'footR', lowCrush: [8, 22],
    wind: { footR: [-0.17, 0.36, -0.12], hips: [0, -0.04, -0.05], blade: [-1.2, -0.4, 0.3] },
    hit: { footR: [-0.05, 1.18, 0.87], kneeR: [-0.1, 1, 0.5], hipsR: [-0.22, 0.2, 0], hips: [0, 0.03, 0.06], chest: [-0.16, 0.05, 0], blade: [-1.25, -0.35, 0.3], footRR: [-0.5, 0, 0] },
  }),
  strike({
    id: 'flying', name: 'Crossing the Pass', notation: 'f+4', input: { dir: 'f', btn: 'rk' }, level: 'mid',
    startup: 23, active: 4, recovery: 28, damage: 22, adv: { block: -12, hit: 0 }, weight: 'heavy', knockdown: true,
    reach: 1.12, height: [0.8, 1.7], limb: 'footR', advance: [11, 25, 1.1], lowCrush: [12, 28],
    wind: { hips: [0, -0.25, -0.02], footR: [-0.2, 0.3, -0.15], blade: [-1.2, -0.8, 0.2] },
    hit: { root: [0, 0.32, 0], footR: [-0.05, 0.8, 0.95], footL: [0.19, 0.4, -0.4], hipsR: [-0.25, 0.2, 0], chest: [-0.15, 0, 0], blade: [-1.2, -0.9, 0.2] },
    settle: { root: [0, 0.06, 0], hips: [0, -0.2, 0], footR: [-0.1, 0.3, 0.5], footL: [0.22, 0, -0.2], blade: [-0.9, -0.5, 0.1] },
  }),
  strike({
    id: 'airp', name: 'Falling Moon', notation: 'jump 1/2', level: 'mid', air: true,
    startup: 12, active: 8, recovery: 17, damage: 15, adv: { block: -3, hit: 6 }, weight: 'medium',
    reach: 1.48, height: [0.15, 1.8], limb: 'weapon', fx: 'sword',
    wind: { handR: [0.2, 0.72, 0.12], blade: [-2.0, 0, 0], footL: [0.18, 0.4, 0.1], footR: [-0.2, 0.4, -0.12] },
    hit: { handR: [0.3, -0.34, 0.78], blade: [0.5, 0.1, 0], chest: [0.2, 0.1, 0], footL: [0.18, 0.35, 0.08], footR: [-0.2, 0.42, -0.18] },
  }),
  strike({
    id: 'airk', name: 'Cloud Step', notation: 'jump 3/4', level: 'mid', air: true,
    startup: 11, active: 9, recovery: 15, damage: 15, adv: { block: -4, hit: 6 }, weight: 'medium',
    reach: 1.17, height: [0.1, 1.2], limb: 'footR',
    wind: { footR: [-0.17, 0.5, 0], footL: [0.17, 0.4, -0.05], blade: [-1.1, -0.7, 0.2] },
    hit: { footR: [-0.04, 0.2, 1.03], footL: [0.19, 0.42, -0.08], hipsR: [-0.27, 0.3, 0], blade: [-1.1, -0.7, 0.2] },
  }),
];

const throwScript: CineScript = {
  total: 106,
  attacker: [
    { f: 0, p: { grip: [0, 1, 0], blade: [-1.4, -0.6, 0] } },
    { f: 12, p: { handL: [-0.4, -0.08, 0.97], handR: [-0.2, -0.4, 0.15], grip: [0, 1, 0], blade: [0.2, -1.3, 0], hips: [0, -0.2, 0.12] }, e: 'in' },
    { f: 29, p: { handL: [-0.6, -0.15, 0.6], handR: [0.1, 0.05, 0.75], grip: [0, 1, 0], blade: [-1.5, -0.25, 0], hipsR: [0, -0.65, 0], hips: [0, -0.25, 0.05] }, e: 'inOut' },
    { f: 44, p: { handL: [0.05, -0.8, 0.85], handR: [-0.1, -0.2, 0.18], grip: [0, 1, 0], blade: [-1.4, -0.75, 0], hipsR: [0.22, 0.8, 0], hips: [0, -0.4, 0.1], chest: [0.3, 0.25, 0], head: [-0.3, -0.5, 0] }, e: 'in' },
    { f: 63, p: { handR: [0.1, 0.06, 0.45], blade: [0.1, 2.9, 0], grip: [0, 1, 0], hips: [0, -0.2, 0] }, e: 'out' },
    { f: 73, p: { handR: [0.3, -0.65, 0.8], blade: [-0.3, -1.6, 0], grip: [0, 1, 0], hips: [0, -0.34, 0.12], chest: [0.3, 0.25, 0], head: [-0.28, -0.25, 0] }, e: 'in' },
    { f: 106, p: {}, e: 'inOut' },
  ],
  victim: [
    { f: 0, at: [0, 0, 0.95], pose: 'stagger' },
    { f: 12, at: [0, 0, 0.9], pose: 'held' },
    { f: 29, at: [-0.14, 0.12, 0.82], yaw: -0.5, pose: 'gut' },
    { f: 44, at: [0.15, 0.1, 1.1], yaw: -0.7, pose: 'air', e: 'in' },
    { f: 56, at: [0.15, 0, 1.25], pose: 'lie', e: 'in' },
    { f: 106, at: [0.15, 0, 1.3], pose: 'lie' },
  ],
  hits: [{ f: 44, dmg: 18, limb: 'handL', big: true }, { f: 73, dmg: 16, limb: 'handR' }],
  release: [0.012, 0], roars: [31],
};

const rageScript: CineScript = {
  total: 218,
  attacker: [
    { f: 0, p: { hips: [0, -0.15, 0], handR: [0.67, -0.54, 0.16], handL: [0.08, -0.7, 0.15], blade: [0.08, 1.3, 0], head: [0.23, 0.16, 0], grip: [0, 0, 0] } },
    { f: 33, p: { hips: [0, -0.18, -0.04], handR: [0.66, -0.55, 0.16], handL: [0.08, -0.65, 0.1], blade: [0.08, 1.3, 0], head: [0.02, 0.18, 0], grip: [0, 0, 0] } },
    { f: 51, p: { hips: [0, -0.18, 0.15], handR: [-0.1, -0.14, 0.8], handL: [0.2, -0.6, -0.12], chest: [0.13, -0.5, 0], blade: [-0.12, -0.7, -0.3], grip: [0, 1, 0] }, e: 'in' },
    { f: 62, p: { handR: [0.52, 0.32, 0.32], blade: [-1.03, 0.9, 0.7], chest: [-0.1, 0.35, 0], grip: [1, 1, 0] }, e: 'out' },
    { f: 73, p: { handR: [-0.1, -0.3, 0.8], blade: [0.3, -0.4, -0.4], chest: [0.25, -0.35, 0], hips: [0, -0.2, 0.18], grip: [1, 1, 0] }, e: 'in' },
    { f: 84, p: { handR: [0.15, -0.7, 0.27], blade: [0.9, -0.3, -0.1], hips: [0, -0.3, 0], chest: [0.2, -0.2, 0] }, e: 'out' },
    { f: 95, p: { handR: [0.35, 0.3, 0.77], blade: [-1.12, 0.12, 0], hips: [0, 0.02, 0.2], chest: [-0.12, 0.24, 0] }, e: 'in' },
    { f: 113, p: { ...quiet, head: [0.18, 0.12, 0], handR: [0.65, -0.58, 0.12], handL: [0.1, -0.7, 0.1], grip: [0, 0, 0] }, e: 'inOut' },
    { f: 133, p: { ...quiet, hips: [0, -0.3, -0.04], handR: [0.65, -0.58, 0.12], head: [0.02, 0.1, 0], grip: [0, 0, 0] } },
    { f: 149, p: { root: [0, 0.04, 1.05], hips: [0, -0.22, 0.2], handR: [-0.12, -0.13, 0.78], blade: [-0.05, -0.7, -0.25], chest: [0.2, -0.52, 0], handL: [0.2, -0.65, -0.15], footL: [0.2, 0, 0.45], footR: [-0.2, 0.12, -0.45], grip: [0, 1, 0] }, e: 'in' },
    { f: 168, p: { ...quiet, root: [0, 0, 1.1], handR: [0.62, -0.6, 0.16], grip: [0, 1, 0], head: [0.12, 0.15, 0] }, e: 'out' },
    { f: 183, p: { ...quiet, root: [0, 0, 1.1], handR: [0.62, -0.6, 0.16], grip: [0, 0, 0] } },
    { f: 218, p: {}, e: 'inOut' },
  ],
  victim: [
    { f: 0, at: [0, 0, 1.16], pose: 'stagger' },
    { f: 49, at: [0, 0, 1.16], pose: 'stagger' },
    { f: 52, at: [0, 0.05, 1.18], pose: 'head', e: 'snap' },
    { f: 73, at: [0, 0.08, 1.22], pose: 'gut', e: 'snap' },
    { f: 95, at: [0, 0.6, 1.4], pose: 'air', e: 'snap' },
    { f: 119, at: [0, 0.32, 1.65], pose: 'air' },
    { f: 142, at: [0, 0.05, 1.78], pose: 'stagger' },
    { f: 150, at: [0, 0.36, 2.2], pose: 'air', e: 'snap' },
    { f: 180, at: [0, 0, 2.55], pose: 'lie', e: 'in' },
    { f: 218, at: [0, 0, 2.7], pose: 'lie' },
  ],
  hits: [{ f: 51, dmg: 8, limb: 'weapon' }, { f: 73, dmg: 9, limb: 'weapon' }, { f: 95, dmg: 10, limb: 'weapon', big: true }, { f: 149, dmg: 30, limb: 'weapon', big: true }],
  camera: [
    { f: 0, from: { p: [1.5, 1.5, 1.0], l: [0, 1.59, 0.12], fov: 35 }, to: { p: [0.9, 1.62, 0.62], l: [0, 1.65, 0.09], fov: 31 } },
    { f: 45, from: { p: [3.4, 1.15, 0.45], l: [0, 1.16, 0.8], fov: 42 }, to: { p: [3.0, 1.0, 1.8], l: [0, 1.2, 0.9], fov: 44 } },
    { f: 101, from: { p: [-2.6, 0.7, 2.5], l: [0, 1.08, 0.8], fov: 43 }, to: { p: [-2.3, 1.3, 2.3], l: [0, 1.16, 0.8], fov: 40 } },
    { f: 139, from: { p: [4.3, 1.15, 1.0], l: [0, 1.0, 1.35], fov: 46 }, to: { p: [3.4, 0.75, 3.1], l: [0, 0.94, 1.55], fov: 43 } },
  ],
  release: [0.02, 0], roars: [36, 142],
};

export const REN: CharacterDef = {
  id: 'ren', name: 'REN', title: 'The Dawn Ronin', species: 'Human', style: 'Dawn School Kenjutsu',
  bio: 'A wandering swordsman beneath a cursed moon. Ren fights to reopen the mountain pass he once guarded. One breath. One opening. One decisive cut.',
  winQuote: 'Even the longest night yields to dawn.', accent: '#8de7e2',
  health: 166, walkF: 0.028, walkB: 0.026, radius: 0.31, height: 1.87,
  stats: { power: 7, speed: 7, defense: 5, range: 10 }, voice: 'human', bounce: 0.15,
  model: REN_MODEL,
  palettes: [
    { name: 'First Light', colors: { uSkin: '#aa8064', uIvory: '#e9dfca', uCloth: '#192b47', uWrap: '#cfc6ad', uHair: '#10141e', uSash: '#98292e', uGold: '#c59a50' } },
    { name: 'Moonfall', colors: { uSkin: '#aa8064', uIvory: '#353a43', uCloth: '#bec6cc', uWrap: '#545c69', uHair: '#181c27', uSash: '#216f77', uGold: '#bbc6d4' } },
  ],
  stance, crouch, guard, intro, win, moves,
  introCues: [35, 80],
  introCamera: [
    { f: 0, from: { p: [1.1, 0.7, 3.0], l: [0, 1.02, 0], fov: 39 }, to: { p: [1.2, 1.05, 2.6], l: [0, 1.22, 0], fov: 38 } },
    { f: 44, from: { p: [0.78, 1.6, 1.8], l: [0, 1.67, 0.1], fov: 34 }, to: { p: [0.45, 1.64, 1.5], l: [0, 1.66, 0.08], fov: 33 } },
    { f: 91, from: { p: [1.0, 1.1, 3.2], l: [0, 1.12, 0.3], fov: 39 }, to: { p: [0.8, 1.2, 3.5], l: [0, 1.08, 0.4], fov: 39 } },
  ],
  throwName: 'Turning Leaf', throwScript, rageName: 'A Thousand Mornings',
  rageMove: strike({
    id: 'rage', name: 'A Thousand Mornings', notation: 'df+1+2', level: 'mid', startup: 21, active: 4, recovery: 40,
    damage: 0, adv: { block: -18, hit: 0 }, weight: 'heavy', reach: 1.55, height: [0.5, 1.9], limb: 'weapon', fx: 'sword',
    armor: [1, 24], advance: [10, 23, 1.2],
    wind: { hips: [0, -0.3, -0.06], handR: [-0.17, -0.4, 0.15], blade: [-0.1, -1.5, -0.2], chest: [0.2, -0.3, 0] },
    hit: { hips: [0, -0.17, 0.2], handR: [0.36, -0.14, 0.83], blade: [-0.04, 0.15, 0.15], chest: [0.1, 0.3, 0], footL: [0.2, 0, 0.43] },
  }),
  rageScript,
  ai: {
    aggression: 0.61, sidestep: 0.22, throwRate: 0.08, lowRate: 0.17,
    pressure: [['n+lp', 'n+lp', 'n+rp'], ['n+rp', 'n+rp'], ['n+lp', 'n+rp'], ['n+lk', 'n+rk'], ['df+lp'], ['f+rp'], ['b+rp'], ['n+12'], ['b+lp'], ['f+lp'], ['b+rk'], ['f+rk']],
    pokes: ['n+lp', 'df+lp', 'd+lp', 'n+lk', 'n+rp', 'd+lk', 'n+rk'],
    punishFast: 'n+lp', punishBig: 'df+rp', juggle: ['n+lp', 'n+rp', 'n+lp', 'n+rp', 'f+rk'],
  },
};