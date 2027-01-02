// The film: the library drawn picture by picture, each for as long as it takes, by a clock of the film's own. Every picture is the
// average of many, taken one after another while the shutter is open and each a hair aside from the last. So edges are smooth, what
// moves is blurred as in a camera, and the fixed patterns of dots, in which near and far forms of a tree pass into one another, turn
// into a true dissolve. A script outside takes the pictures and makes a video of them.

import { Box3, CustomBlending, FloatType, GLSL3, HalfFloatType, type Material, Matrix4, Mesh, NearestFilter, NoBlending, OneFactor, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, WebGLRenderTarget, type WebGLRenderer } from "three";
import { AT_EASE, type Automaton } from "./automaton.ts";
import { DRONE } from "./droneplan.ts";
import { Eruption, tremor, type Place } from "./eruption.ts";
import { dice, parts, plan, type Plan, type Shot } from "./filmplan.ts";
import type { Outside } from "./outside.ts";
import { QUAD } from "./shaders.ts";
import { Sheet } from "./sheet.ts";
import { OUTSIDE, U } from "./stage.ts";

/** Where the film's camera is, while there is one. */
export const cut = { on: false, eye: new Vector3(), turn: new Quaternion(), fov: 62 };

/** What the film needs of the room. */
export interface Rig {
  gl: WebGLRenderer; camera: PerspectiveCamera; outside: Outside; aquinas: Automaton; size(): { x: number; y: number };
  /** Let everything that moves by itself go on for a moment. */ world(dt: number): void;
  /** Look from where the film's camera is; and grow used to the light there. */ aim(): void; adapt(dt: number): void;
  /** Draw the finished picture into something. */ draw(to: WebGLRenderTarget | null): void;
  /** The wing in which the eruption takes place, and who draws its smoke over the room. */ ground(on: boolean): Place; veil(e: Eruption | null): void;
  /** Put the teleportals up or away, or as the visitor has them. */ portals(on: boolean | null): void; /** Have ready what every one of them shows. */ views(): void; /** Write a few more titles on the spines that are near. */ letter(): void;
  hour(name: string): Promise<void>; /** Whether the eye flies, and whether Aquinas has left his post. */ flying(on: boolean): void; out(on: boolean): void;
  /** Put whatever is only brought in for visitors into the rooms: the fish of the aquarium, the volumes of the lobby. */ furnish(): Promise<void>;
  /** The eye is that of somebody who stands there, so doors open for it. */ stand(eye: Vector3): void; /** If this place is in the lift between the passage and the sun room, have it wait there. */ hail(eye: number[]): boolean; /** Put away what somebody was told to fetch. */ tidy(): void; /** Have somebody do something. */ act(what: string, how: number): void; /** How much brighter Catalina's lantern burns. */ lantern(more: number): void;
  /** Go down to the Closed Stacks, or come back up from them. */ under(on: boolean): Promise<Depths | null>;
}
/** What the film has in its hands down there: the lift's car, how clear the air is, and a way to wait until every volume in view has its title. */
export interface Depths { car(y: number, open: number, end: number): void; clear(far: number, light: number): void; /** Draw one volume forward, counted from 1 as on the signs. */ draw(floor: number, aisle: number, row: number, out: number): void; /** Have the first bays of a floor read beforehand. */ foresee(floor: number): Promise<void>; /** Show every volume so many bays off. */ spread(bays: number): void; /** `fast`: nobody could read a spine at this pace. */ ready(fast: boolean): Promise<void>; /** Go on with the volumes for some thousandths of a second, while a path is played live. */ tend(ms: number): void; /** Leave all of it as it was. */ release(): void }
export interface Taking { fps: number; steps: number; shutter: number }

const HEAD = "precision highp float; precision highp int; in vec2 uvs; out vec4 o; uniform sampler2D uA;";
/** An open line to whoever keeps the pictures. Edge takes a second or more to hand one over by `fetch`, and a tenth of that by a web socket. Each picture goes with its number before it, and three at most are under way. */
async function line(url: string) {
  const s = new WebSocket(url.replace(/^http/, "ws")); let under = 0, lost = false, wake = () => {}; s.onmessage = () => { under--; wake(); }; s.onclose = () => { lost = true; wake(); };
  await new Promise<void>((f, g) => { s.onopen = () => f(); s.onerror = () => g(new Error("Nobody is there to keep the pictures.")); });
  const until = async (n: number) => { while (under > n) { if (lost) throw new Error("The line for the pictures broke off."); await new Promise<void>((f) => (wake = f)); } };
  return { async send(n: number, bytes: Uint8Array<ArrayBuffer>) { new DataView(bytes.buffer).setUint32(0, n, true); await until(2); if (lost) throw new Error("The line for the pictures broke off."); under++; s.send(bytes); }, async end() { await until(0); s.onclose = null; s.close(); } };
}
export class Film {
  private rig: Rig; private plan: Plan | null = null; private how: Taking = { fps: 60, steps: 16, shutter: 0.5 }; private now = 0; private real: (() => number) | null = null; private cast: { mesh: Mesh; shade: Mesh; /** What he is made of in the garden, and at his desk. */ out: Material; home: Material; layers: number }[] | null = null; private post: { x: number; y: number; z: number; heading: number } | null = null; private round = new Box3(); private depths: Depths | null = null; private fire: Eruption | null = null; private done = 0; private ivy: ((t: number) => void) | null = null; private clock: PropertyDescriptor = {}; private sheet: Sheet | null = null;
  /** Buffers through which the pictures leave the graphics card. */
  private spare: WebGLBuffer[] = [];
  private one!: WebGLRenderTarget; private sum!: WebGLRenderTarget; private out!: WebGLRenderTarget; private flat = new OrthographicCamera(); private quad = new Mesh(new PlaneGeometry(2, 2));
  // Pictures are added up as light, not as the numbers a screen is given.
  private add = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: QUAD, depthTest: false, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, uniforms: { uA: { value: null }, uShare: { value: 1 } }, fragmentShader: `${HEAD} uniform float uShare; void main(){ o = vec4(pow(max(textureLod(uA,uvs,0.).rgb,0.),vec3(2.2))*uShare, uShare); }` });
  // Ten bits of each colour, packed into the four bytes of a dot. The first line of a video is the one at the top. Less than a step of the finest shade is added by chance, so that skies have no bands.
  private last = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: QUAD, depthTest: false, depthWrite: false, blending: NoBlending, uniforms: { uA: { value: null }, uN: { value: 0 } }, fragmentShader: `${HEAD} uniform float uN; float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } void main(){ vec3 c = pow(textureLod(uA,vec2(uvs.x,1.-uvs.y),0.).rgb, vec3(1./2.2)); vec2 p = gl_FragCoord.xy+mod(uN,977.)*vec2(5.7,3.1); ivec3 v = ivec3(clamp(c*1023.+vec3(h(p),h(p+71.3),h(p+159.7)), 0., 1023.)); o = vec4(v.r&255, (v.r>>8)|((v.g&63)<<2), (v.g>>6)|((v.b&15)<<4), v.b>>4)/255.; }` });

  constructor(rig: Rig) { this.rig = rig; this.quad.frustumCulled = false; if (!rig.gl.getContext().getExtension("EXT_float_blend")) throw new Error("This graphics card cannot add pictures up finely enough."); }

  /** Get ready for a shot: the hour, who is there, and the clock. `live`: nothing will be filmed, see `go`. */
  async begin(shot: Shot, how: Partial<Taking> = {}, live = false) {
    this.end(); const { rig } = this, { x: w, y: h } = rig.size(); this.plan = plan(shot); this.how = { ...this.how, ...how };
    const target = (more: object) => new WebGLRenderTarget(w, h, { depthBuffer: false, minFilter: NearestFilter, magFilter: NearestFilter, ...more });
    if (!live) { for (const t of [this.one, this.sum, this.out]) t?.dispose(); this.one = target({ type: HalfFloatType }); this.sum = target({ type: FloatType }); this.out = target({}); }
    this.depths = await rig.under(!!shot.stacks); this.depths?.spread(this.plan.car(0)!.bays); if (!shot.stacks) { const all = rig.furnish(); if (live && !shot.acts) all.catch(() => {}); else await all; } this.done = 0;          // whoever watches live need not wait for the fish
    this.ivy = shot.ivy ? rig.outside.greenery.growing(shot.ivy) : null; this.ivy?.(0);
    this.sheet = shot.sheet && !live ? await Sheet.lay(shot.sheet, rig.gl.capabilities.getMaxAnisotropy()) : null;
    for (const floor of shot.stacks?.ahead ?? []) await this.depths!.foresee(floor);
    // Nothing in the room may look at a real clock or throw real dice.
    // Live, its clock goes on from the real one, or whoever has planned to look up in a few seconds would do so in a quarter of an hour once the path is left.
    const since = live ? performance.now() : 1e6; this.real = Math.random; this.now = -2; U.uTime.value = (shot.start ?? 100) - 2; this.clock = { value: () => this.now * 1000 + since, configurable: true, writable: true }; Object.defineProperty(performance, "now", this.clock); Math.random = dice(shot.seed);
    // Whoever flies the drone, or stands in the garden, is not at his desk.
    const out = !!(shot.fly || shot.aquinas); rig.out(out); if (shot.aquinas) this.call(shot.aquinas); cut.on = true; this.act(0); if (shot.aquinas) this.move(0);
    const [x, z] = shot.shadows ?? [0, 0]; rig.outside.middle.set(x, 6, z); rig.portals(shot.portals !== false); if (!shot.stacks) { await rig.hour(shot.hour); if (shot.portals !== false) rig.views(); } if (out) { rig.aquinas.shown = false; this.act(0); rig.aquinas.set(); }
    // Whoever has just been walking about is not in the way any more.
    if (live && !shot.stacks) { const e = this.plan.eye(0); if (e) { cut.eye.set(e[0], e[1], e[2]); rig.stand(cut.eye); } rig.aim(); this.hail(0); }
    // Two seconds that nobody sees, for springs to settle and doors to fall shut.
    for (let k = 0; k < 120; k++) { this.act(0); this.pass(1 / 60, 0); rig.aim(); rig.adapt(k ? 1 / 60 : 1e3); } this.now = 0; if (shot.eruption) { this.fire = new Eruption(rig.gl, rig.ground(true)); rig.veil(this.fire); await this.fire.reach(shot.eruption.clock); } await this.depths?.ready(shot.stacks!.read === false);
  }
  /** Give the room back its clock. */
  end() {
    this.rig.lantern(0); if (this.plan?.shot.acts) this.rig.tidy();
    if (this.real) { delete (performance as { now?: unknown }).now; Math.random = this.real; this.real = null; } cut.on = false; U.uShuffle.value = 0; if (this.fire) { this.rig.veil(null); this.rig.ground(false); this.fire.dispose(); this.fire = null; } this.rig.camera.clearViewOffset(); this.rig.flying(false); this.rig.portals(null); this.rig.aquinas.free = null; this.dismiss(); this.ivy?.(1e9); this.ivy = null; this.depths?.release(); this.depths = null; this.rig.outside.middle.set(0, 6, 0); this.sheet?.away(); this.sheet = null; this.plan = null; this.now = -2;
  }
  /** Aquinas comes out of doors: the garden's light falls on him, and he throws a shadow in it that goes where he goes. */
  private call(at: NonNullable<Shot["aquinas"]>) {
    const { outside, aquinas } = this.rig, x = at.way.map((k) => k[1]), z = at.way.map((k) => k[2]); this.round.min.set(Math.min(...x) - 0.7, at.y, Math.min(...z) - 0.7); this.round.max.set(Math.max(...x) + 0.7, at.y + 2, Math.max(...z) + 0.7);
    aquinas.hands(); this.post = { x: aquinas.x, y: aquinas.y, z: aquinas.z, heading: aquinas.heading }; this.cast ??= aquinas.meshes.map((mesh) => {
      const { uTex2, uTex3, uLook, uTint } = (mesh.material as ShaderMaterial).uniforms, home = mesh.material as Material, out = outside.skin("figure", "garden", { uTex2, uTex3, uLook, uTint }); return { mesh, out, home, layers: mesh.layers.mask, shade: outside.swings(mesh.geometry, this.round, new Vector3(0, 1, 0)) };
    }); for (const { mesh, out } of this.cast) { mesh.material = out; mesh.layers.set(OUTSIDE); } aquinas.y = at.y; aquinas.free = at.tray ? null : AT_EASE;
  }
  /** And goes back to his desk. */
  private dismiss() {
    this.rig.out(false); if (!this.post) return; const { aquinas } = this.rig; for (const { mesh, shade, home, layers } of this.cast!) { mesh.material = home; mesh.layers.mask = layers; shade.visible = false; } Object.assign(aquinas, this.post, { shown: true }); this.post = null; aquinas.set();
  }
  private move(dt: number) { this.rig.aquinas.update(dt); for (const { mesh, shade } of this.cast!) { shade.visible = mesh.visible; shade.matrix.copy(mesh.matrix); shade.matrixWorldNeedsUpdate = true; } this.rig.outside.recast(this.round); }
  /** Everybody to their places for a moment of the shot. */
  private act(t: number) {
    this.sheet?.open(this.plan!.sheet(t)); this.rig.lantern(this.plan!.lantern(t)); const p = this.plan!, d = p.drone(t), { outside: { drone }, aquinas } = this.rig, his = p.aquinas(t), eye = p.eye(t), flying = !!d && !eye;
    if (this.depths) { const c = p.car(t)!; this.depths.car(c.y, c.open, p.shot.stacks!.doors); this.depths.spread(c.bays); this.depths.clear(c.clear, c.light); const v = p.shot.stacks!.volume; if (v) this.depths.draw(...v.at, c.drawn); }
    if (d) { Object.assign(drone.at, d); drone.aboard = !d.landed; } this.rig.flying(flying);
    if (his) { Object.assign(aquinas, { shown: his.here, x: his.x, z: his.z, heading: his.heading }); const a = aquinas.aim(new Vector3(...his.look)); Object.assign(aquinas.want, { yaw: a.yaw, pitch: a.pitch, light: his.light, iris: 0.6, grip: his.grip }); }
  }
  /** Let time go by, and then see where the eye has come to. */
  private pass(dt: number, t: number) {
    for (const a = this.plan!.shot.acts ?? []; this.done < a.length && a[this.done][0] <= t && t > 0; this.done++) this.rig.act(a[this.done][1], a[this.done][2]);
    const p = this.plan!, { outside: { drone } } = this.rig, eye = p.eye(t), to = p.look(t); U.uTime.value += dt; this.now += dt; this.rig.world(dt); drone.update(dt, null);
    if (p.shot.aquinas) this.move(dt);
    if (eye) { cut.eye.set(eye[0], eye[1], eye[2]); if (!this.depths) this.rig.stand(cut.eye); } else { drone.eye(cut.eye); const o = p.out(t), s = Math.sin(drone.at.yaw), c = Math.cos(drone.at.yaw); if (o) cut.eye.add(new Vector3(c * o[0] - s * o[2], o[1], s * o[0] + c * o[2])); }
    // The eye keeps level where the hull leans, but for a little of it.
    cut.turn.setFromRotationMatrix(new Matrix4().lookAt(cut.eye, new Vector3(to[0], to[1], to[2]), new Vector3(0, 1, 0))); if (!eye) cut.turn.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -0.3 * drone.at.roll)); cut.fov = p.fov(t);
    if (this.fire) { const [x, y, z, a, b] = tremor(t + p.shot.eruption!.clock); cut.eye.add(new Vector3(x, y, z).applyQuaternion(cut.turn)); cut.turn.multiply(new Quaternion(a / 2, b / 2, 0, 1).normalize()); }
  }
  /** Go on to a part of a picture. */
  private on(n: number, s: { at: number; grain: number }) {
    const { rig, how } = this, t = (n + s.at) / how.fps; this.act(t); this.pass(Math.max(0, t - this.now), t); U.uShuffle.value = (s.grain + n * 0.7548776662) % 1; rig.aim(); rig.adapt(1 / how.fps / how.steps); U.uExposure.value *= this.plan!.gain(t); this.fire?.at(t + this.plan!.shot.eruption!.clock);
  }
  /** Live: the lift waits where the path needs it next. */
  private hail(from: number) { const p = this.plan!; for (let t = from; t <= p.shot.seconds; t += 0.1) { const e = p.eye(t); if (!e || this.rig.hail(e)) return; } }
  /** How much of the shot has gone by, in seconds. */
  get at() { return Math.max(0, this.now); }
  /** Live: let so many seconds go by, in steps no longer than the room's own, and draw what there is to see then straight onto the screen. */
  go(dt: number) {
    const { rig, plan: p } = this; if (!p) return; const by = Math.max(0, Math.min(dt, p.shot.seconds - this.now)), n = Math.max(1, Math.ceil(by / 0.05));
    for (let k = 0; k < n; k++) { const t = this.now + by / n; this.act(t); this.pass(by / n, t); } this.look(by); this.ivy?.(this.now); this.honestly(() => rig.letter()); this.honestly(() => this.depths?.tend(6)); rig.draw(null);
  }
  /** Whoever works until so much time has gone by needs a clock that runs meanwhile. */
  private honestly(work: () => void) { delete (performance as { now?: unknown }).now; try { work(); } finally { Object.defineProperty(performance, "now", this.clock); } }
  private look(dt: number) { const { rig } = this, t = this.now; rig.aim(); rig.adapt(dt); U.uExposure.value *= this.plan!.gain(t); this.fire?.at(t + this.plan!.shot.eruption!.clock); }
  /** Live: go to another moment. Where the eye is follows from the moment alone, so a second before it is enough for doors and eyes to settle; but what somebody does, and the eruption, has to happen in its order. */
  async wind(to: number) {
    if (!this.depths) this.hail(Math.max(0, to - 1)); const s = this.plan!.shot, turn = new MessageChannel(), run = async (from: number, by: number, errands = false) => { U.uTime.value += from - this.now; this.now = from; for (let first = true; this.now < to - 1e-6; first = false) { const d = Math.min(by, to - this.now), t = Math.max(0, this.now + d); this.act(t); this.pass(d, t); this.rig.aim(); this.rig.adapt(first ? 1e3 : d); if (errands) await new Promise((f) => { turn.port1.onmessage = f; turn.port2.postMessage(0); }); } };          // an errand goes on between two steps
    if (s.acts || s.eruption) { if (to < this.now) await this.begin(s, {}, true); await run(this.now, 1 / 30, true); await this.fire?.reach(to + s.eruption!.clock); } else await run(to - 1, 1 / 60); turn.port1.close();
    await this.depths?.ready(false);
  }
  /** Take a picture: ten bits of each colour, from the top left. It is still on its way when this ends, so that the next one can be prepared while the graphics card draws. */
  take(n: number) {
    const { rig, how, quad } = this, { gl, camera } = rig, { x: w, y: h } = rig.size(), list = parts(how.steps, how.shutter);
    for (const s of list) {
      this.on(n, s); camera.setViewOffset(w, h, s.x, s.y, w, h); rig.draw(this.one); quad.material = this.add; this.add.blending = s === list[0] ? NoBlending : CustomBlending; this.add.uniforms.uA.value = this.one.texture; this.add.uniforms.uShare.value = 1 / how.steps; gl.setRenderTarget(this.sum); gl.render(quad, this.flat);
    }
    this.last.uniforms.uA.value = this.sum.texture; this.last.uniforms.uN.value = n; quad.material = this.last; gl.setRenderTarget(this.out); gl.render(quad, this.flat);
    const c = gl.getContext() as WebGL2RenderingContext, size = w * h * 4, held = this.spare.pop() ?? c.createBuffer()!; c.bindBuffer(c.PIXEL_PACK_BUFFER, held); c.bufferData(c.PIXEL_PACK_BUFFER, size, c.STREAM_READ); c.readPixels(0, 0, w, h, c.RGBA, c.UNSIGNED_BYTE, 0); c.bindBuffer(c.PIXEL_PACK_BUFFER, null);
    const done = c.fenceSync(c.SYNC_GPU_COMMANDS_COMPLETE, 0)!; c.flush(); gl.setRenderTarget(null); return { n, size, held, done };
  }
  /** Wait until a picture has come from the graphics card, and give its bytes. */
  private async fetched({ n, size, held, done }: ReturnType<Film["take"]>) {
    const c = this.rig.gl.getContext() as WebGL2RenderingContext;
    for (;;) { const s = c.clientWaitSync(done, 0, 0); if (s === c.ALREADY_SIGNALED || s === c.CONDITION_SATISFIED) break; if (s === c.WAIT_FAILED || c.isContextLost()) throw new Error(`Picture ${n} was lost on the graphics card.`); await new Promise((f) => setTimeout(f, 1)); }
    const bytes = new Uint8Array(4 + size); /* Its number comes first. */ c.deleteSync(done); c.bindBuffer(c.PIXEL_PACK_BUFFER, held); c.getBufferSubData(c.PIXEL_PACK_BUFFER, 0, bytes, 4); c.bindBuffer(c.PIXEL_PACK_BUFFER, null); this.spare.push(held); return bytes;
  }
  /** Where the camera was, for whoever wants to set something into the picture later: place, turn, angle of view. */
  get track() { const f = (v: number) => Math.round(v * 1e5) / 1e5; return [...cut.eye.toArray(), ...cut.turn.toArray(), cut.fov].map((v) => f(v as number)); }
  /** How fast the eye goes at a moment, in metres a second. */
  private pace(t: number) { const p = this.plan!, a = p.eye(t), b = p.eye(t + 0.05); return a && b ? Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.05 : 0; }
  /** Where Aquinas's voice comes from, in the picture or out of it, for whoever adds the sound: nothing, if the shot does not say. */
  private voice(t: number) { const v = this.plan!.voice(t); return v && v.map((c) => Math.round(c * 1e3) / 1e3); }
  /** Take some pictures and send them on, a few at a time. */
  async run(from: number, to: number, url: string) {
    const track: number[][] = [], voice: (number[] | null)[] = [], out = await line(url), coming: ReturnType<Film["take"]>[] = [];
    const send = async () => { const p = coming.shift()!; await out.send(p.n, await this.fetched(p)); };
    // A take that begins later in the shot goes through what comes before, unseen, and so arrives at the very same pictures.
    // In the stacks everything follows from the moment alone, so there it goes straight to it.
    for (let n = this.depths ? Math.max(0, from - 1) : 0; n < from; n++) { for (const s of parts(this.how.steps, this.how.shutter)) this.on(n, s); if (!this.depths) await new Promise((f) => setTimeout(f, 0)); }          // an errand goes on between two pictures
    for (let n = from; n < to; n++) {
      await this.depths?.ready(this.plan!.shot.stacks!.read === undefined ? this.pace(n / this.how.fps) > 4 : !this.plan!.shot.stacks!.read); this.ivy?.(n / this.how.fps); coming.push(this.take(n)); track.push(this.track); voice.push(this.voice(n / this.how.fps));
      // One picture may be on its way while the next is prepared, and no more, or the graphics card has too much waiting.
      if (coming.length > 1) await send(); await new Promise((f) => setTimeout(f, 0));
    }
    while (coming.length) await send(); await out.end(); return { track, voice };
  }
  /** How much room the drone has over whatever lies under it, all along the way, and how fast it goes. */
  survey(shot: Shot, by = 0.25) {
    const p = plan(shot), ground = this.rig.outside.drone.ground, all: { t: number; at: number[]; over: number; speed: number; turn: number }[] = []; let was: number | null = null;
    for (let t = 0; t <= shot.seconds; t += by) { const d = p.drone(t); if (!d) return all; const turn: number = was === null ? 0 : ((((d.yaw - was + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) / by; was = d.yaw; all.push({ t, at: [d.x, d.y, d.z], over: d.y - ground(d.x, d.z, DRONE.reach).hi, speed: Math.hypot(d.vx, d.vy, d.vz), turn: (turn * 180) / Math.PI }); }
    return all;
  }
}
