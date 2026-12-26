import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { Rig } from '../../anim/rig';
import type { Articulation, V3 } from '../../types';
import { clamp, clamp01, lerp } from '../../core/math';

const fingers = ['index', 'middle', 'ring', 'pinky'];
const bones: Articulation['bones'] = [];
for (const side of ['L', 'R']) {
  bones.push([`twist${side}`, `farm${side}`], [`eye${side}`, 'head']);
  for (const digit of ['thumb', ...fingers]) {
    let parent = `hand${side}`;
    // The thumb starts at its CMC joint, not at a fourth finger knuckle.
    const chain = digit === 'thumb' ? ['1', '2', '3', 'Tip'] : ['Palm', '1', '2', '3', 'Tip'];
    for (const joint of chain) {
      const name = digit + joint + side;
      bones.push([name, parent]);
      parent = name;
    }
  }
}

function frame(z: Vector3, xHint: Vector3) {
  const y = z.clone().cross(xHint).normalize();
  const x = y.clone().cross(z);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
}

function bindHand(rig: Rig, side: 'L' | 'R') {
  const sign = side === 'L' ? 1 : -1;
  const at = (name: string) => rig.bind[name + side];
  const rotation = (name: string) => rig.bones[name + side].quaternion;
  const wrist = at('hand');
  const direction = at('middle1').clone().lerp(at('ring1'), 0.4).sub(wrist).normalize();
  const radial = at('index1').clone().sub(at('pinky1'));
  const palm = frame(direction, radial);
  const invPalm = palm.clone().invert();
  const armAxis = wrist.clone().sub(at('farm')).normalize();
  const forearm = frame(armAxis, new Vector3(0, 0, 1));
  const segments = (digit: string) =>
    ['1', '2', '3'].map((j, i) => {
      const start = at(digit + j);
      const end = at(digit + (i === 2 ? 'Tip' : String(i + 2)));
      return { q: rotation(digit + j), axis: end.clone().sub(start).normalize() };
    });

  // The source mesh is a relaxed A-pose, with different bend and splay in
  // every joint. Use those actual segment axes, not a common straight bind.
  const chains = fingers.map((digit, i) => ({
    metacarpal: rotation(digit + 'Palm'),
    fan: [0.34, 0.055, -0.15, -0.4][i],
    converge: [-0.084, 0.013, 0.048, 0.1][i],
    cup: [0.044, 0.015, 0.085, 0.17][i],
    segments: segments(digit).map(({ q, axis }) => ({ q, inv: frame(axis, radial).invert() })),
  }));

  // Thumb vectors are in palm space (radial, palmar, distal). Oppose
  // across the curled fingers, keeping the tip outside of the fist.
  const open = [
    [0.68, 0.68, 0.38],
    [0.5, 0.48, 0.72],
    [0.22, 0.51, 0.83],
  ];
  const closed = [
    [0.41, 0.695, 0.595],
    [-0.288, 0.608, 0.75],
    [-0.82, 0.19, 0.539],
  ];
  const thumb = segments('thumb').map(({ q, axis }, i) => {
    const aim = ([x, y, z]: number[]) =>
      new Quaternion().setFromUnitVectors(axis, new Vector3(x, y * sign, z).normalize().applyQuaternion(palm));
    return { q, extended: aim(open[i]), opposed: aim(closed[i]) };
  });
  const e = new Euler(0, 0, 0, 'ZYX');
  const relative = new Quaternion(),
    target = new Quaternion(),
    parent = new Quaternion();

  return ([pitch, deviation, roll]: V3, [flex, splay, opposition]: V3) => {
    const curl = clamp01(flex);
    const fan = clamp(splay, -0.15, 1) * (1 - curl * curl);
    const twist = clamp(roll, -1.25, 1.72) * sign;
    rotation('twist').setFromAxisAngle(armAxis, twist * 0.66);
    e.set(sign * clamp(pitch, -1.1, 1.31), clamp(deviation, -0.5, 0.34), twist, 'ZYX');
    rotation('hand').copy(forearm).multiply(relative.setFromEuler(e)).multiply(invPalm);

    for (let i = 0; i < 4; i++) {
      const finger = chains[i];
      const cup = finger.cup * curl;
      const spread = finger.fan * fan;
      finger.metacarpal
        .copy(palm)
        .multiply(relative.setFromEuler(e.set(-sign * cup, finger.converge * curl, 0)))
        .multiply(invPalm);
      // The ulnar digits flex first. Couple the distal joint to the PIP.
      const f = curl + (i - 1.35) * 0.24 * curl * (1 - curl);
      const mcp = lerp(-0.05, 1.29, f) + cup;
      const pip = 1.6 * f;
      const dip = pip * 0.61;
      let angle = mcp;
      parent.copy(finger.metacarpal);
      for (let j = 0; j < 3; j++) {
        if (j === 1) angle += pip;
        if (j === 2) angle += dip;
        const joint = finger.segments[j];
        e.set(-sign * angle, spread, 0, 'YXZ');
        target.copy(palm).multiply(relative.setFromEuler(e)).multiply(joint.inv);
        joint.q.copy(parent).invert().multiply(target);
        parent.copy(target);
      }
    }
    parent.identity();
    for (const joint of thumb) {
      target.slerpQuaternions(joint.extended, joint.opposed, clamp01(opposition));
      joint.q.copy(parent).invert().multiply(target);
      parent.copy(target);
    }
  };
}

export const articulation: Articulation = {
  bones,
  bind(rig) {
    const left = bindHand(rig, 'L'),
      right = bindHand(rig, 'R');
    return (pose) => {
      left(pose.handLR, pose.fingersL);
      right(pose.handRR, pose.fingersR);
      const pitch = pose.head[0] + pose.neck[0] + pose.chest[0] + pose.spine[0];
      const gaze = clamp(-pitch * 0.52, -0.12, 0.14);
      rig.bones.eyeL.rotation.set(gaze, -0.02, 0);
      rig.bones.eyeR.rotation.set(gaze, 0.02, 0);
    };
  },
};
