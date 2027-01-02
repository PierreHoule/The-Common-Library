import assert from "node:assert/strict";
import { test } from "node:test";
import { beforeIt, boardAt, carried, choices, entering, FIRST, PORTALS, PRESENT, RINGS, ROTUNDA, seenBy } from "../src/portalplan.ts";
import { DECK, land, TREES } from "../src/ring.ts";
import { trek } from "../src/trek.ts";
import { floor } from "../src/walk.ts";

const high = (k: number) => (k === ROTUNDA ? 0 : PORTALS[k].deck ? DECK : land(PORTALS[k].x, PORTALS[k].z)), turned = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

test("every teleportal stands free, and there is room before it and behind it", () => {
  for (let k = 0; k < RINGS; k++) {
    const p = PORTALS[k]; for (const t of TREES) if (!p.deck) assert.ok(Math.hypot(t.x - p.x, t.z - p.z) > 3, `${p.name}: a ${t.kind} stands in the way`);
    for (const far of [-1.1, -0.7, -0.4, 0.4, 0.7, 1.1, 1.6]) for (const s of [-0.9, -0.5, 0, 0.5, 0.9]) { const [x, z] = beforeIt(p, far), y = floor(x + Math.sin(p.look) * s, z - Math.cos(p.look) * s, high(k)); assert.ok(typeof y === "number" && Math.abs(y - high(k)) < 0.35, `${p.name}: nobody can stand ${far} m before it`); }
    const [x, z] = boardAt(p); assert.equal(floor(x, z, high(k)), null, `${p.name}: one walks through its board`); assert.equal(floor(p.x + Math.sin(p.look) * 1.45, p.z - Math.cos(p.look) * 1.45, high(k)), null, `${p.name}: one walks through its stones`);
  }
});

test("the ones on the ground can be reached on foot from the front door, and the terrace from the sun room's side", () => {
  const from: [number, number, number] = [-38, floor(-38, 0, land(-38, 0))!, 0]; for (let k = 0; k < RINGS; k++) { if (PORTALS[k].deck) continue; const [x, z] = beforeIt(PORTALS[k]); assert.ok(trek(from, [x, floor(x, z, high(k))!, z]), PORTALS[k].name); }
  const [x, z] = beforeIt(PORTALS[1]); assert.ok(trek([0, DECK, 18.5], [x, DECK, z]));
});

test("whoever goes through and back again stands where they stood, and looks the same way", () => {
  for (let a = 0; a < RINGS; a++) for (let b = 0; b < PORTALS.length; b++) for (const behind of [false, true]) {
    if (a === b) continue; const A = PORTALS[a], B = PORTALS[b], [x, z] = beforeIt(A, behind ? -0.1 : 0.1), px = x + Math.sin(A.look) * 0.3, pz = z - Math.cos(A.look) * 0.3, out = carried(A, B, behind, px, pz);
    assert.ok(seenBy(B, out.x, out.z)[1] > 0.05, "one comes out before the front"); assert.ok(typeof floor(out.x, out.z, high(b)) === "number", `${A.name} to ${B.name}: one comes out where nobody can stand`);
    // Straight in is straight out, and as far to the same side.
    const into = A.look + (behind ? 0 : Math.PI); assert.ok(Math.abs(turned(into + out.turn - B.look)) < 1e-9); const right = (look: number, qx: number, qz: number, p: { x: number; z: number }) => (qx - p.x) * -Math.sin(look) + (qz - p.z) * Math.cos(look); assert.ok(Math.abs(right(into, px, pz, A) - right(B.look, out.x, out.z, B)) < 1e-9);
    if (b === ROTUNDA) continue; const back = carried(B, A, false, out.x, out.z); assert.ok(Math.abs(Math.abs(seenBy(A, back.x, back.z)[0]) - 0.3) < 1e-9); assert.ok(Math.abs(turned(out.turn + back.turn - (behind ? Math.PI : 0))) < 1e-9);
  }
});

test("only who walks at a film is taken through, and coming out does not send one back", () => {
  for (let k = 0; k < RINGS; k++) {
    const p = PORTALS[k], [x, z] = beforeIt(p, 0.12), on = [-Math.cos(p.look) * 1.5, -Math.sin(p.look) * 1.5], deck = !!p.deck; assert.deepEqual(entering(x, z, deck, on[0], on[1]), { k, behind: false }); assert.equal(entering(x, z, deck, -on[0], -on[1]), null); assert.equal(entering(x, z, deck, 0, 0), null); assert.equal(entering(x, z, !deck, on[0], on[1]), null);
    const [bx, bz] = beforeIt(p, -0.12); assert.deepEqual(entering(bx, bz, deck, -on[0], -on[1]), { k, behind: true }); const [fx, fz] = beforeIt(p, 0.9); assert.equal(entering(fx, fz, deck, on[0], on[1]), null);
  }
});

test("each leads somewhere else, and its board names all the others", () => { PORTALS.forEach((_, k) => { assert.notEqual(FIRST[k], k); assert.equal(choices(k).length, PORTALS.length - 1); assert.ok(choices(k).includes(FIRST[k])); }); });

test("once they are put away nobody is stopped or taken through where they stood", () => {
  PRESENT.rings = false; try {
    for (let k = 0; k < RINGS; k++) { const p = PORTALS[k], [x, z] = beforeIt(p, 0.12), [bx, bz] = boardAt(p); assert.equal(entering(x, z, !!p.deck, -Math.cos(p.look) * 1.5, -Math.sin(p.look) * 1.5), null); for (const [a, b] of [[p.x, p.z], [bx, bz], [p.x + Math.sin(p.look) * 1.45, p.z - Math.cos(p.look) * 1.45]]) assert.equal(typeof floor(a, b, high(k)), "number", p.name); }
  } finally { PRESENT.rings = true; }
  assert.equal(floor(PORTALS[0].x, PORTALS[0].z, high(0)), null);
});
