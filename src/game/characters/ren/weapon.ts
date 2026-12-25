import * as THREE from 'three';
import type { AccessoryKit } from '../../model/kit';
import { hamonTexture } from './materials';

const Z = new THREE.Vector3(0, 0, 1);

function alongZ(mesh: THREE.Mesh, z: number) {
  mesh.rotation.x = Math.PI / 2;
  mesh.position.z = z;
  return mesh;
}

/** Katana components retain their own materials and readable silhouette at every quality level. */
export function buildKatana(kit: AccessoryKit) {
  const { uGold, uCloth, uIvory } = kit.colors;
  const gold = kit.metal(uGold, 0.27);
  const darkMetal = kit.metal('#252b35', 0.38);
  const hilt = new THREE.Group();
  const core = kit.std(uIvory, 0.66);
  const ito = kit.std(uCloth.clone().multiplyScalar(0.7), 0.84);
  hilt.add(alongZ(kit.mesh(new THREE.CylinderGeometry(0.0165, 0.0175, 0.205, 12), core), -0.032));

  // Two crossing silk braids leave small diamonds of ray-skin visible underneath.
  for (const sign of [-1, 1]) {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= 120; i++) {
      const t = i / 120;
      const a = sign * t * Math.PI * 2 * 5;
      points.push(new THREE.Vector3(Math.cos(a) * 0.018, Math.sin(a) * 0.017, -0.13 + t * 0.192));
    }
    hilt.add(kit.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 120, 0.0035, 5, false), ito));
  }
  for (const [z, r] of [[-0.141, 0.019], [0.071, 0.0205]]) {
    hilt.add(alongZ(kit.mesh(new THREE.CylinderGeometry(r, r, 0.018, 16), gold), z));
  }
  // Pierced sunburst guard, 7.8 cm across, and habaki collar.
  hilt.add(kit.mesh(new THREE.TorusGeometry(0.034, 0.005, 8, 32), gold));
  hilt.children[hilt.children.length - 1].position.z = 0.087;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const spoke = kit.mesh(new THREE.BoxGeometry(0.024, 0.005, 0.006), gold);
    spoke.position.set(Math.cos(a) * 0.019, Math.sin(a) * 0.019, 0.087);
    spoke.rotation.z = a;
    hilt.add(spoke);
  }
  const collar = kit.mesh(new THREE.BoxGeometry(0.012, 0.039, 0.031), gold);
  collar.position.z = 0.108;
  hilt.add(collar);

  const sword = new THREE.Group();
  sword.add(hilt);
  const profile = new THREE.Shape();
  profile.moveTo(0, -0.018);
  profile.quadraticCurveTo(0.4, -0.021, 0.707, 0.01);
  profile.lineTo(0.79, 0.047);
  profile.quadraticCurveTo(0.54, 0.042, 0, 0.02);
  profile.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(profile, { depth: 0.006, bevelEnabled: true, bevelSegments: 1, steps: 1, bevelSize: 0.0015, bevelThickness: 0.0007, curveSegments: 26 });
  bladeGeo.rotateY(-Math.PI / 2);
  bladeGeo.translate(0.003, 0, 0.12);
  const hamon = hamonTexture();
  if (hamon) {
    hamon.wrapS = hamon.wrapT = THREE.RepeatWrapping;
    hamon.repeat.set(1.25, 1);
  }
  const steel = new THREE.MeshPhysicalMaterial({
    color: '#c6d4df', map: hamon, metalness: 0.95, roughness: 0.2, clearcoat: 0.35,
    clearcoatRoughness: 0.12, envMapIntensity: 1.9,
  });
  sword.add(kit.mesh(bladeGeo, steel));

  const edge = kit.std('#dceeff', 0.18, 0.8);
  for (const side of [-1, 1]) {
    const temper: THREE.Vector3[] = [];
    const ridge: THREE.Vector3[] = [];
    for (let i = 0; i <= 70; i++) {
      const t = i / 70;
      const z = t * 0.72;
      const curve = 0.032 * t * t;
      temper.push(new THREE.Vector3(side * 0.0048, -0.008 + curve + Math.sin(t * 72) * 0.002, 0.12 + z));
      ridge.push(new THREE.Vector3(side * 0.0044, 0.01 + curve, 0.12 + z));
    }
    sword.add(kit.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(temper), 80, 0.001, 4, false), edge));
    sword.add(kit.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ridge), 70, 0.0006, 4, false), darkMetal));
  }
  sword.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
  kit.attach('handR', sword, [-0.628, 0.975, 0.008]);

  const saya = new THREE.Group();
  const lacquer = new THREE.MeshStandardMaterial({ color: kit.colors.uSash, metalness: 0.12, roughness: 0.24 });
  const scabbard = alongZ(kit.mesh(new THREE.CapsuleGeometry(0.024, 0.72, 6, 12), lacquer), 0.382);
  scabbard.scale.x = 0.65;
  saya.add(scabbard);
  for (const z of [0.015, 0.735]) {
    const rim = kit.mesh(new THREE.TorusGeometry(0.024, 0.0035, 6, 24), gold);
    rim.position.z = z;
    rim.scale.x = 0.68;
    saya.add(rim);
  }
  const opening = kit.mesh(new THREE.CircleGeometry(0.0205, 16), kit.std('#100b0b', 0.8));
  opening.position.z = -0.002;
  opening.rotateY(Math.PI);
  saya.add(opening);
  const sheathed = hilt.clone();
  sheathed.position.z = -0.118;
  saya.add(sheathed);
  saya.quaternion.setFromUnitVectors(Z, new THREE.Vector3(0.1, -0.27, -0.96).normalize());
  kit.attach('hips', saya, [0.185, 1.04, -0.02]);
  kit.weapon = { object: sword, base: [0, 0, 0.13], tip: [0, 0.044, 0.91], sheathed };
}