/** Check the skinned anatomy, not just move names or damage events. */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { REN } from '../src/game/characters/ren';
import { FighterModel } from '../src/game/model/fighterModel';
import { BASE_POSE, buildTrack, clonePose, sampleTrack, withDelta } from '../src/game/anim/pose';
import type { Pose } from '../src/game/types';

const digits = ['thumb', 'index', 'middle', 'ring', 'pinky'];
const stance = withDelta(BASE_POSE, REN.stance);
const model = new FighterModel(REN, 0);
const { rig } = model;
const skin = model.group.children.find((m): m is THREE.SkinnedMesh => m instanceof THREE.SkinnedMesh)!;
const { skinIndex, skinWeight } = skin.geometry.attributes;
const weights = new Float64Array(rig.list.length);
for (let i = 0; i < skinWeight.count; i++) {
  let sum = 0;
  for (let j = 0; j < 4; j++) {
    const id = skinIndex.getComponent(i, j);
    const w = skinWeight.getComponent(i, j);
    assert(id < weights.length);
    weights[id] += w;
    sum += w;
  }
  assert(Math.abs(sum - 1) < 1e-5);
}

function apply(pose: Pose) {
  rig.apply(pose);
  model.group.updateMatrixWorld(true);
}
const world = (name: string) => model.boneWorld(name, new THREE.Vector3());
const fromWrist = (side: string) => digits.map((d) => world('hand' + side).distanceTo(world(d + 'Tip' + side)));

for (const side of ['L', 'R'] as const) {
  for (const digit of digits) {
    const chain = [
      'hand',
      ...(digit === 'thumb' ? [] : [digit + 'Palm']),
      digit + '1',
      digit + '2',
      digit + '3',
      digit + 'Tip',
    ];
    for (let j = 1; j < chain.length; j++) {
      const name = chain[j] + side;
      assert.equal(rig.bones[name].parent, rig.bones[chain[j - 1] + side]);
      if (j < chain.length - 1)
        assert(weights[rig.boneIndex(name)] > 10, name + ' has no meaningful skin influence');
    }
  }
  apply(stance);
  const open = fromWrist(side);
  const index = world('indexTip' + side);
  const pinky = world('pinkyTip' + side);
  if (side === 'L') {
    assert(open[2] > 0.17 && open[2] < 0.23, 'open hand length');
    assert(index.distanceTo(pinky) > 0.087, 'lead fingers should fan out');
  }
  apply(withDelta(stance, REN.guard));
  const fist = fromWrist(side);
  assert(
    fist.slice(1).every((d) => d < 0.114),
    'fingers must curl back toward the palm',
  );
  assert(
    world('thumbTip' + side).distanceTo(world('middle3' + side)) < 0.044,
    'thumb must oppose across folded digits',
  );
}

let frames = 0;
const sequences = [
  REN.intro,
  REN.win,
  ...REN.moves.map((m) => m.anim),
  REN.rageMove.anim,
  REN.throwScript.attacker,
  REN.rageScript.attacker,
];
const pose = clonePose(stance);
for (const sequence of sequences) {
  const track = buildTrack(stance, sequence);
  for (let f = 0; f <= track.length; f++) {
    apply(sampleTrack(track, f, pose));
    for (const side of ['L', 'R'])
      for (const digit of digits) {
        for (const [a, b] of [
          ['1', '2'],
          ['2', '3'],
          ['3', 'Tip'],
        ]) {
          const start = digit + a + side,
            end = digit + b + side;
          const d = world(start).distanceTo(world(end));
          assert(
            Math.abs(d - rig.bind[start].distanceTo(rig.bind[end])) < 1e-6,
            end + ' stretched or detached',
          );
        }
      }
    frames++;
  }
}

// Recorded poses must reconstruct even a mid-curl after applying a different pose.
const track = buildTrack(stance, REN.throwScript.attacker);
const grab = sampleTrack(track, 24, clonePose(stance));
apply(grab);
const point = world('indexTipL');
apply(stance);
apply(clonePose(grab));
assert(point.distanceTo(world('indexTipL')) < 1e-7);
const mirror = new FighterModel(REN, 1);
assert.notEqual(mirror.rig.bones.index2L, rig.bones.index2L);
assert(!REN.model.weaponGrip);
assert([...REN.moves, REN.rageMove].every((m) => m.limb !== 'weapon' && m.fx !== 'sword'));
console.log(
  `PASS: 10 digits, ${rig.list.length} rig nodes, ${skinIndex.count} weighted skin vertices, ${frames} frames, guard, thumb opposition, replay and mirror isolation.`,
);
