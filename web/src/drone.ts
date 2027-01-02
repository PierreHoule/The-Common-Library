// The drone as it is drawn, heard of and flown: it keeps its place, turns its propellers, and knows what stands in its way.

import { CustomBlending, DepthTexture, DoubleSide, FloatType, GLSL3, Matrix4, Mesh, NearestFilter, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector3, WebGLRenderTarget, type WebGLRenderer } from "three";
import { assembleDrone, FAST, faces, HIGH, SWEEP } from "./dronebuild.ts";
import { coming, DRONE, fly, homing, level, parked, rest, soften, surveyor, type Drone as State, type Heights, type Survey, type Wish } from "./droneplan.ts";
import { drone as way, LOW, PADS, WATER, type Pad } from "./ring.ts";
import { move } from "./room.ts";
import { rotX, rotY, rotZ, type Kit } from "./shell.ts";
import { motion, OUTSIDE, place, put, scene, U } from "./stage.ts";
import { kept } from "./shapes.ts";

const TOP = 110, DEEP = 125;
/** How high everything stands that throws a shadow, seen from straight above. */
function heights(gl: WebGLRenderer, scenes: Scene[], half: number, n: number): Heights {
  const t = new WebGLRenderTarget(n, n, { depthTexture: Object.assign(new DepthTexture(n, n, FloatType), { minFilter: NearestFilter, magFilter: NearestFilter }) }), out = new WebGLRenderTarget(n, n, { depthBuffer: false }), eye = new OrthographicCamera(-half, half, half, -half, 0, DEEP), was = gl.getRenderTarget(), auto = gl.autoClear;
  eye.position.set(0, TOP, 0); eye.up.set(0, 0, -1); eye.lookAt(0, 0, 0); eye.updateMatrixWorld(); gl.autoClear = false; gl.setRenderTarget(t); gl.clear(); for (const s of scenes) gl.render(s, eye);
  // A depth cannot be read back as it is, so it is written into three colours.
  const quad = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ glslVersion: GLSL3, depthTest: false, vertexShader: "void main(){ gl_Position = vec4(position.xy,0.,1.); }", fragmentShader: "precision highp float; uniform highp sampler2D uDepth; out vec4 o; void main(){ float d = min(texelFetch(uDepth, ivec2(gl_FragCoord.xy), 0).x,.9999999); vec3 v = fract(d*vec3(1.,255.,65025.)); o = vec4(v.x-v.y/255., v.y-v.z/255., v.z, 1.); }", uniforms: { uDepth: { value: t.depthTexture } } })), s = new Scene(); quad.frustumCulled = false; s.add(quad);
  gl.setRenderTarget(out); gl.clear(); gl.render(s, eye); const p = new Uint8Array(n * n * 4), h = new Float32Array(n * n); gl.readRenderTargetPixels(out, 0, 0, n, n, p); gl.setRenderTarget(was); gl.autoClear = auto;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = ((n - 1 - j) * n + i) * 4; h[j * n + i] = TOP - DEEP * (p[o] / 255 + p[o + 1] / 65025 + p[o + 2] / 16581375); }
  t.depthTexture!.dispose(); t.dispose(); out.dispose(); quad.geometry.dispose(); (quad.material as ShaderMaterial).dispose(); return { half, n, h };
}

const KEPT = "drone";
const assembled = kept("drone", assembleDrone);
export class Drone {
  /** Where it is and how it moves. */
  at: State;
  /** Whether somebody sits in it, and the pad it is bringing itself to. */
  aboard = false; /** What whoever sits in it has chosen: whether its lamps burn, and whether it is seen at all. Both count only while they are aboard. */ lit = true; shown = true; bound: Pad | null = null; /** Whether somebody stands where it means to land. */ taken = false; private seen: Parameters<typeof soften>[0] = { x: [0, 0], y: [0, 0], z: [0, 0] };
  private meshes: Record<"still" | "left" | "right", Mesh[]>; private blades: Mesh[]; private needle = { value: U.uDroneRun.value.clone() }; private turned = 0; /** How much it sways on the air. */ private afloat = 0; private m = new Matrix4(); private survey: Survey | null = null; private look_: () => Survey; private lamp = 0;
  /** `skin`: a surface of the garden. `near`, `wide`: what throws a shadow, the first without the ground and the second with it. */
  constructor(gl: WebGLRenderer, skin: (kind: string, own?: Record<string, { value: unknown }>) => ShaderMaterial, near: Scene, wide: Scene) {
    const face = { uFace: { value: faces() }, uNeedle: this.needle }, made = new Map<string, ShaderMaterial>(), all = assembled();
    const of = (kind: string) => { let m = made.get(kind); if (!m) { made.set(kind, (m = skin(kind, kind === "dial" ? face : undefined))); if (["lacquer", "leather", "visor", "whirl", "oak"].includes(kind)) m.side = DoubleSide; if (kind === "visor" || kind === "whirl") Object.assign(m, { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }); } return m; };
    const hang = (k: Kit, times = 1) => Object.entries(k).flatMap(([kind, part]) => { const g = part.geometry(); return Array.from({ length: times }, () => { const q = put(g, of(kind), scene, OUTSIDE); if (kind === "visor" || kind === "whirl") q.renderOrder = 4; return q; }); });
    this.meshes = { still: hang(all.still), left: hang(all.left, 2), right: hang(all.right, 2) }; this.blades = [...this.meshes.left, ...this.meshes.right].filter((q) => (q.material as ShaderMaterial).name !== "whirl");
    this.look_ = () => surveyor(heights(gl, [near, wide], 46, 1024), heights(gl, [wide, near], 176, 1024), WATER);
    // It stands where it was left, if that was a place to land.
    let kept: number[] | null = null; try { kept = JSON.parse(localStorage.getItem(KEPT) ?? "null") as number[] | null; } catch { /* then it is on its pad */ }
    this.at = kept?.length === 4 && kept.every(Number.isFinite) ? { ...parked(PADS[0]), x: kept[0], y: kept[1], z: kept[2], yaw: kept[3] } : parked(PADS[0]); soften(this.seen, this.at, 1e3); this.draw();
  }
  /** What stands where. It is looked up once, when somebody first gets in. */
  get ground() { return (this.survey ??= this.look_()); }
  /** Where the eyes of whoever sits in it are. */
  eye(to = new Vector3()) { return to.set(...DRONE.eye).applyMatrix4(this.m); }
  /** Its place in the garden, for whoever wants to point at it. */
  get matrix() { return this.m; }
  /** Whether nothing stands on a pad. */
  empty(p: Pad) { return Math.hypot(this.at.x - p.x, this.at.z - p.z) > p.r + 1 || Math.abs(this.at.y - p.y) > 2; }
  /** The nearest pad. */
  pad() { const { x, z } = this.at; return PADS.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a)); }
  /** Whoever sat in it is somewhere else all at once: it goes to its pad by itself, if it was in the air or where nobody can get at it. */
  release(reached: boolean) { this.aboard = false; this.bound = null; if (!this.at.landed || !reached) { Object.assign(this.at, parked(this.pad())); soften(this.seen, this.at, 1e3); this.keep(); } }
  keep() { const { x, y, z, yaw } = this.at; try { localStorage.setItem(KEPT, JSON.stringify([x, y, z, yaw])); } catch { /* it will be on its pad next time */ } }
  /** Whether it hovers over a place where it could come down. */
  get over() { return level(this.ground(this.at.x, this.at.z, DRONE.reach)); }
  update(dt: number, wish: Wish | null) {
    const d = this.at, was = d.landed;
    if ((this.aboard || this.bound) && dt > 0) { const w = this.bound ? (this.aboard ? homing(d, this.bound, this.ground) : coming(d, this.bound, this.ground, this.taken)) : wish; if (w) for (let k = 0, n = Math.max(1, Math.ceil(dt / 0.017)); k < n; k++) fly(d, w, dt / n, this.ground); if (d.landed && !was) { this.bound = null; this.keep(); } } else rest(d, dt);
    this.lamp += (((this.aboard ? this.lit : !d.landed) ? 1 : 0) - this.lamp) * (1 - Math.exp(-dt * 2)); this.turned += dt * d.run * d.run * 41; soften(this.seen, d, dt); this.afloat += ((d.landed ? 0 : 1) - this.afloat) * (1 - Math.exp(-dt * 3)); this.draw();
  }
  private draw() {
    const d = this.at, { x: [, X], y: [, Y], z: [, Z] } = this.seen, bob = motion.still ? 0 : 0.012 * Math.sin((U.uTime.value as number) * 1.7) * Math.min(1, d.run) * this.afloat;
    this.m.copy(move(X, Y + bob, Z)).multiply(rotY(-d.yaw)).multiply(move(0, 0.7, 0)).multiply(rotX(-d.pitch)).multiply(rotZ(-d.roll)).multiply(move(0, -0.7, 0));
    for (const q of this.meshes.still) place(q, this.m); const { x, front, back, y } = DRONE.fans;
    // Neighbours turn against each other, so that the hull does not turn itself.
    for (const [list, s, places] of [[this.meshes.left, 1, [[-x, front], [x, back]]], [this.meshes.right, -1, [[x, front], [-x, back]]]] as const) list.forEach((q, k) => { const [a, b] = places[k % 2]; place(q, this.m.clone().multiply(move(a, y, b)).multiply(rotY(-s * this.turned + k % 2))); });
    const gone = this.aboard && !this.shown; for (const m of Object.values(this.meshes)) for (const q of m) q.visible = !gone; if (!gone) for (const q of this.blades) q.visible = d.run < 0.72;               // faster than that they are only a haze
    Object.assign(way, { x: d.x, y: d.y, z: d.z, yaw: d.yaw, here: !this.aboard }); (U.uDrone.value as { set(...v: number[]): void }).set(X, Y + bob, Z, (((d.yaw % 6.2831853) + 6.2831853) % 6.2831853) + 10); (U.uDroneRun.value as { set(...v: number[]): void }).set(d.run, this.lamp * (U.uDark.value as number), gone ? 1 : 0, 0);
    const turn = (v: number, most: number) => (Math.min(1.02, Math.max(0, v / most)) - 0.5) * SWEEP; this.needle.value.set(turn(d.y - LOW, HIGH), d.yaw, turn(Math.hypot(d.vx, d.vz) * 3.6, FAST), 0);
  }
}
