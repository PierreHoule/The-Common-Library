// The observatory at work: its doors, the exhibits, the telescope that turns with its dome, and when which of this is drawn.

import { Box3, CubeCamera, CustomBlending, Data3DTexture, DoubleSide, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, OneFactor, OneMinusSrcAlphaFactor, RGBAFormat, Vector3, Vector4, WebGLCubeRenderTarget, type Frustum, type IUniform, type Mesh, type Scene, type ShaderMaterial, type WebGLRenderer } from "three";
import { dated, eclipses, far, LASTS, NORTON, PLANETS, RINGS, rolled, slid, TARGETS, tonight, type Eclipse, type Target } from "./foretell.ts";
import type { Hour } from "./light.ts";
import { AT, BOARD, copper, insideObservatory, LEAVES, LECTERN, LIST, movers, panels, SITE } from "./observatory.ts";
import { chamber, into, OBSERVATORY as O, round, STAR_LAYERS, STARGRID, TURNED } from "./observatoryplan.ts";
import type { Place } from "./outshade.ts";
import { move } from "./room.ts";
import { rotX, rotY, rotZ, type Kit } from "./shell.ts";
import { julian, moonAt, wanderers, type Wanderer } from "./skies.ts";
import * as stage from "./stage.ts";
import { motion, place, put, scene, smooth, tween, U } from "./stage.ts";
import { Board, brasswork, ceiling, eclipseBoard, list, rowAt, starsheet, timeAt, TIMES, twoEnds } from "./starpaint.ts";
import { kept } from "./shapes.ts";

const PI = Math.PI, TAU = PI * 2, D = PI / 180, swing = (a: number) => ((((a + PI) % TAU) + TAU) % TAU) - PI;
type Skin = (kind: string, place: Place, own?: Record<string, IUniform>) => ShaderMaterial;
/** How far the tilt of the moon's path is overdone in the eclipse machine, so that one sees it: nearly four times. */
const TILT = 3.6, ARM = 0.56, PATH = 0.2, HIGH = 1.16;
const colour = (c: [number, number, number]) => new Vector3(...c);

const built = kept("observatory", () => ({ inside: insideObservatory(), movers: movers(), panels: panels(), copper: copper() }));
export class Stars {
  private parts = new Map<string, { at: Matrix4; meshes: Mesh[] }>(); private gl: WebGLRenderer; private taken = ""; private hour_: Hour | null = null; private light = new Map<string, Data3DTexture[]>(); private sun: () => void;
  /** The leaves of the doors: how far each is open, the meshes one sees from within and those one sees from the garden. */
  private doors = LEAVES.map((l) => ({ ...l, now: 0, inner: [] as Mesh[], outer: [] as Mesh[], box: undefined as Box3 | undefined })); private copper: Mesh[] = []; private within = false;
  private rooms: WebGLCubeRenderTarget; private vault: WebGLCubeRenderTarget; private clear: Mesh[] = [];
  private boards = { date: new Board(792, 288), list: new Board(888, 552), glass: new Board(1536, 825) };

  constructor(gl: WebGLRenderer, skin: Skin, shade: { wide: Scene; blank: ShaderMaterial; /** Take the sun's shadows in the park again. */ again: () => void }) {
    this.gl = gl; this.sun = shade.again; const sheet = { uArt: { value: starsheet() } }, now = julian(Date.now()), sky = wanderers(now), turn = (d: number) => d * D;
    // The planets on the floor lie where they are now: in their direction, and as far away. What lies nearer to the sun than we do is drawn at its own distance from it.
    const planets = PLANETS.map(([name, a, , size]) => { const e = turn(sky[name as Wanderer] - sky.sun), away = a > 1 ? Math.cos(e) + Math.sqrt(Math.max(0, a * a - Math.sin(e) ** 2)) : 1 + a * Math.cos(e * 5), r = far(away * 1.496e11), g = turn(sky[name as Wanderer]); return new Vector4(Math.cos(g) * r, -Math.sin(g) * r, size, 0); });
    const own: Record<string, Record<string, IUniform>> = { inked: sheet, starfloor: { uBrass: { value: brasswork() }, uPlanet: { value: planets }, uPlanetTint: { value: PLANETS.map((p) => colour(p[2])) } }, starroof: { uGold: { value: ceiling() } } }, made = new Map<string, ShaderMaterial>(), look = (kind: string) => { let m = made.get(kind); if (!m) { made.set(kind, (m = skin(kind, "stars", own[kind]))); if (kind === "sheet") m.side = DoubleSide; } return m; };
    const lay = (kit: Kit, layer: number, use = look) => Object.entries(kit).filter(([, p]) => p.p.length).map(([kind, p]) => put(p.geometry(), use(kind), scene, layer));
    const whole = built(); for (const m of lay(whole.inside, stage.STARS)) place(m, SITE);
    for (const { name, kit, at } of whole.movers) { const meshes = lay(kit, stage.STARS), m = SITE.clone().multiply(at), door = this.doors.find((d) => d.name === name); this.parts.set(name, { at: m, meshes }); if (door) { door.inner = meshes; door.outer = lay(kit, stage.OUTSIDE, (kind) => skin(kind, "garden")); } else for (const q of meshes) place(q, m); }
    for (const q of this.parts.get("inner")!.meshes) q.layers.enable(stage.OUTSIDE);          // one sees it through the slit from far away
    for (const { name, kit, at } of whole.panels) { const art = name === "hole" ? undefined : { uArt: { value: this.boards[name as "date"].texture } }, meshes = lay(kit, stage.STARS, (kind) => skin(kind, "stars", art)), m = SITE.clone().multiply(at); this.parts.set(name, { at: m, meshes }); for (const q of meshes) { place(q, m); if (name === "glass") { Object.assign(q.material, { transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }); q.renderOrder = 2; } } if (name === "hole" || name === "glass") this.clear.push(...meshes); }
    for (const [kind, part] of Object.entries(whole.copper)) if (part.p.length) { const g = part.geometry(); this.copper.push(put(g, skin(kind, "garden"), scene, stage.OUTSIDE), put(g, shade.blank, shade.wide)); }
    [this.rooms, this.vault] = [768, 256].map((n) => new WebGLCubeRenderTarget(n, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter }));
    this.swing_(); this.point(); this.ball(0); this.sky(now); this.next = eclipses(now, 1)[0]; this.jd = this.next.jd; this.sky(this.jd); this.plate(true); this.fall(); this.parts.get("blank")!.meshes.forEach((m) => { m.visible = false; }); this.card(false); this.hand(0);
  }
  private set(name: string, ...by: Matrix4[]) { const p = this.parts.get(name)!, m = by.reduce((a, b) => a.multiply(b), p.at.clone()); for (const q of p.meshes) place(q, m); }
  /** Where a part hangs or stands, in the garden's measure. */
  at(name: "norton" | "eclipse" | "hole" | "ends" | "desk") { return SITE.clone().multiply(AT[name]); }

  // ---- The doors ----

  private swing_() { for (const d of this.doors) { const m = this.parts.get(d.name)!.at.clone().multiply(rotY(d.open * smooth(d.now))); for (const q of [...d.inner, ...d.outer]) place(q, m); } U.uAjar.value = smooth(this.doors[0].now); }
  /** Whether a door stands open and can be seen. */
  private ajar(k: number, seen: Frustum) { const d = this.doors[k]; return d.now > 0 && seen.intersectsBox(d.box ??= new Box3(new Vector3(-1.3, -0.1, -1.1), new Vector3(1.3, 3.2, 1.1)).applyMatrix4(this.parts.get(d.name)!.at)); }
  /**
   * What can be seen from a place: whether that is within, whether anything of the garden shows from there, and from without whether anything
   * of the inside does.
   */
  sees(p: Vector3, seen: Frustum): { within: boolean; out: boolean; into: boolean } {
    const away = Math.hypot(p.x - O.x, p.z - O.z); if (away > 60) return { within: false, out: true, into: false }; const room = chamber(p.x, p.z, p.y - 1), within = room === "hall" || room === "stair" || room === "dome";
    if (within !== this.within) { this.within = within; for (const d of this.doors) { for (const m of d.inner) m.visible = within; for (const m of d.outer) m.visible = !within; } }
    const front = this.ajar(0, seen), top = this.ajar(2, seen), hatch = this.ajar(3, seen), high = p.y > O.floor + O.deck + 0.3;
    if (within) return { within, out: room === "dome" ? hatch || this.slitIn(seen) : room === "stair" ? top || front : front, into: false };
    return { within, out: true, into: away < 46 && (front || top || hatch || (high && this.slitIn(seen))) };
  }
  private slitIn(seen: Frustum) { const v = new Vector3(), m = SITE.clone().multiply(move(0, O.spring, 0)).multiply(rotY(-this.turned)); for (let k = 0; k <= 8; k++) for (const s of [-1, 1]) { const e = (k / 8) * 1.55; if (seen.containsPoint(v.set(Math.cos(e) * 4.7, Math.sin(e) * 4.7, s * O.slit).applyMatrix4(m))) return true; } return false; }

  // ---- The dome of Norton ----

  /** Which way the ball will roll: an angle in the frame of the exhibit. */
  way = 0.9; private wait = Infinity; private since = 0; private going = false; private put_ = 0;
  private ball(s: number, lift = 0) { const [out, down] = rolled(s), c = Math.cos(this.way), q = Math.sin(this.way); this.set("ball", move(c * out, O.norton.top - down + lift, q * out), rotY(-this.way), rotZ(-s / NORTON.ball), rotY(this.way)); }
  private hand(t: number) { this.set("hand", rotY(-TAU * t)); this.set("arrow", rotY(-this.way)); }
  /** Whether the ball still lies on the very top, whether it is rolling, or whether it lies at the rim. */
  get rests(): "top" | "rolls" | "rim" { return this.put_ ? "rim" : !this.going ? "top" : Date.now() - this.since < this.wait * 1000 ? "top" : (Date.now() - this.since) / 1000 - this.wait < LASTS * NORTON.slow + 2.5 ? "rolls" : "rim"; }
  /** It is told when to set off. Nothing will push it then. */
  start(k: number) { if (this.rests !== "top") this.put_ = 0; this.going = true; this.wait = TIMES[k].wait; this.since = Date.now(); }
  aim(a: number) { if (this.rests === "top") { this.way = a; this.hand(0); this.ball(0); } }
  /** Somebody lifts it back on to the top. */
  async back() { const was = this.at_; this.put_ = 1; this.going = false; await tween(1.3, (k) => { const s = was * (1 - smooth(k)); this.ball(Math.min(s, NORTON.end), Math.sin(k * PI) * 0.16); }); this.put_ = 0; this.at_ = 0; this.hand(0); }
  private at_ = 0;
  /** Called when the ball sets off. */
  off: (() => void) | null = null; private told = false;
  private roll() {
    if (this.put_ || !this.going) return; const t = (Date.now() - this.since) / 1000, on = t - this.wait; this.hand(Number.isFinite(this.wait) ? Math.min(1, t / this.wait) : 0); if (on <= 0) return void (this.at_ = 0, this.told = false, this.ball(0)); if (!this.told) { this.told = true; this.off?.(); }
    // Slowed down, so that one can follow it. Past the edge of the dome it rolls out on the table.
    const q = on / NORTON.slow, s = q < LASTS ? slid(q) : NORTON.end + (q - LASTS) * 1.6; this.at_ = Math.min(s, 2.4); this.ball(this.at_);
  }

  // ---- The eclipse machine ----

  private jd = 0; private next: Eclipse; private moves = false; private shown = "";
  /** Everything on the machine as it stands on a day: seen from the north, all goes round against the clock. */
  private sky(jd: number) {
    const s = wanderers(jd), T = (jd - 2451545) / 36525, earth = (s.sun + 180) * D, node = (125.0445 - 1934.1363 * T) * D, moon = moonAt(jd).along * D, x = Math.cos(earth) * ARM, z = -Math.sin(earth) * ARM, spin = (280.46061837 + 360.98564736629 * (jd - 2451545)) * D, at = move(x, HIGH, z), path = rotY(node % TAU).multiply(rotX(5.145 * D * TILT));
    this.set("arm", rotY(earth % TAU)); this.set("earth", at, rotX(-23.44 * D), rotY(spin % TAU)); this.set("path", at, path); const m = new Vector3(PATH, 0, 0).applyMatrix4(path.clone().multiply(rotY((moon - node) % TAU))); this.set("moon", at, move(m.x, m.y, m.z), rotY(earth % TAU));
  }
  private plate(rest: boolean) { const e = this.next, date = dated(rest ? e.jd : this.jd); if (date === this.shown && !rest) return; this.shown = date; this.boards.date.draw((c, w, h) => eclipseBoard(c, w, h, date, rest ? e.kind : "")); }
  get eclipse() { return this.next; }
  /** On to the next eclipse of the sun, or back to the one before. */
  async onward(way: 1 | -1) { if (this.moves) return null; this.moves = true; const from = this.jd, to = (this.next = eclipses(this.jd, 1, way)[0]); await tween(Math.min(9, 4 + Math.abs(to.jd - from) / 60), (k) => { this.jd = from + (to.jd - from) * smooth(k); this.sky(this.jd); this.plate(k >= 1); }); this.moves = false; return to; }

  // ---- The black hole ----

  private gas = 1;
  async glow() { const to = this.gas > 0.5 ? 0 : 1, from = this.gas; this.gas = to; await tween(1.4, (k) => { U.uGas.value = from + (to - from) * smooth(k); }); return to > 0; }

  // ---- The two ends of a star ----

  private ends: [number, number] = [1, 1]; private falls = [false, false];
  private fall() { this.boards.glass.draw((c, w, h) => twoEnds(c, w, h, this.ends)); }
  /** Let a star fall in. Where its end lies in the open, nobody can work out what comes next, and the almanac has nothing more to say. */
  async collapse(k: 0 | 1) { if (this.falls[k]) return; this.falls[k] = true; const blank = this.parts.get("blank")!.meshes, show = (on: boolean) => blank.forEach((m) => { m.visible = on; }); if (k) show(false); let n = 0; await tween(6, (t) => { this.ends[k] = t; if (n++ % 2 === 0 || t >= 1) this.fall(); }); if (k) { show(true); this.taken = ""; } this.falls[k] = false; }

  // ---- The telescope ----

  /** Which way the slit of the dome looks, in its own measure, how high the telescope points, and where both are going. */
  turned = -62 * D; raised = 40 * D; private to: { a: number; up: number } | null = null; private pace = 0; target: Target | null = null;
  private point() {
    const t = rotY(-this.turned), m = SITE.clone().multiply(move(0, O.spring, 0)).multiply(t); for (const q of this.copper) place(q, m); this.set("inner", t); this.set("fork", t); for (const n of ["tube", "card"]) this.set(n, t, rotZ(this.raised)); U.uSlit.value.set(Math.cos(this.turned), Math.sin(this.turned), Math.cos(this.raised), Math.sin(this.raised));
  }
  private card(on: boolean) { for (const m of this.parts.get("card")!.meshes) m.visible = on; }
  /** What is on the list: what one can look at, and when. */
  rows() { const now = Date.now(), dark = this.hour_?.name === "night", shines = !dark && !this.hour_?.clouded; return [...TARGETS.map((t) => ({ ...t, when: t.night ? (t.name === "moon" ? "tonight" : tonight(t.name, now).when) : shines ? "now" : "by day", off: t.night ? !dark : !shines })), ...(dark ? [] : [{ name: null, called: "Wait until night", night: false, when: "", off: false }])]; }
  private write() { const r = this.rows(); this.boards.list.draw((c, w, h) => list(c, w, h, r, r.findIndex((v) => v.name !== null && v.name === this.target))); }
  /** Which line of the list is pointed at, if its place on the board is given from its top, 0 to 1. */
  row(y: number) { return this.rows()[rowAt(y, 552, this.rows().length)] ?? null; }
  /** Turn the telescope, and the dome with it. */
  turnTo(target: Target) {
    this.target = target; const s = U.uSun.value as Vector3, here = target === "moon" || target === "sun" ? { a: Math.atan2(s.z, s.x), up: Math.asin(s.y) } : tonight(target, Date.now()); this.to = { a: here.a - TURNED, up: Math.max(0.16, here.up) }; this.write(); this.card(target === "sun"); if (motion.still) { this.turned = this.to.a; this.raised = this.to.up; this.point(); this.stop(); }
  }
  get turning() { return this.to !== null; }
  private stop() { this.to = null; this.pace = 0; this.taken = ""; this.sun(); }
  private turning_(dt: number) {
    if (!this.to) return; const da = swing(this.to.a - this.turned), du = this.to.up - this.raised, left = Math.max(Math.abs(da), Math.abs(du) * 1.3); if (left < 0.0012) { this.turned += da; this.raised += du; this.point(); return this.stop(); }
    this.pace = Math.min(0.42, this.pace + dt * 0.22, Math.sqrt(2 * 0.2 * left) + 0.004); const k = Math.min(1, (this.pace * dt) / left); this.turned += da * k; this.raised += du * k; this.point();
  }
  /** Where its eyepiece is, in the garden's measure, and where one stands to look into it. */
  eyepiece() { const back = O.tail - 0.18, c = Math.cos(this.turned), s = Math.sin(this.turned), r = back * Math.cos(this.raised), h = O.deck + O.pivot - back * Math.sin(this.raised), m = (u: number, y: number, v: number) => new Vector3(u, y, v).applyMatrix4(SITE); return { at: m(-c * r, h, -s * r), before: m(-c * (r + 0.1) - s * 0.62, O.deck, -s * (r + 0.1) + c * 0.62), along: m(c * 3, h + 2, s * 3) }; }

  /** The middle of its tube and which way that points, in the garden's measure. */
  axis() { const e = this.raised, mid = new Vector3(0, O.deck + O.pivot, 0).applyMatrix4(SITE); return { mid, along: new Vector3(Math.cos(e) * Math.cos(this.turned), Math.sin(e), Math.cos(e) * Math.sin(this.turned)).transformDirection(SITE) }; }
  /** How far from the middle of the floor a ring lies. */
  ring(k: number) { return far(RINGS[k][1]); }

  // ---- At every hour, and from moment to moment ----

  async hour(hour: Hour) {
    this.hour_ = hour; this.taken = ""; if (this.target && !this.rows().find((r) => r.name === this.target && !r.off)) this.target = null; this.write(); this.card(this.target === "sun");
    if (!this.light.has(hour.name)) {
      const reply = await fetch(`/light/stars-${hour.name}.bin`).catch(() => null); if (!reply?.ok || !(reply.headers.get("content-type") ?? "").includes("octet")) return void (U.uStarBaked.value = 0); const all = new Uint16Array(await reply.arrayBuffer()), size = all.length / 3;
      this.light.set(hour.name, [0, 1, 2].map((k) => Object.assign(new Data3DTexture(all.slice(k * size, (k + 1) * size), STARGRID.nu, STARGRID.nv, STAR_LAYERS), { format: RGBAFormat, type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, needsUpdate: true })));
    }
    [U.uStarR.value, U.uStarG.value, U.uStarB.value] = this.light.get(hour.name)!; U.uStarBaked.value = 1;
  }
  /** What lies on brass, on the polished floor and round the black hole: the room itself, taken again when something in it has changed. */
  private picture() {
    const gl = this.gl, was = (U.uEye.value as Vector3).clone(), to = gl.getRenderTarget(), leaves = this.doors.map((d) => d.inner.map((m) => m.visible)); this.taken = this.hour_!.name; U.uStarEnvOn.value = 0; U.uStarEnv.value = U.uDomeEnv.value = null; for (const m of this.clear) m.visible = false; for (const d of this.doors) for (const m of d.inner) m.visible = true;
    const [u, v] = round(O.hole.a, O.hole.r); for (const [cube, at, sky] of [[this.rooms, new Vector3(u, O.hole.high, v), false], [this.vault, new Vector3(1.6, O.deck + 1.7, -1.5), true]] as const) { const eye = new CubeCamera(0.05, 60, cube); eye.layers.set(stage.STARS); if (sky) eye.layers.enable(stage.SKY); eye.position.copy(at.applyMatrix4(SITE)); eye.updateMatrixWorld(); (U.uEye.value as Vector3).copy(eye.position); for (let k = 0; k < 6; k++) { gl.setRenderTarget(cube, k); gl.clear(); } eye.update(gl, scene); }
    U.uStarEnv.value = this.rooms.texture; U.uDomeEnv.value = this.vault.texture; U.uStarEnvOn.value = 1; for (const m of this.clear) m.visible = true; this.doors.forEach((d, k) => d.inner.forEach((m, j) => { m.visible = leaves[k][j]; })); (U.uEye.value as Vector3).copy(was); gl.setRenderTarget(to);
  }
  /** Before the picture: whoever may soon see the inside finds its reflections ready. */
  ready(x: number, z: number) { if (this.hour_ && this.taken !== this.hour_.name && Math.hypot(x - O.x, z - O.z) < 48) this.picture(); }
  update(dt: number, who: { x: number; y: number; z: number }) {
    const near = Math.hypot(who.x - O.x, who.z - O.z) < 60; if (near || this.doors.some((d) => d.now > 0)) {
      const [u, v] = into(who.x, who.z); let moved = false; for (const d of this.doors) { const [a, b, h, r] = d.near, want = near && Math.hypot(u - a, v - b) < r && Math.abs(who.y - O.floor - h) < 1.3 ? 1 : 0, was = d.now; d.now = motion.still ? want : want > was ? Math.min(1, was + dt / 0.95) : Math.max(0, was - dt / 1.6); moved ||= d.now !== was; } if (moved) this.swing_();
    }
    if (near) this.roll(); this.turning_(dt);
  }
  /** What stands where, for the tests and for whoever points at it. */
  get state() { return { doors: this.doors.map((d) => d.now), ball: this.at_, rests: this.rests, eclipse: dated(this.next.jd), jd: this.jd, turned: this.turned, raised: this.raised, target: this.target, gas: this.gas, ends: this.ends }; }
}
/** Which way on the compass round Norton's dome somebody points, if they do, and how far off. */
export function pointedWay(m: Matrix4, p: Vector3, d: Vector3) { const un = m.clone().invert(), a = p.clone().applyMatrix4(un), b = d.clone().transformDirection(un), t = (0.9 - a.y) / b.y; if (!(t > 0)) return null; const x = a.x + b.x * t, z = a.z + b.z * t, r = Math.hypot(x, z); return r > 0.56 && r < 0.84 ? { far: t, way: Math.atan2(z, x) } : null; }
/** Where on a board that lies in some frame somebody points: from its left and its top, 0 to 1, and how far off. `up`: it stands rather than lies. */
export function pointedOn(m: Matrix4, w: number, h: number, p: Vector3, d: Vector3, up = false) { const un = m.clone().invert(), a = p.clone().applyMatrix4(un), b = d.clone().transformDirection(un), t = up ? -a.z / b.z : -a.y / b.y; if (!(t > 0)) return null; const x = (a.x + b.x * t) / w + 0.5, y = up ? 0.5 - (a.y + b.y * t) / h : (a.z + b.z * t) / h + 0.5; return x > 0 && x < 1 && y > 0 && y < 1 ? { far: t, x, y } : null; }
/** The boards and the book of the exhibits, where they stand in the garden's measure. */
export const LAID = { times: SITE.clone().multiply(AT.norton).multiply(BOARD), date: SITE.clone().multiply(AT.eclipse).multiply(BOARD), list: SITE.clone().multiply(AT.desk).multiply(LIST), book: SITE.clone().multiply(AT.ends).multiply(LECTERN) };
export { timeAt };
