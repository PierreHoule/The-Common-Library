import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync } from "node:fs";
import { test } from "node:test";
import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, Matrix4, Vector2, Vector3 } from "three";
import { Part } from "../src/build.ts";
import "../src/drone.ts";
import "../src/flora.ts";
import "../src/garden.ts";
import "../src/greenery.ts";
import { house } from "../src/house.ts";
import "../src/starlife.ts";
import { everything, kept, pack, unpack } from "../src/shapes.ts";
import { pipes } from "../src/sorting.ts";
import { EMBLEMS } from "../src/villa.ts";

/** A number for whatever something consists of. It asks a kit for nothing that is not there: a kit would make it. */
const sum = (x: unknown) => {
  const h = createHash("sha1"), seen = new Map<object, number>();
  const go = (v: any): void => {
    if (v === null || typeof v !== "object") { h.update(typeof v === "function" ? "f" : `${typeof v}${Object.is(v, -0) ? "-0" : String(v)};`); return; }
    const k = seen.get(v); if (k !== undefined) { h.update(`#${k};`); return; } seen.set(v, seen.size);
    if (ArrayBuffer.isView(v)) { h.update(v.constructor.name).update(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)); return; }
    if (v instanceof BufferGeometry) { for (const [n, a] of Object.entries(v.attributes) as [string, any][]) { h.update(`${n}${a.itemSize}${a.meshPerAttribute ?? ""}`); go(a.array); } go(v.index?.array ?? null); return; }
    if (v instanceof Part) { for (const a of [v.p, v.n, v.u, v.d]) go(Float32Array.from(a)); go(Uint32Array.from(v.i)); return; }
    h.update(Object.getPrototypeOf(v)?.constructor.name ?? "-"); for (const [n, q] of v instanceof Map ? v : v instanceof Set ? [...v].entries() : Object.entries(v)) { go(n); go(q); }
  }; go(x); return h.digest("hex");
};
const file = (key: string, all: [string, unknown][]) => pack(key, all).buffer as ArrayBuffer;

test("what comes out of the file is what went in", () => {
  const part = new Part(), g = new BufferGeometry(), shared = { a: 1 }, round: Record<string, unknown> = { name: "itself" }; round.self = round; part.box(0, 0, 0, 1, 2, 3, new Matrix4());
  g.setAttribute("position", new BufferAttribute(new Float32Array([0, 1, 2, 3, 4, 5, 6, 7, 8]), 3)); g.setAttribute("root", new InstancedBufferAttribute(new Float32Array(8), 4)); g.setIndex([0, 1, 2]);
  const made = { part, g, m: new Matrix4().makeRotationY(1), v: new Vector3(1, -0, 1 / 3), w: new Vector2(2, 3), list: [1, "two", null, undefined, true, Infinity, NaN], long: Array.from({ length: 90 }, (_, k) => Math.sin(k)), map: new Map([["a", [1, 2]]]), set: new Set([3, 4]), bytes: new Uint16Array([1, 2, 65535]), one: shared, same: shared, round };
  const asked = kept("a trial", () => { throw new Error("It was made again."); }); assert.throws(asked, /made again/);
  assert.ok(unpack(file("key", [["a trial", made]]), "key")); const out = asked() as typeof made; assert.equal(sum(out), sum(made)); assert.equal(out.one, out.same); assert.equal(out.round.self, out.round); assert.ok(Object.is(out.v.y, -0));
  // Parts are ready for the graphics card, and are not copied.
  assert.equal(out.part.geometry().attributes.position.array, out.part.p as unknown); assert.equal(sum(out.part.geometry()), sum(part.geometry()));
  assert.ok(!unpack(file("key", [["a trial", made]]), "another")); assert.throws(asked, /made again/); assert.ok(!unpack(new ArrayBuffer(4), "key"));
  assert.throws(() => pack("key", [["it", { does: () => 1 }]]), /it\.does/); assert.throws(() => kept("a trial", () => 1), /Two shapes/);
});

test("the builders change nothing but the two lists that the house puts back", async () => {
  const mods: [string, Record<string, unknown>][] = [];
  for (const f of readdirSync(new URL("../src/", import.meta.url)).filter((f) => f.endsWith(".ts") && !["main.ts", "letterer.ts", "shapes.ts"].includes(f))) try { mods.push([f, await import(`../src/${f}`)]); } catch { /* it needs a browser */ }
  assert.ok(mods.length > 80); const state = () => new Map(mods.flatMap(([f, m]) => Object.entries(m).filter(([, v]) => typeof v !== "function").map(([n, v]) => [`${f}: ${n}`, sum(v)])));
  const before = state(), made = [...everything()].filter(([n]) => n !== "a trial").map(([n, make]) => [n, make()] as [string, unknown]), after = state();
  assert.deepEqual([...after].filter(([n, v]) => before.get(n) !== v).map(([n]) => n).sort(), ["sorting.ts: pipes", "villa.ts: EMBLEMS"]);
  // And it does, when it comes out of the file.
  const was = sum([pipes, EMBLEMS]), whole = made.find(([n]) => n === "house")!; pipes.length = EMBLEMS.length = 0; assert.ok(unpack(file("key", [whole]), "key")); assert.equal(sum(house()), sum(whole[1])); assert.ok(pipes.length > 1 && EMBLEMS.length > 10); assert.equal(sum([pipes, EMBLEMS]), was);
});
