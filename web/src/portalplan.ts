// The teleportals: six round rings of stone on the estate, each of which shows another of these places and leads there, and a round
// window in the floor of the Rotunda that leads to all of them. Where they stand, and how one comes out on the other side. Plain
// arithmetic, tested without a browser.

const PI = Math.PI, BODY = 0.24;
export interface Portal { name: string; /** The same in a sentence. */ to: string; x: number; z: number; /** The way its front looks, as an angle from +x towards +z. */ look: number; /** How far off the main thing stands that one sees from there. */ deep: number; deck?: boolean }
const at = (name: string, to: string, x: number, z: number, [p, q]: [number, number], deep: number, deck = false): Portal => ({ name, to, x, z, look: Math.atan2(q - z, p - x), deep, deck });
/** The rings, and last the window in the floor. */
export const PORTALS: Portal[] = [
  at("FRONT DOOR", "the front door", -43, -9, [-29.5, 0.5], 12), at("TERRACE", "the terrace", 0, 21.8, [0, 0], 9.5, true), at("OBSERVATORY", "the observatory", 36.5, -40.5, [58, -58], 15),
  at("TEMPLE", "the temple by the lake", -87, -80.5, [-84, -88], 4.8), at("FAR SHORE", "the far shore of the lake", -104, -4, [-30, 0], 50), at("MAZE", "the maze of forking paths", 50.9, 31.0, [54 - 10 * 0.145, 51 - 10 * 0.99], 9),
  at("ROTUNDA", "the Rotunda", 0, 4, [0, 0], 2.6),
];
export const RINGS = PORTALS.length - 1, ROTUNDA = RINGS;
/** The opening of a ring, the height of its middle, how broad and how deep the stone is, and from how near one is taken through. It stands a little in the ground, so that one walks in over a broad step: `half` of its breadth is free. */
export const PASS = { r: 1.7, up: 1.2, rim: 0.3, deep: 0.16, near: 0.1, half: 1.15 };
/** The window in the floor: its glass, and the brass round it with the names. */
export const WINDOW = { glass: 0.5, r: 0.74 };
/** The board before each ring: how far to the right of whoever looks in, how far before it, how high its middle is, how large it is, and how far it is turned towards them and leans back. */
export const BOARD = { side: 1.5, before: 0.85, high: 1.42, size: 0.5, turn: 0.72, lean: 0.24 };
/** Where each leads until somebody chooses otherwise. */
export const FIRST = [2, 2, 0, 0, 3, 0, 2];
/** Where a ring can lead, in the order of its board. */
export const choices = (k: number) => PORTALS.map((_, j) => j).filter((j) => j !== k);

/** A place as a ring sees it: how far to the right of whoever looks in from the front, and how far before it. */
export const seenBy = (p: Portal, x: number, z: number): [side: number, before: number] => { const c = Math.cos(p.look), s = Math.sin(p.look); return [(x - p.x) * s - (z - p.z) * c, (x - p.x) * c + (z - p.z) * s]; };
const placed = (p: Portal, side: number, before: number): [number, number] => { const c = Math.cos(p.look), s = Math.sin(p.look); return [p.x + side * s + before * c, p.z - side * c + before * s]; };
export const boardAt = (p: Portal) => placed(p, BOARD.side, BOARD.before);
/** A spot before a ring from which one walks straight through. */
export const beforeIt = (p: Portal, far = 1.1) => placed(p, 0, far);
/** Whether the rings stand there at all: see Settings, and the film. */
export const PRESENT = { rings: true };
/** Whether one cannot stand somewhere because of a ring: its stones, its board, and the film in it, which one never walks through without being taken along. */
export function barred(x: number, z: number, deck: boolean) {
  if (!PRESENT.rings) return false;
  for (let k = 0; k < RINGS; k++) {
    const p = PORTALS[k]; if (!!p.deck !== deck || Math.abs(x - p.x) > 2.8 || Math.abs(z - p.z) > 2.8) continue; const [s, f] = seenBy(p, x, z), a = Math.abs(s), b = Math.abs(f);
    if (a < 1.72 + BODY && (b < 0.03 || (a > PASS.half - 0.16 && b < PASS.deep + BODY * 0.7))) return true; if (Math.hypot(s - BOARD.side, f - BOARD.before) < 0.12 + BODY) return true;
  }
  return false;
}
/** Whoever is about to walk through: which ring it is, and whether they come from behind. `vx` and `vz`: how fast they go, in metres a second. */
export function entering(x: number, z: number, deck: boolean, vx: number, vz: number): { k: number; behind: boolean } | null {
  if (!PRESENT.rings) return null;
  for (let k = 0; k < RINGS; k++) {
    const p = PORTALS[k]; if (!!p.deck !== deck) continue; const [s, f] = seenBy(p, x, z); if (Math.abs(s) > PASS.half - 0.1 || Math.abs(f) > 0.6) continue;
    const on = -Math.sign(f) * (vx * Math.cos(p.look) + vz * Math.sin(p.look)); if (on > 0.05 && Math.abs(f) < PASS.near + on * 0.04) return { k, behind: f < 0 };
  }
  return null;
}
/** Where one comes out: as far to the side as one went in, and with the same look relative to the ring. `turn` is what the visitor's direction grows by. */
export function carried(from: Portal, to: Portal, behind: boolean, x: number, z: number): { x: number; z: number; turn: number } {
  const [s, f] = seenBy(from, x, z), [px, pz] = placed(to, behind ? s : -s, Math.abs(f) + 0.02); return { x: px, z: pz, turn: to.look - from.look - (behind ? 0 : PI) };
}
