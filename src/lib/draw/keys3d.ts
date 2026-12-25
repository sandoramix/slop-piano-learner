// A flat keyboard seen from straight above, with modelled hands on it so that fingers can really bend.
// A key is exactly as wide here as its lane in the falling notes. Finger numbers and the "move here" arrow
// are drawn on a second canvas on top.
import { asset } from '$app/paths';
import {
  CanvasTexture, Color, CylinderGeometry, DirectionalLight, BackSide, DoubleSide, Group, MeshBasicMaterial, Vector2, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, OrthographicCamera,
  VSMShadowMap, PlaneGeometry, Scene, ShadowMaterial, SkinnedMesh, SRGBColorSpace, Vector3, WebGLRenderer, type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { describeMove, type Pose } from '../hands';
import { sayNote, sayPc } from '../names.svelte';
import { clamp, isBlack, keyX, type Hand } from '../util';
import { FRONT, HandRig, KEY } from './handrig';
import type { HandView, KeysScene } from './keys';
import { handColor, pill, prep, T } from './theme';

const DEPTH = 0.112, BLACK_H = 0.0115, LOW = 21, COUNT = 88;
let models: Promise<Record<Hand, Object3D>> | null = null;
const loadModels = () => (models ??= Promise.all(['left', 'right'].map(n => new GLTFLoader().loadAsync(asset(`hands/${n}.glb` as 'hands/left.glb'))))
  .then(([l, r]) => ({ L: l.scene, R: r.scene })).catch(e => { models = null; throw e; }));

interface Actor { rig: HandRig; group: Object3D; mat: MeshStandardMaterial | MeshBasicMaterial; line?: MeshBasicMaterial; sleeve: Group }

export class Keys3D {
  private gl: WebGLRenderer; private scene = new Scene(); private cam = new OrthographicCamera(-1, 1, 1, -1, 0.01, 4);
  private white: InstancedMesh; private black: InstancedMesh; private sun = new DirectionalLight('#fff', 2.4);
  private slot = new Map<number, number>();
  private solid = new Map<Hand, Actor>(); private flat = new Map<Hand, Actor>(); private ghost = new Map<Hand, Actor>();
  private view = { W: 1, H: 1, ppm: 1, top: 0, x0: 0 };
  private gone = false; private last = 0;
  private ink = document.createElement('canvas'); private inkTex = new CanvasTexture(this.ink); private inkKey = '';
  private inkMesh = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: this.inkTex, transparent: true, depthWrite: false }));

  constructor(private canvas: HTMLCanvasElement, private over: HTMLCanvasElement) {
    this.gl = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    this.gl.outputColorSpace = SRGBColorSpace; this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = VSMShadowMap;
    const whites = Array.from({ length: COUNT }, (_, i) => LOW + i).filter(m => !isBlack(m)), blacks = Array.from({ length: COUNT }, (_, i) => LOW + i).filter(isBlack);
    this.white = new InstancedMesh(new RoundedBoxGeometry(KEY - 0.0009, 0.018, DEPTH, 2, 0.0012), new MeshStandardMaterial({ roughness: 0.32 }), whites.length);
    this.black = new InstancedMesh(new RoundedBoxGeometry(0.0125, 0.02, DEPTH - FRONT, 3, 0.0022), new MeshStandardMaterial({ roughness: 0.28 }), blacks.length);
    whites.forEach((m, i) => this.slot.set(m, i)); blacks.forEach((m, i) => this.slot.set(m, i));
    for (const m of [this.white, this.black]) { m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m); }
    // the keys never move on screen: what is pressed is shown by colour
    for (let m = LOW; m < LOW + COUNT; m++) { const blk = isBlack(m), len = blk ? DEPTH - FRONT : DEPTH; (blk ? this.black : this.white).setMatrixAt(this.slot.get(m)!, M.makeTranslation(keyX(m) * KEY, blk ? BLACK_H - 0.01 : -0.009, -DEPTH + len / 2)); }
    const floor = new Mesh(new PlaneGeometry(4, 1), new ShadowMaterial({ opacity: 0.28 })); floor.rotation.x = -Math.PI / 2; floor.position.set(1, -0.03, 0.5); floor.receiveShadow = true; this.scene.add(floor);
    this.inkMesh.rotation.x = -Math.PI / 2; this.inkTex.colorSpace = SRGBColorSpace; this.scene.add(this.inkMesh);
    this.scene.add(new HemisphereLight('#ffffff', '#8a8078', 1.5));
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 1024); this.sun.shadow.radius = 5; this.sun.shadow.blurSamples = 12; this.sun.shadow.bias = -0.002;
    this.scene.add(this.sun, this.sun.target);
    loadModels().then(m => { if (!this.gone) for (const h of ['L', 'R'] as Hand[]) { this.solid.set(h, this.actor(m[h], h, 'solid')); this.flat.set(h, this.actor(m[h], h, 'flat')); this.ghost.set(h, this.actor(m[h], h, 'ghost')); } }, e => console.warn('Hand models could not be loaded', e));
  }
  /** solid = shaded skin; flat = one see-through colour with an outline, like a drawing; ghost = where the hand goes next */
  private actor(src: Object3D, h: Hand, look: 'solid' | 'flat' | 'ghost'): Actor {
    const group = new Group(), copy = clone(src), ghost = look !== 'solid'; group.add(copy);
    const near = look === 'ghost' ? {} : { polygonOffset: true, polygonOffsetUnits: -2e5 };             // nearer in depth, so the ghost never covers the real hand
    const mat = look === 'solid' ? new MeshStandardMaterial({ roughness: 0.62, color: '#e3b196', ...near }) : new MeshBasicMaterial({ transparent: true, opacity: 0.3, ...near });
    const skins: SkinnedMesh[] = []; copy.traverse(o => { if (o instanceof SkinnedMesh) skins.push(o); });
    let line: MeshBasicMaterial | undefined;
    for (const o of skins) {
      o.material = mat; o.castShadow = o.receiveShadow = !ghost; o.renderOrder = look === 'ghost' ? 1 : 2;
      if (!ghost) continue;
      // depth first, so that where fingers overlap only the nearest shows
      const mask = new SkinnedMesh(o.geometry, new MeshBasicMaterial({ colorWrite: false, ...near })); mask.bind(o.skeleton, o.bindMatrix); mask.position.copy(o.position); mask.quaternion.copy(o.quaternion); mask.scale.copy(o.scale); mask.frustumCulled = false; mask.renderOrder = o.renderOrder - 0.5; (mask.material as MeshBasicMaterial).transparent = true; o.parent!.add(mask);
      // outline: the back of a slightly fatter hand, visible only around the edges and where one finger passes another
      line = new MeshBasicMaterial({ side: BackSide, transparent: true, ...near });
      line.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * 0.0009;'); };
      const hull = new SkinnedMesh(o.geometry, line); hull.bind(o.skeleton, o.bindMatrix); hull.position.copy(o.position); hull.quaternion.copy(o.quaternion); hull.scale.copy(o.scale); hull.frustumCulled = false; hull.renderOrder = o.renderOrder + 0.5; o.parent!.add(hull);
    }
    // a pianist's cuff and sleeve, so the arm does not end at the wrist
    const sleeve = new Group();
    for (const [r0, r1, len, from, col] of [[0.0305, 0.0315, 0.03, 0.006, '#f4f1ea'], [0.034, 0.043, 0.3, 0.02, '#17171a']] as [number, number, number, number, string][]) {
      const geo = new CylinderGeometry(r1, r0, len, 40, 1, true); geo.translate(0, from + len / 2, 0);
      const part = new Mesh(geo, ghost ? mat : new MeshStandardMaterial({ color: col, roughness: 0.9, side: DoubleSide })); part.castShadow = !ghost; part.receiveShadow = !ghost; part.scale.z = 0.74; sleeve.add(part);
    }
    if (ghost) sleeve.clear();
    group.add(sleeve); group.visible = false; this.scene.add(group);
    return { rig: new HandRig(copy, h), group, mat, line, sleeve };
  }
  private move(a: Actor, pose: Pose, dt = 1) { a.rig.pose(pose, dt); a.sleeve.position.copy(a.rig.arm.pos); a.sleeve.quaternion.setFromUnitVectors(UP, a.rig.arm.dir); }
  dispose() {
    this.gone = true; for (const m of [this.white, this.black]) { m.geometry.dispose(); (m.material as MeshStandardMaterial).dispose(); m.dispose(); }
    this.gl.dispose(); this.gl.forceContextLoss();
  }

  /** World point to canvas pixels. */
  private at(v: Vector3): [number, number] { const w = this.view; return [(v.x - w.x0) * w.ppm, (w.top + v.z) * w.ppm]; }

  draw(s: KeysScene, withHands: boolean) {
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight; if (W < 10 || H < 10) return;
    const dt = Math.min(0.1, (s.now - this.last) / 1000); this.last = s.now;
    const size = this.gl.getSize(SIZE); const dpr = Math.min(2, devicePixelRatio || 1);
    if (size.x !== W || size.y !== H || this.gl.getPixelRatio() !== dpr) { this.gl.setPixelRatio(dpr); this.gl.setSize(W, H, false); }
    // room below for the fingers, or for the whole hand (palm); when space is short, the far end of the keys is cut off, as under a fallboard
    const ppm = W / (s.cam.n * KEY), top = clamp((H * (withHands ? (s.palm ? 0.6 : 0.87) : 1)) / ppm, withHands ? 0.08 : 0.04, DEPTH + 0.001);
    this.view = { W, H, ppm, top, x0: s.cam.x0 * KEY };    const c = this.cam, half = W / ppm / 2, mid = this.view.x0 + half, dir = UP;
    c.left = -half; c.right = half; c.top = 0; c.bottom = -H / ppm;
    c.position.copy(new Vector3(mid, 0, 0)).add(new Vector3(0, 1, -top));
    c.up.set(0, 0, -1); c.lookAt(c.position.clone().sub(dir)); c.updateProjectionMatrix();
    this.sun.position.set(mid - 0.25, 0.7, -0.22); this.sun.target.position.set(mid, 0, 0.02);
    const sh = this.sun.shadow.camera; sh.left = -half - 0.1; sh.right = half + 0.1; sh.top = 0.25; sh.bottom = -0.3; sh.near = 0.1; sh.far = 1.6; sh.updateProjectionMatrix();

    this.paintKeys(s);
    const cast = s.flat ? this.flat : this.solid;
    for (const a of [...this.solid.values(), ...this.flat.values(), ...this.ghost.values()]) a.group.visible = false;
    if (withHands) for (const h of s.hands) {
      const a = cast.get(h.hand); if (!a) continue;
      a.group.visible = true; this.move(a, h.pose, dt); if (s.flat) { a.mat.color.set(C2.set(handColor(h.hand)).lerp(C.set('#ffffff'), 0.55)); a.mat.opacity = h.dim ? 0.2 : 0.9; a.line!.color.set('#101012'); a.line!.opacity = h.dim ? 0.3 : 0.9; }
      else { a.mat.transparent = !!h.dim; a.mat.opacity = h.dim ? 0.35 : 1; }
      const g = this.ghost.get(h.hand)!;
      if (h.next && !h.dim) { g.group.visible = true; this.move(g, h.next.pose); g.mat.color.set(handColor(h.hand)); g.mat.opacity = s.flat ? 0.1 : 0.1 + 0.22 * h.next.near; g.line!.color.set(handColor(h.hand)); g.line!.opacity = 0.35 + 0.6 * h.next.near; }
    }
    this.print(s, withHands);
    this.gl.render(this.scene, c);
    this.labels(s, withHands);
  }

  private paintKeys(s: KeysScene) {
    for (let m = LOW; m < LOW + COUNT; m++) {
      const blk = isBlack(m), mk = s.marks.get(m); C.set(blk ? T.keyB : T.keyW);
      if (mk) { const a = mk.kind === 'ahead' ? 0.3 : mk.kind === 'hint' ? 0.55 : s.calm || mk.kind !== 'target' ? 0.95 : 0.86 + 0.12 * Math.sin(s.now / 230); C.lerp(C2.set(mk.color), a); }
      else if (s.held.has(m)) C.lerp(C2.set(blk ? '#ffffff' : '#000000'), 0.3);
      (blk ? this.black : this.white).setColorAt(this.slot.get(m)!, C);
    }
    this.white.instanceColor!.needsUpdate = this.black.instanceColor!.needsUpdate = true;
  }
  /** Names are printed on the keys themselves, so hands pass over them. */
  private print(s: KeysScene, withHands: boolean) {
    const { ppm, x0, W } = this.view, w = KEY * ppm, H = 26, d = H / ppm, dpr = 2;
    const items: [number, number, string, string, number][] = [];
    for (let m = LOW; m < LOW + COUNT; m++) {
      const blk = isBlack(m), x = (keyX(m) * KEY - x0) * ppm; if (x < -w || x > W + w) continue;
      const mk = s.marks.get(m), col = mk && mk.kind !== 'ahead' ? T.onHand : T.keyInk;
      if (blk) continue;
      if (mk?.label && !withHands) items.push([x, 0, mk.label, col, clamp(w * (mk.label.length > 1 ? 1.2 / mk.label.length : 0.6), 10, 20)]);
      else if (s.labels !== 'none' && (m % 12 === 0 || (s.labels === 'all' && w >= 15))) { const name = s.labels === 'all' && w < 38 ? sayPc(m) : sayNote(m); items.push([x, 0, name, col, clamp(w * 1.5 / name.length, 8, 14)]); }
    }
    this.inkMesh.position.set(x0 + W / ppm / 2, 0.0006, -d / 2 - 0.002); this.inkMesh.scale.set(W / ppm, d, 1);
    const key = JSON.stringify([items, W, T.font, document.fonts.status]); if (key === this.inkKey) return; this.inkKey = key;
    if (this.ink.width !== W * dpr) { this.ink.width = W * dpr; this.ink.height = H * dpr; this.inkTex.dispose(); }
    const g = this.ink.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [x, , text, col, size] of items) { g.fillStyle = col; g.font = `650 ${size}px ${T.font}`; g.fillText(text, x, H * 0.55); }
    this.inkTex.needsUpdate = true;
  }
  private labels(s: KeysScene, withHands: boolean) {
    const p = prep(this.over); if (!p) return;
    const { g, W, H } = p, w = KEY * this.view.ppm; g.clearRect(0, 0, W, H);
    if (!withHands) for (const [m, mk] of s.marks) if (mk.label && isBlack(m)) {
      g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = mk.kind === 'ahead' ? '#fff' : T.onHand; g.font = `700 ${clamp(w * 0.6 * (mk.label.length > 1 ? 1.4 / mk.label.length : 0.7), 9, 16)}px ${T.font}`;
      g.fillText(mk.label, (keyX(m) * KEY - this.view.x0) * this.view.ppm, this.at(P.set(0, BLACK_H, -FRONT - 0.006))[1]);
    }
    if (!withHands) return;
    for (const h of s.hands) { const a = (s.flat ? this.flat : this.solid).get(h.hand); if (a?.group.visible) this.badges(g, h, a.rig, w); }
    for (const h of s.hands) if (h.next && !h.dim && (Math.abs(h.next.move.keys) > 1 || h.next.move.kind !== 'shift')) this.arrow(g, h, W);   // for one key the outline says enough
  }
  private badges(g: CanvasRenderingContext2D, h: HandView, rig: HandRig, w: number) {
    const r = clamp(w * 0.27, 7, 13);
    h.pose.tips.forEach((t, i) => {
      const [x, y] = this.at(P.copy(rig.tips[i]).setY(rig.tips[i].y + 0.008)); g.globalAlpha = h.dim ? 0.35 : 1;
      if (t.down) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = handColor(h.hand); g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); }
      g.fillStyle = t.down ? T.onHand : 'rgb(60 28 18 / .72)'; g.font = `700 ${r * (t.down ? 1.35 : 1.2)}px ${T.font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), x, y + 0.5);
    });
    g.globalAlpha = 1;
  }
  private arrow(g: CanvasRenderingContext2D, h: HandView, W: number) {
    const { move, pose, near } = h.next!, col = handColor(h.hand), cross = move.kind === 'under' || move.kind === 'over', f = move.to.f - 1, u = (x: number) => (x * KEY - this.view.x0) * this.view.ppm;
    const from = u(cross ? h.pose.tips[f].x : h.pose.tips[2].x), to = u(cross ? keyX(move.to.midi) : pose.tips[2].x), y = this.at(P.set(0, BLACK_H, -DEPTH * 0.6))[1], bend = Math.min(26, Math.abs(to - from) * 0.25);
    g.globalAlpha = 0.45 + 0.55 * near; g.lineCap = 'round'; g.lineJoin = 'round';
    if (Math.abs(to - from) > 8) {
      const cx = (from + to) / 2, ang = Math.atan2(bend * 2, to - cx) , a = 11;
      const path = () => { g.beginPath(); g.moveTo(from, y); g.quadraticCurveTo(cx, y - bend * 2, to, y); g.moveTo(to - a * Math.cos(ang - 0.55), y - a * Math.sin(ang - 0.55)); g.lineTo(to, y); g.lineTo(to - a * Math.cos(ang + 0.55), y - a * Math.sin(ang + 0.55)); };
      path(); g.strokeStyle = 'rgb(0 0 0 / .55)'; g.lineWidth = 7; g.stroke(); path(); g.strokeStyle = col; g.lineWidth = 3.5; g.stroke();
    }
    pill(g, describeMove(move), (from + to) / 2, Math.max(14, y - bend - 12), W, col, T.onHand, 13); g.globalAlpha = 1;
  }

  /** Which key is at this point of the canvas. */
  keyAt(x: number, y: number): number | null {
    const v = this.view, u = (v.x0 + x / v.ppm) / KEY, z = y / v.ppm - v.top; if (z > 0.004 || z < -DEPTH - 0.02) return null;
    const oct = Math.floor(u / 7) * 12;
    if (z < -FRONT + 0.004) for (const pc of [1, 3, 6, 8, 10]) for (const o of [oct - 12, oct, oct + 12]) if (Math.abs(keyX(o + pc) - u) <= 0.3) return o + pc;
    const m = oct + [0, 2, 4, 5, 7, 9, 11][Math.floor(((u % 7) + 7) % 7)]; return m >= LOW && m < LOW + COUNT ? m : null;
  }
}
const M = new Matrix4(), P = new Vector3(), C = new Color(), C2 = new Color();
const SIZE = new Vector2(), UP = new Vector3(0, 1, 0);
