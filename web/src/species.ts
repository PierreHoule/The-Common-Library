// The plants of the winter garden that are modelled on real ones: their names, a sentence or two on each, and which of them somebody
// points at. The leaves and petals themselves are tried, so that a plant behind another is not named through it. Ferns, palms and
// leaves that are no kind in particular have no name, and still hide what is behind them.

import type { BufferGeometry } from "three";
import { CABINET } from "./cabinetplan.ts";
import { growing, type Growing, type Grown } from "./greenery.ts";
import type { Stretch } from "./ivy.ts";
import { BLOOMS, PADS } from "./pondlife.ts";

export interface Species { name: string; latin: string; tells: string }
const lily: Species = { name: "Blue lily of the Nile", latin: "Agapanthus praecox", tells: "In spite of its name it comes from South Africa. It belongs to the amaryllis family, like the clivias across the room." }, amazon: Species = { name: "Amazon lily", latin: "Eucharis amazonica", tells: "From the rain forests of Peru. It flowers in deep shade and is strongly scented. It belongs to the amaryllis family, too." }, moth: Species = { name: "Moth orchid", latin: "Phalaenopsis", tells: "From the forests of southern Asia, where it grows on the trunks and branches of trees." };
export const SPECIES: Partial<Record<Growing, Species>> & { ivy: Species; giant: Species; waterlily: Species } = {
  clivia: { name: "Clivia", latin: "Clivia miniata", tells: "Also called bush lily. It comes from the shaded woods of South Africa and belongs to the amaryllis family." },
  agapanthus: lily, bluelily: lily, eucharis: amazon, amazonlily: amazon, orchid: moth, white: moth,
  strelitzia: { name: "Bird of paradise", latin: "Strelitzia reginae", tells: "From South Africa. It is named after Queen Charlotte, who came from Mecklenburg-Strelitz. Birds perch on the blue part to drink, and carry its pollen away." },
  rex: { name: "Painted-leaf begonia", latin: "Begonia rex", tells: "From the north-east of India. It is grown for its leaves rather than for its flowers." },
  treefern: { name: "Tree fern", latin: "Dicksonia antarctica", tells: "From Tasmania and the south-east of Australia. Its trunk is mostly a mantle of roots and grows only a few centimetres a year." },
  banana: { name: "Banana", latin: "Musa acuminata", tells: "It is not a tree but a very large herb: its trunk is made of the stalks of its leaves, rolled round one another." },
  bougain: { name: "Bougainvillea", latin: "Bougainvillea glabra", tells: "From Brazil. What is pink are papery leaves. The flowers are the small pale ones in the middle." },
  jasmine: { name: "Jasmine", latin: "Jasminum officinale", tells: "It grows wild from the Caucasus to the west of China. Its scent is strongest in the evening." },
  ivy: { name: "Common ivy", latin: "Hedera helix", tells: "It climbs by small roots that hold on to stone and bark. Only its climbing shoots have lobed leaves; those that flower do not." },
  giant: { name: "Giant water lily", latin: "Victoria amazonica", tells: "In the Amazon its leaves can grow to more than two and a half metres across. These are small ones." },
  waterlily: { name: "Water lily", latin: "Nymphaea", tells: "It roots in the mud at the bottom. Most kinds open their flowers in the morning and close them again later in the day." },
};
/** From how far away they are named. */
export const NEAR = 4.5;
type P3 = readonly [number, number, number];
/** How far along a ray it meets a mesh, or `most`. */
function met(g: BufferGeometry, o: P3, d: P3, most: number) {
  const p = g.attributes.position.array, q = g.index!.array; let far = most;
  for (let k = 0; k < q.length; k += 3) {
    const a = q[k] * 3, b = q[k + 1] * 3, c = q[k + 2] * 3, ax = p[a], ay = p[a + 1], az = p[a + 2], ux = p[b] - ax, uy = p[b + 1] - ay, uz = p[b + 2] - az, vx = p[c] - ax, vy = p[c + 1] - ay, vz = p[c + 2] - az, hx = d[1] * vz - d[2] * vy, hy = d[2] * vx - d[0] * vz, hz = d[0] * vy - d[1] * vx, e = ux * hx + uy * hy + uz * hz; if (Math.abs(e) < 1e-12) continue;
    const sx = o[0] - ax, sy = o[1] - ay, sz = o[2] - az, u = (sx * hx + sy * hy + sz * hz) / e; if (u < 0 || u > 1) continue; const rx = sy * uz - sz * uy, ry = sz * ux - sx * uz, rz = sx * uy - sy * ux, v = (d[0] * rx + d[1] * ry + d[2] * rz) / e; if (v < 0 || u + v > 1) continue; const t = (vx * rx + vy * ry + vz * rz) / e; if (t > 0.05 && t < far) far = t;
  }
  return far;
}
interface Item { kind: Growing | "ivy"; g: BufferGeometry; at: P3; size: number; c: number; s: number; middle: P3; round: number }
export class Herbarium {
  private items: Item[] = [];
  constructor(grown: Record<Growing, Grown[]>, rims: Stretch[]) {
    const flowers = [...grown.bougain.map((p) => ["bougain", p] as const), ...grown.jasmine.map((p) => ["jasmine", p] as const)];
    const put = (kind: Item["kind"], g: BufferGeometry, x: number, y: number, z: number, size: number, yaw: number) => { if (!g.boundingSphere) g.computeBoundingSphere(); const b = g.boundingSphere!, c = Math.cos(yaw), s = Math.sin(yaw), m = b.center; this.items.push({ kind, g, at: [x, y, z], size, c, s, middle: [x + (c * m.x + s * m.z) * size, y + m.y * size, z + (c * m.z - s * m.x) * size], round: b.radius * size }); };
    for (const [kind, list] of Object.entries(grown) as [Growing, Grown[]][]) for (const p of list) {
      // The leaves of a climber belong to the flowers beside them.
      let own = kind; if (kind === "sprig") { let near = 1.2; for (const [k, f] of flowers) { const l = Math.hypot(f.x - p.x, f.y - p.y, f.z - p.z); if (l < near) { near = l; own = k; } } }
      put(own, growing(kind)[1], p.x, p.y, p.z, p.size, p.yaw);
    }
    for (const r of rims) put("ivy", r.forms[1], r.x, 0, r.z, 1, 0);
  }
  /** What one points at, and how far away it is. */
  private hit(o: P3, d: P3): { kind: Item["kind"]; far: number } | null {
    let far = NEAR, kind: Item["kind"] | null = null;
    for (const i of this.items) {
      const x = i.middle[0] - o[0], y = i.middle[1] - o[1], z = i.middle[2] - o[2], along = x * d[0] + y * d[1] + z * d[2]; if (along < -i.round || along - i.round > far || x * x + y * y + z * z - along * along > i.round * i.round) continue;
      const a = o[0] - i.at[0], b = o[1] - i.at[1], c = o[2] - i.at[2], k = 1 / i.size, t = met(i.g, [(i.c * a - i.s * c) * k, b * k, (i.s * a + i.c * c) * k], [(i.c * d[0] - i.s * d[2]) * k, d[1] * k, (i.s * d[0] + i.c * d[2]) * k], far); if (t < far) { far = t; kind = i.kind; }
    }
    return kind && { kind, far };
  }
  /** The named plant that somebody at `o` points at. Leaves are thin, so a place close beside one counts, too. */
  touch(o: P3, d: P3): { species: Species; far: number } | null {
    const l = Math.hypot(d[0], d[2]) || 1, r: P3 = [-d[2] / l, 0, d[0] / l], u: P3 = [-(d[0] * d[1]) / l, l, -(d[2] * d[1]) / l]; for (const [a, b] of [[0, 0], [0.009, 0], [-0.009, 0], [0, 0.009], [0, -0.009]]) { const h = this.hit(o, [d[0] + r[0] * a + u[0] * b, d[1] + r[1] * a + u[1] * b, d[2] + r[2] * a + u[2] * b]); if (h) { const species = SPECIES[h.kind]; return species ? { species, far: h.far } : null; } } return null;
  }
}
/** The water lily at a place on the pool, in the pool's own measure. */
export function afloat(x: number, z: number): Species | null {
  for (const [a, b, s] of BLOOMS) if (Math.hypot(x - a, z - b) < 0.11 * s) return SPECIES.waterlily; for (const [a, b, r, , great] of PADS) if (Math.hypot(x - a, z - b) < r) return great ? SPECIES.giant : SPECIES.waterlily; return null;
}
/** How high the leaves float. */
export const FLOAT = CABINET.pool.water + 0.01;
