// What every part of the scene shares: the scene, the camera, the values all surfaces read, and how surfaces are made.

import {
  DoubleSide, FrontSide, GLSL3, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, PerspectiveCamera, PlaneGeometry, RepeatWrapping, Scene, ShaderMaterial, Vector3, Vector4, WebGLRenderTarget,
  type BufferGeometry, type IUniform, type Material, type Object3D, type Texture, type WebGLRenderer,
} from "three";
import { NEBULA } from "./nebula.ts";
import { rank } from "./rank.ts";
import { MAKE_TEXTURE, QUAD, ROOM_VERTEX, roomFragment, STAFF, WAY } from "./shaders.ts";

export const U: Record<string, IUniform> = {
  uR: { value: null }, uG: { value: null }, uB: { value: null }, uShadow: { value: null }, uSunMatrix: { value: new Matrix4() }, uSun: { value: new Vector3() }, uSunColour: { value: new Vector3() },
  uZenith: { value: new Vector3() }, uHorizon: { value: new Vector3() }, uRing: { value: [] }, uRingColour: { value: [] }, uRingMask: { value: [] },
  uEnv: { value: null }, uEnv2: { value: null }, uEnv3: { value: null }, /** How far the great wheel of the lift has turned. */ uWheel: { value: 0 }, uEnvOn: { value: 0 }, uTime: { value: 0 }, uPower: { value: 1 }, uEye: { value: new Vector3() }, uHaze: { value: 0.01 }, uIndoors: { value: 1 }, uGlow: { value: new Vector3() }, uExposure: { value: 1 }, /** How far the eyes have grown used to the colour of the light, for red, green and blue. */ uWhite: { value: new Vector3(1, 1, 1) }, uFade: { value: 0 },
  // The androids: the light of their lanterns, and where they stand. Only the librarian ever keeps the sun from anything.
  uBeam: { value: Array.from({ length: STAFF }, () => new Vector4()) }, uBeamWay: { value: Array.from({ length: STAFF }, () => new Vector4(0, -1, 0, 0.7)) }, uFigure: { value: Array.from({ length: STAFF }, () => new Vector4()) }, uTray: { value: new Vector4() }, uFigureUp: { value: 0.82 },
  // What lies round the Rotunda: see outside.ts.
  uSky: { value: null }, uAir: { value: [new Vector4(), new Vector4(), new Vector4()] }, uDark: { value: 0 }, uClouded: { value: 0 }, uOverhead: { value: new Vector3() }, uSkirt: { value: new Vector3() }, uThick: { value: 0.0016 }, uCloseSun: { value: null }, uWideSun: { value: null }, uCloseMatrix: { value: new Matrix4() }, uWideMatrix: { value: new Matrix4() },
  uR2: { value: null }, uG2: { value: null }, uB2: { value: null }, uBaked: { value: 0 }, uStained: { value: null }, uLights: { value: [] }, uLightWay: { value: [] }, uLightCount: { value: 0 }, uPlan: { value: null },
  /** The drone: where it is and which way it looks, plus ten so that nothing means that there is none. Then how fast its propellers turn, how brightly its lamp burns, and whether it is left out of the picture. */
  uDrone: { value: new Vector4() }, uDroneRun: { value: new Vector4() }, /** What a distance counts for when plants choose how finely they are drawn: less than one when things are seen through a long lens. */ uLens: { value: 1 },
  /** By how much the fixed patterns of dots are shifted. It stays at nothing, except in the film: see film.ts. */ uShuffle: { value: 0 },
  /** The observatory: its probes, what lies on its polished things, how far its front doors stand open, which way the slit of its dome and its telescope look, and how brightly the gas round its black hole glows. */
  uStarR: { value: null }, uStarG: { value: null }, uStarB: { value: null }, uStarBaked: { value: 0 }, uStarEnv: { value: null }, uDomeEnv: { value: null }, uStarEnvOn: { value: 0 }, uAjar: { value: 0 }, uSlit: { value: new Vector4(1, 0, 1, 0) }, uGas: { value: 1 },
  uWayCount: { value: 0 }, uWay: { value: Array.from({ length: WAY }, () => new Vector4()) },
};
export const scene = new Scene(), camera = new PerspectiveCamera(62, 1, 0.05, 1100);
export const tex = {} as Record<"oak" | "stone" | "leather" | "cloth" | "nebula", Texture>;
const TWO_SIDED = ["glass", "shade", "plate", "page", "pane", "stained", "clear", "drawn"];
let taps = 12;

export function recipe(gl: WebGLRenderer, name: string, bump: number, size = 1024, book?: Record<string, string>) {
  const t = new WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, anisotropy: 8 });
  const m = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: QUAD, fragmentShader: MAKE_TEXTURE(name, bump, book), depthTest: false }), q = new Mesh(new PlaneGeometry(2, 2), m);
  q.frustumCulled = false;
  gl.setRenderTarget(t); gl.render(q, camera); m.dispose();
  return t.texture;
}
export function prepare(gl: WebGLRenderer, sunTaps: number) {
  taps = sunTaps;
  Object.assign(tex, { oak: recipe(gl, "oak", 0.55, 2048), stone: recipe(gl, "stone", 1.2), leather: recipe(gl, "leather", 0.3), cloth: recipe(gl, "cloth", 0.7), nebula: recipe(gl, "nebula", 0, 1024, NEBULA) });
}
export function surface(kind: string, textures: Texture[], more: Record<string, IUniform> = {}, vertexShader = ROOM_VERTEX, fragmentShader = roomFragment(kind, taps)) {
  return new ShaderMaterial({ name: kind, glslVersion: GLSL3, defines: { RANK: rank(kind) }, vertexShader, fragmentShader, side: TWO_SIDED.includes(kind) ? DoubleSide : FrontSide,
    uniforms: { ...U, uHall: { value: 0 }, uTex: { value: textures[0] ?? null }, uTex2: { value: textures[1] ?? null }, ...more } });
}
/** What is in the wing is drawn only when it can be seen, and the same goes for the Rotunda: each has a layer of its own. */
export const ROTUNDA = 0, ANNEXE = 1;
/** The garden with the walls that look on it; the sun room and the terrace with the dome over them; the wings under construction; and the sky. */
export const OUTSIDE = 2, CROWN = 3, WITHIN = 4, SKY = 5;
/** The trees once more: they are all of the garden that can be seen through the high windows of the Rotunda. */
export const TOPS = 6;
/** What is within the observatory. */
export const STARS = 7;
export function put(g: BufferGeometry, m: Material, to: Object3D = scene, layer = ROTUNDA) {
  const mesh = new Mesh(g, m);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.layers.set(layer); to.add(mesh);
  return mesh;
}
/** How far along a ray a box is, or Infinity. The box is given in the coordinates of `m`. */
export function hitBox(m: Matrix4, lo: number[], hi: number[], from: Vector3, dir: Vector3) {
  const un = m.clone().invert(), p = from.clone().applyMatrix4(un).toArray(), d = dir.clone().transformDirection(un).toArray();
  let near = 0, out = Infinity;
  for (let k = 0; k < 3; k++) { const a = (lo[k] - p[k]) / d[k], b = (hi[k] - p[k]) / d[k]; near = Math.max(near, Math.min(a, b)); out = Math.min(out, Math.max(a, b)); }
  return near < out ? near : Infinity;
}
/** Move something that `put` placed. */
export function place(mesh: Object3D, m: Matrix4) { mesh.matrix.copy(m); mesh.matrixWorldNeedsUpdate = true; }

// ---- Movement over time ----

export const smooth = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const running = new Set<{ t: number; long: number; step(k: number): void; done(): void }>();
/** Reduced motion: things arrive at once. */
export const motion = { still: false };
/** Calls `step` with 0 to 1 over some seconds, in time with the picture. */
export function tween(long: number, step: (k: number) => void) {
  if (motion.still || long <= 0) { step(1); return Promise.resolve(); }
  step(0);
  return new Promise<void>((done) => running.add({ t: 0, long, step, done }));
}
export function advanceTweens(dt: number) {
  for (const r of [...running]) { r.t += dt / r.long; r.step(Math.min(1, r.t)); if (r.t >= 1) { running.delete(r); r.done(); } }
}
export const moving = () => running.size > 0;
