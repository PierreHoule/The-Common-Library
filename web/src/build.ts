// A small geometry builder. Everything carries UVs in metres, with u along the grain.

import { BufferAttribute, BufferGeometry, Matrix4, Vector3 } from "three";
import { STEP } from "./plan.ts";

type V3 = [number, number, number];
const a = new Vector3(), b = new Vector3(), c = new Vector3(), n = new Vector3();

export interface Finish { ao?: number; seed?: number; grain?: 0 | 1 | 2; bevel?: number; extra?: [number, number] }

export class Part {
  p: number[] = []; n: number[] = []; u: number[] = []; d: number[] = []; i: number[] = [];

  vertex(p: V3, normal: V3, uv: [number, number], f: Finish, extra?: [number, number]) {
    this.p.push(...p); this.n.push(...normal); this.u.push(...uv);
    this.d.push(f.ao ?? 1, f.seed ?? 0.5, ...(extra ?? f.extra ?? [0, 0]));
    return this.p.length / 3 - 1;
  }

  /** A convex polygon in local space, wound to face `out`. UVs are projected along the main axis. */
  poly(points: V3[], out: V3, m: Matrix4, f: Finish = {}) {
    a.set(...points[0]); b.set(...points[1]).sub(a); c.set(...points[2]).sub(a);
    const flip = b.cross(c).dot(n.set(...out)) < 0;
    const list = flip ? [...points].reverse() : points;
    n.set(...out).transformDirection(m);
    const normal: V3 = [n.x, n.y, n.z];
    const ax = out.map(Math.abs), main = ax[0] > ax[1] && ax[0] > ax[2] ? 0 : ax[1] > ax[2] ? 1 : 2;
    const plane = [0, 1, 2].filter((k) => k !== main);
    const grain = f.grain ?? 0;
    const [s, t] = plane.includes(grain) ? [grain, plane.find((k) => k !== grain)!] : main === 0 ? [2, 1] : plane;
    const shift = (f.seed ?? 0.5) * 7.31;
    const ids = list.map((q) => {
      a.set(...q).applyMatrix4(m);
      return this.vertex([a.x, a.y, a.z], normal, [q[s] + shift, q[t] + shift * 0.37], f);
    });
    for (let k = 2; k < ids.length; k++) this.i.push(ids[0], ids[k - 1], ids[k]);
  }

  /** A box with chamfered edges, given by centre and size. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, m: Matrix4, f: Finish = {}) {
    const H = [w / 2, h / 2, d / 2], C = [x, y, z], bev = Math.min(f.bevel ?? 0.004, w / 3, h / 3, d / 3);
    const at = (s: number[], face: number): V3 => [0, 1, 2].map((k) => C[k] + s[k] * (H[k] - (k === face ? 0 : bev))) as V3;
    const signs = [-1, 1];
    for (let k = 0; k < 3; k++) {
      const [p, q] = [0, 1, 2].filter((e) => e !== k);
      for (const s of signs) {
        const corner = (sp: number, sq: number) => { const v = [0, 0, 0]; v[k] = s; v[p] = sp; v[q] = sq; return v; };
        const out: V3 = [0, 0, 0]; out[k] = s;
        this.poly([at(corner(-1, -1), k), at(corner(1, -1), k), at(corner(1, 1), k), at(corner(-1, 1), k)], out, m, f);
        for (const t of signs) {               // the chamfer between faces p and q, running along k
          const v0 = [0, 0, 0], v1 = [0, 0, 0];
          v0[p] = v1[p] = s; v0[q] = v1[q] = t; v0[k] = -1; v1[k] = 1;
          const o: V3 = [0, 0, 0]; o[p] = s; o[q] = t;
          this.poly([at(v0, p), at(v1, p), at(v1, q), at(v0, q)], o, m, f);
        }
      }
    }
    for (const sx of signs) for (const sy of signs) for (const sz of signs) {
      const s = [sx, sy, sz];
      this.poly([at(s, 0), at(s, 1), at(s, 2)], [sx, sy, sz], m, f);
    }
  }

  /** A profile of (distance, height) carried round the given facets. The visible side is to the left of its direction. */
  ring(profile: [number, number][], facets: number[], f: Finish = {}) {
    const k = 1 / Math.cos(STEP / 2);
    let run = 0;
    for (let s = 1; s < profile.length; s++) {
      const [d0, y0] = profile[s - 1], [d1, y1] = profile[s], len = Math.hypot(d1 - d0, y1 - y0);
      if (len < 1e-6) continue;
      const nd = -(y1 - y0) / len, ny = (d1 - d0) / len;
      for (const facet of facets) {
        const g0 = facet * STEP, g1 = g0 + STEP, mid = g0 + STEP / 2;
        const normal: V3 = [Math.cos(mid) * nd, ny, Math.sin(mid) * nd];
        const at = (d: number, y: number, g: number): V3 => [Math.cos(g) * d * k, y, Math.sin(g) * d * k];
        const u0 = facet * STEP * d0, u1 = u0 + 2 * Math.tan(STEP / 2) * d0;
        const v = [this.vertex(at(d0, y0, g0), normal, [u0, run], f), this.vertex(at(d0, y0, g1), normal, [u1, run], f),
          this.vertex(at(d1, y1, g1), normal, [u1, run + len], f), this.vertex(at(d1, y1, g0), normal, [u0, run + len], f)];
        this.i.push(v[0], v[1], v[2], v[0], v[2], v[3]);
      }
      run += len;
    }
  }

  /** A turned shape round the local y axis: (radius, height) from bottom to top. */
  lathe(profile: [number, number][], segments: number, m: Matrix4, f: Finish = {}, arc = Math.PI * 2) {
    const normals = profile.map((_, k) => {
      const p = profile[Math.max(0, k - 1)], q = profile[Math.min(profile.length - 1, k + 1)];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
    });
    const first = this.p.length / 3;
    let run = 0;
    profile.forEach(([r, y], k) => {
      if (k) run += Math.hypot(r - profile[k - 1][0], y - profile[k - 1][1]);
      for (let s = 0; s <= segments; s++) {
        const g = (s / segments) * arc, cs = Math.cos(g), sn = Math.sin(g);
        a.set(cs * r, y, sn * r).applyMatrix4(m);
        n.set(cs * normals[k][0], normals[k][1], sn * normals[k][0]).transformDirection(m);
        this.vertex([a.x, a.y, a.z], [n.x, n.y, n.z], [run + (f.seed ?? 0.5) * 3, g * Math.max(r, 0.02)], f);
      }
    });
    const w = segments + 1;
    for (let k = 0; k < profile.length - 1; k++) for (let s = 0; s < segments; s++) {
      const o = first + k * w + s;
      this.i.push(o, o + w, o + 1, o + 1, o + w, o + w + 1);
    }
  }

  /** A round bar through the given points. */
  tube(points: V3[], radius: number, sides: number, m: Matrix4, f: Finish = {}, closed = false) {
    const first = this.p.length / 3, count = points.length;
    let run = 0;
    const up = new Vector3(), side = new Vector3(), dir = new Vector3();
    points.forEach((p, k) => {
      const prev = points[closed ? (k - 1 + count) % count : Math.max(0, k - 1)], next = points[closed ? (k + 1) % count : Math.min(count - 1, k + 1)];
      dir.set(...next).sub(a.set(...prev)).normalize();
      up.set(0, 1, 0);
      if (Math.abs(dir.y) > 0.9) up.set(1, 0, 0);
      side.crossVectors(dir, up).normalize(); up.crossVectors(side, dir);
      if (k) run += Math.hypot(p[0] - points[k - 1][0], p[1] - points[k - 1][1], p[2] - points[k - 1][2]);
      for (let s = 0; s <= sides; s++) {
        const g = (s / sides) * Math.PI * 2, cs = Math.cos(g), sn = Math.sin(g);
        n.set(side.x * cs + up.x * sn, side.y * cs + up.y * sn, side.z * cs + up.z * sn);
        a.set(...p).addScaledVector(n, radius).applyMatrix4(m);
        n.transformDirection(m);
        this.vertex([a.x, a.y, a.z], [n.x, n.y, n.z], [run, g * radius], f);
      }
    });
    const w = sides + 1;
    for (let k = 0; k < (closed ? count : count - 1); k++) for (let s = 0; s < sides; s++) {
      const o = first + k * w + s, q = first + ((k + 1) % count) * w + s;
      this.i.push(o, q, o + 1, o + 1, q, q + 1);
    }
  }

  /** Any indexed geometry in local space, with UVs projected in metres. */
  add(g: BufferGeometry, m: Matrix4, f: Finish = {}) {
    const flat = g.index ? g.toNonIndexed() : g, p = flat.attributes.position, q = flat.attributes.normal;
    for (let k = 0; k < p.count; k += 3) {
      const pts = [0, 1, 2].map((e) => [p.getX(k + e), p.getY(k + e), p.getZ(k + e)] as V3);
      const out: V3 = [0, 1, 2].map((e) => (q.getComponent(k, e) + q.getComponent(k + 1, e) + q.getComponent(k + 2, e)) / 3) as V3;
      a.set(...pts[1]).sub(b.set(...pts[0])).cross(c.set(...pts[2]).sub(b));
      if (a.lengthSq() > 1e-14) this.poly(pts, out, m, f);
    }
  }

  /** Any geometry as it is, with its own normals and UVs. */
  bring(g: BufferGeometry, m: Matrix4, f: Finish = {}) {
    const p = g.attributes.position, q = g.attributes.normal, u = g.attributes.uv, first = this.p.length / 3, i = g.index;
    for (let k = 0; k < p.count; k++) { a.fromBufferAttribute(p, k).applyMatrix4(m); n.fromBufferAttribute(q, k).transformDirection(m); this.vertex([a.x, a.y, a.z], [n.x, n.y, n.z], u ? [u.getX(k), u.getY(k)] : [0, 0], f); }
    for (let k = 0; k < (i ? i.count : p.count); k++) this.i.push(first + (i ? i.getX(k) : k));
  }

  geometry() {
    // Parts that come out of the file of finished shapes (shapes.ts) have their numbers ready for the graphics card.
    const g = new BufferGeometry(), real = (a: number[] | Float32Array) => (a instanceof Float32Array ? a : new Float32Array(a)), whole = this.i as number[] | Uint32Array;
    g.setAttribute("position", new BufferAttribute(real(this.p), 3));
    g.setAttribute("normal", new BufferAttribute(real(this.n), 3));
    g.setAttribute("uv", new BufferAttribute(real(this.u), 2));
    g.setAttribute("data", new BufferAttribute(real(this.d), 4));
    g.setIndex(new BufferAttribute(whole instanceof Uint32Array ? whole : new Uint32Array(whole), 1));
    return g;
  }
}

/** Local frame at an angle: x to the right as seen from the centre, y up, z towards the centre. */
export function frame(angle: number, d: number, y = 0) {
  const cs = Math.cos(angle), sn = Math.sin(angle);
  return new Matrix4().set(-sn, 0, -cs, cs * d, 0, 1, 0, y, cs, 0, -sn, sn * d, 0, 0, 0, 1);
}

/** Repeatable random numbers. */
export function dice(seed: number) {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Where a turned thing stands, in six numbers for each: x, y, z, the cosine and sine of its turn, and its chance. */
export const stands = (m: Matrix4, seed: number): number[] => { const e = m.elements, l = Math.hypot(e[0], e[2]); return [e[12], e[13], e[14], e[0] / l, e[2] / l, seed]; };
