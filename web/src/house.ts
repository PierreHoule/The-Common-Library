// The whole building, its furniture and its grounds, as one: everything that stands still and is the same for everybody. It is kept in a
// file (shapes.ts), so whatever is added to a part has to be added here, and not by whoever puts it in the scene.

import { plant } from "./cabinet.ts";
import { buildGrounds } from "./grounds.ts";
import { instruments } from "./instruments.ts";
import { furnish } from "./lobby.ts";
import { assemble } from "./machine.ts";
import { modelLand } from "./model.ts";
import { placePortals } from "./portals.ts";
import { buildRoom } from "./room.ts";
import { kept } from "./shapes.ts";
import { buildShell, kit } from "./shell.ts";
import { pipes, sort } from "./sorting.ts";
import { dwell, EMBLEMS } from "./villa.ts";
import { buildWings } from "./wings.ts";

const whole = kept("house", () => {
  const where: number[] = [], { facade, crown } = buildShell(where), charts = instruments(crown), grounds = buildGrounds(), stones = kit(), land = modelLand(), { wings, hall, winter, villa, sorting, bay, north, panels } = buildWings(), den = kit(); pipes.length = 0; placePortals(stones);
  const art = sort(sorting, den), keepsakes = furnish(hall); plant(winter, bay); const { pictures, statues } = dwell(villa, north, panels), works = assemble();
  return { facade, crown, charts, grounds, stones, land, wings, hall, winter, villa, sorting, den, panels, art, keepsakes, pictures, statues, works, emblems: [...EMBLEMS], pipes: [...pipes], balusters: new Float32Array(where) };
});
/** The building, with the two lists that others look things up in. */
export function house() { const h = whole(); EMBLEMS.splice(0, EMBLEMS.length, ...h.emblems); pipes.splice(0, pipes.length, ...h.pipes); return h; }
/** The Rotunda. */
export const rotunda = kept("rotunda", () => buildRoom());
/** Where the balusters of its gallery stand: see turned.ts. */
export const railed = kept("railed", () => { const where: number[] = []; buildRoom(where); return new Float32Array(where); });
