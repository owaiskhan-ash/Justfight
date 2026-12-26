/** Structural, rig, palette and live-combat regression checks for every registered fighter. */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ROSTER } from '../src/game/characters/roster';
import { FighterModel } from '../src/game/model/fighterModel';
import { EMPTY_COMMAND, Fighter, moveTotal } from '../src/game/combat/fighter';
import { Match, type Controller } from '../src/game/combat/match';
import { BASE_POSE, buildTrack, clonePose, sampleTrack, withDelta } from '../src/game/anim/pose';
import { POSE_KEYS, type CharacterDef, type MoveDef } from '../src/game/types';

const idle: Controller = { command: () => ({ ...EMPTY_COMMAND }) };
const models = new Map<string, FighterModel>();
let attacks = 0;
let poses = 0;
let weaponSamples = 0;
const point = new THREE.Vector3();
const end = new THREE.Vector3();

function model(c: CharacterDef, slot: number, palette = 0) {
  const key = `${c.id}-${slot}-${palette}`;
  let result = models.get(key);
  if (!result) {
    result = new FighterModel(c, palette, 0);
    models.set(key, result);
  }
  return result;
}

function setup(a: CharacterDef, b: CharacterDef) {
  const fighters: [Fighter, Fighter] = [new Fighter(a, model(a, 0), 0), new Fighter(b, model(b, 1), 1)];
  const match = new Match(fighters, [idle, idle], { roundsToWin: 2, roundSeconds: 60, training: false });
  match.phase = 'fight';
  match.timer = 3600;
  fighters[0].pos.set(-0.45, 0, 0);
  fighters[1].pos.set(0.45, 0, 0);
  fighters[1].noGuard = true;
  return { match, a: fighters[0], b: fighters[1] };
}

function checkMove(c: CharacterDef, move: MoveDef) {
  assert(move.startup > 0 && move.active > 0 && move.recovery >= 0, `${c.id}/${move.id}: invalid timing`);
  assert(move.reach > 0 && move.height[1] > move.height[0], `${c.id}/${move.id}: invalid volume`);
  for (let i = 1; i < move.anim.length; i++) assert(move.anim[i].f >= move.anim[i - 1].f, `${c.id}/${move.id}: unsorted animation`);
  for (const id of Object.values(move.follow ?? {})) assert(c.moves.some((m) => m.id === id), `${c.id}: missing follow-up ${id}`);
  if (move.limb === 'weapon') assert(c.model.weaponGrip, `${c.id}: weapon move without grip rig`);
  const opponent = ROSTER.find((o) => o.id !== c.id)!;
  const { match, a, b } = setup(c, opponent);
  if (move.air) { a.pos.y = 0.75; a.vel.y = 0.06; }
  a.startMove(move);
  for (let i = 0; i < move.startup + move.active + 5; i++) match.step();
  assert(b.hp < b.maxHp, `${c.id}/${move.id}: never connected at close range`);
  assert(match.events.some((e) => e.type === 'hit'), `${c.id}/${move.id}: no hit event`);
  attacks++;
}

const ids = new Set<string>();
for (const c of ROSTER) {
  assert(!ids.has(c.id), `Duplicate fighter ID ${c.id}`);
  ids.add(c.id);
  assert(c.palettes.length >= 2, `${c.id}: missing mirror palette`);
  for (const palette of c.palettes) for (const name of c.model.uniforms) assert(palette.colors[name], `${c.id}/${palette.name}: ${name} missing`);
  assert(new Set(c.moves.map((m) => m.id)).size === c.moves.length, `${c.id}: duplicate move IDs`);
  for (const move of c.moves) checkMove(c, move);

  const visual = model(c, 0);
  const base = withDelta(BASE_POSE, c.stance);
  const pose = clonePose(base);
  const sequences = [...c.moves.map((m) => m.anim), c.intro, c.win, c.throwScript.attacker, c.rageScript.attacker];
  for (const seq of sequences) {
    const track = buildTrack(base, seq);
    for (let f = 0; f <= track.length; f += Math.max(1, Math.floor(track.length / 24))) {
      sampleTrack(track, f, pose);
      for (const key of POSE_KEYS) assert(pose[key].every(Number.isFinite), `${c.id}/${key}: NaN pose at ${f}`);
      visual.rig.apply(pose);
      visual.group.position.set(0, 0, 0);
      visual.group.rotation.set(0, 0, 0);
      visual.group.updateMatrixWorld(true);
      for (const bone of visual.rig.list) assert(bone.matrixWorld.elements.every(Number.isFinite), `${c.id}/${bone.name}: invalid transform`);
      if (c.model.weaponGrip) {
        visual.weaponPoint(0, point);
        visual.weaponPoint(1, end);
        assert(point.toArray().every(Number.isFinite) && end.toArray().every(Number.isFinite));
        assert(Math.abs(point.distanceTo(end) - 0.78124) < 0.003, `${c.id}: blade detached/scaled`);
        weaponSamples++;
      }
      poses++;
    }
  }

  const opposite = model(c, 1, 1);
  assert(opposite.def.id === c.id);
  for (const m of [...c.moves, c.rageMove]) assert(moveTotal(m) > m.startup);
  const opponent = ROSTER.find((o) => o.id !== c.id)!;
  const { match, a, b } = setup(c, opponent);
  a.hp = 30;
  a.rage = true;
  a.startMove(c.rageMove);
  for (let i = 0; i < c.rageMove.startup + c.rageScript.total + 45; i++) match.step();
  assert(match.cine === null, `${c.id}: Rage cinematic never ended`);
  assert(b.hp < b.maxHp - 35, `${c.id}: Rage cinematic failed to deal damage`);
}

console.log(`PASS: ${ROSTER.length} fighters, ${attacks} attacks, ${poses} sampled poses, ${weaponSamples} rigid-blade checks, both palettes and every Rage cinematic.`);