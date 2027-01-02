// Finished shapes. Working out the house, the garden and everything that grows takes several seconds, and always comes to the same. So it
// is done once, while the room is built: bake/shapes.ts asks for everything that is `kept` and writes it into one file. The page takes it
// from there. If the file is missing, or belongs to another version of the builders, each of them simply does its work again.

import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, Matrix4, Vector2, Vector3 } from "three";
import { Part } from "./build.ts";

declare const __SHAPES__: string;                                  // which version of the builders this page belongs to: see vite.config.ts
const MAGIC = 0x50414853, TYPES = { Float32Array, Float64Array, Uint8Array, Uint16Array, Uint32Array, Int16Array } as const;
type Bytes = InstanceType<(typeof TYPES)[keyof typeof TYPES]>;
type Node = [string, ...unknown[]];
interface Contents { key: string; shapes: Record<string, { nodes: Node[]; root: unknown }> }

const makers = new Map<string, () => unknown>(); let stock: { shapes: Contents["shapes"]; data: ArrayBuffer; from: number } | null = null;
/** Something that always comes out the same, under a name of its own. It may hold numbers, words, lists, parts and geometries, but nothing that does something. */
export function kept<T>(name: string, make: () => T): () => T {
  if (makers.has(name)) throw new Error(`Two shapes are called ${name}.`);
  makers.set(name, make); return () => (stock?.shapes[name] ? (unpacked(stock, name) as T) : make());
}
/** All of them, for whoever writes the file. */
export const everything = (): ReadonlyMap<string, () => unknown> => makers;

// ---- Into the file ----

export function pack(key: string, all: Iterable<[string, unknown]>): Uint8Array {
  const shapes: Contents["shapes"] = {}, pieces: [number, Uint8Array][] = []; let size = 0;
  const store = (a: ArrayBufferView) => { const name = Object.keys(TYPES).find((n) => TYPES[n as keyof typeof TYPES] === a.constructor); if (!name) throw new Error(`Cannot keep a ${a.constructor.name}.`); const at = Math.ceil(size / 8) * 8; pieces.push([at, new Uint8Array(a.buffer, a.byteOffset, a.byteLength)]); size = at + a.byteLength; return [name, at, (a as Bytes).length]; };
  for (const [name, value] of all) {
    const nodes: Node[] = [], seen = new Map<object, number>();
    const put = (x: unknown, way: string): unknown => {
      if (x === null || typeof x === "string" || typeof x === "boolean") return x;
      if (typeof x === "number") return Number.isFinite(x) && !Object.is(x, -0) ? x : ["n", Object.is(x, -0) ? "-0" : String(x)];
      if (x === undefined) return ["u"];
      if (typeof x !== "object") throw new Error(`A ${typeof x} cannot be kept: ${name}${way}`);
      const known = seen.get(x); if (known !== undefined) return [known]; const k = nodes.length; seen.set(x, k); nodes.push(["?"]); nodes[k] = node(x, way); return [k];
    };
    const numbers = (a: ArrayLike<number>, to: Float32ArrayConstructor | Uint32ArrayConstructor) => store(a instanceof to ? a : new to(a as number[])), attribute = (a: BufferAttribute) => [...store(a.array), a.itemSize, a.normalized, a instanceof InstancedBufferAttribute ? a.meshPerAttribute : 0];
    const node = (x: object, way: string): Node => {
      const kind = Object.getPrototypeOf(x) as object | null;
      if (Array.isArray(x)) return x.length > 48 && x.every((v) => typeof v === "number") ? ["numbers", ...store(new Float64Array(x as number[]))] : ["list", x.map((v, i) => put(v, `${way}[${i}]`))];
      if (kind === Object.prototype || kind === null) return ["object", Object.keys(x), Object.entries(x).map(([n, v]) => put(v, `${way}.${n}`))];
      if (kind === Part.prototype) { const { p, n, u, d, i } = x as Part; return ["part", numbers(p, Float32Array), numbers(n, Float32Array), numbers(u, Float32Array), numbers(d, Float32Array), numbers(i, Uint32Array)]; }
      if (kind === BufferGeometry.prototype) { const g = x as BufferGeometry; if (g.groups.length || Object.keys(g.morphAttributes).length) throw new Error(`Cannot keep the groups of ${name}${way}`); return ["geometry", Object.keys(g.attributes), Object.values(g.attributes).map((a) => attribute(a as BufferAttribute)), g.index ? attribute(g.index) : null]; }
      if (kind === Matrix4.prototype) return ["matrix", put([...(x as Matrix4).elements], way)];
      if (kind === Vector3.prototype) return ["v3", put((x as Vector3).toArray(), way)];
      if (kind === Vector2.prototype) return ["v2", put((x as Vector2).toArray(), way)];
      if (kind === Map.prototype) return ["map", put([...(x as Map<unknown, unknown>)], way)];
      if (kind === Set.prototype) return ["set", put([...(x as Set<unknown>)], way)];
      if (ArrayBuffer.isView(x)) return ["bytes", ...store(x)];
      throw new Error(`A ${kind.constructor.name} cannot be kept: ${name}${way}`);
    };
    const root = put(value, ""); shapes[name] = { nodes, root };
  }
  const words = new TextEncoder().encode(JSON.stringify({ key, shapes } satisfies Contents)), from = Math.ceil((8 + words.length) / 8) * 8, out = new Uint8Array(from + size); new Uint32Array(out.buffer, 0, 2).set([MAGIC, words.length]); out.set(words, 8); for (const [at, a] of pieces) out.set(a, from + at); return out;
}

// ---- And out of it ----

/** Take a file into use. Says whether it belongs to this version. */
export function unpack(data: ArrayBuffer, key: string): boolean {
  stock = null; if (data.byteLength < 8) return false; const [magic, long] = new Uint32Array(data, 0, 2); if (magic !== MAGIC) return false;
  const all = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 8, long))) as Contents; if (all.key !== key) return false; stock = { shapes: all.shapes, data, from: Math.ceil((8 + long) / 8) * 8 }; return true;
}
/** Large lists are not copied: they look into the file as it lies in memory. */
function unpacked({ shapes, data, from }: NonNullable<typeof stock>, name: string): unknown {
  const { nodes, root } = shapes[name], done: unknown[] = [];
  const bytes = ([type, at, n]: [keyof typeof TYPES, number, number]) => new TYPES[type](data, from + at, n), attribute = ([type, at, n, size, normal, each]: [keyof typeof TYPES, number, number, number, boolean, number]) => (each ? new InstancedBufferAttribute(bytes([type, at, n]), size, normal, each) : new BufferAttribute(bytes([type, at, n]), size, normal));
  const take = (r: unknown): unknown => { if (!Array.isArray(r)) return r; const [k, v] = r as [number | string, string]; return k === "u" ? undefined : k === "n" ? Number(v) : k in done ? done[k as number] : node(k as number); };
  const node = (k: number): unknown => {
    const [kind, ...w] = nodes[k] as [string, ...any[]], is = <T>(x: T): T => { done[k] = x; return x; };
    switch (kind) {
      case "list": { const a = is([] as unknown[]); for (const v of w[0]) a.push(take(v)); return a; }
      case "object": { const o = is({} as Record<string, unknown>); (w[0] as string[]).forEach((n, i) => { o[n] = take(w[1][i]); }); return o; }
      case "numbers": return is(Array.from(bytes(w as never)));
      case "part": { const p = is(new Part()); [p.p, p.n, p.u, p.d, p.i] = w.map((a) => bytes(a) as unknown as number[]); return p; }
      case "geometry": { const g = is(new BufferGeometry()); (w[0] as string[]).forEach((n, i) => g.setAttribute(n, attribute(w[1][i]))); if (w[2]) g.setIndex(attribute(w[2])); return g; }
      case "matrix": return is(new Matrix4().fromArray(take(w[0]) as number[]));
      case "v3": return is(new Vector3().fromArray(take(w[0]) as number[]));
      case "v2": return is(new Vector2().fromArray(take(w[0]) as number[]));
      case "map": { const m = is(new Map()); for (const [a, b] of take(w[0]) as [unknown, unknown][]) m.set(a, b); return m; }
      case "set": { const s = is(new Set()); for (const a of take(w[0]) as unknown[]) s.add(a); return s; }
      case "bytes": return is(bytes(w as never));
      default: throw new Error(`What is a ${kind}?`);
    }
  };
  return take(root);
}
/** Fetch the file. Whoever builds something has to wait for this, or builds it themselves. */
export async function fetchShapes(): Promise<void> {
  const key = typeof __SHAPES__ === "string" ? __SHAPES__ : ""; if (!key) return;
  try { const reply = await fetch("/shapes.gz"); if (!reply.ok || !(reply.headers.get("content-type") ?? "").includes("octet")) throw new Error("There is no such file."); if (!unpack(await reply.arrayBuffer(), key)) throw new Error("It belongs to another version."); }
  catch (e) { console.info("The shapes are worked out again.", (e as Error).message); }
}
