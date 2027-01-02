// The teleportals as one sees them: the stone rings, the film in each that shows where it leads, the boards on which one chooses, and
// the window in the floor of the Rotunda. What a film shows is a picture that was taken from the other place, drawn as if one looked
// through an opening: the ground is put where it would lie, so that nothing jumps when one steps through.

import { CanvasTexture, CircleGeometry, GLSL3, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NoBlending, OrthographicCamera, PlaneGeometry, RGBFormat, ShaderMaterial, SRGBColorSpace, UnsignedInt101111Type, Vector3, WebGLRenderTarget, DoubleSide, type Texture, type WebGLRenderer } from "three";
import { Part } from "./build.ts";
import { joiner, Labels, V, type Stuff } from "./joiner.ts";
import { BOARD, boardAt, choices, FIRST, PASS, type Portal, PORTALS, PRESENT, RINGS, ROTUNDA as HOME, WINDOW } from "./portalplan.ts";
import { DECK, land } from "./ring.ts";
import type { Kit } from "./shell.ts";
import { OUTSIDE, put, ROTUNDA, scene, surface, tex, U } from "./stage.ts";
import { pointedOn } from "./starlife.ts";

const PI = Math.PI, EYES = 1.62, WIDE = Math.tan((52 * PI) / 180), FACE = "Georgia, 'Times New Roman', serif", TITLE = 0.25;
/** How high the ground is at one of them. */
export const footing = (k: number) => (k === HOME ? 0 : PORTALS[k].deck ? DECK : land(PORTALS[k].x, PORTALS[k].z));
/** The measure of a ring: x to the right of whoever looks in from the front, y up, z towards them, from the middle of its opening. */
const frameOf = (p: Portal, y: number) => { const c = Math.cos(p.look), s = Math.sin(p.look); return new Matrix4().set(s, 0, c, p.x, 0, 1, 0, y, -c, 0, s, p.z, 0, 0, 0, 1); };
const RINGS_AT = PORTALS.slice(0, RINGS).map((p, k) => frameOf(p, footing(k) + PASS.up));
/** The boards, which lean back a little. */
const BOARDS_AT = PORTALS.slice(0, RINGS).map((p, k) => { const [x, z] = boardAt(p); return frameOf({ ...p, x, z }, footing(k) + BOARD.high).multiply(new Matrix4().makeRotationY(-BOARD.turn)).multiply(new Matrix4().makeRotationX(-BOARD.lean)); });

/** The stones, the hoops and the stands of the boards. */
export function placePortals(K: Kit) {
  const J = joiner(1802, new Labels()), { box, group, sect, rod, add } = J, slab: Stuff = ["dressed", 1, 0], iron: Stuff = ["iron"], gilt: Stuff = ["gilt"];
  PORTALS.slice(0, RINGS).forEach((p, k) => {
    const g = group(V(0, 0, 0)); g.applyMatrix4(RINGS_AT[k]); const o = group(V(0, 0, 0), 0, g); o.rotation.x = PI / 2; const { r, rim, deep, up, half } = PASS, low = (Math.asin(up / (r + 0.1)) * 180) / Math.PI, n = 17, e = (180 + 2 * low) / n;
    // Stones from the one foot over the top to the other, every other one a little prouder than its neighbours. Nothing of it goes deep into the ground: under the terrace there are rooms.
    for (let i = 0; i < n; i++) { const a = 180 - low + i * e, q = i % 2 ? 0.02 : 0; sect(r, r + rim + q, a + 0.16, a + e - 0.16, -deep - q, deep + q, slab, o); }
    for (const y of [-deep * 0.45, deep * 0.45]) sect(r - 0.016, r + 0.01, 180 - low, 360 + low, y - 0.012, y + 0.012, gilt, o);
    for (const s of [-1, 1]) { box(g, s * (half + 0.29), 0.2 - up, 0, 0.58, 0.5, 0.56, slab); box(g, s * (half + 0.29), 0.48 - up, 0, 0.5, 0.07, 0.48, slab); } box(g, 0, -up - 0.06, 0, 2 * half + 0.1, 0.2, 0.9, slab);
    const b = group(V(0, 0, 0)); b.applyMatrix4(BOARDS_AT[k]); box(b, 0, 0, -0.016, BOARD.size + 0.03, BOARD.size + 0.03, 0.026, gilt); const [x, z] = boardAt(p), y = footing(k); /* The post stands behind it, and a short arm reaches forward to its middle. */ const E = BOARDS_AT[k].elements, l = Math.hypot(E[8], E[10]), bx = x - (E[8] / l) * 0.085, bz = z - (E[10] / l) * 0.085; rod(V(bx, y - 0.25, bz), V(bx, y + BOARD.high + 0.02, bz), 0.021, iron); rod(V(bx, y + BOARD.high, bz), V(x - (E[8] / l) * 0.03, y + BOARD.high, z - (E[10] / l) * 0.03), 0.014, iron); add(new CircleGeometry(0.1, 20).rotateX(-PI / 2), iron, V(bx, y + 0.012, bz));
  });
  J.finish(K, new Matrix4());
}

const FILM_VERTEX = /* glsl */ `out vec3 vL; flat out vec3 vEye; uniform vec3 uEye; void main(){ vL = position; vEye = transpose(mat3(modelMatrix))*(uEye-modelMatrix[3].xyz); gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`;
const SHOWN = /* glsl */ `precision highp float; in vec3 vL; flat in vec3 vEye; out vec4 o; uniform sampler2D uView; uniform samplerCube uSky; uniform vec3 uThere, uWhite; uniform float uBright, uExposure, uMist, uTime, uDeep;
vec3 shown(vec2 u){ return texture(uView, u*.5+.5).rgb*uThere/uWhite*uBright/uExposure; }`;
/** What one sees through a ring. `q`: a place on the ground or far away that the eye would meet there, as the picture was taken. */
const FILM = /* glsl */ `${SHOWN}
void main(){ float side = vEye.z < 0. ? -1. : 1., r = length(vL.xy)/${PASS.r.toFixed(3)}, a = atan(vL.y,vL.x); vec3 d = normalize(vL-vEye); d = vec3(d.x*side,d.y,abs(d.z)); vec3 p = vec3(vL.x*side,vL.y,0.);
  // It is the ground as far as the main thing there, and what is beyond stands upright at that distance, so that columns stay straight.
  float wall = uDeep/max(d.z,.02), fall = d.y < -.001 ? (${(-PASS.up).toFixed(3)}-p.y)/d.y : 1e4, t = max(min(wall,fall),0.); vec3 q = p+t*d-vec3(0.,${(EYES - PASS.up).toFixed(3)},0.);
  // The ground at one's very feet was not in the picture: a strip of what lies just before it is laid there, to and fro.
  const float NEAR = ${((EYES / WIDE) * 1.04).toFixed(4)}; if(fall < wall && q.z < NEAR) q.z = NEAR+.11-abs(mod(NEAR-q.z,.44)-.22)+.11; vec2 u = q.xy/max(q.z,.02)/${WIDE.toFixed(5)}; u = mix(u, sign(u)*(1.96-abs(u)), step(.98,abs(u)));
  // It stirs a little, like a film of soap, most of all near its edge.
  float edge = smoothstep(.55,1.,r), run = uTime*.7; u += vec2(sin(a*5.+run*1.3+r*9.)+sin(a*3.-run), cos(a*4.-run*1.1+r*11.))*(.0006+.005*edge*edge);
  vec3 c = shown(u), mist = textureLod(uSky, vec3(0.,1.,0.), 6.).rgb*.75+vec3(.006,.008,.012)/uExposure; float veil = max(uMist, .1*edge+.5*smoothstep(.9,1.,r)*(.75+.25*sin(a*7.+run*2.))); c = mix(c, mist, veil);
  // And it gleams where one looks along it.
  float skim = pow(1.-abs(normalize(vL-vEye).z), 4.); c += skim*.35*(vec3(.5)+.5*cos(6.2832*(vec3(0.,.33,.67)+r*1.5+skim+run*.03)))*mist; o = vec4(min(c,vec3(14.)),1.); }`;
const POOL = /* glsl */ `${SHOWN}
void main(){ vec2 p = vL.xy/${WINDOW.glass.toFixed(3)}; float r = length(p); vec3 c = shown(p*(.5+.09*r*r)); c *= .86*(1.-.55*smoothstep(.72,1.,r)); vec3 V = normalize(vEye-vL); float F = .03+.5*pow(1.-max(V.z,0.),5.); c = mix(c, vec3(.16,.12,.075)/uExposure, max(uMist,F)); o = vec4(min(c,vec3(14.)),1.); }`;

type Pen = CanvasRenderingContext2D;
/** The board of a ring: a line for every place, and a mark at the one it leads to. */
function write(c: Pen, k: number, to: number) {
  const n = 512, list = choices(k), high = (n * (1 - TITLE)) / list.length; c.fillStyle = "#d0a24e"; c.fillRect(0, 0, n, n); c.strokeStyle = c.fillStyle = "#1c1206"; c.lineWidth = 3; c.strokeRect(14, 14, n - 28, n - 28); c.textBaseline = "middle";
  c.textAlign = "center"; c.font = `700 43px ${FACE}`; c.letterSpacing = "4px"; c.fillText("TELEPORTAL", n / 2, 56); c.letterSpacing = "0px"; c.font = `700 28px ${FACE}`; c.fillText("leads to", n / 2, 100); c.textAlign = "left";
  list.forEach((j, i) => { const y = n * TITLE + (i + 0.44) * high; if (j === to) { c.fillRect(34, y - 29, n - 68, 58); c.fillStyle = "#e6bd6a"; } c.font = `700 39px ${FACE}`; c.fillText(PORTALS[j].name, 92, y + 2); c.beginPath(); c.arc(64, y, 9, 0, 7); if (j === to) c.fill(); else c.stroke(); c.fillStyle = "#1c1206"; });
}
/** The names round the window, those above its middle upright from the south, those below it too. */
function names() {
  const n = 1024, c = Object.assign(document.createElement("canvas"), { width: n, height: n }).getContext("2d")!, R = ((WINDOW.glass + WINDOW.r) / 2 / WINDOW.r) * (n / 2); c.fillStyle = "#000"; c.fillRect(0, 0, n, n); c.strokeStyle = c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `600 56px ${FACE}`;
  for (const r of [WINDOW.glass + 0.022, WINDOW.r - 0.022]) { c.lineWidth = 5; c.beginPath(); c.arc(n / 2, n / 2, (r / WINDOW.r) * (n / 2), 0, 7); c.stroke(); }
  PORTALS.slice(0, RINGS).forEach((p, k) => {
    const { mid, half } = ROOM[k], low = Math.sin(mid) > 0.3, s = low ? -1 : 1, wide = [...p.name].map((l) => c.measureText(l).width + 7), all = wide.reduce((a, b) => a + b, 0); let w = -all / 2;
    [...p.name].forEach((l, i) => { const a = mid + (s * (w + wide[i] / 2)) / R; w += wide[i]; c.save(); c.translate(n / 2 + Math.cos(a) * R, n / 2 + Math.sin(a) * R); c.rotate(a + (low ? -PI / 2 : PI / 2)); c.fillText(l, 0, 3); c.restore(); });
    { const a = mid + half; c.beginPath(); c.arc(n / 2 + Math.cos(a) * R, n / 2 + Math.sin(a) * R, 8, 0, 7); c.fill(); }
  });
  return Object.assign(new CanvasTexture(c.canvas), { minFilter: LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 12 });
}
/** Where the name of each ring stands in the brass, and half of what it takes: angles on the sheet, clockwise from the right. Each has as much room as it has letters, in the order of the places on the ground, as far as that goes. */
const ROOM = (() => { const order = [1, 3, 5, 0, 4, 2], need = order.map((k) => PORTALS[k].name.length + 2.6), one = PI / need.reduce((a, b) => a + b), out: { mid: number; half: number }[] = []; let a = -PI / 2 - need[0] * one; order.forEach((k, i) => { const half = need[i] * one; out[k] = { mid: a + half, half }; a += 2 * half; }); return out; })();
const WINDOW_AT = new Matrix4().set(1, 0, 0, PORTALS[HOME].x, 0, 0, 1, 0.006, 0, -1, 0, PORTALS[HOME].z, 0, 0, 0, 1);

/** A picture from another place, and the light it was taken in: how bright the eyes find it there, and what they take for white. */
interface View { target: WebGLRenderTarget; hour: string; bright: number; white: Vector3 }
export type Taker = (at: Vector3, look: Vector3, fov: number, to: WebGLRenderTarget) => { bright: number; white: Vector3 };
export class Portals {
  /** Where each leads, and last what the window shows. */ readonly to = [...FIRST]; private views: (View | null)[] = PORTALS.map(() => null); private films: { mesh: Mesh; mist: number; next: number }[] = []; private boards: { pen: Pen; texture: CanvasTexture }[] = [];
  private gl: WebGLRenderer; private take: Taker; private size: number; /** All that is there of them. */ private parts: Mesh[]; private copy = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ glslVersion: GLSL3, depthTest: false, depthWrite: false, blending: NoBlending, vertexShader: "out vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy,0.,1.); }", fragmentShader: "precision highp float; in vec2 u; out vec4 o; uniform sampler2D uA; void main(){ o = texture(uA,u); }", uniforms: { uA: { value: null as Texture | null } } })); private flat = new OrthographicCamera();
  constructor(gl: WebGLRenderer, skin: (kind: string, own: Record<string, { value: unknown }>) => ShaderMaterial, take: Taker, size: number, stones: Mesh[]) {
    this.gl = gl; this.take = take; this.size = size; this.parts = [...stones]; this.copy.frustumCulled = false;
    const film = (fragmentShader: string) => new ShaderMaterial({ name: "film", glslVersion: GLSL3, side: DoubleSide, vertexShader: FILM_VERTEX, fragmentShader, uniforms: { ...U, uView: { value: null }, uThere: { value: new Vector3(1, 1, 1) }, uBright: { value: 1 }, uMist: { value: 1 }, uDeep: { value: 9 } } });
    PORTALS.forEach((_, k) => {
      const home = k === HOME, mesh = put(new CircleGeometry(home ? WINDOW.glass : PASS.r - 0.004, 72), film(home ? POOL : FILM), scene, home ? ROTUNDA : OUTSIDE); if (!home) { const q = mesh.geometry.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, Math.max(q.getY(i), 0.03 - PASS.up)); } mesh.matrix.copy(home ? WINDOW_AT : RINGS_AT[k]); mesh.matrixWorldNeedsUpdate = true; this.films.push({ mesh, mist: 1, next: this.to[k] }); this.parts.push(mesh); if (home) return;
      const pen = Object.assign(document.createElement("canvas"), { width: 512, height: 512 }).getContext("2d")!, texture = Object.assign(new CanvasTexture(pen.canvas), { colorSpace: SRGBColorSpace, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8 }); write(pen, k, this.to[k]); this.boards.push({ pen, texture });
      // The sheet of a board is a part of its own, in the measure of the garden.
      const part = new Part(), o = [[-1, -1], [1, -1], [1, 1], [-1, 1]], m = BOARDS_AT[k], up = new Vector3(0, 0, 1).transformDirection(m); for (const [i, j] of o) { const v = new Vector3((i * BOARD.size) / 2, (j * BOARD.size) / 2, 0).applyMatrix4(m); part.vertex([v.x, v.y, v.z], [up.x, up.y, up.z], [(i + 1) / 2, (j + 1) / 2], { seed: 0.5, extra: [1, 0] }, [1, 0]); } part.i.push(0, 1, 2, 0, 2, 3);
      this.parts.push(put(part.geometry(), skin("inked", { uArt: { value: texture } }), scene, OUTSIDE));
    });
    // The brass round the window.
    const part = new Part(), n = 96, h = PORTALS[HOME]; for (let i = 0; i <= n; i++) for (const r of [WINDOW.glass, WINDOW.r]) { const a = (i / n) * PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; part.vertex([h.x + x, 0.005, h.z + z], [0, 1, 0], [x, z], { ao: 0, seed: 0.5 }, [x / WINDOW.r / 2 + 0.5, 0.5 - z / WINDOW.r / 2]); if (i < n && r === WINDOW.glass) { const o = i * 2; part.i.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } }
    this.parts.push(put(part.geometry(), surface("plate", [tex.stone, names()]), scene, ROTUNDA));
  }
  /** Put them all up, or away. The shadows and the views from the windows have to be taken again afterwards. */
  stand(on: boolean) { PRESENT.rings = on; for (const m of this.parts) m.visible = on; }
  /** Let a ring lead somewhere else, or the window show it. */
  lead(k: number, to: number) { const f = this.films[k]; if (k === to || f.next === to) return; f.next = to; this.to[k] = to; if (k === HOME) return; const b = this.boards[k]; write(b.pen, k, to); b.texture.needsUpdate = true; }
  /** Take the picture of a place, if there is none of this hour. */
  private look(k: number, hour: string) {
    const was = this.views[k]; if (was?.hour === hour) return false; const p = PORTALS[k], y = footing(k) + EYES, n = this.size, kind = { format: RGBFormat, type: UnsignedInt101111Type, magFilter: LinearFilter } as const;
    const target = was?.target ?? new WebGLRenderTarget(n, n, { ...kind, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, anisotropy: 8 }), rough = new WebGLRenderTarget(n, n, { ...kind, samples: 4, minFilter: LinearFilter }), light = this.take(new Vector3(p.x, y, p.z), new Vector3(p.x + Math.cos(p.look) * 9, y, p.z + Math.sin(p.look) * 9), 104, rough);
    const held = this.gl.getRenderTarget(); (this.copy.material as ShaderMaterial).uniforms.uA.value = rough.texture; this.gl.setRenderTarget(target); this.gl.render(this.copy, this.flat); this.gl.setRenderTarget(held); rough.dispose(); this.views[k] = { target, hour, ...light }; return true;
  }
  /** Have the view of every place ready at once, for a film. */
  all(hour: string) { if (PRESENT.rings) for (const f of this.films) this.look(f.next, hour); }
  /** Before every picture: whatever can be seen from here needs its view of the other place. No more than one is taken at a time. */
  ready(at: Vector3, room: boolean, hour: string) {
    if (!hour || !PRESENT.rings) return;
    for (const [k, f] of this.films.entries()) {
      const p = PORTALS[k], far = Math.hypot(at.x - p.x, at.z - p.z); if (k === HOME ? !room || at.y > 5 : far > 45 || room) continue; if (this.look(f.next, hour)) return;
    }
  }
  /** A change goes through a mist: the picture is exchanged while nothing is to be seen. */
  update(dt: number, still: boolean) {
    for (const f of this.films) {
      const u = (f.mesh.material as ShaderMaterial).uniforms, v = this.views[f.next], shows = !!v && u.uView.value === v.target.texture; if (!shows && v && (f.mist > 0.98 || still)) { u.uView.value = v.target.texture; u.uDeep.value = PORTALS[f.next].deep; }
      if (v && u.uView.value === v.target.texture) { u.uThere.value.copy(v.white); u.uBright.value = v.bright; } f.mist = still ? (v ? 0 : 1) : Math.max(0, Math.min(1, f.mist + (shows ? -dt * 2.4 : dt * 4.5))); u.uMist.value = f.mist * f.mist * (3 - 2 * f.mist);
    }
  }
  /** What of a ring lies in a direction: its film, or a line of its board. */
  pointed(k: number, p: Vector3, d: Vector3): { far: number; line: number | null } | null {
    if (!PRESENT.rings) return null;
    const b = pointedOn(BOARDS_AT[k], BOARD.size, BOARD.size, p, d, true); if (b && b.far < 5 && b.y > TITLE) { const list = choices(k); return { far: b.far, line: list[Math.min(list.length - 1, Math.floor(((b.y - TITLE) / (1 - TITLE)) * list.length))] }; }
    const f = pointedOn(RINGS_AT[k], 2 * PASS.r, 2 * PASS.r, p, d, true); return f && f.far < 30 && Math.hypot(f.x - 0.5, f.y - 0.5) < 0.5 && p.y + d.y * f.far > footing(k) ? { far: f.far, line: null } : null;
  }
  /** What of the window in the floor lies there: one of its names, or the place it shows. */
  under(p: Vector3, d: Vector3): { far: number; to: number } | null {
    if (!PRESENT.rings) return null; const f = pointedOn(WINDOW_AT, 2 * WINDOW.r, 2 * WINDOW.r, p, d, true); if (!f || f.far > 9) return null; const x = (f.x - 0.5) * 2 * WINDOW.r, y = (f.y - 0.5) * 2 * WINDOW.r, r = Math.hypot(x, y); if (r > WINDOW.r) return null; if (r < WINDOW.glass) return { far: f.far, to: this.to[HOME] };
    const a = Math.atan2(y, x); let best = 0, least = 9; for (let k = 0; k < RINGS; k++) { const q = Math.abs(Math.atan2(Math.sin(a - ROOM[k].mid), Math.cos(a - ROOM[k].mid))) / ROOM[k].half; if (q < least) { least = q; best = k; } } return { far: f.far, to: best };
  }
}
