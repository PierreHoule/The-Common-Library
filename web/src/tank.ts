// The aquarium in the bay of the winter garden. The tank, its plants and its fish are a copy of "Borrowed scenery" (src/aquarium);
// this file puts them in the room. The tank keeps its own measure, so it is drawn by a second camera that stands in the same place:
// first what is solid in it, before the room, then the water and the glass, after the room.

import { Color, DepthTexture, Frustum, HalfFloatType, LessEqualCompare, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, BufferGeometry, BufferAttribute, Object3D, OrthographicCamera, PerspectiveCamera, Quaternion, RepeatWrapping, Scene, ShaderMaterial, Sphere, UnsignedIntType, Vector3, WebGLRenderTarget, type Texture, type WebGLRenderer } from "three";
import { A } from "./aquarium/core.js";
import scape from "./aquarium/scape.js";
import tetras from "./aquarium/tetras.js";
import fish from "./aquarium/fish.js";
import shoal from "./aquarium/shoal.js";
import world from "./aquarium/world.js";
import { CABINET as C } from "./cabinetplan.ts";
import { U as LIBRARY } from "./stage.ts";

const { U, TANK } = A; let S = A.scape, W = A.world, sim = A.sim;
/** From the room's measure to the tank's: ten times as large, and turned so that its front looks at the Rotunda. */
const TURN = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2), into = (p: Vector3, out: Vector3) => out.set(p.z * 10, (p.y - C.tank.top) * 10, -(p.x - C.tank.x) * 10);
/** The light over the tank: its lamp by day and by night, and what comes from the room. Sun, sky, ground, water, how bright. */
const HOURS: Record<string, [number[], number[], number[], number[], number]> = {
  morning: [[2.9, 2.75, 2.4], [0.43, 0.52, 0.5], [0.11, 0.14, 0.105], [0.15, 0.33, 0.325], 1.12], dusk: [[2.7, 2.5, 2.15], [0.3, 0.33, 0.35], [0.08, 0.09, 0.075], [0.1, 0.25, 0.27], 1.1], night: [[2.5, 2.45, 2.25], [0.19, 0.24, 0.28], [0.05, 0.065, 0.06], [0.06, 0.18, 0.21], 1.05],
  overcast: [[2.75, 2.75, 2.6], [0.5, 0.57, 0.56], [0.12, 0.145, 0.115], [0.17, 0.34, 0.34], 1.12],
};
const BLACK = new Color();
const WHO: Record<string, string> = { cardinal: "cardinal tetras", lemon: "lemon tetras", cory: "Sterba’s corys", harlequin: "harlequin rasboras", hatchet: "marbled hatchetfish" };

export class Tank {
  private gl: WebGLRenderer; private solid = new Scene(); private wet = new Scene(); private camera = new PerspectiveCamera(); private under = new PerspectiveCamera(); private caustics = new WebGLRenderTarget(512, 512, { type: HalfFloatType, depthBuffer: false, wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: true, minFilter: LinearMipmapLinearFilter }); private ripples: ShaderMaterial; private screen = new Scene(); private eye = new OrthographicCamera(); private sun = new OrthographicCamera(-7.4, 7.4, 5.2, -5.2, 0.1, 16);
  private still: WebGLRenderTarget; private moving: WebGLRenderTarget; private fish = new Scene(); private quiet = new Scene(); private mirror = new WebGLRenderTarget(512, 288, { type: HalfFloatType }); private seen = new Frustum(); private round = new Sphere(new Vector3(C.tank.x, C.tank.top + 0.35, C.tank.z), 0.95); private time = 0; private frame = 0; private away = 99; private grade: number;
  /** Whether it is drawn in this picture. */ shown = false;
  /** Set it up piece by piece, so that the room never stops for it. `picture`: what the room is painted on. */
  static async fill(gl: WebGLRenderer, picture: WebGLRenderTarget, room: { texture: Texture; at: Vector3 }, grade: number) {
    for (const part of [scape, tetras, fish, shoal, world]) { await part(); await A.rest(); } S = A.scape; W = A.world; sim = A.sim; U.uNoi.value = await A.noiseTexture(); const t = new Tank(gl, room, grade), ready = (scene: Scene, camera: PerspectiveCamera | OrthographicCamera, on: WebGLRenderTarget) => { const was = gl.getRenderTarget(); gl.setRenderTarget(on); const made = gl.compileAsync(scene, camera); gl.setRenderTarget(was); return made; };
    for (const [scene, camera, on] of [[t.solid, t.camera, picture], [t.wet, t.camera, picture], [t.quiet, t.sun, t.still], [t.fish, t.sun, t.moving], [t.screen, t.eye, t.caustics]] as const) { await A.rest(); await ready(scene, camera, on); }
    // The shadows of what stands still, a few things at a time, which also brings their shapes to the graphics card.
    const still = [...t.quiet.children]; for (const m of still) m.visible = false;
    for (const [k, m] of still.entries()) { m.visible = true; await A.rest(); const was = gl.getRenderTarget(), auto = gl.autoClear; gl.autoClear = false; gl.setRenderTarget(t.still); if (!k) gl.clear(); gl.render(t.quiet, t.sun); gl.setRenderTarget(was); gl.autoClear = auto; m.visible = false; }
    t.quiet.clear(); for (let k = 0; k < 160; k++) { if (A.due()) await A.rest(); sim.update(0.05); } t.step(0.016); return t;
  }
  private constructor(gl: WebGLRenderer, room: { texture: Texture; at: Vector3 }, grade: number) {
    this.gl = gl; this.grade = grade; W.roomU.uRoom.value = room.texture; W.roomU.uRoomAt.value = room.at;
    const bodies: Mesh[] = [], fins: Mesh[] = []; for (const k in sim.kinds) { bodies.push(sim.kinds[k].g.body); fins.push(sim.kinds[k].g.fins); }
    for (const m of [...S.stat, ...S.thin, ...S.carpet, S.maple, ...bodies, ...fins] as Mesh[]) { m.frustumCulled = false; ((m.material as ShaderMaterial).transparent ? this.wet : this.solid).add(m); } this.wet.add(W.group);
    // The light on the ground, and its shadows: those of stones and plants once, and those of the fish while one looks.
    const flat = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.ripples = new ShaderMaterial({ uniforms: { t: { value: 0 } }, depthTest: false, depthWrite: false, vertexShader: "varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }", fragmentShader: `varying vec2 v; uniform float t; float web(vec2 p,float s){ p=mod(p*6.2831853,6.2831853)-250.; vec2 i=p; float c=1.; for(int n=0;n<5;n++){ float q=t*s*(1.-3.5/float(n+1)); i=p+vec2(cos(q-i.x)+sin(q+i.y),sin(q-i.y)+cos(q+i.x)); c+=1./length(vec2(p.x/(sin(i.x+q)/.005),p.y/(cos(i.y+q)/.005))); } c/=5.; c=1.17-pow(c,1.4); return pow(abs(c),8.); }
      void main(){ float a=web(v,1.), b=web(v*2.+.37,.8); float k=min(a,1.6)*1.55+min(b,1.4)*.45; gl_FragColor=vec4(vec3(.50+k*1.35),1.); }` }); const quad = new Mesh(flat, this.ripples); quad.frustumCulled = false; this.screen.add(quad); U.uCau.value = this.caustics.texture;
    const s = this.sun; s.up.set(0, 0, -1); s.position.copy(U.uL.value).multiplyScalar(9).add(new Vector3(0, 2.6, 0)); s.lookAt(0, 2.6, 0); s.updateMatrixWorld(); U.uShM.value.multiplyMatrices(s.projectionMatrix, s.matrixWorldInverse);
    const map = (n: number) => new WebGLRenderTarget(n, n, { depthTexture: Object.assign(new DepthTexture(n, n, UnsignedIntType), { compareFunction: LessEqualCompare, minFilter: LinearFilter, magFilter: LinearFilter }) }), twin = (list: Mesh[], to: Scene) => { for (const m of list) { const c = new Mesh(m.geometry, (m.material as ShaderMaterial & { depthTwin: ShaderMaterial }).depthTwin); c.frustumCulled = false; to.add(c); } };
    this.still = map(2048); this.moving = map(1024); twin([...S.stat, ...S.thin], this.quiet); twin(bodies, this.fish); U.uShS.value = this.still.depthTexture; U.uShF.value = this.moving.depthTexture;
    this.hour("morning", 1.8); for (const o of [this.solid, this.wet]) o.traverse((m: Object3D) => { m.matrixAutoUpdate = false; });
  }
  /** The light of an hour. `exposure`: how far the eyes are open there. */
  hour(name: string, exposure: number) { const [sun, sky, ground, water, bright] = HOURS[name] ?? HOURS.morning; U.uSun.value.set(...sun); U.uSky.value.set(...sky); U.uGnd.value.set(...ground); U.uScat.value.set(...water); U.uMist.value.set(...sky).multiplyScalar(0.7); U.uMistFar.value.set(...sun).multiplyScalar(0.28); U.uNight.value = 0; sim.night = 0; U.uDens.value = 0.042; U.uGain.value = bright / exposure; }
  /** Fish, falling leaves and bubbles go on. */
  step(dt: number) { this.time += dt; U.uTime.value = this.time; sim.update(dt); W.leaves(dt, this.time); W.particles(dt, this.time); }
  /** Food, somewhere under the surface. */
  feed() { sim.feed(Math.random() * 5 - 1.5, 0.2 + Math.random() * 1.2, 26); }
  /** What swims in it. */
  get stock() { return Object.keys(WHO).filter((k) => sim.kinds[k] && sim.count(k)).map((k) => `${sim.count(k)} ${WHO[k]}`); }
  /** Before a picture: is it in sight, and what has to be ready for it. `near`: whether the winter garden is drawn at all. */
  prepare(camera: PerspectiveCamera, near: boolean, dt: number, height: number) {
    this.away = camera.position.distanceTo(this.round.center); const lens = LIBRARY.uLens.value as number; this.shown = near && this.away * lens < 34 && this.seen.setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsSphere(this.round); if (!this.shown) return;
    const c = this.camera, gl = this.gl, was = gl.getRenderTarget(); if (dt > 0) this.step(Math.min(dt, 0.05)); into(camera.position, c.position); c.quaternion.copy(TURN).multiply(camera.quaternion); c.updateMatrixWorld(); c.projectionMatrix.copy(camera.projectionMatrix); c.projectionMatrix.elements[14] *= 10; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); W.px.value = (height * c.projectionMatrix.elements[5]) / 2;
    // The lawn is thinner where one could not count its blades, and from close by, where it fills the picture.
    const d = this.away * lens, n = this.grade * (d < 1.6 ? 0.62 : d < 3 ? 0.8 : d < 6 ? 0.55 : d < 12 ? 0.3 : 0.16); for (const m of S.carpet) m.geometry.instanceCount = Math.round(m.userData.full * n);
    if (this.frame++ % (d < 6 ? 1 : 3) === 0) { this.ripples.uniforms.t.value = this.time * 0.42 + 23; gl.setRenderTarget(this.caustics); gl.render(this.screen, this.eye); gl.setRenderTarget(this.moving); gl.clear(); gl.render(this.fish, this.sun); }
    // From below, the surface is a mirror.
    W.shafts.visible = d < 7; const low = c.position.y < TANK.surf && this.away < 7; W.mirOn.value = low ? 1 : 0; if (low) {
      const v = this.under, y = TANK.surf, f = c.getWorldDirection(new Vector3()), up = new Vector3(0, 1, 0).applyQuaternion(c.quaternion), t = c.position.clone().add(f); v.position.set(c.position.x, 2 * y - c.position.y, c.position.z); v.up.set(up.x, -up.y, up.z); v.lookAt(t.x, 2 * y - t.y, t.z); v.projectionMatrix.copy(c.projectionMatrix); v.projectionMatrixInverse.copy(c.projectionMatrixInverse); v.updateMatrixWorld(); W.mirM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
      for (const m of S.carpet) m.visible = false; S.maple.visible = false; W.mirU.value = null; U.uClip.value.set(-1, TANK.surf); gl.setRenderTarget(this.mirror); gl.getClearColor(BLACK); const a = gl.getClearAlpha(); gl.setClearColor(0, 0); gl.clear(); gl.setClearColor(BLACK, a); gl.render(this.solid, v); U.uClip.value.set(0, 0); W.mirU.value = this.mirror.texture; for (const m of S.carpet) m.visible = true; S.maple.visible = true;
    }
    gl.setRenderTarget(was);
  }
  /** Stones, plants and fish: before the room, which then need not be drawn behind them. */
  first() { if (this.shown) this.gl.render(this.solid, this.camera); }
  /** Water and glass: after the room, for the garden is seen through them. */
  last() { if (this.shown) this.gl.render(this.wet, this.camera); }
}
