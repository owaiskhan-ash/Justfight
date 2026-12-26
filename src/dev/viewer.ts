/**
 * Dev-only model / animation viewer: `npm run dev` then open /viewer.html?c=raja&view=front
 * Params: c=raja|magnus|ren|all, view=front|side|back|face|q|handL|handR|portrait, move=<id>, f=<frame>, shells=N, pal=0|1
 */
import * as THREE from 'three';
import { ROSTER, characterById } from '../game/characters/roster';
import { FighterModel } from '../game/model/fighterModel';
import { BASE_POSE, buildTrack, clonePose, sampleTrack, withDelta } from '../game/anim/pose';

const q = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#1a2430');
const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.05, 100);
const key = new THREE.DirectionalLight('#fff1dd', 2.6);
key.position.set(2, 4, 3);
key.castShadow = true;
key.shadow.mapSize.set(2048,2048);
Object.assign(key.shadow.camera, {left:-2,right:2,top:2.5,bottom:-2.5});
key.shadow.camera.updateProjectionMatrix();
key.shadow.normalBias = .003;
key.shadow.bias = -.00012;
scene.add(key);
const rim = new THREE.DirectionalLight('#6fa8ff', 2.2);
rim.position.set(-3, 2, -2);
scene.add(rim);
scene.add(new THREE.HemisphereLight('#c9e4ff', '#685044', 1.3));
const bounce = new THREE.DirectionalLight('#ffe5d0', 1.1);
bounce.position.set(-2,1,4);
scene.add(bounce);
const floor = new THREE.Mesh(new THREE.CircleGeometry(4, 48), new THREE.MeshStandardMaterial({ color: '#3a3f46' }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const gallery = q.get('gallery');
if (gallery) scene.background = new THREE.Color('#2a3442');
const which = gallery ?? q.get('c') ?? 'both';
const defs = which === 'both' || which === 'all' ? ROSTER : [characterById(which)];
const t0 = performance.now();
const models = defs.map((def, i) => {
  const m = new FighterModel(def, Number(q.get('pal') ?? 0), Number(q.get('shells') ?? 14));
  m.group.position.x = defs.length > 1 ? (i - (defs.length - 1) / 2) * 1.5 : 0;
  scene.add(m.group, m.world);
  const stance = withDelta(BASE_POSE, def.stance);
  const pose = clonePose(stance);
  const moveId = q.get('move');
  if (moveId) {
    const mv =
      moveId === 'rage'
        ? def.rageMove
        : def.moves.find((x) => x.id === moveId) ?? null;
    const keys = mv
      ? mv.anim
      : moveId === 'intro'
        ? def.intro
        : moveId === 'win'
          ? def.win
          : moveId === 'throw'
            ? def.throwScript.attacker
            : moveId === 'ragecine'
              ? def.rageScript.attacker
              : moveId === 'crouch'
                ? [{ f: 0, p: def.crouch }]
                : [{ f: 0, p: def.guard }];
    sampleTrack(buildTrack(stance, keys), Number(q.get('f') ?? 0), pose);
  }
  if (q.has('curl')) {
    const c = Number(q.get('curl'));
    pose.fingersL = pose.fingersR = [c, 1-c, c];
  }
  m.rig.apply(pose);
  return m;
});
const buildMs = performance.now() - t0;

const view = q.get('view') ?? 'front';
const single = defs.length === 1;
if (view === 'front') camera.position.set(0, 1.25, single ? 4.6 : 3 + defs.length * 1.5);
if (view === 'side') camera.position.set(single ? 4.6 : 0, 1.25, single ? 0 : 6);
if (view === 'back') camera.position.set(0, 1.4, single ? -4.6 : -6);
if (view === 'q') camera.position.set(2.6, 1.5, 3.6);
camera.lookAt(0, 1.05, 0);
if (view === 'face') {
  models[0].group.updateMatrixWorld(true);
  const h = models[0].boneWorld('head', new THREE.Vector3());
  camera.position.set(h.x + 0.42, h.y + 0.12, h.z + 1.15);
  camera.lookAt(h.x, h.y + 0.02, h.z + 0.08);
  camera.fov = 28;
  camera.updateProjectionMatrix();
}
if (view === 'handL' || view === 'handR' || view === 'portrait') {
  const m = models[0];
  m.group.updateMatrixWorld(true);
  const head = view === 'portrait';
  const h = m.boneWorld(head ? 'head' : (m.rig.bones[`middle1${view[4]}`] ? `middle1${view[4]}` : view), new THREE.Vector3());
  if (head) h.add(new THREE.Vector3(0,-.126,.11));
  const yaw = Number(q.get('yaw') ?? 0) * Math.PI/180;
  const pitch = Number(q.get('pitch') ?? 0) * Math.PI/180;
  const d = Number(q.get('dist') ?? (head ? 1.72 : .51));
  camera.position.setFromSphericalCoords(d,Math.PI/2-pitch,yaw).add(h);
  camera.lookAt(h);
}
if (view === 'side' && !single) models.forEach((m) => (m.group.rotation.y = Math.PI / 2));

/** every move at its first active frame, side view, in a grid */
function renderGallery() {
  const def = defs[0];
  const m = models[0];
  m.group.position.set(0, 0, 0);
  const stance = withDelta(BASE_POSE, def.stance);
  const items: [string, ReturnType<typeof buildTrack>, number][] = [
    ['stance', buildTrack(stance, [{ f: 0, p: {} }]), 0],
    ['crouch', buildTrack(stance, [{ f: 0, p: def.crouch }]), 0],
    ['guard', buildTrack(stance, [{ f: 0, p: def.guard }]), 0],
    ...def.moves.map((mv) => [mv.id, buildTrack(stance, mv.anim), mv.startup] as [string, ReturnType<typeof buildTrack>, number]),
    ['rage', buildTrack(stance, def.rageMove.anim), def.rageMove.startup],
    ['win', buildTrack(stance, def.win), 24],
  ];
  const cols = 6;
  const rows = Math.ceil(items.length / cols);
  const w = innerWidth / cols;
  const h = innerHeight / rows;
  renderer.setScissorTest(true);
  camera.aspect = w / h;
  camera.fov = 30;
  camera.position.set(-4.6, 1.25, 1.2);
  camera.lookAt(0, 1.05, 0.15);
  camera.updateProjectionMatrix();
  const pose = clonePose(stance);
  const labels = document.createElement('div');
  labels.style.cssText = 'position:fixed;inset:0;pointer-events:none;font:14px monospace;color:#ffd';
  document.body.appendChild(labels);
  items.forEach(([name, track, frame], i) => {
    sampleTrack(track, frame, pose);
    m.rig.apply(pose);
    m.rig.swayTail(1, 0, 0);
    m.group.updateMatrixWorld(true);
    m.resetCloth();
    for (let k = 0; k < 20; k++) m.update(1 / 60, k / 60);
    const x = (i % cols) * w;
    const y = innerHeight - (Math.floor(i / cols) + 1) * h;
    renderer.setViewport(x, y, w, h);
    renderer.setScissor(x, y, w, h);
    renderer.render(scene, camera);
    const tag = document.createElement('span');
    tag.textContent = `${name} @${frame}`;
    tag.style.cssText = `position:absolute;left:${x + 6}px;top:${Math.floor(i / cols) * h + 4}px`;
    labels.appendChild(tag);
  });
}

let frames = 0;
const loop = () => {
  if (gallery) {
    renderGallery();
    (window as unknown as { __ready: string }).__ready = `gallery ${defs[0].id}`;
    return;
  }
  const time = performance.now() / 1000;
  for (const m of models) {
    m.group.updateMatrixWorld(true);
    m.update(1 / 60, time);
  }
  renderer.render(scene, camera);
  if (++frames < 3) requestAnimationFrame(loop);
  else {
    const info = models.map((m) => {
      const g = (m.group.children.find((c) => (c as THREE.SkinnedMesh).isSkinnedMesh) as THREE.SkinnedMesh).geometry;
      return `${m.def.id}: ${g.getAttribute('position').count} verts`;
    });
    (window as unknown as { __ready: string }).__ready = `${info.join(', ')}, built in ${buildMs.toFixed(0)}ms`;
  }
};
Promise.all(defs.map((def) => def.model.surface?.ready)).then(loop);
