import { readFileSync } from 'node:fs';
import { Bone, Group, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { HandRig, KEY } from '../src/lib/draw/handrig';
import { planHand, poseAtTime } from '../src/lib/hands';
import { PIECES } from '../src/lib/pieces';
import { fingerAll } from '../src/lib/fingering';

function rig(hand: 'L' | 'R') {                      // the skeleton of the real model, without its skin
  const b = readFileSync(`public/hands/${hand === 'L' ? 'left' : 'right'}.glb`), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()), root = new Group();
  for (const n of j.nodes) if (n.rotation) { const o = new Bone(); o.name = n.name; o.position.fromArray(n.translation); o.quaternion.fromArray(n.rotation); root.add(o); }
  return { rig: new HandRig(root, hand), at: (name: string) => new Vector3().setFromMatrixPosition(root.getObjectByName(name)!.matrix) };
}
const BONES = ['index-finger-phalanx-proximal', 'index-finger-phalanx-intermediate', 'index-finger-phalanx-distal', 'index-finger-tip'];

describe.each(['L', 'R'] as const)('drawn hand %s', hand => {
  const { rig: r, at } = rig(hand), sizes = () => BONES.slice(1).map((b, i) => at(b).distanceTo(at(BONES[i])));
  it('reaches its keys in every built-in piece without stretching or jumping', () => {
    let notes = 0, missed = 0, size: number[] | null = null; const far: string[] = [];
    for (const p of PIECES) {
      const sc = p.make(); fingerAll(sc); if (!sc.notes.some(n => n.hand === hand)) continue;
      const plan = planHand(sc, hand); let last: Vector3 | null = null;
      for (let t = 0; t < sc.end; t += 1 / 60) {
        const pose = poseAtTime(plan, t)!; r.pose(pose, 1 / 60);
        const now = sizes(); size ??= now; now.forEach((v, i) => expect(v).toBeCloseTo(size![i], 6));
        const w = at('wrist'); if (last && w.distanceTo(last) > 0.05) far.push(`${p.title} ${t.toFixed(2)}`); last = w;
        pose.tips.forEach((tip, i) => { if (!tip.down) return; notes++; if (Math.abs(r.tips[i].x / KEY - tip.x) > 0.45 || r.tips[i].z > 0) missed++; });
      }
    }
    expect(far).toEqual([]); expect(missed / notes).toBeLessThan(0.02);
  });
});