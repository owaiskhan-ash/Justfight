/** REN: original human martial artist. Model and material details live alongside this moveset. Bare-hand Dawn School Kempo — no weapons. */
import type { CharacterDef, CineScript, Keyframe, MoveDef, PoseDelta } from '../types';
import { strike } from './common';
import { REN_MODEL } from './ren/model';

// Wrist extension, radial deviation, forearm roll. The hand poses are
// keyframed so slow motion, transitions, and replay use exactly the same grip.
const leftPalm: PoseDelta = { handLR: [1.18, .04, 1.05], fingersL: [.055, .22, .34] };
const rightPalm: PoseDelta = { handRR: [1.18, .04, 1.05], fingersR: [.055, .22, .34] };
const leftFist: PoseDelta = { handLR: [.02, -.09, .75], fingersL: [1, 0, 1] };
const rightFist: PoseDelta = { handRR: [.02, -.09, .75], fingersR: [1, 0, 1] };
const chamber: PoseDelta = { ...rightFist, handRR: [.03, -.07, -.42], handR: [.14, -.44, .35] };

const stance: PoseDelta = {
  hips: [0, -.117, 0], hipsR: [.018, -.395, 0], spine: [.044, .02, 0],
  chest: [.03, -.09, -.06], neck: [0, .18, 0], head: [-.025, .28, .03],
  handR: [.177, -.068, .56], handL: [.052, -.034, .80],
  elbowR: [-.36, -.87, -.48], elbowL: [.37, -1, -.1],
  handLR: [.75, -.055, .60], fingersL: [.128, .68, .14],
  handRR: [.076, -.16, .26], fingersR: [.56, .28, .58],
  footL: [.26, 0, .315], footR: [-.32, 0, -.27],
  kneeL: [.38, 0, 1], kneeR: [-.80, 0, 1], footLR: [0, .025, 0], footRR: [0, -.89, 0],
};

const crouch: PoseDelta = {
  hips: [0, -0.42, -0.04], hipsR: [0.12, -0.24, 0], spine: [0.22, 0, 0],
  chest: [0.12, 0.06, 0], head: [-0.27, 0.16, 0],
  handR: [0.14, 0.16, 0.54], handL: [-0.14, 0.05, 0.65],
  fingersR: [.88,.1,.94], fingersL: [.32,.35,.26],
  elbowR: [-.42, -.81, -.48], elbowL: [.58, -.91, -.2],
  footL: [0.3, 0, 0.3], footR: [-0.35, 0, -0.22],
  kneeL: [0.62, 0, 1], kneeR: [-0.8, 0, 1],
};

const guard: PoseDelta = {
  ...leftFist, ...rightFist,
  hips: [0, -0.12, -0.05], chest: [-0.03, 0.02, 0], head: [0.08, 0.2, 0],
  handR: [.13, .29, .44], handL: [-.12, .27, .50],
  elbowL: [.18, -.9, -.4], elbowR: [-.18, -.9, -.4],
  handRR: [.02, -.17, -.2], handLR: [.02, -.17, -.2],
};

const quiet: PoseDelta = {
  hips: [0, -0.025, 0], hipsR: [0, -0.15, 0], spine: [0, 0, 0], chest: [0, 0, 0],
  head: [0.13, 0.12, 0], handR: [-.085, -.966, .11], handL: [.085, -.966, .11],
  elbowR: [-.05,-.4,-1], elbowL: [.05,-.4,-1],
  handLR: [0,-.2,0], handRR: [0,-.2,0], fingersL: [.23,.23,.31], fingersR: [.23,.23,.31],
  footL: [0.2, 0, 0.06], footR: [-0.2, 0, -0.06],
};

const salute: PoseDelta = {
  ...quiet, ...rightFist, handL: [-.268,-.20,.505], handR: [.237,-.178,.46],
  handLR: [.25,-.17,.02], handRR: [.01,.06,.16], fingersL: [.12,.04,.32],
  elbowL: [.89,-.54,-.38], elbowR: [-.95,-.57,-.23],
};

const intro: Keyframe[] = [
  { f: 0, p: { ...quiet, head: [0.3, -0.06, 0] } },
  { f: 26, p: salute, e: 'inOut' },
  { f: 39, p: { ...salute, spine:[.16,0,0], head: [.33,.10,0] }, e: 'in' },
  { f: 61, p: { ...chamber, ...leftFist, handL:[.08,-.3,.46] }, e: 'out' },
  { f: 89, p: { ...leftPalm, handL:[.06,.06,.86], fingersL:[.055,.81,.18] }, e: 'inOut' },
  { f: 126, p: {}, e: 'inOut' },
];

const win: Keyframe[] = [
  { f: 0, p: {} },
  { f: 25, p: { ...quiet, ...leftFist, ...rightFist, head: [-.08,-.15,0] }, e: 'out' },
  { f: 49, p: salute, e: 'inOut' },
  { f: 78, p: { ...salute, spine: [.21,0,0], head:[.36,.1,0] }, e: 'inOut' },
  { f: 93, p: { ...salute, spine: [.21,0,0], head:[.32,.1,0] } },
  { f: 125, p: { ...quiet, head:[0,.2,0] }, e: 'inOut' },
  { f: 600, p: quiet },
];

const moves: MoveDef[] = [
  strike({
    id: 'jab', name: 'Open Palm', notation: '1', input: { dir: 'n', btn: 'lp' }, level: 'high',
    startup: 10, active: 2, recovery: 15, damage: 7, adv: { block: 1, hit: 7 }, weight: 'light',
    reach: 1.06, height: [1.28, 1.82], limb: 'handL', follow: { lp: 'hilt', rp: 'return' },
    wind: { ...leftFist, ...chamber, handL: [-0.12, 0.05, 0.39] },
    hit: { ...leftPalm, ...chamber, handL: [-0.32, 0.04, 1.06], chest: [0.06, -0.26, 0], hips: [0, -0.08, 0.1], head: [0, 0.42, 0] },
  }),
  strike({
    id: 'hilt', name: 'Iron Palm', notation: '1,1', level: 'high',
    startup: 12, active: 2, recovery: 18, damage: 9, adv: { block: -3, hit: 5 }, weight: 'medium',
    reach: 1.1, height: [1.25, 1.8], limb: 'handR', follow: { rp: 'return' },
    wind: { ...rightFist, handR: [0.15, -0.06, 0.27], chest: [0.03, -0.2, 0] },
    hit: { ...rightPalm, handR: [0.4, -0.08, 0.97], chest: [0.12, 0.35, 0], hips: [0, -0.12, 0.13], handL: [-0.12, 0.1, 0.4] },
  }),
  strike({
    id: 'return', name: 'Returning Palm', notation: '1,2 / 1,1,2', level: 'mid',
    startup: 15, active: 3, recovery: 25, damage: 16, adv: { block: -9, hit: 5 }, weight: 'heavy', chKnockdown: true,
    reach: 1.22, height: [0.7, 1.75], limb: 'handR', fx: 'clap', advance: [7, 15, 0.17],
    wind: { ...chamber, handR: [-0.15, 0.16, 0.2], chest: [-0.03, -0.28, 0] },
    hit: { ...rightPalm, handR: [.29,-.18,.97], chest: [0.15, 0.3, 0], hips: [0, -0.13, 0.16] },
  }),
  strike({
    id: 'cut', name: 'Dawn Jab', notation: '2', input: { dir: 'n', btn: 'rp' }, level: 'high',
    startup: 13, active: 3, recovery: 23, damage: 13, adv: { block: -7, hit: 5 }, weight: 'medium',
    reach: 1.14, height: [1.12, 1.86], limb: 'handR', follow: { rp: 'crosscut', lp: 'hilt' },
    wind: { ...chamber, handR: [-.04,.03,.4], chest: [0.02, -0.33, 0] },
    hit: { ...rightFist, handRR: [.01, -.04, 1.16], handR: [.302, .08, .98], chest: [0.08, 0.3, 0], hips: [0, -0.09, 0.1] },
  }),
  strike({
    id: 'crosscut', name: 'Crossing Palm', notation: '2,2', level: 'mid',
    startup: 16, active: 3, recovery: 26, damage: 17, adv: { block: -12, hit: 0 }, weight: 'heavy', knockdown: true,
    reach: 1.2, height: [0.65, 1.7], limb: 'handR', fx: 'clap',
    wind: { ...rightFist, handR: [0.6, 0.23, 0.2], chest: [-0.06, 0.4, 0] },
    hit: { ...rightPalm, handR: [.42,-.25,.93], chest: [0.22, -0.43, 0], hips: [0, -0.14, 0.1] },
  }),
  strike({
    id: 'front', name: 'Gatekeeper Kick', notation: '3', input: { dir: 'n', btn: 'lk' }, level: 'mid',
    startup: 14, active: 3, recovery: 20, damage: 13, adv: { block: -5, hit: 5 }, weight: 'medium',
    reach: 1.19, height: [0.75, 1.28], limb: 'footL', follow: { rk: 'heel' },
    wind: { footL: [0.15, 0.5, 0.22], hips: [0, -0.05, -0.04] },
    hit: { footL: [0.08, 0.87, 1.04], kneeL: [0.1, 1, 0.4], footLR: [-0.6, 0, 0], hipsR: [-0.16, -0.21, 0], hips: [0, -0.02, 0.07], chest: [-0.13, 0, 0] },
  }),
  strike({
    id: 'heel', name: 'Temple Bell', notation: '4 / 3,4', input: { dir: 'n', btn: 'rk' }, level: 'high',
    startup: 18, active: 3, recovery: 25, damage: 20, adv: { block: -8, hit: 7 }, weight: 'heavy', chKnockdown: true,
    reach: 1.25, height: [1.25, 1.95], limb: 'footR',
    wind: { footR: [-0.4, 0.5, -0.1], kneeR: [-1, 0.6, 0.2], handR: [-0.25, -0.12, 0.18] },
    hit: { footR: [0.05, 1.56, 0.91], kneeR: [-1, 0.7, 0.1], hipsR: [-0.1, 0.9, -0.4], spine: [-0.05, -0.2, -0.2], chest: [0, -0.3, -0.15], head: [0.05, -0.4, 0.2], handR: [-0.3, -0.45, -0.1], handL: [0.15, 0.2, 0.3], footLR: [0, 0.85, 0] },
  }),
  strike({
    id: 'poke', name: 'Reed Palm', notation: 'df+1', input: { dir: 'df', btn: 'lp' }, level: 'mid',
    startup: 13, active: 2, recovery: 19, damage: 11, adv: { block: -2, hit: 7 }, weight: 'light',
    reach: 1.12, height: [0.75, 1.35], limb: 'handL',
    wind: { ...leftFist, handL: [-0.05, -0.26, 0.25], hips: [0, -0.2, 0] },
    hit: { ...leftPalm, handL: [-0.34, -0.39, 1.01], chest: [0.23, -0.28, 0], hips: [0, -0.24, 0.14], head: [-0.2, 0.38, 0] },
  }),
  strike({
    id: 'rising', name: 'Rising Palm', notation: 'df+2', input: { dir: 'df', btn: 'rp' }, level: 'mid',
    startup: 15, active: 3, recovery: 28, damage: 17, adv: { block: -15, hit: 0 }, weight: 'heavy', launch: 0.15,
    reach: 1.18, height: [0.35, 2.05], limb: 'handR', fx: 'clap', advance: [7, 15, 0.25],
    wind: { ...rightFist, hips: [0, -0.32, 0], chest: [0.22, -0.24, 0], head: [-0.27, 0.32, 0], handR: [0.05, -0.74, 0.28] },
    hit: { ...rightPalm, handRR: [.62, .09, -.47], hips: [0, 0, 0.13], chest: [-0.16, 0.3, 0], head: [-0.1, -0.25, 0], handR: [0.35, 0.1, 0.84] },
    settle: { ...rightPalm, hips: [0, 0.02, 0.11], chest: [-0.2, 0.22, 0], handR: [0.3, 0.43, 0.55], head: [-0.1, -0.2, 0] },
  }),
  strike({
    id: 'lowpalm', name: 'Hidden Hand', notation: 'd+1', input: { dir: 'd', btn: 'lp' }, level: 'mid',
    startup: 11, active: 2, recovery: 17, damage: 6, adv: { block: -5, hit: 5 }, weight: 'light',
    reach: 1.04, height: [0.45, 1.1], limb: 'handL', highCrush: [3, 23],
    wind: { ...crouch, ...leftFist, handL: [-0.1, -0.3, 0.3] },
    hit: { ...crouch, ...leftPalm, handL: [-0.33, -0.36, 0.99], chest: [0.26, -0.2, 0], head: [-0.3, 0.3, 0] },
  }),
  strike({
    id: 'lowkick', name: 'Gravel Step', notation: 'd+3', input: { dir: 'd', btn: 'lk' }, level: 'low',
    startup: 16, active: 3, recovery: 24, damage: 10, adv: { block: -12, hit: 2 }, weight: 'medium',
    reach: 1.16, height: [0, 0.45], limb: 'footL', highCrush: [7, 30],
    wind: { ...crouch, footL: [0.36, 0.12, 0.18] },
    hit: { ...crouch, footL: [0.03, 0.025, 1.08], kneeL: [0.6, 1, 0.1], footLR: [0.3, 0, 0], hips: [0, -0.4, 0.04] },
  }),
  strike({
    id: 'sweep', name: 'Falling Palm', notation: 'd+4', input: { dir: 'd', btn: 'rk' }, level: 'low',
    startup: 25, active: 3, recovery: 30, damage: 19, adv: { block: -23, hit: 0 }, weight: 'heavy', knockdown: true,
    reach: 1.22, height: [0, 0.5], limb: 'handR', fx: 'clap', highCrush: [9, 38],
    wind: { ...crouch, ...rightFist, hips: [0, -0.48, -0.03], handR: [-0.15, -0.68, 0.1], chest: [0.26, -0.4, 0] },
    hit: { ...crouch, ...rightPalm, handRR: [.39, 0, .19], hips: [0, -0.51, 0.08], handR: [0.38, -0.77, 0.77], chest: [0.28, 0.4, 0], head: [-0.32, -0.25, 0] },
  }),
  strike({
    id: 'dawnstep', name: 'Dawnstep', notation: 'f+2', input: { dir: 'f', btn: 'rp' }, level: 'mid',
    startup: 19, active: 3, recovery: 27, damage: 20, adv: { block: -12, hit: 5 }, weight: 'heavy', chKnockdown: true,
    reach: 1.22, height: [0.75, 1.8], limb: 'handR', fx: 'clap', advance: [9, 19, 0.9],
    wind: { ...rightFist, hips: [0, -0.27, -0.08], chest: [0.22, -0.25, 0], head: [-0.23, 0.3, 0], handR: [-0.1, -0.42, 0.18] },
    hit: { ...rightPalm, hips: [0, -0.15, 0.2], hipsR: [0.1, 0.15, 0], chest: [0.15, 0.4, 0], handR: [0.4, -0.28, 0.8], footL: [0.22, 0, 0.48], head: [-0.1, -0.38, 0] },
  }),
  strike({
    id: 'hiltstrike', name: 'Bronze Bell', notation: 'f+1', input: { dir: 'f', btn: 'lp' }, level: 'high',
    startup: 14, active: 3, recovery: 21, damage: 13, adv: { block: -7, hit: 7 }, weight: 'medium',
    reach: 1.14, height: [1.25, 1.8], limb: 'handR', advance: [6, 14, 0.34],
    wind: { ...rightFist, handR: [0.18, -0.08, 0.2] },
    hit: { ...rightFist, handRR: [.02,-.08,1.1], handR: [0.35, 0.01, 1.0], chest: [0.1, 0.25, 0], hips: [0, -0.1, 0.14], handL: [-0.15, 0.1, 0.4] },
  }),
  strike({
    id: 'wheel', name: 'Wheel Palm', notation: 'b+2', input: { dir: 'b', btn: 'rp' }, level: 'high',
    startup: 20, active: 4, recovery: 28, damage: 19, adv: { block: -9, hit: 6 }, weight: 'heavy', homing: true, chKnockdown: true,
    reach: 1.22, height: [1.05, 1.9], limb: 'handR', fx: 'clap',
    wind: { ...rightFist, chest: [0, -0.5, 0], handR: [-0.14, 0.05, 0.14], hipsR: [0, -0.6, 0] },
    hit: { ...rightPalm, handRR: [.47,-.24,.12], chest: [0.1, 0.42, 0], handR: [0.44, -0.08, 0.76], hipsR: [0.1, 0.2, 0], hips: [0, -0.1, 0.12], head: [0, -0.42, 0] },
    settle: { ...rightFist, chest: [0.1, 0.62, 0], handR: [0.7, -0.12, 0.45], hipsR: [0.1, 0.3, 0], head: [0, -0.5, 0] },
  }),
  strike({
    id: 'reedguard', name: 'Iron Reed', notation: 'b+1', input: { dir: 'b', btn: 'lp' }, level: 'mid',
    startup: 20, active: 3, recovery: 29, damage: 17, adv: { block: -12, hit: 4 }, weight: 'heavy', armor: [8, 20],
    reach: 1.1, height: [0.8, 1.5], limb: 'handL',
    wind: { ...guard, ...leftFist, handL: [-0.3, 0.12, 0.32] },
    hit: { ...leftPalm, handL: [-0.42, -0.26, 1.0], handR: [0.3, 0.1, 0.3], chest: [0.18, -0.3, 0], hips: [0, -0.16, 0.18] },
  }),
  strike({
    id: 'divide', name: 'Mountain Split', notation: '1+2', input: { dir: 'n', btn: '12' }, level: 'mid',
    startup: 24, active: 3, recovery: 29, damage: 26, adv: { block: -14, hit: 0 }, weight: 'heavy', knockdown: true,
    reach: 1.22, height: [0.25, 2.05], limb: 'both', fx: 'clap', armor: [10, 24], advance: [13, 24, 0.32],
    wind: { ...leftFist, ...rightFist, handR: [0.2, 0.75, 0.06], handL: [-0.2, 0.75, 0.06], hips: [0, 0.02, -0.04], hipsR: [0, 0, 0], chest: [-0.2, 0, 0], head: [0.06, 0, 0] },
    hit: { ...leftPalm, ...rightPalm, handR: [.172,-.27,.93], handL: [-.172,-.27,.93], hips: [0, -0.2, 0.16], hipsR: [0.14, 0, 0], chest: [0.28, 0, 0], head: [-0.25, 0, 0] },
  }),
  strike({
    id: 'heron', name: 'Heron Rise', notation: 'b+4', input: { dir: 'b', btn: 'rk' }, level: 'mid',
    startup: 18, active: 4, recovery: 25, damage: 19, adv: { block: -10, hit: 6 }, weight: 'heavy', chKnockdown: true,
    reach: 1.12, height: [0.6, 1.6], limb: 'footR', lowCrush: [8, 22],
    wind: { footR: [-0.17, 0.36, -0.12], hips: [0, -0.04, -0.05] },
    hit: { footR: [-0.05, 1.18, 0.87], kneeR: [-0.1, 1, 0.5], hipsR: [-0.22, 0.2, 0], hips: [0, 0.03, 0.06], chest: [-0.16, 0.05, 0], footRR: [-0.5, 0, 0] },
  }),
  strike({
    id: 'flying', name: 'Crossing the Pass', notation: 'f+4', input: { dir: 'f', btn: 'rk' }, level: 'mid',
    startup: 23, active: 4, recovery: 28, damage: 22, adv: { block: -12, hit: 0 }, weight: 'heavy', knockdown: true,
    reach: 1.12, height: [0.8, 1.7], limb: 'footR', advance: [11, 25, 1.1], lowCrush: [12, 28],
    wind: { hips: [0, -0.25, -0.02], footR: [-0.2, 0.3, -0.15] },
    hit: { root: [0, 0.32, 0], footR: [-0.05, 0.8, 0.95], footL: [0.19, 0.4, -0.4], hipsR: [-0.25, 0.2, 0], chest: [-0.15, 0, 0] },
    settle: { root: [0, 0.06, 0], hips: [0, -0.2, 0], footR: [-0.1, 0.3, 0.5], footL: [0.22, 0, -0.2] },
  }),
  strike({
    id: 'airp', name: 'Falling Moon', notation: 'jump 1/2', level: 'mid', air: true,
    startup: 12, active: 8, recovery: 17, damage: 15, adv: { block: -3, hit: 6 }, weight: 'medium',
    reach: 1.16, height: [0.15, 1.8], limb: 'handR',
    wind: { ...rightFist, handR: [0.2, 0.72, 0.12], footL: [0.18, 0.4, 0.1], footR: [-0.2, 0.4, -0.12] },
    hit: { ...rightFist, handR: [0.3, -0.34, 0.78], chest: [0.2, 0.1, 0], footL: [0.18, 0.35, 0.08], footR: [-0.2, 0.42, -0.18] },
  }),
  strike({
    id: 'airk', name: 'Cloud Step', notation: 'jump 3/4', level: 'mid', air: true,
    startup: 11, active: 9, recovery: 15, damage: 15, adv: { block: -4, hit: 6 }, weight: 'medium',
    reach: 1.17, height: [0.1, 1.2], limb: 'footR',
    wind: { footR: [-0.17, 0.5, 0], footL: [0.17, 0.4, -0.05] },
    hit: { footR: [-0.04, 0.2, 1.03], footL: [0.19, 0.42, -0.08], hipsR: [-0.27, 0.3, 0] },
  }),
];

const throwScript: CineScript = {
  total: 106,
  attacker: [
    { f: 0, p: {} },
    { f: 12, p: { fingersL: [.07,.86,.05], handLR: [.18,-.1,.41], handL: [-0.4, -0.08, 0.97], handR: [-0.2, -0.4, 0.15], hips: [0, -0.2, 0.12] }, e: 'in' },
    { f: 29, p: { fingersL:[.82,0,.86], handLR:[.02,-.05,.3], fingersR:[.69,.06,.65], handL: [-0.6, -0.15, 0.6], handR: [0.1, 0.05, 0.75], hipsR: [0, -0.65, 0], hips: [0, -0.25, 0.05] }, e: 'inOut' },
    { f: 44, p: { ...leftPalm, ...rightFist, handL: [0.05, -0.8, 0.85], handR: [-0.1, -0.2, 0.18], hipsR: [0.22, 0.8, 0], hips: [0, -0.4, 0.1], chest: [0.3, 0.25, 0], head: [-0.3, -0.5, 0] }, e: 'in' },
    { f: 63, p: { ...rightFist, handR: [0.1, 0.06, 0.45], hips: [0, -0.2, 0] }, e: 'out' },
    { f: 73, p: { ...rightFist, handR: [0.3, -0.65, 0.8], hips: [0, -0.34, 0.12], chest: [0.3, 0.25, 0], head: [-0.28, -0.25, 0] }, e: 'in' },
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
    { f: 0, p: { ...salute, hips:[0,-.15,0], head:[.23,.16,0] } },
    { f: 33, p: { ...chamber, ...leftFist, hips:[0,-.18,-.04], head:[-.02,.18,0] } },
    { f: 51, p: { ...leftPalm, ...chamber, hips:[0,-.09,.22], handL:[-.34,.17,.98], chest:[.05,-.41,0], head:[0,.5,0] }, e: 'in' },
    { f: 62, p: { ...leftFist, ...chamber, chest:[.16,-.1,0], handL:[-.1,.13,.51] }, e: 'out' },
    { f: 73, p: { ...leftFist, ...rightPalm, handR:[.28,-.28,.99], chest:[.17,.44,0], hips:[0,-.2,.23] }, e: 'in' },
    { f: 84, p: { ...chamber, hips:[0,-.32,0], chest:[.2,-.2,0] }, e: 'out' },
    { f: 95, p: { ...rightFist, handRR:[.03,0,-.58], handR:[.32,.44,.86], hips:[0,.02,.29], chest:[-.12,.34,0], jaw:[.41,0,0] }, e: 'in' },
    { f: 113, p: { ...quiet, head:[.18,.12,0], ...leftFist, ...rightFist }, e: 'inOut' },
    { f: 133, p: { ...chamber, ...leftFist, handL:[-.08,-.31,.44], hips:[0,-.3,-.06], head:[.02,.1,0] } },
    { f: 149, p: { ...leftPalm, ...rightPalm, root:[0,.04,1.05], hips:[0,-.22,.2], handR:[.2,-.12,.98], handL:[-.2,-.12,.98], chest:[.16,.34,0], footL:[.2,0,.45], footR:[-.2,.12,-.45], jaw:[.6,0,0] }, e: 'in' },
    { f: 168, p: { ...leftPalm, ...rightPalm, root:[0,0,1.1], handR:[.16,-.2,.89], handL:[-.16,-.2,.89], head:[.12,.15,0] }, e: 'out' },
    { f: 183, p: { ...salute, root:[0,0,1.1] } },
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
  hits: [{ f: 51, dmg: 8, limb: 'handL' }, { f: 73, dmg: 9, limb: 'handR' }, { f: 95, dmg: 10, limb: 'handR', big: true }, { f: 149, dmg: 30, limb: 'both', big: true }],
  camera: [
    { f: 0, from: { p: [1.5, 1.5, 1.0], l: [0, 1.59, 0.12], fov: 35 }, to: { p: [0.9, 1.62, 0.62], l: [0, 1.65, 0.09], fov: 31 } },
    { f: 45, from: { p: [3.4, 1.15, 0.45], l: [0, 1.16, 0.8], fov: 42 }, to: { p: [3.0, 1.0, 1.8], l: [0, 1.2, 0.9], fov: 44 } },
    { f: 101, from: { p: [-2.6, 0.7, 2.5], l: [0, 1.08, 0.8], fov: 43 }, to: { p: [-2.3, 1.3, 2.3], l: [0, 1.16, 0.8], fov: 40 } },
    { f: 139, from: { p: [4.3, 1.15, 1.0], l: [0, 1.0, 1.35], fov: 46 }, to: { p: [3.4, 0.75, 3.1], l: [0, 0.94, 1.55], fov: 43 } },
  ],
  release: [0.02, 0], roars: [36, 142],
};

export const REN: CharacterDef = {
  id: 'ren', name: 'REN', title: 'The Dawn Fist', species: 'Human', style: 'Dawn School Kempo',
  bio: 'A wandering master of the empty hand beneath a cursed moon. Ren fights to reopen the mountain pass he once guarded. One breath. One opening. One decisive palm.',
  winQuote: 'Even the longest night yields to dawn.', accent: '#8de7e2',
  health: 178, walkF: 0.034, walkB: 0.03, radius: 0.31, height: 1.87,
  stats: { power: 8, speed: 8, defense: 6, range: 5 }, voice: 'human', bounce: 0.15,
  model: REN_MODEL,
  palettes: [
    { name: 'First Light', colors: { uIvory: '#e9dfca', uCloth: '#314665', uWrap: '#cfc6ad', uHair: '#171518', uSash: '#a91c23', uGold: '#d7a859' } },
    { name: 'Moonfall', colors: { uIvory: '#353a43', uCloth: '#bec6cc', uWrap: '#545c69', uHair: '#181c27', uSash: '#216f77', uGold: '#bbc6d4' } },
  ],
  stance, crouch, guard, intro, win, moves,
  introCues: [35, 80],
  introCamera: [
    { f: 0, from: { p: [1.1, 0.7, 3.0], l: [0, 1.02, 0], fov: 39 }, to: { p: [1.2, 1.05, 2.6], l: [0, 1.22, 0], fov: 38 } },
    { f: 44, from: { p: [0.78, 1.6, 1.8], l: [0, 1.67, 0.1], fov: 34 }, to: { p: [0.45, 1.64, 1.5], l: [0, 1.66, 0.08], fov: 33 } },
    { f: 91, from: { p: [1.0, 1.1, 3.2], l: [0, 1.12, 0.3], fov: 39 }, to: { p: [0.8, 1.2, 3.5], l: [0, 1.08, 0.4], fov: 39 } },
  ],
  throwName: 'Turning Leaf', throwScript, rageName: 'A Thousand Palms',
  rageMove: strike({
    id: 'rage', name: 'A Thousand Palms', notation: 'df+1+2', level: 'mid', startup: 21, active: 4, recovery: 40,
    damage: 0, adv: { block: -18, hit: 0 }, weight: 'heavy', reach: 1.28, height: [0.5, 1.9], limb: 'handR', fx: 'clap',
    armor: [1, 24], advance: [10, 23, 1.2],
    wind: { ...rightFist, ...leftFist, hips: [0, -0.3, -0.06], handR: [-0.17, -0.4, 0.15], chest: [0.2, -0.3, 0] },
    hit: { ...rightPalm, hips: [0, -0.17, 0.2], handR: [0.36, -0.14, 0.83], chest: [0.1, 0.3, 0], footL: [0.2, 0, 0.43] },
  }),
  rageScript,
  ai: {
    aggression: 0.61, sidestep: 0.22, throwRate: 0.08, lowRate: 0.17,
    pressure: [['n+lp', 'n+lp', 'n+rp'], ['n+rp', 'n+rp'], ['n+lp', 'n+rp'], ['n+lk', 'n+rk'], ['df+lp'], ['f+rp'], ['b+rp'], ['n+12'], ['b+lp'], ['f+lp'], ['b+rk'], ['f+rk']],
    pokes: ['n+lp', 'df+lp', 'd+lp', 'n+lk', 'n+rp', 'd+lk', 'n+rk'],
    punishFast: 'n+lp', punishBig: 'df+rp', juggle: ['n+lp', 'n+rp', 'n+lp', 'n+rp', 'f+rk'],
  },
};
