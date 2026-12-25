// Bends a rigged hand so that its fingertips land where the plan says. All lengths in metres, life size.
// World axes: x along the keyboard, y up, z towards the player; the front edge of the keys is z = 0.
import { Matrix4, Quaternion, SkinnedMesh, Vector3, type Bone, type Object3D } from 'three';
import type { Pose } from '../hands';
import { clamp, type Hand } from '../util';

export const KEY = 0.0235;                                      // width of a white key
export const FRONT = 0.05;                                      // white part in front of the black keys
const FINGERS = ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const JOINTS = ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];
const CURL = [0.97, 0.83, 0.79, 0.83, 0.93];                    // how much of its length a relaxed finger uses
const OPEN = [[1.15, 0.75], [0.42, 0.3], [0.24, 0.24], [0.28, 0.36], [0.3, 0.78]]; // how far each opens to the thumb side and away, in radians
const DEEP = 0.085;
const PAD = 0.0075;                                             // tip joint to skin

interface Joint { bone: Bone; pos: Vector3; rot: Quaternion }
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const basis = (dir: Vector3, up: Vector3) => {                  // rotation whose -z is dir and whose y is close to up
  const z = dir.clone().negate(), x = up.clone().cross(z).normalize(), y = z.clone().cross(x);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
};

export class HandRig {
  private wrist: Joint; private chains: Joint[][]; private meta: Joint[];
  private toWorld = new Quaternion(); private side: number; private len: number[]; private press = [0, 0, 0, 0, 0];
  /** Where each fingertip ended up, for the number badges. */
  readonly tips = FINGERS.map(() => new Vector3());
  /** Wrist position and the way the forearm leaves it, for the sleeve. */
  readonly arm = { pos: new Vector3(), dir: new Vector3() };

  constructor(readonly root: Object3D, readonly hand: Hand) {
    this.side = hand === 'R' ? 1 : -1;
    root.traverse(o => { if (o instanceof SkinnedMesh) o.frustumCulled = false; });
    const get = (name: string): Joint => {
      const bone = root.getObjectByName(name) as Bone; bone.matrixAutoUpdate = false;
      return { bone, pos: bone.position.clone(), rot: bone.quaternion.clone() };
    };
    this.wrist = get('wrist');
    this.meta = FINGERS.slice(1).map(f => get(`${f}-metacarpal`));
    this.chains = FINGERS.map((f, i) => (i ? JOINTS : ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip']).map(j => get(`${f}-${j}`)));
    this.len = this.chains.map(c => c[0].pos.distanceTo(c[1].pos) + c[1].pos.distanceTo(c[2].pos) + c[2].pos.distanceTo(c[3].pos));
    // palm axes in the model: fingers along knuckle - wrist, across from index to little finger
    const mid = this.chains[2][0].pos, fwd = mid.clone().sub(this.wrist.pos); fwd.normalize();
    const across = this.chains[4][0].pos.clone().sub(this.chains[1][0].pos).multiplyScalar(this.side), up = across.cross(fwd).normalize();
    this.toWorld.copy(basis(new Vector3(0, 0, -1), Y)).multiply(basis(fwd, up).invert());
  }
  private put(j: Joint, pos: Vector3, rot: Quaternion) { j.bone.matrix.compose(pos, rot, ONE); }

  /**
   * Places the hand as one rigid body and bends the fingers towards their keys. Bones never change length: a finger
   * slides along its key to where it reaches comfortably, and if that is not enough the whole hand moves.
   */
  pose(p: Pose, dt = 1) {
    const { side } = this, bases = this.chains.map(c => c[0].pos), knuckle = this.chains[2][0].pos;
    p.tips.forEach((t, i) => { this.press[i] += ((t.down ? 1 : 0) - this.press[i]) * Math.min(1, dt * 28); });
    const palm = new Quaternion().setFromAxisAngle(Y, -side * (0.03 - p.under * 0.14)).multiply(new Quaternion().setFromAxisAngle(Z, -side * 0.05));
    const rot = palm.clone().multiply(this.toWorld), rel = bases.map(b => b.clone().sub(knuckle).applyQuaternion(rot));
    const at = new Vector3(p.x * KEY + side * 0.002, 0.036 + p.lift * 0.03 + p.under * 0.006, 0.012), goal = p.tips.map(() => new Vector3());
    for (let round = 0; round < 8; round++) {
      let dx = 0, dz = 0, n = 0;
      p.tips.forEach((t, i) => {
        const base = rel[i].clone().add(at), rest = p.x + side * (i - 2) * 0.93, max = this.len[i] * 0.985;
        const x = (rest + (t.x - rest) * t.w) * KEY, y = PAD + t.b * t.w * 0.0115 + 0.011 * (1 - t.w) + 0.006 - this.press[i] * 0.009 + p.lift * 0.028, h = y - base.y;
        // sideways: only as far as this finger opens
        const out = (x - base.x) * side, lim = Math.sin(out < 0 ? OPEN[i][0] : OPEN[i][1]) * max, side2 = clamp(out, -lim, lim);
        if (t.w > 0) { dx += (out - side2) * side * t.w; n += t.w; }
        const flat = side2 * side2 + h * h, reach = (l: number) => Math.sqrt(Math.max(1e-6, l * l - flat));
        let z = base.z - reach(this.len[i] * CURL[i]);
        const near = -0.011 - (FRONT - 0.002) * t.b;                                   // must lie on the key: past its front edge
        if (z > near) z = Math.max(near, base.z - reach(max));
        if (z > near) dz = Math.max(dz, (z - near) * t.w);
        if (z < -DEEP) z = Math.min(-DEEP, base.z - 0.015);                            // curl rather than run into the fallboard
        goal[i].set(base.x + side2 * side, y, z);
      });
      if (n) at.x += dx / n; at.z -= dz;
      if (Math.abs(dx) + dz < 2e-4) break;
    }
    const place = (v: Vector3) => v.clone().sub(knuckle).applyQuaternion(rot).add(at);
    for (const j of [this.wrist, ...this.meta]) this.put(j, place(j.pos), rot.clone().multiply(j.rot));
    this.arm.pos.copy(place(this.wrist.pos)); this.arm.dir.set((at.x - this.arm.pos.x) * -1.2, -0.02, 0.12).normalize();
    const up = Y.clone().applyQuaternion(palm);
    this.chains.forEach((c, i) => this.finger(c, place(c[0].pos), goal[i], i ? up : new Vector3(-side * 0.9, 0.75, 0.1).normalize(), i === 0, rot));
    this.tips.forEach((v, i) => v.setFromMatrixPosition(this.chains[i][3].bone.matrix));
    this.root.updateMatrixWorld(true);
  }
  /** Three segments from `base` to `goal`, bending away from `pole`; the last joint follows the middle one, as in a real finger. */
  private finger(c: Joint[], base: Vector3, goal: Vector3, pole: Vector3, thumb: boolean, rot: Quaternion) {
    const [a, b, d] = [0, 1, 2].map(k => c[k].pos.distanceTo(c[k + 1].pos));
    const line = goal.clone().sub(base), dist = Math.min(line.length(), (a + b + d) * 0.99);
    const f = line.normalize(), n = pole.clone().addScaledVector(f, -pole.dot(f)).normalize();
    const follow = thumb ? 0.8 : 0.6;
    const end = (t: number): [number, number] => [a + b * Math.cos(t) + d * Math.cos(t * (1 + follow)), -b * Math.sin(t) - d * Math.sin(t * (1 + follow))];
    let lo = 0, hi = thumb ? 1.3 : 1.75;
    for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2, [x, y] = end(m); if (Math.hypot(x, y) > dist) lo = m; else hi = m; }
    const t = (lo + hi) / 2, [ex, ey] = end(t), lift = -Math.atan2(ey, ex), p = base.clone();
    [lift, lift - t, lift - t * (1 + follow)].forEach((ang, k) => {
      const dir = f.clone().multiplyScalar(Math.cos(ang)).addScaledVector(n, Math.sin(ang)), dorsal = n.clone().multiplyScalar(Math.cos(ang)).addScaledVector(f, -Math.sin(ang));
      // turn the joint from how the model holds it to how it should be held
      const bindDir = c[k + 1].pos.clone().sub(c[k].pos).normalize(), bindUp = Y.clone().applyQuaternion(c[k].rot);
      const turn = basis(dir, dorsal).multiply(basis(bindDir, bindUp).invert()), q = turn.clone().multiply(c[k].rot);
      this.put(c[k], p, k || !thumb ? q : q.slerp(rot.clone().multiply(c[k].rot), 0.25));
      p.addScaledVector(dir, [a, b, d][k]);
      if (k === 2) this.put(c[3], p, turn.multiply(c[3].rot));
    });
  }
}
const ONE = new Vector3(1, 1, 1);
