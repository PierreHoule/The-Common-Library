import { Box3,
  AdditiveBlending, BufferAttribute, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, BufferGeometry, CubeCamera, Data3DTexture, DataArrayTexture, DepthTexture, DoubleSide, FloatType, Frustum, GLSL3, HalfFloatType,
  LessEqualCompare, LinearFilter, LinearMipmapLinearFilter, Matrix4, NoToneMapping, Mesh, OrthographicCamera, Points, Quaternion, RGBAFormat,
  Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLCubeRenderTarget, WebGLRenderer, WebGLRenderTarget, type InstancedBufferAttribute, type Texture,
} from "three";
import { instances, lettering, pick, shelve, Shelves, Titles, type Book, type Placed } from "./books.ts";
import { Bell, Carrier, Cart, Doors, FrontDoors, Gauge, GoodsDoor, Slings, Trays, TurretDoors } from "./fittings.ts";
import { GRID, HOURS, rings, type Hour } from "./light.ts";
import { CABINETS, CASE, depth, EYE, GALLERY, inLift, LECTERN, LIFT, STATIONS, type Station } from "./plan.ts";
import { Picture } from "./post.ts";
import { DOME, on, type Listed as Shining } from "./sky.ts";
import { Below, D as depth_, site, type Plan, type Row, type Volume as Spine } from "./below.ts";
import { abroad, BAY, bays, facingIt, farthest, firstOf, FRONT, ground, heading, LEVEL, level, spot as standing, START, towards, TOWER, within, written, type Where } from "./deep.ts";
import { Entrance, Lift } from "./lift.ts";
import { rotunda } from "./house.ts";
import { fetchShapes } from "./shapes.ts";
import { signs } from "./signs.ts";
import { DEN, inHall, outwardly, SORTING, spot as sorted } from "./sortingplan.ts";
import { Cataloguer, Meeting, Registrar } from "./staff.ts";
import { spare } from "./mover.ts";
import { alcoveAt, at as set, BELLS, LEDGER_BOX, ledgerAt, liftDoorAt, hatchAt, post, registerAt } from "./posts.ts";
import { LiftDoor, ShaftWindow } from "./engine.ts";
import { inWorks, LOWEST, minutes, RIG, STAND, STOPS, WORKS } from "./liftplan.ts";
import { Hand } from "./hand.ts";
import { Lectern } from "./lectern.ts";
import { Librarian } from "./librarian.ts";
import { COUNTERS, NEAR as SPEAKING } from "./service.ts";
import { BOOK_VERTEX, ROOM_VERTEX } from "./shaders.ts";
import * as stage from "./stage.ts";
import { Catalogue, plainly, type Tome } from "./catalogue.ts";
import { INSTRUMENTS, SKYLIT, SKYWARD } from "./instruments.ts";
import { KEEPSAKES, NICHE } from "./keepsakes.ts";
import { SIGNS } from "./stars.ts";
import { hallAt, NICHES, SEATS } from "./lobby.ts";
import { afloat, FLOAT, NEAR, type Species } from "./species.ts";
import { BENCHES as BENCHES_, drawerAt, pond, SEEDS, sliceAt, span } from "./cabinet.ts";
import { CABINET, crossing, MIDSPAN } from "./cabinetplan.ts";
import { COUCHES } from "./villa.ts";
import type { Ways } from "./papyri.ts";
import { HELD, IN_BASKET, spot as northward, VILLA } from "./villaplan.ts";
import { CRAWLS } from "./crawls.ts";
import { Tank } from "./tank.ts";
import { called, collected, drawers, lies, settle, touch } from "./specimens.ts";
import { hitBox, mix, motion, put, smooth, surface, tex, tween, U } from "./stage.ts";
import { Cards } from "./cards.ts";
import { Guide } from "./guide.ts";
import { binding, Reader, type Got, type Order } from "./reader.ts";
import { before, route, type Point } from "./route.ts";
import { modelSettings, Talk } from "./talk.ts";
import { Compare } from "./compare.ts";
import { lines } from "./lines.ts";
import { Office } from "./office.ts";
import type { Hall, Panel } from "./panel.ts";
import { Upkeep } from "./upkeep.ts";
import { Workshop } from "./workshop.ts";
import { Stacks } from "./stacks.ts";
import { GB, share, under, Wire, type Status } from "./wire.ts";
import { advance, direction, eyes, face, follow, glide, keys, KEYS, leave, look, seat, steady, steer, TURNS, visitor, unturned } from "./visitor.ts";
import { ask as gaze_, GOES, peered } from "./starask.ts";
import { marks } from "./waymarks.ts";
import { barred, beforeIt, carried, entering, PORTALS, RINGS, ROTUNDA as HOME } from "./portalplan.ts";
import { footing, Portals } from "./portals.ts";
import { chamber, starry as domed, stepped } from "./observatoryplan.ts";
import { Eyepiece } from "./eyepiece.ts";
import { onStair, pointed, toLift, toShelf, under as deepPlan, wholeWay, Way } from "./ways.ts";
import { floor, world } from "./walk.ts";
import { Outside } from "./outside.ts";
import { ahead } from "./ahead.ts";
import { gaze } from "./flora.ts";
import { glazing } from "./stained.ts";
import type { Told } from "./climb.ts";
import { filingTold } from "./filing.ts";
import { groveTold } from "./grove.ts";
import { glide as glimmer, light as lightWay, metroTold } from "./metro.ts";
import { abroad as beyond, BENCHES, DECK, DESKS, GARDENED, land, LETTERED, LOBBY, neighbours, outlook, type Pad, PADS, part as partOf, PARTING, TEMPLE, templeFloor, THREADED, TURRETS } from "./ring.ts";
import { DRONE, FLIGHT } from "./droneplan.ts";
import { held as bounded, Notches, viewAt, written as times, zoomAt } from "./zoom.ts";
import { cut, Film } from "./film.ts";
import { plan as charted, type Shot } from "./filmplan.ts";
import { Player } from "./player.ts";
import { Recorder } from "./recorder.ts";
import { homewards, trek } from "./trek.ts";
import { ROOMS } from "./wings.ts";
import { lights as windows, outward, WEST } from "./shell.ts";
import { TOLD, TRADES } from "./trades.ts";
import { ask, button, make, type Volume } from "./volume.ts";
import "./room.css";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>("scene"), hash = new URLSearchParams(location.hash.slice(1)), posing = hash.has("view");
const saved = (() => { try { return JSON.parse(localStorage.getItem("room") ?? "{}"); } catch { return {}; } })();
const settings = { quality: "high", look: "drag", speed: 1.9, text: 38, portals: true, still: matchMedia("(prefers-reduced-motion: reduce)").matches, ...saved,
  // Every visit begins in the morning. Only the tab remembers another hour, as it does the place.
  hour: sessionStorage.getItem("hour") ?? "morning",
  ...{} as { bend?: boolean }, ...(hash.get("hour") && { hour: hash.get("hour")! }), ...(hash.get("quality") && { quality: hash.get("quality")! }) };
// With reduced motion the view does not bend down by itself, unless it is asked to.
settings.bend ??= !settings.still;
const QUALITY: Record<string, { scale: number; samples: number; steps: number; taps: number }> = {
  low: { scale: 0.67, samples: 0, steps: 10, taps: 4 }, medium: { scale: 0.85, samples: 4, steps: 16, taps: 8 }, high: { scale: 1, samples: 4, steps: 24, taps: 12 } };
const grade = QUALITY[settings.quality] ?? QUALITY.high;

// Named places to stand, for looking at the work: position, then what to look at.
const VIEWS: Record<string, [number, number, number, number, number, number, number?]> = {
  arrival: [0, EYE, 6.2, 0, 2.9, -4], desk: [2.9, EYE, 3.3, -1.2, 1.7, -3.5], shelves: [1.6, EYE, -5.9, 4.2, 1.5, -6.4], spines: [2.0, 1.5, -5.75, 2.9, 1.42, -7.0, 42],
  "lobby-aisle": [-14.6, EYE, -5.6, -14.9, 2.0, 4, 78],
  lobby: [-18.55, EYE, -9.6, -20.3, 2.35, 3, 78], "lobby-door": [-24.2, EYE, 0.5, -13, 2.1, 0, 72], "lobby-alcove": [-18.9, EYE, 9.5, -23.2, 1.25, 9.9, 78], "lobby-seat": [-22.6, 1.22, 10.0, -17.6, 1.75, 5.6, 76], "lobby-vault": [-19.2, EYE, 5, -17, 4.6, -6, 85], "lobby-shelves": [-21.6, 1.55, 6.2, -23.0, 1.42, 7.9, 48], "lobby-wall": [-18.6, EYE, 5.4, -13.2, 1.8, 6.4, 75], "east-wing": [19.6, EYE, -9.6, 23, 1.9, 4, 78], "cabinet-pool": [20.4, EYE, 2.6, 17.4, 0.4, 4.2, 60], "cabinet-koi": [18.9, 1.6, 5.4, 17.5, 0.45, 3.9, 60], "cabinet-bay": [22.2, EYE, 1.25, 27.1, 1.2, -0.42, 48], "cabinet-aquarium": [26.0, 1.22, -0.3, 27.1, 1.05, 0, 52], "cabinet-seeds": [16.9, EYE, 1.4, 13.2, 1.3, 4.0, 62], "cabinet-butterflies": [16.2, 1.6, -0.9, 13.3, 1.95, -3.6, 58], "cabinet-tree": [18.9, EYE, -3.0, 16.6, 1.35, -4.6, 50], "cabinet-web": [22.6, EYE, 4.6, 17.6, 3.6, 6.6, 60], "north-wing": [-9, EYE, -18, 4, 1.9, -21.8, 78], "south-wing": [10.5, EYE, 21, -4, 2.1, 22.4, 78], model: [-17.2, EYE, -2.2, -19.4, 1.15, 0, 55],
  doorway: [-1.2, GALLERY + EYE, 2.6, 0.3, GALLERY + 1.3, -8.2, 66], rise: [0, GALLERY + EYE, -7.2, 0, DECK + 1, -12.5, 78], "from-rise": [0, DECK + 0.8, -10.3, 0, 3.5, -4.5, 78],
  gallery: [-6.1, GALLERY + EYE, 3.6, 3, 4.6, -4.5], "gallery-books": [-1.9, GALLERY + EYE, 6.75, -5, GALLERY + 1.1, 5.9], dome: [0.6, EYE, 3.4, 0, 15, -1.2, 75], stair: [0.6, EYE, 2.2, 3.4, 1.9, 5.6],
  lectern: [-2.6, EYE, -0.1, -4.95, 1.2, -1.35], "lectern-near": [-3.75, 1.7, -1.25, -4.85, 1.02, -1.2], lift: [-3.7, 1.5, 0.7, -4.85, 1.3, -0.75], "lift-top": [-3.95, 1.75, 0.0, -4.85, 1.95, -0.65],
  hoist: [3.0, EYE, -2.9, 5.6, 2.3, -3.1, 70], gate: [6.9, GALLERY + EYE, -1.2, 5.9, GALLERY + 0.5, -3.6],
  arch: [0, EYE, -3.2, 0, 1.75, -9], cards: [-1.5, EYE, 1.5, -3.7, 0.95, 3.6], across: [6.4, EYE, 1.2, -6, 2.6, -1.5], above: [5.1, GALLERY + EYE, -4.6, -1.5, 1.2, 2.5],
  librarian: [0.05, EYE, 3.35, -0.42, 1.3, 0.98, 50], "librarian-near": [-0.86, 1.5, 2.25, -0.42, 1.27, 0.98, 46], "librarian-side": [1.0, 1.5, 0.2, -0.42, 1.15, 0.98, 60], "librarian-back": [-0.9, 1.75, -0.6, -0.42, 1.1, 0.98, 60],
  passage: [0, EYE, 9.2, 0, 1.5, 14],
  "wing": [-0.36, 1.72, 13.75, 0.35, 2.15, 25.4, 66], "wing-back": [-1.41, 1.8, 26.96, 0.23, 1.9, 13.4, 62], "office": [-2.42, 1.7, 17.23, 11.8, 1.55, 20.44, 54], "workshop": [2.75, 1.7, 17.38, -10.62, 1.5, 20.85, 54], "den-arch": [5.81, 1.62, 15.12, 5.64, 1.3, 7.77, 54], "den": [6.64, 1.6, 11.06, 6.73, 1.2, 6.27, 60], "den-bench": [4.6, 1.6, 8.65, 10.19, 1.25, 7.41, 58], "registrar": [5.44, 1.75, 17.58, 8.03, 1.02, 20.27, 46], "cataloguer": [-8.38, 1.7, 17.5, -8.25, 1.12, 20.83, 44], "sorting-table": [-3.19, 1.85, 22.68, 1.36, 0.8, 25.86, 52], "gauge": [10.09, 1.7, 16.8, 15.56, 2.0, 15.83, 58], "goods": [-4.05, 1.65, 17.54, -3.92, 1.7, 12.81, 50], "rail": [5.04, 1.6, 17.59, 3.63, 3.75, 22.91, 50], "name-aquinas": [7.04, 1.62, 20.0, 8.17, 1.33, 20.75, 34], "name-catalina": [-8.66, 1.6, 19.46, -8.46, 1.36, 20.98, 36], "counter": [7.07, 1.65, 17.96, 7.88, 1.05, 20.0, 60], "workshop-table": [-7.12, 1.65, 17.62, -8.09, 0.95, 20.03, 60], "register": [4.04, 1.62, 15.07, 3.49, 1.25, 13.04, 58], "hatch": [-7.54, 1.62, 15.46, -6.7, 1.35, 11.6, 56], "den-back": [9.72, 1.62, 1.89, 8.06, 1.2, 8.34, 66], "den-alcoves": [8.26, 1.62, 4.49, 11.42, 1.15, 6.2, 78], "south-lights": [-0.0, 1.6, 15.2, 2.45, 4.6, 23.27, 78],
  "works": [-6.2, 1.75, 10.97, -9.44, 1.85, 5.45, 74], "works-back": [-12.07, 1.75, 2.35, -7.61, 1.95, 8.75, 72], "works-wheel": [-9.42, 1.65, 7.91, -8.91, 1.7, 4.54, 62], "works-shaft": [-8.78, 1.65, 8.47, -4.39, 2.35, 10.09, 72], "works-scale": [-7.36, 1.75, 7.21, -9.19, 2.28, 9.19, 88], "works-stand": [-8.17, 1.72, 8.17, -5.67, 1.15, 9.43, 56], "works-board": [-11.62, 1.75, 4.46, -10.66, 1.6, 1.4, 64], "works-motor": [-9.23, 1.9, 2.65, -7.97, 1.9, 6.68, 66], "works-bay": [-6.93, 1.65, 10.47, -4.41, 2.25, 9.36, 68],
  "works-in": [-9.4, EYE, 17.2, -6.7, 1.7, 11.6, 60], "lift-window": [-2.5, EYE, 10.54, -7.0, 1.6, 9.3, 76], "cellar-ledger": [-9.3, 1.6, 17.2, -10.1, 0.95, 18.7, 50],
  "lift-door": [0.62, EYE, 9.6, -1.3, 1.25, 10.75, 70], "lift-car": [-2.5, EYE, 10.54, -4.2, 1.35, 10.0, 76], "lift-out": [-3.3, EYE, 10.54, 0, 1.4, 10.54, 74],
  lake: [-97, 0.8, 27, -20, 5.4, 2, 45], shore: [-78, 2.2, 32, 0, 6, 0, 58], front: [-52, 1.0, 9, -20, 7, -1, 62], east: [47, 1.6, -20, 5, 7, 2, 60], south: [-14, 1.4, 47, 4, 7, 0, 62], bird: [-75, 44, 62, 0, 4, 0, 50], porch: [-37, 1, 3.4, -26, 2.6, -0.4, 66], bay: [12, 1.2, -40, 3, 4, -24, 60],
  terrace: [16.5, DECK + EYE, -12.5, 5, 9.6, -2, 72], prospect: [-22.4, DECK + EYE, 5.0, -80, -4, -10, 66], sun: [-10.4, DECK + EYE, 5.4, -10, DECK + 1.6, -8, 76], "sun-desk": [-10.9, DECK + 1.25, -2.6, -40, 5.0, -10, 70], "sun-lift": [-8.8, DECK + EYE, 9.6, -2.8, DECK + 1.3, 10.6, 70],
  villa: [-7.15, 1.75, -17.34, 2.81, 1.3, -20.0, 64], "villa-back": [9.97, 1.75, -12.77, -2.89, 1.25, -20.6, 60], "villa-wall": [0.0, 1.8, -25.2, 0, 1.75, -13.4, 70], "villa-bay": [-0.5, 1.62, -21.9, 0.15, 1.25, -25.9, 52], "villa-burnt": [0.0, 1.55, -24.35, 0.0, 1.02, -25.5, 42], "villa-scrolls": [4.3, 1.5, -16.03, 3.47, 1.55, -12.94, 58], "villa-sea": [0, 2.9, -17.6, 0, 0, -19.75, 70], "villa-garden": [10.48, 1.6, -14.64, 13.36, 2.15, -13.36, 76], "villa-vista": [-9.91, 1.6, -15.15, -13.36, 2.15, -13.36, 76], "villa-machine": [-8.14, 1.6, -19.36, -9.78, 1.32, -17.22, 56], "villa-couches": [6.4, 1.75, -17.04, 10.45, 0.6, -17.52, 54], "villa-deer": [1.69, 1.45, -18.62, 5.27, 0.6, -20.23, 46], "villa-in": [0.0, 1.7, -13.8, 0.0, 1.2, -24.0, 66],
};

const scene = stage.scene, camera = stage.camera, casters = new Scene();
let librarian: Librarian, talk: Talk, lectern: Lectern, reader: Reader, cards: Cards, guide: Guide, shelves: Shelves;
let gl: WebGLRenderer, picture: Picture, titles: Titles, placed: Placed[] = [], shadow: WebGLRenderTarget, reflections: WebGLCubeRenderTarget, reflections2: WebGLCubeRenderTarget, reflections3: WebGLCubeRenderTarget;
/** The doors of the four passages, from the east round by the south, and among them those of the Sorting Hall. */
let gates: Doors[] = [], doors: Doors, slings: Slings, turrets: TurretDoors, goods: GoodsDoor, cart: Cart, bells: Record<Who, Bell>, trays: Trays, carrier: Carrier, gauge: Gauge, registrar: Registrar, cataloguer: Cataloguer, meeting: Meeting;
let outside: Outside, front: FrontDoors, hatchway: LiftDoor, pane: ShaftWindow;
let wire: Wire, office: Office, workshop: Workshop, upkeep: Upkeep, stacks: Stacks, compare: Compare, panels: Panel[] = [];

// ---- The Closed Stacks: a building of its own, drawn instead of the library while the visitor is in it. ----

/** Places in the stacks: floor, wing, then across, height and outwards, first of the eyes and then of what they look at. */
const DEPTHS: Record<string, [number, number, number, number, number, number, number, number, number?]> = {
  "deep-shaft": [0, 0, -5.6, EYE, 13.4, 1.2, -7, -9, 74], "deep-down": [151, 0, -0.6, 1.75, 7.2, -4.2, -40, 1, 78], "deep-up": [40, 1, 0.66, EYE, 8.4, -5, 40, 4.4, 80], "deep-under": [150, 1, 0.3, EYE, 13.6, 0.1, 6.2, 4, 74], "deep-across": [150, 0, 6.5, EYE, 14.3, -1, 0.4, -10, 74], "deep-mouth": [150, 1, 0, EYE, 14.2, 0, 1.2, 40, 70],
  "deep-aisle": [150, 1, -3.5, EYE, 40, -2.6, 1.3, 60], "deep-over": [150, 1, 2.95, 1.75, 62, -1.0, -8, 78, 74], "deep-bridge": [150, 1, 0, EYE, 58.6, 0, 1.0, 80, 70], "deep-case": [150, 1, -2.9, 1.5, 52.2, -4.2, 1.25, 52.9, 60], "deep-spines": [150, 1, -3.45, 1.42, 52.4, -4.2, 1.35, 52.6, 50],
  "deep-lift": [150, 0, 1.6, EYE, 9.5, 0, 1.5, 0, 66], "deep-stair": [150, 0, 6.4, EYE, 13.9, 9.2, 1.4, 16.2, 66], "deep-end": [150, 4, -3.5, EYE, 0, 0, 1.2, 80, 66], "deep-car": [151, 0, 0.1, EYE, -0.5, -0.75, 1.42, 1.2, 80], "deep-car-back": [151, 0, -0.1, EYE, -0.6, 0.9, 1.42, 1.0, 80], "deep-lift-out": [151, 1, -1.8, EYE, 8.6, 0, 1.3, 0, 62],
};
let below: Below | null = null, down = false, lift: Lift, entrance: Entrance, digging: Promise<Below> | null = null;
/** Done once the stars are in their vault, or cannot be. */
let starry: Promise<unknown> = Promise.resolve();
/** The plan of the stacks. It is asked for once, unless it has not been drawn up yet. */
let asked: Promise<Plan> | null = null;
const planned = () => (asked ??= ask<Plan>("/api/stacks").then((p) => { if (!p.ready) asked = null; return p; }, (e) => { asked = null; throw e; }));
/** The volumes in the lobby, one for every aisle down there. The bookcases stay empty until the plan is known. */
let tomes: Catalogue | null = null, listed: Tome | null = null;
async function shelveTomes() {
  if (tomes) return; const plan = await planned(); if (!plan.ready || tomes) return; const made = new Catalogue(plan.floors, grade.taps), apart = new Scene(); apart.add(made.mesh);
  const was = gl.getRenderTarget(); gl.setRenderTarget(picture.colour); const ready = gl.compileAsync(apart, camera); gl.setRenderTarget(was); await ready; scene.add(made.mesh); tomes = made;
}
/** Where the visitor's eyes are in the building's own measure. What is drawn is measured from a place near them. */
const eye = new Vector3();
const dig = () => (digging ??= (async () => {
  const plan = await planned();
  if (!plan.ready) throw new Error("The plan of the Closed Stacks has not been drawn up yet.");
  below = new Below(gl, plan.floors.map((f) => f.map(([rows, first, last]) => ({ rows, first, last }))), plan.crawl, async (floor, aisle, first, count) => (await ask<{ rows: Row[] }>("/api/stacks/rows", { floor, aisle, first, count })).rows, Number(hash.get("reach")) > 1);
  lift = new Lift(below, dark); below.trouble = (e) => { if (down) tell(`The entries for this bay could not be read. ${(e as Error).message}`); }; lift.draw();
  // Programs are made for what they will draw into, so that has to be set while they are asked for. The room goes on meanwhile.
  const b = below, prepare = () => { const was = gl.getRenderTarget(); gl.setRenderTarget(picture.colour); const made = gl.compileAsync(b.scene, camera); gl.setRenderTarget(was); return made; };
  // The stars take the service a few seconds the first time, and nobody has to wait for them.
  starry = ask<{ stars: Shining[] }>("/api/stacks/sky").then(({ stars }) => b.shine(stars, prepare)).catch((e) => console.info("The sky stays bare.", e));
  await prepare();
  return below;
})().catch((e) => { digging = null; throw e; }));
/** What the library's own light is set to has no business down there. */
function hush() { U.uSunColour.value.setScalar(0); U.uHaze.value = 0; U.uGlow.value.setScalar(0); }
/** Change from one building to the other. The lights should be down. */
async function swap(to: boolean) {
  leave(); visitor.bend = 0; visitor.crouched = false; down = to; deepPlan.plan = to ? below!.plan : null; world.ground = to ? (x, z, y) => ground(below!.plan, x, z, y, lift.at) : null; visitor.goal = null; visitor.vx = visitor.vz = 0;
  camera.near = to ? 0.06 : 0.05; camera.far = to ? 1300 : 1100; camera.updateProjectionMatrix();
  canvas.setAttribute("aria-label", to ? "The Closed Stacks. Walk with W, A, S and D, or the up and down arrows. Turn with the left and right arrows, or drag. Enter uses what is in front of you. Press K to find an address, choose a floor or go back up." : above);
  if (to) hush(); else { sought = null; below?.mark(null); await setHour(settings.hour); entrance.settle(); }
}
const above = canvas.getAttribute("aria-label")!;

// The lights dip whenever a visitor is put somewhere else, so that nothing jumps before their eyes.
let veiled = false, dawn = 1.4; const waiting: (() => void)[] = [];
function dark(on: boolean) { veiled = on; dawn = 0.55; return on && U.uFade.value > 0 ? new Promise<void>((f) => waiting.push(f)) : Promise.resolve(); }
function lamps(dt: number) {
  U.uFade.value = veiled ? Math.max(0, U.uFade.value - dt / 0.34) : Math.min(1, U.uFade.value + dt / (settings.still ? 0.35 : dawn));
  if (veiled && U.uFade.value === 0) for (const f of waiting.splice(0)) f();
}

/** Somebody is on the way somewhere, and should not be sent elsewhere at the same time. */
let travelling = false;
async function travel(work: () => Promise<unknown>, deep = true) {
  if (travelling) return; travelling = true; eject();
  try { if (reader.seated) await reader.close(); if (deep) await dig(); done(); show(null); await work(); } finally { travelling = false; veiled = false; visitor.riding = false; visitor.air = null; changed(); }
}
const flat = () => 0 - level(visitor.y) * LEVEL;
const aboard = () => down && Math.hypot(visitor.x, visitor.z) < TOWER.car && Math.abs(visitor.y - lift.y) < 0.3;
const beginning = (f: number) => `Floor ${f + 1}. It begins at ${site(below!.plan[f][0].first)}.`;
/** Ride to a floor, in the car. `from`: metres above the floor to begin at, for whoever has only just been put in it. */
async function ride(f: number, from: number | null = null) {
  if (f === lift.floor && from === null) return;
  visitor.air = new Vector3(visitor.x, lift.y + EYE, visitor.z); visitor.riding = true; below!.rushing = true; keys.clear();
  const go = lift.go(f, from); visitor.air.y = lift.y + EYE; whisper(beginning(f), 9000);
  await go; visitor.riding = false; visitor.air = null; below!.rushing = false; visitor.y = 0 - f * LEVEL; visitor.eye = visitor.y + EYE;
}
/** Put the visitor in the car, facing an aisle, and ride. Whoever comes from the library comes down from there, whoever is on another floor starts from that one. */
async function board(f: number, wing: number) {
  const fresh = !down, was = fresh ? 0 : level(visitor.y); leave(); await dark(true); if (fresh) await swap(true);
  lift.set(motion.still ? f : was); visitor.x = visitor.z = 0; visitor.y = lift.y; visitor.eye = lift.y + EYE; visitor.bend = 0; visitor.air = null; visitor.yaw = heading(wing) + Math.PI / 2; visitor.pitch = -0.08;
  void dark(false); await ride(f, fresh && !motion.still ? Lift.ABOVE + f * LEVEL : null);
}
/** To a floor by the lift, from wherever the visitor is. */
const toFloor = (f: number) => travel(async () => { hidePanels(); canvas.focus({ preventScroll: true }); if (aboard()) await ride(f); else await board(f, 0); });
/** To one volume. By the lift if it is on another floor, and then along its aisle for the last few steps. */
const take = (w: Where, says = "") => travel(async () => {
  hidePanels(); canvas.focus({ preventScroll: true }); done();
  const b = below!, { rows } = b.plan[w.floor][w.aisle], s = standing(rows, w.row), { at, look } = facingIt(w.floor, w.aisle, s), [u, v] = within(w.aisle, at[0], at[2]), eyes = new Vector3(...look);
  b.expect(w); b.mark(w); sought = w;
  const same = down && level(visitor.y) === w.floor && Math.abs(visitor.y - at[1]) < 0.3, [mu, mv] = within(w.aisle, visitor.x, visitor.z);
  if (!(same && towards(visitor.x, visitor.z) === w.aisle && mv > START && Math.abs(mv - v) < 14 && mu * u > 0)) {
    if (!same) { if (aboard()) await ride(w.floor); else await board(w.floor, w.aisle); }
    await dark(true);
    const [x, z] = abroad(w.aisle, u, Math.max(START - 0.6, v - 5)); visitor.x = x; visitor.z = z; leave(); visitor.bend = 0; visitor.y = at[1]; visitor.eye = at[1] + EYE; visitor.yaw = heading(w.aisle) + Math.PI / 2 + s.side * 0.35; visitor.pitch = -0.02; visitor.air = null; void dark(false);
  }
  await glide(at, eyes, [[visitor.x, visitor.y, visitor.z], at]);
  if (says) whisper(says, 8000);
  // Its row may still be on its way. Say what it is as soon as that is known, if they are still there.
  for (let k = 0; k < 60 && down && Math.hypot(visitor.x - at[0], visitor.z - at[2]) < 0.6; k++) { const known = b.known(w); if (known) { if (!says) exhibit({ ...w, known, centre: eyes, h: 0, w: 0 }); break; } await new Promise((f) => setTimeout(f, 150)); }
});
/** Up to the library in the lift, for whoever stands in it, or at once for whoever is wanted there. */
const rise = () => travel(async () => {
  hidePanels(); canvas.focus({ preventScroll: true });
  if (!down) return void await attend("grille");
  if (aboard() && !motion.still) {
    visitor.air = new Vector3(visitor.x, lift.y + EYE, visitor.z); visitor.riding = true; below!.rushing = true;
    const a = lift.facing, c = Math.cos(a), s = Math.sin(a), turn = -a, [x, z] = [visitor.x * c + visitor.z * s, -visitor.x * s + visitor.z * c]; whisper("Up to the library.", 4000);
    await lift.leave(); await swap(false); visitor.yaw += turn; visitor.x = LIFT.x + x; visitor.z = LIFT.z + z; visitor.y = 0; visitor.eye = EYE; if (leaping) { visitor.air = null; visitor.riding = below!.rushing = false; lift.set(0); return; }
    entrance.shut = true; entrance.sunk = 3.2; entrance.settle(); void dark(false);
    await tween(1.9, (k) => { entrance.sunk = 3.2 * (1 - k) ** 2; entrance.settle(); visitor.air!.set(visitor.x, EYE - entrance.sunk, visitor.z); });
    entrance.shut = false; below!.rushing = false; lift.set(0);
  } else await ashore();
});
// ---- Out to a volume, on foot ----

/** The volume last looked for, while they are in the stacks. `outing`: they are on the way to one. `hasty`: they would rather be there at once. */
let sought: Where | null = null, outing = false, hasty = false;
/** By the lift if it is on another floor, and then on foot, faster and faster. Any key of movement ends it wherever one is. */
async function venture(w: Where, says = "") {
  if (outing || homing || travelling || reader.seated) return; await dig(); sought = w; if (motion.still) return take(w, says);
  outing = true; hasty = false; let there = false;
  try {
    if (!down || level(visitor.y) !== w.floor) await travel(async () => { hidePanels(); canvas.focus({ preventScroll: true }); done(); if (aboard()) await ride(w.floor); else await board(w.floor, w.aisle); });
    hidePanels(); done(); show(null); canvas.focus({ preventScroll: true }); below!.mark(w); below!.expect(w);
    if (!hasty && down) { const { at } = facingIt(w.floor, w.aisle, standing(below!.plan[w.floor][w.aisle].rows, w.row)), [u, v] = within(w.aisle, at[0], at[2]), [way, from] = toShelf(feet(), w.aisle, u, v); there = await follow(new Way(way), from); }
    outing = false; if (there || hasty) await take(w, says);
  } finally { outing = hasty = false; }
}
/** Where the button would take them now: to the volume they looked for or, if they are there or have none, to the last one of the aisle they stand in. */
function onward(): { w: Where; says: string } | null {
  if (!down || posing || reader.seated || travelling || homing || outing) return null;
  const away = (w: Where) => { const rows = below!.plan[w.floor][w.aisle].rows, { at } = facingIt(w.floor, w.aisle, standing(rows, w.row)); return Math.hypot(at[0] - visitor.x, at[1] - visitor.y, at[2] - visitor.z); };
  if (sought && away(sought) > 4) return { w: sought, says: "Walk to the volume" };
  const f = level(visitor.y), wing = towards(visitor.x, visitor.z), [u, v] = within(wing, visitor.x, visitor.z), rows = below!.plan[f]?.[wing]?.rows; if (!rows || v < START - 1.5 || Math.abs(u) > FRONT) return null;
  const w = { floor: f, aisle: wing, row: farthest(rows, u) }; return away(w) > 4 ? { w, says: "Walk to the last volume" } : null;
}
// ---- Back to the start ----

/** Where everybody comes in. */
const BEGIN: Point = [0, 0, 6.2];
/** They are on the way back to it. `leaping`: they would rather be there at once. */
let homing = false, leaping = false;
const until = async (true_: () => boolean) => { while (homing && !leaping && !true_()) await new Promise((f) => setTimeout(f, 50)); return homing && !leaping; };
/** Walk back to the start at one's own pace, by the lift if need be. Any key of movement ends it wherever one is. */
async function homeward() {
  if (homing || visitor.flying || travelling || reader.seated) return;
  hidePanels(); done(); show(null); canvas.focus({ preventScroll: true }); keys.clear(); homing = true; leaping = motion.still;
  const walk = (way: Point[]) => leaping ? Promise.resolve(false) : follow(new Way(way)), on = () => homing && !leaping;
  try {
    if (down && on()) {
      if (!aboard()) { await walk(toLift(feet())); if (on() && Math.hypot(visitor.x, visitor.z) > TOWER.landing) homing = false; const f = level(visitor.y); if (await until(() => lift.at === f)) await walk([feet(), [0, visitor.y, 0]]); if (on() && !aboard()) homing = false; }
      if (on()) await rise();
    }
    if (on() && !down) {
      if (inLift(visitor.x, visitor.z) && visitor.y < 1) await until(() => entrance.open > 0.9);
      const way = far() ? homewards(feet(), BEGIN) : route(feet(), BEGIN); if (!way) leaping = true;
      if (on() && !await walk(way!) && !leaping) homing = false;
    }
    if (on()) await face(new Vector3(0, EYE + 0.55, 0));
    else if (homing) {
      travelling = true; visitor.air = null; leave(); await dark(true); if (down) await swap(false);
      [visitor.x, visitor.y, visitor.z] = BEGIN; visitor.eye = EYE; visitor.bend = 0; visitor.crouched = false; visitor.yaw = 0; visitor.pitch = 0.09; travelling = false; void dark(false);
    }
  } finally { homing = leaping = false; }
}
const feet = (): Point => [visitor.x, visitor.y, visitor.z];
/** Whether they are in the sun room, the wings or the garden, which the ways of the old rooms do not know. */
const far = () => !down && (visitor.flying || beyond(visitor.x, visitor.z, visitor.y) || (visitor.y > GALLERY + 0.05 && inLift(visitor.x, visitor.z)));
/** Skip what is left: of the way back, or of a ride in the lift. */
function skip() { canvas.focus({ preventScroll: true }); if (outing && !travelling) { hasty = true; leave(); } else if (homing) { leaping = true; if (visitor.riding) lift?.skip(); else leave(); } else lift?.skip(); }
/** Up or down a stair, and out again at its end. Any key of movement stops it. */
async function climb(up: boolean) { done(); if (motion.still) { const w = wholeWay(feet(), up), end = w.p[w.p.length - 1], g = w.heading(w.long); return void await glide(end, new Vector3(end[0] + Math.sin(g) * 3, end[1] + EYE, end[2] - Math.cos(g) * 3), [feet(), end]); } await follow(wholeWay(feet(), up)); }
/** What the one button at the right offers now: the way back, or to skip what is under way. It is not there at the start, nor over a book. */
function offers() {
  if (posing || reader.seated) return ""; if (visitor.flying) return landing || outside.drone.bound ? "" : outside.drone.at.landed ? "Get out" : "Land on the nearest pad"; if (outing && !travelling) return hasty ? "" : "Skip to the volume"; if (homing) return leaping ? "" : "Skip to the start"; if (travelling) return lift?.skippable ? "Skip the ride" : "";
  return down || visitor.y > 0.2 || Math.hypot(visitor.x - BEGIN[0], visitor.z - BEGIN[2]) > 0.6 ? "Back to the start" : "";
}
function offer() {
  const text = offers(), b = $("home"), n = travelling && down && visitor.riding ? `Floor ${Math.max(1, level(lift.y) + 1)} of ${below!.plan.length}` : "";
  if (b.textContent !== text) { const had = document.activeElement === b; b.textContent = text; b.hidden = !text; if (had && !text) canvas.focus({ preventScroll: true }); }
  const o = onward(), c = $("onto"); if (c.textContent !== (o?.says ?? "")) { const had = document.activeElement === c; c.textContent = o?.says ?? ""; c.hidden = !o; if (had && !o) canvas.focus({ preventScroll: true }); }
  for (const [id, says] of [["lamps", `Headlights: ${outside.drone.lit ? "on" : "off"}`], ["craft", `Drone: ${outside.drone.shown ? "shown" : "hidden"}`]] as const) { const s = $(id); if (s.textContent !== says) s.textContent = says; if (s.hidden === visitor.flying) { if (document.activeElement === s) canvas.focus({ preventScroll: true }); s.hidden = !visitor.flying; } }
  if ($("passing").textContent !== n) $("passing").textContent = n;
}
/** Whoever is wanted in the library is there after a dip of the lights: in the passage, before the lift, or where everybody comes in. */
async function ashore() {
  if (far()) { await dark(true); eject(); leave(); visitor.rest = null; visitor.sunk.set(0, 0, 0); visitor.goal = null; visitor.vx = visitor.vz = 0; [visitor.x, visitor.y, visitor.z] = BEGIN; visitor.bend = 0; visitor.eye = EYE; visitor.yaw = 0; visitor.pitch = 0.05; void dark(false); return; }
  if (!down) return;
  await dark(true); await swap(false); const [at, look] = STATIONS.grille; [visitor.x, visitor.y, visitor.z] = at; visitor.bend = 0; visitor.eye = EYE; visitor.air = null; visitor.riding = false; visitor.yaw = Math.atan2(look[0] - at[0], at[2] - look[2]) + Math.PI; visitor.pitch = 0; void dark(false);
}
/** Down from the library, standing in the car. */
const sink = () => travel(async () => {
  hidePanels(); done();
  if (motion.still) return board(0, 0);
  if (entrance.at !== 0) await entrance.go(false);      // it may be waiting in the sun room
  if (Math.hypot(visitor.x - LIFT.x, visitor.z - LIFT.z) > 0.75) await glide([LIFT.x + 0.2, 0, LIFT.z], new Vector3(LIFT.x - 1.3, 1.45, LIFT.z), [here(), ...(Math.abs(visitor.z - LIFT.z) > 0.2 ? [[Math.min(0, visitor.x), 0, LIFT.z] as Point] : []), [LIFT.x + 0.2, 0, LIFT.z]]);
  entrance.shut = true; visitor.air = new Vector3(visitor.x, EYE, visitor.z); visitor.riding = true;
  while (entrance.open > 0) await new Promise((f) => setTimeout(f, 30));
  let dip: Promise<void> | null = null; await tween(2.1, (k) => { entrance.sunk = 3.6 * k * k; entrance.settle(); visitor.air!.y = EYE - entrance.sunk; if (k > 0.72) dip ??= dark(true); }); await dip;
  const a = heading(0), dx = visitor.x - LIFT.x, dz = visitor.z - LIFT.z; await swap(true); entrance.sunk = 0; entrance.shut = false; entrance.settle();
  visitor.x = dx * Math.cos(a) - dz * Math.sin(a); visitor.z = dx * Math.sin(a) + dz * Math.cos(a); visitor.yaw += a; lift.set(0); void dark(false);
  await ride(0, Lift.ABOVE);
});
/** Between the passage and the sun room, standing in the car. */
const hoist = (up: boolean) => travel(async () => {
  hidePanels(); reader.slip(null); done(); canvas.focus({ preventScroll: true }); const level_ = up ? 0 : DECK, end = up ? DECK : 0;
  if (motion.still) { await dark(true); await entrance.go(up); visitor.x = LIFT.x; visitor.z = LIFT.z; visitor.y = end; visitor.eye = end + EYE; void dark(false); return; }
  if (entrance.at !== (up ? 0 : 1)) await entrance.go(!up);
  if (Math.hypot(visitor.x - LIFT.x, visitor.z - LIFT.z) > 0.75) { const to: Point = [LIFT.x + (up ? 0.2 : -0.2), level_, LIFT.z], side: Point[] = up && Math.abs(visitor.z - LIFT.z) > 0.2 ? [[Math.min(0, visitor.x), 0, LIFT.z]] : [];
    entrance.update(9, { x: LIFT.x, y: level_, z: LIFT.z }); await glide(to, new Vector3(LIFT.x + (up ? -1.3 : 1.3), level_ + 1.5, LIFT.z), up ? [feet(), ...side, to] : trek(feet(), to) ?? [feet(), to]); }
  visitor.air = new Vector3(visitor.x, level_ + EYE, visitor.z); visitor.riding = true; whisper(up ? "Up to the sun room." : "Down to the library.", 4000);
  await entrance.go(up, (y) => { visitor.air?.set(visitor.x, y + EYE, visitor.z); }); visitor.y = end; visitor.eye = end + EYE;
}, false);
/** Where the lift can take whoever is at it. */
function choose() {
  const up = visitor.y > 1; hidePanels(); reader.slip(up ? "The lift. It goes down to the library, and on to the Closed Stacks." : "The lift. It goes up to the sun room, and down to the Closed Stacks.",
    up ? button("Down to the library", () => void hoist(false)) : button("Up to the sun room", () => void hoist(true)), button("Down to the Closed Stacks", () => { reader.slip(null); void (async () => { if (up) await hoist(false); await descend(); })(); }));
}
/** Something said for a while, unless something else is said meanwhile. */
let lasting: { text: string; ms: number; since: number; from: { at: Vector3; way: Quaternion; lens: number } | null } | null = null;
const carried_ = () => visitor.flying || visitor.riding || !!visitor.air || !!visitor.rail || !!visitor.goal || travelling;
/** Before every picture: whether the text that stays has been left. A nudge of the hand does not count, nor the moment in which the view comes to rest. */
function linger(now: number) {
  const l = lasting; if (!l) return; if ($("said").textContent !== l.text) { lasting = null; return; } if (now - l.since < 350) return; if (carried_()) { l.from = null; if (now - l.since > l.ms) { lasting = null; said(""); } return; }
  const lens = glass.step; if (!l.from) { l.from = { at: camera.position.clone(), way: camera.quaternion.clone(), lens }; return; } if (camera.position.distanceTo(l.from.at) > 0.15 || camera.quaternion.angleTo(l.from.way) > 0.05 || lens !== l.from.lens) { lasting = null; said(""); }
}
/** What explains something stays until the visitor moves, looks elsewhere or changes the lens. Brief notices, and what is said to somebody who is being carried, go by themselves. */
function whisper(text: string, ms: number) { said(text); lasting = null; if (ms >= 5000 && !carried_()) { lasting = { text, ms, since: performance.now(), from: null }; return; } setTimeout(() => { if ($("said").textContent === text) said(""); }, ms); }

/** The volume of the stacks whose card is shown. */
let spine: Spine | null = null;
const day = (t: string) => `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}`;
function exhibit(v: Spine) {
  show(null); spine = v; const card = $("card"), k = v.known, shut = k !== null && k[0] === null, rows: [string, string][] = [["Place", written(v)]];
  if (!k) rows.push(["", "Its entry is still being read."]);
  else { if (k[1]) rows.push(["Captured", day(k[1])]); if (k[2]) rows.push(["Kind", k[2]]); if (k[3]) rows.push(["Languages", k[3].split(",").join(", ")]); rows.push(["Size in the crawl", k[4] < 1024 ? `${k[4]} bytes` : `${Math.round(k[4] / 1024).toLocaleString("en")} KB`]); if (k[5]) rows.push(["", "The crawl cut it short."]); if (shut) rows.push(["Restricted", "Its address matched the filter for adult sites. The filter judges addresses, not contents, and is sometimes wrong."]); }
  fill(shut ? "A restricted volume" : k ? k[0]!.replace(/^https?:\/\//i, "") : "A volume of the stacks", rows); $("read").hidden = $("carry").hidden = !k || shut; $("carry").textContent = held ? "Take it instead of yours" : "Take it with you"; $("place").hidden = true; card.hidden = false;
}
/** What a volume of the General Catalogue lists, and the way down to where those captures stand. */
function enter(t: Tome) {
  show(null); listed = t; fill(`General Catalogue, volume ${t.n.toLocaleString("en")}`, [["From", plainly(t.first)], ["To", plainly(t.last)], ["Lists", `${t.captures.toLocaleString("en")} captures`], ["They stand", `on floor ${t.floor + 1} of the Closed Stacks, in aisle ${t.aisle + 1}`]]);
  $("read").hidden = $("carry").hidden = true; $("place").hidden = false; $("place").textContent = "Go down to them"; $("card").hidden = false;
}
/** Read a volume of the stacks. It is fetched first, and only if it can be read does its reader go up with it. */
let lately: Where | null = null;
async function open_(w: Where, known: Row | null) {
  const row = known ?? (await ask<{ rows: Row[] }>("/api/stacks/rows", { floor: w.floor, aisle: w.aisle, first: w.row, count: 1 })).rows[0]; if (!row?.[0]) throw new Error("A restricted volume cannot be opened.");
  const order = { address: row[0], ...(row[1] && { captured: row[1] }) }; said("The volume is being fetched…"); const got = await reader.get(order); said("");
  if (got.v?.state !== "held") return reader.refuse(got.v, got.wrong, order);
  const from = down ? { floor: w.floor, aisle: w.aisle, row: w.row } : null; show(null); await reader.order({ ...order, got: Promise.resolve(got) }); lately = from;
}
// ---- Carrying a book ----

/** The book the visitor has with them, if any. There is never more than one. `b`: its place in the library, `from`: its place in the stacks. */
let held: { got: Got; order: Order; b: Placed | null; from: Where | null } | null = null, hand: Hand, taking = false;
function holding() { const v = held?.got.v, had = document.activeElement === $("return"); $("held").hidden = !v; $("held-title").textContent = v ? v.title : ""; if (had && !v) canvas.focus({ preventScroll: true }); }
/** Take along the book whose card is shown. It is fetched first, so that nobody carries one that cannot be read. Whatever they carried goes back. */
async function carry() {
  const b = chosen, v = spine; if (taking || !(b || v)) return; taking = true; const press = $<HTMLButtonElement>("carry"); press.disabled = true;
  try {
    if (b && (b.gone || !shelves.find(b.id))) return;
    const from = v && down ? { floor: v.floor, aisle: v.aisle, row: v.row } : null, row = v?.known; if (v && !row?.[0]) return;
    const order: Order = b ? { id: b.id } : { address: row![0]!, ...(row![1] && { captured: row![1] }) };
    said("The volume is being fetched…"); const got = await reader.get(order); said("");
    if (got.v?.state !== "held") return reader.refuse(got.v, got.wrong, order);
    if (b?.gone) { got.pdf?.close(); return; }                       // the librarian was quicker
    if (held) await restore();
    done(); held = { got, order, b, from }; if (b) draw_(b, true); below?.mark(null); if (from) below!.lend(from);
    show(null); holding(); canvas.focus({ preventScroll: true }); whisper("You take it with you. It can be read at the lectern.", 6000); void hand.take(binding(got.v, b));
  } finally { taking = false; press.disabled = false; }
}
/** What they carry goes back to where it stood. */
async function restore() {
  const h = held; if (!h) return; held = null; holding(); h.got.pdf?.close();
  await hand.give(); if (h.b) draw_(h.b, false); if (h.from) below?.lend(null);
}
async function sendBack() { if (!held || taking) return; const where = held.from ? written(held.from) : held.b ? shelfmark(held.b) : ""; taking = true; try { await restore(); } finally { taking = false; } whisper(`It is back in its place, at ${where}.`, 6000); }
/** What can be done with a book that lies closed on the lectern. */
function lying() {
  const id = reader.laid, b = id === null ? null : shelves.find(id); if (id === null) return;
  reader.slip("This book was laid here for you.", ...(b ? [make("p", { className: "address", textContent: b.title, dir: "auto" })] : []), button("Read it", () => void reader.order({ id })), button(held ? "Take it instead of yours" : "Take it with you", () => void takeUp().catch((e) => tell((e as Error).message))));
}
/** Take along the book that lies on the lectern, open or closed. */
async function takeUp() {
  const order = reader.lying; if (taking || !order || reader.busy) return; taking = true; const press = $<HTMLButtonElement>("r-take"); press.disabled = true;
  try {
    const got = await reader.get(order); if (got.v?.state !== "held") return reader.refuse(got.v, got.wrong, order);
    const b = got.v.id ? shelves.find(got.v.id) : null, from = b ? null : lately; if (held) await restore(); done(); lately = null; reader.slip(null); await reader.yield();
    held = { got, order: got.v.id ? { id: got.v.id } : { address: got.v.url, captured: got.v.captured }, b, from }; if (from) below?.lend(from);
    holding(); canvas.focus({ preventScroll: true }); whisper("You take it with you. It can be read at the lectern.", 6000); void hand.take(binding(got.v, b));
  } finally { taking = false; press.disabled = false; }
}
/** Read it at the lectern. */
async function readHeld() { const h = held; if (!h || taking) return; await reader.order({ ...h.order, mine: true, got: Promise.resolve(h.got) }); if (held !== h && reader.seated) lately = h.from; }
const isHeld = (o: Order) => held !== null && (o.id !== undefined ? o.id === held.got.v!.id : o.address !== undefined && o.address === held.order.address);
/** A book that is taken away is drawn back through the wall behind it, and leaves a gap until it returns. */
function draw_(b: Placed, gone: boolean) { if (proud === b) proud = null; b.gone = true; void tween(0.6, (k) => shelves.shift(b, -(b.d + 0.07) * (gone ? smooth(k) : 1 - smooth(k)))).then(() => { b.gone = gone; }); }

/** Which bay the visitor stands by. */
function whereabouts() {
  if (!down) return null;
  const f = level(visitor.y) + 0, wing = towards(visitor.x, visitor.z), [u, v] = within(wing, visitor.x, visitor.z), a = below!.plan[f]?.[wing], n = a ? bays(a.rows) : 0, bay = Math.floor((v - START) / BAY);
  return { floor: f, aisle: a && v > START ? wing : null, row: a && v > START && bay < n ? Math.min(a.rows - 1, firstOf(a.rows, u < 0 ? -1 : 1, Math.min(n - 1, bay))) : null };
}
/** The same as `meet`, among the stacks. */
function delve(d: Vector3) {
  // In the car everything but its two ways out is the board with the buttons, and nothing beyond the glass comes before it.
  const axis = lift.facing, off = Math.abs(d.x * Math.cos(axis) + d.z * Math.sin(axis)) / (Math.hypot(d.x, d.z) || 1);
  if (aboard() && off < 0.82) return { book: null, says: "The buttons of the lift: choose a floor", act: () => { alone(stacks); stacks.show("floors"); } };
  const steps = pointed(feet(), eye.toArray(), d);
  if (steps) return { book: null, says: `The stair: ${steps.up ? "up" : "down"} to floor ${stairFloor(steps.up)}`, act: () => void climb(steps.up) };
  const v = below!.touch(eye, d); if (v) return { book: null as Placed | null, spine: v, says: v.known ? v.known[0] === null ? `${written(v)} · restricted` : `${written(v)} · ${v.known[0].replace(/^https?:\/\//i, "")}` : `${written(v)} · its entry has not been read yet`, act: () => exhibit(v) };
  const r = Math.hypot(visitor.x, visitor.z); if (aboard()) return null;
  if (r < 9 && d.y > -0.6) { const t = -(eye.x * d.x + eye.z * d.z) / (d.x * d.x + d.z * d.z), near = Math.hypot(eye.x + d.x * t, eye.z + d.z * t); if (t > 0 && near < 1.3) return { book: null, says: "The lift", act: () => void toFloor(level(visitor.y)).then(() => { alone(stacks); stacks.show("floors"); }) }; }
  // A star of the painted sky says which site it is.
  const star = below!.star(eye, d); if (star) { const says = `${star.site ?? "A restricted site"} · about ${roughly(star.captures)} captures in this crawl`; return { book: null, says, act: () => whisper(says, 6000) }; }
  return null;
}
const roughly = (n: number) => (n >= 1e7 ? `${Math.round(n / 1e6)} million` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} million` : `${Math.round(n / 1e3)},000`);
/** The floor to which the stair leads from here. */
const stairFloor = (up: boolean) => { const h = -visitor.y / LEVEL, near = Math.round(h); return Math.abs(h - near) < 0.09 ? near + (up ? 0 : 2) : up ? Math.floor(h) + 1 : Math.ceil(h) + 1; };
/** The lift comes for whoever walks up to it. */
function attended() { const f = level(visitor.y); if (down && !travelling && !lift.moving && !visitor.air && lift.floor !== f && Math.abs(visitor.y - flat()) < 0.1 && Math.hypot(visitor.x, visitor.z) < 5.5) void lift.go(f, f < lift.floor ? -7.5 : 7.5); }

/** How far the eyes open or close to read under the lectern's lamp. */
const READING: Record<string, number> = { morning: 1, dusk: 1, night: 1, overcast: 1 };
const lights = new Map<string, Data3DTexture[]>();
async function probes(hour: Hour) {
  if (!lights.has(hour.name)) {
    const reply = await fetch(`/light/${hour.name}.bin`);
    if (!reply.ok) throw new Error("The light for this hour is missing.");
    const all = new Uint16Array(await reply.arrayBuffer()), size = all.length / 3;
    lights.set(hour.name, [0, 1, 2].map((k) => {
      const t = new Data3DTexture(all.slice(k * size, (k + 1) * size), GRID.n[0], GRID.n[1], GRID.n[2]);
      Object.assign(t, { format: RGBAFormat, type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, needsUpdate: true });
      return t;
    }));
  }
  return lights.get(hour.name)!;
}

/** The hour whose light is all there, or nothing while it changes. */
let settled = "", settling = 0;
/** What moves cannot be in a reflection that does not. */
function alone_(take: () => void) { const bodies = [librarian.body, registrar.body, cataloguer.body], was = bodies.map((b) => b.shown), wheeled = cart.here; for (const b of bodies) { b.shown = false; b.set(); } cart.here = false; cart.set(); take(); bodies.forEach((b, k) => { b.shown = was[k]; b.set(); }); cart.here = wheeled; cart.set(); }
/** Work in small steps. A step that says `true` has given the graphics card enough for one picture. */
type Steps = Generator<true | void, void>;
/** One side of a reflection after the other. Nothing is polished while they are taken. */
function* faces(cube: CubeCamera, to: WebGLCubeRenderTarget, within: (take: () => void) => void): Steps {
  const mips = to.texture.generateMipmaps, slots = [U.uEnv, U.uEnv2, U.uEnv3]; if (cube.coordinateSystem !== gl.coordinateSystem) { cube.coordinateSystem = gl.coordinateSystem; cube.updateCoordinateSystem(); cube.updateMatrixWorld(); }
  for (const [k, side] of cube.children.entries()) {
    const was = gl.getRenderTarget(), env = slots.map((u) => u.value), on = U.uEnvOn.value; U.uEnvOn.value = 0; for (const u of slots) u.value = null; U.uEye.value.copy(cube.position);
    within(() => { to.texture.generateMipmaps = mips && k === 5; gl.setRenderTarget(to, k); gl.render(scene, side as unknown as typeof camera); }); to.texture.generateMipmaps = mips;
    slots.forEach((u, i) => (u.value = env[i])); U.uEnvOn.value = on; gl.setRenderTarget(was); yield true;
  }
}
function* lobbyMirror(): Steps { const two = new CubeCamera(0.05, 60, reflections2); for (const l of [stage.WITHIN, stage.CROWN, stage.SKY]) two.layers.enable(l); two.layers.disable(stage.ROTUNDA); two.position.set(0, 2.3, 19.4); two.updateMatrixWorld(); yield* faces(two, reflections2, alone_); }
/** And the machine room of the lift, for its steel, its brass and its tiles. */
function* worksMirror(): Steps { const three = new CubeCamera(0.05, 30, reflections3); three.layers.set(stage.WITHIN); three.position.set(...sorted(47, 11.6), 0).set(three.position.x, 2.1, three.position.y); three.updateMatrixWorld(); yield* faces(three, reflections3, (take) => { outside.see([false, false, false, false, true]); take(); outside.see(); }); }
/**
 * What the page leaves for later when it opens, because none of it can be seen from the middle of the Rotunda: to make the programs of the
 * graphics card ready for use, one by one, and the pictures of the garden and of two rooms that lie in windows and on polished things.
 */
let owed: Steps | null = null;
/** The paintings of the villa came while that was going on, and its water has yet to show them. */
let dull = false;
/** Hand over every picture that some surface needs and that the graphics card has not got yet, so that no doorway has to wait for a dozen. */
function* hung(): Steps {
  const all = new Set<Texture>(); scene.traverse((o) => { const m = (o as Mesh).material; for (const one of Array.isArray(m) ? m : m ? [m] : []) for (const u of Object.values((one as ShaderMaterial).uniforms ?? {})) { const t = u?.value as Texture | null; if (t?.isTexture && !t.isRenderTargetTexture && t.version > 0 && t.image) all.add(t); } });
  for (const t of all) if ((gl.properties.get(t) as { __version?: number }).__version !== t.version) { gl.initTexture(t); yield true; }
}
/** Hand the layers of a large picture to the graphics card one at a time, from one of them on. */
function* layered(t: DataArrayTexture, from: number): Steps { for (let k = from; k < t.image.depth; k++) { t.addLayerUpdate(k); t.needsUpdate = true; gl.initTexture(t); yield true; } }
function* rest(): Steps {
  for (const t of [titles.far, U.uStained.value as DataArrayTexture]) yield* layered(t, 1);
  yield* hung();
  for (const p of [...(gl.info.programs ?? [])] as unknown as { getUniforms(): unknown }[]) { p.getUniforms(); yield; } while (outside.owes) { outside.settle(); yield true; }
  yield* hung();                                          // the volumes of the lobby may have come meanwhile
  yield* lobbyMirror(); U.uEnv2.value = reflections2.texture; yield* worksMirror(); U.uEnv3.value = reflections3.texture;
  if (dull) { dull = false; outside.polish(); }
}
/** A little of it before every picture, once the graphics card is done with the last of it; or all at once for a photograph. */
let busy: WebGLSync | null = null;
function catchUp(all: boolean) {
  const mine = owed, c = gl.getContext() as WebGL2RenderingContext; if (!mine) return; if (busy) { if (!all && c.getSyncParameter(busy, c.SYNC_STATUS) !== c.SIGNALED) return; c.deleteSync(busy); busy = null; }
  const was = gl.getRenderTarget(), eye_ = (U.uEye.value as Vector3).clone(), from = performance.now(), seen = outside.seen_; outside.see();
  for (;;) { const { done, value } = mine.next(); if (done) { owed = null; break; } if (!all && (value || performance.now() - from > 4)) break; }
  outside.see(seen); U.uEye.value.copy(eye_); gl.setRenderTarget(was); if (owed) { busy = c.fenceSync(c.SYNC_GPU_COMMANDS_COMPLETE, 0); c.flush(); }
}
async function setHour(name: string, later = false) {
  if (owed) catchUp(true); settled = ""; const mine = ++settling;
  const hour = HOURS.find((h) => h.name === name) ?? HOURS[0];
  [U.uR.value, U.uG.value, U.uB.value] = await probes(hour);
  U.uSun.value.set(...hour.sun); U.uSunColour.value.set(...hour.sunColour); U.uZenith.value.set(...hour.zenith); U.uHorizon.value.set(...hour.horizon);
  U.uPower.value = hour.power; exposure = hour.exposure; eyesOut = hour.outside; now_ = hour; tank?.hour(hour.name, hour.exposure * hour.outside[4]); reading = READING[hour.name] ?? 1; U.uHaze.value = hour.haze; U.uGlow.value.set(0.045, 0.03, 0.016).multiplyScalar(hour.power).add(new Vector3(...(hour.horizon as [number, number, number])).multiplyScalar(0.022));
  const r = rings(hour.power, hour.crown);
  U.uRing.value = r.map((g) => new Vector4(g.r, g.y, g.count, g.down ? g.range : -g.range)); U.uRingColour.value = r.map((g) => new Vector4(...(g.colour as [number, number, number]), 0)); U.uRingMask.value = r.map((g) => g.mask);
  // The room does not move, so the sun's shadows are drawn once.
  const size = 12.6, sun = new OrthographicCamera(-size, size, size, -size, 1, 45);
  sun.position.copy(U.uSun.value).multiplyScalar(22).add(new Vector3(0, 6.6, 0)); sun.lookAt(0, 6.6, 0); sun.updateMatrixWorld();
  U.uSunMatrix.value.makeScale(0.5, 0.5, 0.5).setPosition(0.5, 0.5, 0.5).multiply(sun.projectionMatrix).multiply(sun.matrixWorldInverse);
  gaze.whole = true; gaze.half = 0; try { await outside.hour(hour, later); } finally { gaze.whole = false; }
  U.uShadow.value = null; gl.setRenderTarget(shadow); gl.clear(); gl.render(casters, sun); U.uShadow.value = shadow.depthTexture;
  U.uEnvOn.value = 0; U.uEnv.value = U.uEnv2.value = U.uEnv3.value = null;
  const eye = new CubeCamera(0.05, 60, reflections);
  eye.layers.enable(stage.CROWN); eye.layers.enable(stage.SKY); eye.position.set(0, 2.6, 0); eye.updateMatrixWorld(); U.uEye.value.copy(eye.position);
  alone_(() => eye.update(gl, scene)); owed = null;
  if (later) { U.uEnv2.value = U.uEnv3.value = reflections.texture; owed = rest(); } else { for (const _ of lobbyMirror()); for (const _ of worksMirror()); U.uEnv2.value = reflections2.texture; U.uEnv3.value = reflections3.texture; }
  U.uEnv.value = reflections.texture; U.uEnvOn.value = 1;
  if (mine === settling) settled = hour.name;
}

function dust() {
  const n = 5200, p = new Float32Array(n * 3), s = new Float32Array(n);
  for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, r = 7.3 * Math.sqrt(Math.random()); p.set([Math.cos(a) * r, Math.random() * 9.5, Math.sin(a) * r], k * 3); s[k] = Math.random(); }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(p, 3)); g.setAttribute("own", new BufferAttribute(s, 1));
  const m = new ShaderMaterial({ glslVersion: GLSL3, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: U,
    vertexShader: /* glsl */ `precision highp float; in float own; out float vL; uniform highp sampler2DShadow uShadow; uniform mat4 uSunMatrix; uniform float uTime; uniform vec3 uSunColour, uEye;
      void main(){ vec3 p = position; float t = uTime*.05+own*60.; p += vec3(sin(t+own*9.),sin(t*.7+own*31.)*.6,cos(t*.9+own*17.))*.35; vec4 s = uSunMatrix*vec4(p,1.); float d = distance(p,uEye);
      vL = texture(uShadow, vec3(s.xy,s.z-.0005))*min(1.,uSunColour.r)*smoothstep(.25,.9,d)*(.3+.7*own)*(.6+.4*sin(uTime*(.6+own)+own*40.)); gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); gl_PointSize = clamp(5.5/d,1.,5.); if(vL<.01) gl_Position = vec4(2.,2.,2.,1.); }`,
    fragmentShader: /* glsl */ `precision highp float; in float vL; out vec4 o; uniform vec3 uSunColour; void main(){ vec2 c = gl_PointCoord-.5; o = vec4(uSunColour*vL*.1*smoothstep(.5,.1,length(c)), 1.); }` });
  const points = new Points(g, m); points.frustumCulled = false; scene.add(points);
  return points;
}

// ---- The visitor ----

let byKeys = false;                      // the last thing used was the keyboard, so what counts is the middle of the view
let pose: [Vector3, Vector3, number] | null = null;

function stand(name: string) {
  const v = VIEWS[name];
  if (!v) return false;
  pose = [new Vector3(v[0], v[1], v[2]), new Vector3(v[3], v[4], v[5]), v[6] ?? 62]; for (const g of [...gates, turrets, hatchway, front]) g.update(9, { x: v[0], y: v[1] - EYE, z: v[2] });
  return true;
}
const facing = new Vector3();
let exposure = 1, adapted = 0, reading = 1, abroad_ = 1, eyesOut: Hour["outside"] = [1, 1, 1, 1, 1, 1, 1];
const PLAIN = new Vector3(), WORKLIGHT = 1.9, HALLIGHT = 2.4, DOMELIGHT: Record<string, number> = { morning: 2.2, overcast: 3, dusk: 3, night: 3.4 };
/** Eyes adjust to the shade of a bookcase when standing close and looking at it. */
function adapt(dt: number) {
  const p = camera.position, out = Math.hypot(p.x, p.z) || 1, ramp = (a: number, b: number, v: number) => Math.min(1, Math.max(0, (v - a) / (b - a)));
  const cabinet = cards.open && visitor.y < 1 ? Math.min(...CABINETS.map((c) => Math.hypot(p.x - Math.cos(c.angle) * c.d, p.z - Math.sin(c.angle) * c.d))) : 9;
  const between = visitor.y < 1 ? ramp(0.9, 1.6, Math.min(Math.abs(p.x), Math.abs(p.z))) : 1;            // a passage is not a bookcase
  const want = cabinet < 1.6 ? 1.5 : between * ramp(2.4, 1.1, CASE - depth(p.x, p.z)) * ramp(0.35, 0.85, (facing.x * p.x + facing.z * p.z) / out);
  const at = whither(p.x, p.z, p.y - EYE); adapted += ((at === "room" ? want : 0) - adapted) * (1 - Math.exp(-dt * 2.5));
  const open_ = at === "garden" ? eyesOut[0] : at === "terrace" ? eyesOut[0] * (settings.hour === "night" ? 0.75 : 0.8) : at === "sun" ? eyesOut[1] : at === "wing" || at === "turret" ? eyesOut[Math.abs(p.z) > Math.abs(p.x) ? (p.z > 0 ? 6 : 5) : inHall(p.x, p.z) ? 6 : p.x < 0 ? 3 : 4] : at === "room" && out > CASE + 0.5 && p.y > GALLERY + EYE - 0.1 ? eyesOut[1] ** ramp(GALLERY + EYE, DECK + EYE - 0.5, p.y) : 1;          // on the stairs to the sun room the eyes grow used to it
  const starred = chamber(p.x, p.z, p.y - EYE), open = at === "wing" && inWorks(p.x, p.z) ? WORKLIGHT / exposure : at === "stars" ? (starred === "dome" ? DOMELIGHT[settings.hour] : HALLIGHT) / exposure : open_;          // its lamps burn alike at every hour
  abroad_ = Math.exp(Math.log(abroad_) + (Math.log(open) - Math.log(abroad_)) * (1 - Math.exp(-dt * 1.6)));
  // And they grow used to the colour of the light, in the winter garden and in the villa.
  const tint = (at !== "wing" && at !== "turret") || inHall(p.x, p.z) ? undefined : p.x > Math.abs(p.z) ? now_.tint : -p.z > Math.abs(p.x) ? now_.villa : undefined, white = U.uWhite.value; white.lerp(PLAIN.set(1 / (tint?.[0] ?? 1), 1 / (tint?.[1] ?? 1), 1 / (tint?.[2] ?? 1)), 1 - Math.exp(-dt * 0.9));
  U.uIndoors.value += ((at === "room" || down ? 1 : 0) - U.uIndoors.value) * (1 - Math.exp(-dt * 1.6));          // the haze of the Rotunda is left behind as slowly as its light
  U.uExposure.value = exposure * abroad_ * mix(1 + 0.6 * adapted, reading, seat.amount);
}
/** The visitor's lens. `step` is where the wheel has put it, and `now` how far it has got. */
const glass = {
  step: 0, from: 1, faded: 0,
  get still() { return visitor.zoom === zoomAt(this.step); },
  turn(by: number) {
    const to = bounded(this.step + by, camera.aspect); if (to !== this.step) { this.from = visitor.zoom; this.step = to; }
    const s = $("zoom"); s.textContent = times(this.step); s.hidden = false; clearTimeout(this.faded); this.faded = window.setTimeout(() => { s.hidden = true; }, 1100);
  },
  update(dt: number) {
    const s = bounded(this.step, camera.aspect); if (s !== this.step) this.step = s; const to = zoomAt(s), k = motion.still ? 1 : 1 - Math.exp(-dt * 9), z = Math.exp(mix(Math.log(visitor.zoom), Math.log(to), k)); visitor.zoom = Math.abs(z / to - 1) < 0.001 ? to : z;
  },
  /** Plants are drawn as finely as they look large: at once on the way in, and only at the end of the way out. */
  get near() { return 1 / Math.max(1, zoomAt(this.step), this.still ? 1 : this.from); },
};
/** The books whose titles may be read from here, through the lens as well. */
const lettered = (ms?: number) => { const z = pose || cut.on ? 1 : Math.max(1, visitor.zoom); return titles.update(camera.position, facing, ms, z, cone(z)); };
/** The cosine of the angle from the middle of the view to its corners, and a little more, through a long lens. */
const cone = (z: number) => { const t = Math.tan((camera.fov * Math.PI) / 360); return z > 1 ? Math.min(0.97, 0.95 / Math.hypot(1, t, t * camera.aspect)) : undefined; };
function aim() {
  let fov = 62; U.uLens.value = cut.on || pose ? 1 : glass.near;
  if (cut.on) { camera.position.copy(cut.eye); camera.quaternion.copy(cut.turn); fov = cut.fov; }
  else if (pose) { camera.position.copy(pose[0]); camera.lookAt(pose[1]); fov = pose[2]; }
  else {
    if (visitor.air) { camera.position.copy(visitor.air); camera.position.y -= visitor.bend; } else camera.position.copy(eyes());
    camera.lookAt(camera.position.clone().add(direction(visitor.yaw, visitor.pitch))); fov = viewAt(visitor.zoom);
  }
  if (lens.amount > 0 && !pose && !cut.on) { const k = lens.amount; camera.position.lerp(lens.eye, k); camera.quaternion.slerp(lens.turn, k); fov = mix(fov, lens.fov, k); }
  if (seat.amount > 0) { const s = lectern.seat(camera.aspect, seat.zoom, seat.pan, seat.aside); camera.position.lerp(s.eye, seat.amount); camera.quaternion.slerp(s.turn, seat.amount); fov = mix(fov, s.fov, seat.amount); }
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (down) { const z = cut.on || pose || !glass.still ? 1 : Math.max(1, visitor.zoom); below!.through(z, cone(z) ?? 0.4, camera.getWorldDirection(facing)); eye.copy(camera.position); below!.move(eye); below!.shift(camera.position); lift.draw(); }
  camera.updateMatrixWorld(); camera.getWorldDirection(facing); U.uEye.value.copy(camera.position); gaze.half = (U.uLens.value as number) < 1 && glass.still && !gaze.whole ? Math.atan(Math.tan((camera.fov * Math.PI) / 360) * Math.hypot(1, camera.aspect)) : 0; gaze.eye.copy(camera.position); gaze.look.copy(facing); if (down) camera.layers.enableAll(); else sight();
}
const seen = new Frustum();
/** Draw only the parts that can be seen from here. The rooms meet at doorways, and their doors are often shut. */
const PARTED = PARTING.map((d) => { const a = Math.abs(d.u) * d.half + 0.4, b = Math.abs(d.v) * d.half + 0.4; return new Box3(new Vector3(d.x - a, -0.1, d.z - b), new Vector3(d.x + a, 4.6, d.z + b)); });
function sight() {
  look_(); outside.outlook.uSeen.value = camera.layers.isEnabled(stage.WITHIN) ? 1 : 0;
}
function look_() {
  seen.setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); camera.layers.disableAll();
  // The lift's machine room: one sees out of it by its door and by the window on the shaft, and into it by the same.
  const c = camera.position, within = inWorks(c.x, c.z) && c.y < 5.3 && c.y > -1, ajar_ = hatchway.open > 0 && seen.intersectsBox(hatchway.box);
  if (within) {
    pane.dark = false; outside.see([false, ajar_, false, false, true]); outside.wet = false; outside.slit = true; for (const g of gates) g.from(false); camera.layers.enable(stage.WITHIN); camera.layers.enable(stage.ANNEXE);
    if (seen.intersectsBox(pane.box)) camera.layers.enable(stage.ROTUNDA); if (ajar_) for (const l of [stage.OUTSIDE, stage.CROWN, stage.SKY]) camera.layers.enable(l); return;
  }
  // The observatory: from within one sees the garden by its open doors and by the slit of the dome, and from the garden its hall by the same.
  const stars = down ? null : outside.stars.sees(c, seen); if (stars?.within) { outside.see([false, false, false, false, false]); outside.wet = false; outside.slit = true; for (const g of gates) g.from(true); front.from(false); turrets.from(false); pane.dark = true; camera.layers.enable(stage.STARS); if (stars.out) for (const l of [stage.OUTSIDE, stage.CROWN, stage.SKY]) camera.layers.enable(l); return; } if (stars?.into) camera.layers.enable(stage.STARS);
  const p = whither(camera.position.x, camera.position.z, camera.position.y - EYE), through = (g: Doors) => g.open > 0 && seen.intersectsBox(g.box), on = (...l: number[]) => { for (const k of l) camera.layers.enable(k); }, ajar = gates.some(through); for (const g of gates) g.from(p === "wing" || p === "garden" || p === "turret"); front.from(p === "wing"); turrets.from(p === "wing" || p === "turret");
  // From within a wing the garden can be seen through its doors only.
  const views = p === "wing" ? outlook(camera.position.x, camera.position.y, camera.position.z).filter((o) => (o.turret === undefined ? front.open > 0 : turrets.through(o.turret)) && seen.intersectsBox(new Box3(new Vector3(...o.lo), new Vector3(...o.hi)))) : null, out = !views || views.length > 0; outside.wet = !views || views.some((o) => o.lake); outside.slit = !!views && views.reduce((s, o) => s + o.wide, 0) < 0.11;
  const shaft = p === "room" && !ajar && (inLift(c.x, c.z) || (Math.abs(c.x) < 1.35 && c.z > 7.4)) && c.y < DECK && seen.intersectsBox(pane.box); pane.dark = !shaft && !(p === "room" && ajar);
  outside.see(p === "wing" ? [...neighbours(c.x, c.z, (k) => seen.intersectsBox(PARTED[k])), ajar_] : shaft ? [false, false, false, false, true] : undefined); if (shaft) on(stage.WITHIN);
  // The people of the Sorting Hall and what they use are drawn with it.
  if (p !== "room") { if (out) on(stage.OUTSIDE); on(stage.CROWN, stage.SKY, stage.WITHIN); if (outside.near_.sorting) on(stage.ANNEXE); if (p === "sun" || p === "terrace" || ajar || cut.on || camera.position.y > DECK) on(stage.ROTUNDA); return; }
  on(stage.ROTUNDA, stage.CROWN, stage.SKY); if (camera.position.y > DECK - 0.5) on(stage.OUTSIDE, stage.WITHIN); else if (camera.position.y > 3) on(stage.TOPS); if (ajar) on(stage.WITHIN, stage.OUTSIDE); if (through(doors)) on(stage.ANNEXE);
}

const mouse = new Vector2(9, 9);
let over: Placed | null = null, chosen: Placed | null = null;
function ray() {
  const middle = byKeys || document.pointerLockElement === canvas, d = new Vector3(middle ? 0 : mouse.x, middle ? 0 : mouse.y, 0.5).unproject(camera).sub(camera.position).normalize();
  return d;
}
function fill(title: string, rows: [string, string][]) {
  $("card").querySelector("h2")!.textContent = title;
  $("card").querySelector("dl")!.replaceChildren(...rows.flatMap(([k, v]) => [Object.assign(document.createElement("dt"), { textContent: k }), Object.assign(document.createElement("dd"), { textContent: v })]));
}
function show(b: Placed | null) {
  chosen = b; spine = null; listed = null; $("read").hidden = $("place").hidden = false; $("place").textContent = "Its place in the stacks"; delete $("place").dataset.of;
  $("card").hidden = !b;
  if (!b) return;
  $("carry").hidden = !!b.gone || shelves.find(b.id) !== b; $("carry").textContent = held ? "Take it instead of yours" : "Take it with you";
  const c = b.captured, rows: [string, string][] = [["Shelfmark", `${b.room}-${String(b.id).padStart(6, "0")}`], ["Site", b.site], ["Captured", `${c.slice(0, 4)}-${c.slice(4, 6)}-${c.slice(6, 8)}`], ["Shelved under", `${b.topic}${b.format ? ", " + b.format : ""}`]];
  if (b.edition) rows.push(["Edition", b.edition]);
  fill(b.title, rows);
}


// ---- Using the room ----

const here = (): Point => (down ? [...STATIONS.grille[0]] : far() ? [...BEGIN] : [visitor.x, visitor.y, visitor.z]);
/** Which panels are open decides what else is on the page. */
function changed() {
  document.body.classList.toggle("reading", reader.seated); document.body.classList.toggle("talking", talk.open); document.body.classList.toggle("flat", reader.flat.open); document.body.classList.toggle("working", panels.some((p) => p.open));
  for (const [id, p] of [["orders", office], ["cataloguing", workshop], ["keeping", upkeep], ["deep", stacks]] as const) $(id).setAttribute("aria-expanded", String(p.open));
  $("catalogue").setAttribute("aria-expanded", String(cards.open)); $("enquire").setAttribute("aria-expanded", String(talk.open)); if (cards.open || talk.open || panels.some((p) => p.open)) { $("settings").hidden = true; $("open").setAttribute("aria-expanded", "false"); }
  if (reader.seated && (chosen || spine)) show(null);
  // What was read came from the stacks, and its place there is still open.
  if (lately && !reader.seated && !reader.busy && !down && !travelling) { const w = lately; lately = null; below?.lend(held?.from ?? null); reader.slip(`That volume stands in the Closed Stacks, at ${written(w)}.`, button("Go back down to it", () => { reader.slip(null); void take(w); })); }
  if (offered && !reader.seated && !reader.busy) { const { b, got } = offered; offered = null; if (librarian.ready(b)) void reader.order({ id: b.id, hand: true, got }); }
}
const said = (text: string) => { $("said").textContent = text; };
/** The librarian speaks: in their panel if it is open, and otherwise across the room for a moment. */
function tell(text: string) { if (talk.open) return void talk.tell(text); said(text); setTimeout(() => { if ($("said").textContent === text) said(""); }, 5000); }
/** Leave a book standing a little proud of its row, or push it back. */
let proud: Placed | null = null;
function mark(b: Placed | null) {
  if (proud === b) return;
  const old = proud;
  proud = b;
  void tween(0.5, (k) => { if (old && !old.gone) shelves.shift(old, 0.05 * (1 - smooth(k))); if (b && !b.gone) shelves.shift(b, 0.05 * smooth(k)); });
}
function done() { if (librarian.doing === "guiding") librarian.stop(); guide.stop(); mark(null); said(""); }
const spot = (b: Placed) => before(b.centre.x, b.centre.y, b.centre.z, b.angle, b.level);
const shelfmark = (b: Placed) => `${b.room}-${String(b.id).padStart(6, "0")}`;
/** Show the way to a book with lamps. */
async function lead(b: Placed, says = `Follow the lamps to ${shelfmark(b)}, ${b.level ? "up the iron stair, in the gallery" : "on the ground floor"}.`) {
  if (reader.seated) await reader.close();
  await ashore(); hidePanels(); show(null); mark(b); guide.lead(here(), b);
  said(says);
  canvas.focus({ preventScroll: true });
  if (guide.ahead) void face(guide.ahead);
}
async function whisk(b: Placed) {
  if (reader.seated) await reader.close();
  await ashore(); hidePanels(); done(); show(null); mark(b);
  if (await glide(spot(b), b.centre)) { show(b); $("read").focus({ preventScroll: true }); }
}
const hidePanels = () => { cards.hide(); talk.hide(); for (const p of panels) p.hide(); };
/** Only one panel at a time. */
function alone(p: Cards | Talk | Panel) { for (const q of [cards, talk, ...panels]) if (q !== p) q.hide(); }
type Fetched = { b: Placed; got: ReturnType<Reader["get"]> };
/** What the librarian holds beside the lectern while the visitor is still reading something else. */
let offered: Fetched | null = null;
/** Have the librarian fetch a book in person. The visitor may go on walking, reading or asking in the meantime. */
async function bring(b: Placed) {
  if (isHeld({ id: b.id })) return tell(talk.voice.away("hand"));
  if (b.gone && !librarian.has(b.id)) { if (reader.laid === b.id) await reader.order({ id: b.id }); return; }
  if (librarian.has(b.id) && !librarian.returning) return tell(talk.voice.away("tray"));
  const from = here(), turns = talk.turns, got = reader.get({ id: b.id });
  if (!await librarian.bring(b, binding({ ...b, url: "", languages: b.language }, b))) { (await got).pdf?.close(); return; }
  if (reader.seated) {                       // never take away what is being read
    offered = { b, got };
    return reader.slip(talk.voice.offer(shelfmark(b)), make("p", { className: "address", textContent: b.title, dir: "auto" }), button("Open it", () => { const o = offered; offered = null; if (o) void reader.order({ id: b.id, hand: true, got }); }), button("Take it back", () => { offered = null; reader.slip(null); librarian.stop(); }));
  }
  // Whoever stayed to wait is taken to the lectern. Whoever wandered off, or asked for something else, finds the book there later.
  const c = LECTERN.d * Math.cos(LECTERN.angle), s = LECTERN.d * Math.sin(LECTERN.angle), stayed = !down && turns === talk.turns && (Math.hypot(visitor.x - from[0], visitor.z - from[2]) < 0.7 || (visitor.y < 1 && Math.hypot(visitor.x - c, visitor.z - s) < 2.2));
  await reader.order({ id: b.id, hand: true, wait: !stayed, got });
}
// ---- Speaking to the androids ----

type Who = keyof typeof COUNTERS;
const NAMES: Record<Who, string> = { librarian: "Liberace", registrar: "Aquinas", cataloguer: "Catalina" }, TITLES: Record<Who, string> = { librarian: "Liberace, the reference librarian", registrar: "Aquinas, the registrar", cataloguer: "Catalina, the cataloguer" };
const servant = (k: Who) => (k === "librarian" ? librarian : k === "registrar" ? registrar : cataloguer);
/** Open the menu of one of them, and turn a little if they would be out of sight or behind it. */
function speak(k: Who, at: Vector3) {
  show(null);
  if (k === "librarian") { alone(talk); talk.show(); if (held) reader.slip("The librarian can take back the book you carry.", button("Hand it over", () => { reader.slip(null); void sendBack(); })); }
  else { const p = k === "registrar" ? office : workshop; alone(p); p.show(); }
  // Into the middle of what the menu leaves free.
  const edge = ($(k === "librarian" ? "talk" : k === "registrar" ? "office" : "workshop").getBoundingClientRect().left / canvas.clientWidth) * 2 - 1, free = edge > -0.5 ? edge : 1, seen = at.clone().project(camera); if (seen.z < 1 && seen.x > -0.85 && seen.x < free - 0.2 && Math.abs(seen.y) < 0.9) return;
  const dx = at.x - camera.position.x, dz = at.z - camera.position.z, aside = ((1 - free) / 2) * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect; void face(new Vector3(at.x - dz * aside, at.y, at.z + dx * aside));
}
/** Ring for one of them. Their menu opens at once, and they come to their counter. */
function ring(k: Who) {
  const [x, z] = COUNTERS[k].at, far = Math.hypot(visitor.x, visitor.z) || 1; bells[k].ring(); servant(k).service.ring();
  speak(k, k === "librarian" ? new Vector3((visitor.x / far) * 1.03, 1.3, (visitor.z / far) * 1.03) : new Vector3(x, 1.3, z));
}
/** Speak to one of them wherever they are. From farther away they only look up. */
function hail(k: Who) { const { body } = servant(k); if (Math.hypot(visitor.x - body.x, visitor.y - body.y, visitor.z - body.z) > SPEAKING) return servant(k).look(1.8); speak(k, new Vector3(body.x, body.y + 1.3, body.z)); }
/** What the bell is for, beside it, for whoever stands at the counter and has it before them. */
let rung: Who | null = null;
function advertise() {
  const b = $("ring"), at = !down && !visitor.air && visitor.y < 1 && !reader.seated && !talk.open && !cards.open && !panels.some((p) => p.open) ? (Object.keys(COUNTERS) as Who[]).find((k) => COUNTERS[k].before(visitor.x, visitor.z)) : undefined, top = at && bells[at].middle, near = top && top.distanceTo(camera.position) < 3.3, v = near ? top.setY(top.y + 0.07).project(camera) : null;
  rung = at && v && v.z < 1 && Math.abs(v.x) < 0.93 && Math.abs(v.y) < 0.9 ? at : null;
  if (!rung) { if (!b.hidden) { if (document.activeElement === b) canvas.focus({ preventScroll: true }); b.hidden = true; } return; }
  const text = `Ring for ${NAMES[rung]}`; if (b.textContent !== text) b.textContent = text; b.hidden = false;
  b.style.transform = `translate(calc(${((v!.x + 1) / 2 * canvas.clientWidth).toFixed(1)}px - 50%), calc(${((1 - v!.y) / 2 * canvas.clientHeight).toFixed(1)}px - 100%))`;
}
// ---- The Sorting Hall ----

/** Go to one of its stations. The doors stay open on the way. The panel covers the right of the view, so look a little past things. */
async function attend(place: Station) {
  if (reader.seated) await reader.close();
  if (place === "counter") registrar.service.ring(); else if (place === "table") cataloguer.service.ring();          // as good as a bell
  await ashore(); done(); show(null);
  const [to, look] = STATIONS[place], dx = look[0] - to[0], dz = look[2] - to[2], far = Math.hypot(dx, dz) || 1, aside = canvas.clientWidth > 900 && panels.some((p) => p.open) ? 0.3 * far : 0;
  doors.held = true;
  try { return await glide(to, new Vector3(look[0] - (dz / far) * aside, look[1], look[2] + (dx / far) * aside)); } finally { doors.held = false; for (const p of panels) if (p.open) p.settle(); }
}
async function go(place: Station, p: Panel, view?: string) { alone(p); p.show(view); await attend(place); }

/** The shelves no longer show what the catalogue says. They are put in order as soon as nobody has a book out. */
let stale = 0, sorting = false;
const quiet = () => !reader.seated && !reader.busy && !librarian.busy && !visitor.air && reader.laid === null && !placed.some((b) => b.gone);
/** Fetch the shelves again and put every book where it now belongs, a little at a time, so that the room goes on. */
async function reshelve() {
  sorting = true; stale = 0;
  try {
    const reply = await fetch("/api/shelves");
    if (!reply.ok) throw new Error("The shelves could not be read.");
    const stock = await reply.json() as Stock, shelving = shelve(volumes(stock)), was = new Map(placed.map((b) => [b.id, b])), steps = lettering(shelving.books), breath = () => new Promise((f) => setTimeout(f, 0));
    let sheet = steps.next();
    while (!sheet.done) { const t = performance.now(); while (!sheet.done && performance.now() - t < 5) sheet = steps.next(); await breath(); }
    while (!quiet()) await new Promise((f) => setTimeout(f, 400));
    // Whoever holds a book goes on holding the same one, in its new place.
    done(); placed = shelving.books.map((b) => { const old = was.get(b.id); return old ? Object.assign(old, b) : b; }); shelving.books = placed;
    const { spines, shade } = stocked, g = instances(placed), before = titles;
    titles = new Titles(gl, placed, g.getAttribute("iSlot") as InstancedBufferAttribute, 8, 256, sheet.value);
    const u = (spines.material as ShaderMaterial).uniforms; u.uFar.value = titles.far; u.uNear.value = titles.near;
    spines.geometry.dispose(); spines.geometry = shade.geometry = g; shelves.renew(placed, g); before.dispose();
    const plates = stocked.plates; stocked.plates = signs(shelving); plates.removeFromParent(); plates.geometry.dispose(); (plates.material as ShaderMaterial).uniforms.uTex2.value.dispose(); (plates.material as ShaderMaterial).dispose();
    stocked.left = shelving.left; stockNote(stock, shelving.left); if (chosen && !shelves.find(chosen.id)) show(null);
    outside.pond.pages = settle(volumes(stock)); void rolled(volumes(stock)); await setHour(settings.hour);
  } catch (e) { console.error(e); }
  finally { sorting = false; }
}
interface Stock { fields: (keyof Book)[]; books: unknown[][]; cart: unknown[][]; collections: Record<string, string> }
const volumes = (s: Stock, which: "books" | "cart" = "books") => s[which].map((b) => Object.fromEntries(s.fields.map((f, k) => [f, b[k]])) as unknown as Book);
/** What the shelves are made of, to be replaced when the books change. */
const stocked = {} as { spines: Mesh; shade: Mesh; plates: Mesh; left: number };
function stockNote(s: Stock, left: number) {
  const own = Object.entries(s.collections).filter(([k]) => k !== "S" && k !== "C" && s.books.some((b) => b[s.fields.indexOf("room")] === k)).map(([k, name]) => `${name} (${k})`);
  $("stock").textContent = `${placed.length.toLocaleString("en")} books on these shelves, every one a page from the crawl. The Selected Collection is on the ground floor; the Cabinet of the Ordinary Web is in the gallery.` + (own.length ? ` Your own collections: ${own.join(", ")}.` : "") + (left ? ` ${left} more did not fit.` : "");
}

let carted = 0;
/** What the room shows of the work that is being done. */
function worked(s: Status, before: Status | null) {
  if (s.shut) { if (!before?.shut) said(s.shut); return; }
  if (before?.shut) { said(""); stale = 1; carted = 0; }
  const o = under(s), first = !before, waiting = s.orders.filter((x) => x.state === "planned").length, busy = s.orders.filter((x) => ["queued", "running", "cataloguing"].includes(x.state)).length;
  trays.show([waiting, busy, s.cart ? Math.max(1, Math.ceil(s.cart / 25)) : 0]); goods.lit = slings.lit = busy > 0;
  gauge.read(s.storage.used / GB, s.storage.left / GB, s.storage.warn / GB, o ? `order ${o.id}: ${Math.floor(share(o) * 100)}%` : busy ? "an order waits" : "");
  registrar.mood = s.cart ? 4 : busy ? 3 : waiting ? 2 : 0;
  // Books that came while the room was open are brought in on the cart. Those that were here before stand there already.
  if (s.cart !== carted && !sorting) {
    const from = carted; carted = s.cart;
    if (s.cart) void fetch("/api/shelves").then((r) => r.json()).then((stock: Stock) => { const load = () => cart.load(volumes(stock, "cart")); if (first || from) return registrar.park(load); void carrier.receive(); return registrar.bring(load).then(() => { if (!office.open) tell(lines(talk.tongue).registrar.cart(s.cart)); }); }).catch(console.error);
    else if (cart.here) void registrar.take();
  }
}

async function visit(cabinet: number) { await ashore(); const s = cards.stand(cabinet); done(); show(null); alone(cards); await glide(s.at, s.look); cards.show("look"); }
/** Stand before the lectern. */
async function approach() {
  await ashore(); done(); show(null); hidePanels();
  const c = Math.cos(LECTERN.angle), s = Math.sin(LECTERN.angle), d = LECTERN.d - 0.86;
  return glide([c * d, 0, s * d], new Vector3(c * LECTERN.d, LECTERN.height, s * LECTERN.d));
}
/** Walk to a place in the working rooms and look at something there. */
async function stroll(to: Point, look: Vector3) { done(); const way = trek(feet(), to); if (way && !await follow(new Way(way))) return; await face(look); }
/** Through the door from the Sorting Hall into the lift's machine room. */
const enterWorks = () => { const [x, z] = sorted(WORKS.door.t, 12.15); return stroll([x, 0, z], new Vector3(RIG.x, 1.75, RIG.z)); };
/** Send the lift to a place on the telegraph. The car goes, and everything in the room with it. */
function dispatch(k: number) {
  const s = STOPS[k]; outside.engine.order(k); const long = entrance.send(s.depth);
  whisper(long ? `The lift goes to ${s.name}: ${minutes(long)}.` : Math.abs(entrance.sunk - s.depth) < 0.01 ? `The lift is at ${s.name}.` : "The lift is on its way with somebody.", 6000);
}
/** The lift's machine room: the telegraph that sends the lift, and what the machinery is for. */
function engine(d: Vector3) {
  const p = camera.position, M = WORKS, things: [number, () => { says: string; act: () => void }][] = [], on = (says: string, act: () => unknown) => ({ says, act: () => void act() }), add = (box: Matrix4, lo: number[], hi: number[], says: string, act: () => unknown) => { things.push([hitBox(box, lo, hi, p, d), () => on(says, act)]); }, tells = (what: string, ms = 9000) => () => whisper(what, ms);
  const rig = set(RIG.x, 0, RIG.z, RIG.turn), desk = set(STAND.x, 0, STAND.z, STAND.turn), wall = (t: number, x = 0) => post(t, M.r1, 0, true).multiply(set(x, 0, 0)), L = M.scale, w = M.wheel, east = (z0: number, z1: number, y0: number, y1: number, says: string, act: () => unknown) => add(set(M.x, 0, 0), [-0.08, y0, z0], [0.1, y1, z1], says, act), depth = Math.round(entrance.sunk);
  const dial = outside.engine.dial(p, d); if (dial && dial.far < 3.2) things.push([dial.far - 0.4, () => dial.stop < 0 ? on("The telegraph: choose a place on its dial", tells("The telegraph. Point at a place on its dial and click: the real lift goes there, and everything in this room with it.")) : on(`Send the lift to ${STOPS[dial.stop].name}`, () => dispatch(dial.stop))]);
  add(desk, [-0.3, 0, -0.4], [0.3, 1.62, 0.1], "The telegraph: choose a place on its dial", async () => { const at = new Vector3(0, 0, 0.5).applyMatrix4(desk); await stroll([at.x, 0, at.z], new Vector3(STAND.x, 1.22, STAND.z)); });
  add(desk, [0.36, 0, -0.35], [0.56, 1.35, 0.2], "The driver's lever", tells("The driver's lever. It moves over when the brake lets go, and back when the lift has arrived."));
  // The great wheel, as a disc between its two faces.
  { const un = rig.clone().invert(), a = p.clone().applyMatrix4(un), v = d.clone().transformDirection(un), s = ((a.z > 0 ? 0.2 : -0.2) - a.z) / v.z, r = Math.hypot(a.x + v.x * s, a.y + v.y * s - w.y); if (s > 0 && r < w.R + 0.04) things.push([s, () => on("The great wheel", tells(`The ropes run over this wheel, and the motor turns it. From the library to the lowest floor it goes round ${Math.round(LOWEST / (2 * Math.PI * w.rope))} times.`))]); }
  add(rig, [-0.9, 0, -1.65], [0.9, 3.75, -0.7], "The motor", tells("The motor, after those of the 1880s: an armature that turns between the feet of two tall coils. It sits on the same shaft as the wheel."));
  add(rig, [-2.7, 0, -0.3], [-1.76, 2.7, 0.3], "The brake", tells("The brake. The weights hold a shoe of poplar against the rim, so it holds even without current. It lets go when the lift starts.")); add(post(M.governor.t, M.governor.r), [-0.45, 0, -0.45], [0.45, 2.2, 0.45], "The governor", tells("The governor. The faster the lift goes, the farther its two balls swing out. In a real lift they would stop the car if it ran too fast."));
  add(wall(L.t), [-L.w / 2, L.y - L.h / 2, 0], [L.w / 2, L.y + L.h / 2, 0.14], `The shaft at 1 : 200. The car is ${depth < -1 ? "at the sun room" : depth < 1 ? "at the library" : `${depth} metres down`}`, tells(`The whole shaft at 1 : 200, ${Math.round(LOWEST)} metres of it, with the library on top. Beside it the Eiffel Tower, 330 metres high, one on another. The small brass car is where the real one is.`, 12000));
  add(set(M.board.x, 0, M.z), [-M.board.w / 2, 0, 0], [M.board.w / 2, 3.1, 0.4], "The main switchboard", tells("The main switchboard: the current of the motor, the mains, the speed of the lift, and the weight on the ropes, which grows as they are paid out."));
  add(wall(M.bench.t, M.bench.x), [-1.1, 0.3, 0], [1.1, 2.7, 0.56], "Spanners, oil cans and paint", tells("Whoever looks after the lift works here. Nobody has been appointed yet.")); add(wall(M.spare.t, M.spare.x), [-0.78, 0, 0], [0.78, 1.6, 0.35], "A spare wheel", tells("A spare for the two small wheels that lead the ropes into the shaft."));
  add(wall(M.seat.t, M.seat.x), [-M.seat.w / 2, 0, 0], [M.seat.w / 2, 0.98, M.seat.d], "A bench: sit down and watch", () => { const r = M.r1 - M.seat.d - 0.32, [x, z] = sorted(M.seat.t + (Math.atan2(M.seat.x, r) * 180) / Math.PI, Math.hypot(r, M.seat.x)); return sit([x, 0, z], Math.atan2(RIG.z - z, RIG.x - x), 0.5, 0.42); });
  east(M.window.part, M.window.to, M.window.low, M.window.high, "The shaft of the lift", tells("The shaft of the lift. The car passes here on its way between the library and the sun room, and goes down from here to the Closed Stacks.")); east(M.window.from, M.window.part, M.window.low, M.window.high, "The bay of the counterweight", tells("The counterweight hangs on the other end of the ropes. It comes up as far as this window when the car is at the lowest floor."));
  add(liftDoorAt(), [-0.5, 0, -0.35], [0.5, 2.1, 0.05], "The door to the Sorting Hall", () => { const [x, z] = sorted(M.door.t, 14.7), [u, v] = sorted(M.door.t, 20); return stroll([x, 0, z], new Vector3(u, 1.5, v)); });
  if (!things.length) return null; const [far, thing] = things.reduce((a, b) => (b[0] < a[0] ? b : a)); return far < 8 ? { book: null as Placed | null, ...thing() } : null;
}
/** Whether the one to whom an alcove belongs stands in it. */
const resting = (name: string, t: number) => { const k = (Object.keys(NAMES) as Who[]).find((w) => NAMES[w].toUpperCase() === name), [x, z] = sorted(t, DEN.alcove.stand); return k !== undefined && Math.hypot(servant(k).body.x - x, servant(k).body.z - z) < 0.4; };
/** The same in the Sorting Hall and in the androids' room. */
function work(d: Vector3) {
  if (inWorks(visitor.x, visitor.z)) return engine(d);
  const p = camera.position, S = SORTING, things: [number, { says: string; act: () => void; book?: Placed }][] = [], on = (says: string, act: () => unknown) => ({ says, act: () => void act() });
  const add = (box: Matrix4, lo: number[], hi: number[], says: string, act: () => unknown) => { things.push([hitBox(box, lo, hi, p, d), on(says, act)]); }, tells = (what: string, ms = 6000) => () => whisper(what, ms);
  /** A table that follows the curve, as four boxes. */
  const curved = (q: { from: number; to: number; r0: number; r1: number; h: number }, low: number, says: string, act: () => unknown) => { for (let k = 0; k < 4; k++) { const w = (q.to - q.from) / 4, half = (w * Math.PI * q.r1) / 360; add(post(q.from + (k + 0.5) * w, 0), [-half, low, q.r0], [half, q.h, q.r1], says, act); } };
  const tray = trays.touch(p, d), book = cart.pick(p, d, 3.2); if (book) things.push([book.distance, { says: `${book.book.title} · ${book.book.site}`, act: () => show(book.book), book: book.book }]);
  for (const k of Object.keys(COUNTERS) as Who[]) things.push([servant(k).touch(p, d), on(TITLES[k], () => hail(k))], [bells[k].touch(p, d), on(`Ring for ${NAMES[k]}`, () => ring(k))]);
  things.push([tray.distance, on(["Quotes that wait for your signature", "Orders under way", "Orders that have arrived"][tray.tray], () => go("counter", office, "slips"))], [gauge.touch(p, d), on("How full the disk is", () => go("gauge", upkeep, "disk"))]);
  curved(S.counter, 0, "Acquisitions: Aquinas's counter", () => go("counter", office)); curved(S.table, 0.6, "Cataloguing: Catalina's table", () => go("table", workshop)); curved(S.bench, 0.5, "The bindery: presses, and a stove for glue", tells("Here worn volumes are pressed and mended. The presses are copied from those of an old bindery."));
  add(registerAt(), [-0.45, -0.06, -0.3], [0.45, 0.12, 0.3], "The register of orders", () => go("register", office, "slips"));
  add(liftDoorAt(), [-0.5, 0, -0.3], [0.5, 2.1, 0.1], "The lift's machine room", () => enterWorks());
  add(ledgerAt(), LEDGER_BOX[0], LEDGER_BOX[1], "The Cellar's ledger: what is not shown on the shelves", () => go("table", workshop, "basement"));
  add(hatchAt(), [-S.hatch.w / 2, 0, -0.7], [S.hatch.w / 2, 2.5, -0.05], "The hatch from the stacks", tells("What you order comes up here from the Closed Stacks, on the cart.", 7000));
  add(post(0, S.wheel.r), [-S.wheel.R, 0.7, -S.wheel.R], [S.wheel.R, S.wheel.h + 0.06, S.wheel.R], "The sorting table", tells("Every new page is sorted by its subject and gets a shelf by it. The wheel names eight of the subjects.", 7000));
  add(post(S.scale.t, S.scale.r), [-0.45, 0, -0.45], [0.45, 1.5, 0.45], "A scale for crates", tells("A scale for crates, balanced at nothing."));
  add(post(DEN.stand.t, DEN.stand.r), [-0.35, 0.1, -0.35], [0.35, 1.75, 0.35], "An android that is not finished yet", tells("It has no name so far. When it is ready, one of the alcoves is free.", 7000));
  add(post(DEN.bench.t, DEN.bench.r), [-DEN.bench.w / 2, 0.6, -DEN.bench.d / 2], [DEN.bench.w / 2, 1.1, DEN.bench.d / 2], "A workbench: arms, lenses and a drawing", tells("The androids of the library are mended here, and the next one is being built."));
  for (const [name, t] of DEN.alcoves) add(alcoveAt(t), [-DEN.alcove.w / 2, 0, 0], [DEN.alcove.w / 2, 2.25, DEN.alcove.d], name ? `${name[0]}${name.slice(1).toLowerCase()}'s alcove` : "An alcove without a name", tells(name ? `${name[0]}${name.slice(1).toLowerCase()}'s place to rest, with a plate to charge on. ${resting(name, t) ? `${name[0]}${name.slice(1).toLowerCase()} is resting.` : `It is empty: ${name[0]}${name.slice(1).toLowerCase()} is at work.`}` : "It is kept for whoever comes next."));
  { const { t, r, w, d: deep } = DEN.seat, [x, z] = sorted(t, r + deep / 2 + 0.36); add(post(t, r), [-w / 2, 0, -deep / 2], [w / 2, 0.95, deep / 2], "A seat across from the alcoves: sit down", () => sit([x, 0, z], Math.PI / 2 - outwardly(t), 0.42, 0.44)); }
  // The cart says nothing of itself, and hides what is behind it.
  if (!things.length) return null; const [far, thing] = things.reduce((a, b) => (b[0] < a[0] ? b : a)); if (cart.touch(p, d) + 0.06 < far) return null;
  return far < 7 ? { book: null as Placed | null, ...thing } : null;
}
/** Go to a seat on foot and sit down in it. `at`: where one stands before it; the seat is `deep` behind that place. */
async function sit(at: Point, look: number, deep: number, down_: number) {
  done(); visitor.rest = null; const way = trek(feet(), at); if (way && Math.hypot(at[0] - visitor.x, at[2] - visitor.z) > 0.25 && !await follow(new Way(way))) return;
  const c = Math.cos(look), s = Math.sin(look); void face(new Vector3(at[0] + c * 9, at[1] + EYE - 0.5, at[2] + s * 9)); visitor.rest = new Vector3(-c * deep, -down_, -s * deep);
}
// ---- The drone ----

/** They are getting in or out. */
let landing = false;
/** Which part of the place someone is in. In the drone they are always in the open, even over the roof of the Rotunda. */
const whither = (x: number, z: number, y: number) => (visitor.flying ? (y > DECK - 0.6 && Math.hypot(x, z) < 40 ? "terrace" : "garden") : partOf(x, z, y));
/** A place on the ground beside it, the left side first, which is the nearer the shorter the way to it. */
function beside(from: Point | null) {
  const d = outside.drone.at, places = [-Math.PI / 2, Math.PI / 2, 0, Math.PI].flatMap((a, k): Point[] => { const r = k < 2 ? DRONE.side : 2.25, x = d.x + Math.sin(d.yaw + a) * r, z = d.z - Math.cos(d.yaw + a) * r; for (const y of [d.y, d.y - 0.25, d.y + 0.25]) { const h = floor(x, z, y); if (h !== null && Math.abs(h - d.y) < 0.6) return [[x, h, z]]; } return []; });
  const long = (p: Point) => Math.hypot(p[0] - from![0], p[2] - from![2]); return from ? places.slice(0, 2).sort((a, b) => long(a) - long(b))[0] ?? places[0] : places[0];
}
/** Whoever sat in the drone is taken somewhere else all at once. */
function eject() { if (visitor.flying) { const reached = !!beside(null); visitor.flying = false; visitor.air = null; outside.drone.release(reached); } }
const HOW = "W, A, S and D to fly, ↑ and ↓ to rise and sink, Shift to go faster. F switches the headlights and V hides the drone. Press H to land on the nearest pad.";
/** Keep a picture of what is in view, without the buttons and words that lie over it. The service writes it to a file. */
let developing = false;
async function photograph() {
  if (developing) return; developing = true;
  try {
    draw(); const png = await new Promise<Blob | null>((f) => canvas.toBlob(f, "image/png")); if (!png) throw new Error("The picture could not be taken.");          // at once after drawing, or there is nothing left on the canvas
    const reply = await fetch("/api/screenshot", { method: "POST", headers: { "Content-Type": "image/png" }, body: png }).catch(() => { throw new Error("The library service is not answering. Is it still running?"); }), answer = await reply.json().catch(() => ({})) as { file?: string; error?: string };
    if (!reply.ok) throw new Error(answer.error ?? "The screenshot could not be saved."); whisper(`Saved: ${answer.file}`, 4000);
  } catch (e) { whisper((e as Error).message, 6000); } finally { developing = false; }
}
/** Two switches for whoever sits in the drone. They are kept until the page is closed, and count only on board. */
function headlights() { outside.drone.lit = !outside.drone.lit; offer(); }
function vanish() { outside.drone.shown = !outside.drone.shown; offer(); }
async function embark() {
  if (landing || visitor.flying || travelling || outside.drone.bound) return; const at = beside(feet()), craft = outside.drone; if (!at) return whisper("One cannot get in from here.", 4000);
  landing = true; try {
    done(); visitor.rest = null; const way = trek(feet(), at); if (way && Math.hypot(at[0] - visitor.x, at[2] - visitor.z) > 0.25 && !await follow(new Way(way))) return; if (Math.hypot(at[0] - visitor.x, at[2] - visitor.z) > 0.6 && !way) return;
    void craft.ground; const e = craft.eye(), c = Math.sin(craft.at.yaw), s = -Math.cos(craft.at.yaw), rim: Point = [(visitor.x + e.x) / 2, e.y - EYE + 0.24, (visitor.z + e.z) / 2];
    if (!await glide([e.x, e.y - EYE, e.z], new Vector3(e.x + c * 20, e.y - 1.2, e.z + s * 20), [feet(), rim, [e.x, e.y - EYE, e.z]])) return;
    keys.clear(); craft.aboard = true; visitor.flying = true; visitor.air = craft.eye(); whisper(HOW, 14000); canvas.focus({ preventScroll: true });
  } finally { landing = false; }
}
/** Call it to a pad. It flies there by itself, and waits in the air while somebody stands on the pad. */
function summon(p: Pad) { const craft = outside.drone; if (landing || visitor.flying || craft.bound) return; void craft.ground; craft.bound = p; whisper("The drone is on its way. It lands when nobody stands on the pad.", 8000); }
/** Get out, or first be brought down to a pad. */
async function disembark() {
  const craft = outside.drone; if (!visitor.flying || landing) return;
  if (!craft.at.landed) { craft.bound = craft.pad(); return whisper(`The drone lands ${craft.bound.name === "terrace" ? "on the terrace" : "in the garden"}. Any key takes over again.`, 6000); }
  const to = beside(null); if (!to) return whisper("One cannot get out here.", 4000);
  landing = true; try {
    const e = craft.eye(), at: Point = [e.x, e.y - EYE, e.z], v = direction(visitor.yaw, 0); keys.clear(); [visitor.x, visitor.y, visitor.z] = at; visitor.eye = e.y; visitor.flying = false; craft.aboard = false; craft.keep();
    await glide(to, new Vector3(to[0] + v.x * 9, to[1] + EYE - 0.4, to[2] + v.z * 9), [at, [(at[0] + to[0]) / 2, at[1] + 0.24, (at[2] + to[2]) / 2], to]);
  } finally { landing = false; }
}
/** Carry the drone on, and whoever sits in it. */
function soar(dt: number) {
  const craft = outside.drone, w = steer(); if (visitor.flying && craft.bound && (w.side || w.ahead || w.up)) craft.bound = null;
  if (!visitor.flying && craft.bound) craft.taken = Math.abs(visitor.y - craft.bound.y) < 1.2 && Math.hypot(visitor.x - craft.bound.x, visitor.z - craft.bound.z) < DRONE.side + 0.1;
  const pace = FLIGHT.speed * Number(settings.speed) / 1.9; craft.update(dt, visitor.flying && !reader.seated ? { ...w, speed: Math.min(FLIGHT.most, pace * (w.fast ? 2.1 : 1)) } : null);
  if (visitor.flying) { visitor.air ??= new Vector3(); craft.eye(visitor.air); visitor.x = visitor.air.x; visitor.z = visitor.air.z; visitor.y = visitor.air.y - EYE; visitor.eye = visitor.air.y; visitor.bend = 0; }
}
/**
 * From the bench before the aquarium one looks at it as in the program it came from: the wheel goes in to whatever the pointer is on, and
 * dragging moves the eye round its front, up and down, or, from close by, along the glass. Lengths are in metres, and angles of view in degrees.
 */
const lens = {
  on: false, amount: 0, fov: 42, fovT: 42, az: 0, azT: 0, el: 0.05, elT: 0.05, tgt: new Vector3(), tgtT: new Vector3(), home: new Vector3(CABINET.tank.x, CABINET.tank.top + 0.29, CABINET.tank.z), yaw: 0, pitch: 0, eye: new Vector3(), turn: new Quaternion(),
  start() { unturned(); this.on = true; this.fov = this.fovT = 42; this.az = this.azT = 0; this.el = this.elT = 0.05; this.tgt.copy(this.home); this.tgtT.copy(this.home); this.yaw = visitor.yaw = Math.PI / 2; this.pitch = visitor.pitch = -0.04; },
  hold(v: Vector3) { const { x, y, z } = this.home; v.set(Math.max(x - 0.25, Math.min(x + 0.2, v.x)), Math.max(y - 0.27, Math.min(y + 0.36, v.y)), Math.max(z - 0.62, Math.min(z + 0.62, v.z))); },
  zoom(by: number, d: Vector3) {
    const o = this.fovT; this.fovT = Math.max(3, Math.min(52, o * by));
    if (this.fovT < o) { const t = (this.home.x - 0.04 - camera.position.x) / Math.max(0.2, d.x), at = camera.position.clone().addScaledVector(d, t); this.tgtT.lerp(at, Math.min(1, (1 - this.fovT / o) * 1.15)); this.hold(this.tgtT); } else this.tgtT.lerp(this.home, Math.min(1, (this.fovT - o) / (53 - o)));
    if (this.fovT > 44) this.tgtT.copy(this.home);
  },
  update(dt: number) {
    if (this.on && !visitor.rest) this.on = false; const ease = (r: number) => (motion.still ? 1 : 1 - Math.exp(-dt * r)); this.amount += ((this.on ? 1 : 0) - this.amount) * ease(3); if (!this.on) { if (this.amount < 1e-3) this.amount = 0; if (!this.amount) return; }
    // Whatever turns the head elsewhere moves the eye here.
    if (this.on) {
      const dx = visitor.yaw - this.yaw, dy = visitor.pitch - this.pitch; visitor.yaw = this.yaw; visitor.pitch = this.pitch;
      const near = 1 - Math.max(0, Math.min(1, (this.fov - 15) / 11)), slow = 1 - near * 0.85, k = near * this.fov * 0.012; this.azT = Math.max(-0.95, Math.min(0.95, this.azT + dx * 1.3 * slow)); this.elT = Math.max(-0.12, Math.min(0.62, this.elT - dy * 1.1 * slow)); this.tgtT.z += dx * k; this.tgtT.y += dy * k; this.hold(this.tgtT);
    }
    const k = ease(5); this.tgt.lerp(this.tgtT, k); this.az += (this.azT - this.az) * k; this.el += (this.elT - this.el) * k; this.fov += (this.fovT - this.fov) * ease(3.2);
    const r = 1.95, h = this.home, c = this.tgt, e = this.eye.set(h.x - Math.cos(this.az) * Math.cos(this.el) * r, h.y + 0.03 + Math.sin(this.el) * r + (c.y - h.y) * 0.5, h.z + (c.z - h.z) * 0.55 - Math.sin(this.az) * Math.cos(this.el) * r); this.turn.setFromRotationMatrix(new Matrix4().lookAt(e, c, new Vector3(0, 1, 0)));
  },
};
const LAMP = [[-0.95, 0, -0.35], [0.95, 0.95, 0.4]] as const;
/** The same in the sun room, the wings and the garden: seats, the lift, and what is not finished yet. */
/** What can be asked about in the turret that one stands in. */
const towers = new Map<number, Told[]>();
const toldHere = () => { const k = TURRETS.reduce((b, t, i) => (Math.hypot(t.x - visitor.x, t.z - visitor.z) < Math.hypot(TURRETS[b].x - visitor.x, TURRETS[b].z - visitor.z) ? i : b), 0); if (!towers.has(k)) towers.set(k, k === GARDENED ? groveTold() : k === LETTERED ? metroTold() : k === THREADED ? filingTold() : []); return towers.get(k)!; };
function roam(d: Vector3) {
  const p = camera.position, on = (says: string, act: () => unknown) => ({ book: null as Placed | null, says, act: () => void act() }), place = partOf(visitor.x, visitor.z, visitor.y), near: [number, ReturnType<typeof on>][] = [], add = (m: Matrix4, lo: readonly number[], hi: readonly number[], most: number, thing: () => ReturnType<typeof on>) => { const t = hitBox(m, [...lo], [...hi], p, d); if (t < most) near.push([t, thing()]); };
  if (visitor.y > DECK - 0.3 && inLift(visitor.x, visitor.z)) return d.x > -0.82 * Math.hypot(d.x, d.z) ? on("The buttons of the lift: down to the library, or to the Closed Stacks", choose) : null;
  const steps = pointed(feet(), p.toArray(), d); if (steps) add(new Matrix4().setPosition(p.x + d.x * steps.far, p.y + d.y * steps.far, p.z + d.z * steps.far), [-0.03, -0.03, -0.03], [0.03, 0.03, 0.03], 9, () => on(steps.up ? "The stair: up to the terrace" : place === "stars" || visitor.x > 40 ? "The stair: down to the hall" : "The stair: down to the ground floor", () => climb(steps.up)));
  if (place === "sun") {
    add(set(LIFT.x, DECK, LIFT.z), [-1.45, 0, -0.85], [1.45, 2.4, 0.85], 6, () => on("The lift", choose));
    SKYWARD.forEach((m, k) => { const [name, , tells] = INSTRUMENTS[k], w = SKYLIT.w / 2; add(m, [-w, SKYLIT.sill, -SKYLIT.deep], [w, SKYLIT.shelf + 0.66, 0.26], 6, () => on(name, () => whisper(tells, 13000))); add(m, [-w, SKYLIT.shelf + 0.66, -SKYLIT.deep], [w, SKYLIT.spring + w, 0], 7, () => on(`The stars of the ${SIGNS[k][0]}`, () => whisper(`The stars of the ${SIGNS[k][0]}, as they really stand in the sky. Each niche round the drum has one of the twelve signs of the zodiac.`, 8000))); });
    for (const a of DESKS.angles) add(outward(a, DESKS.r, DECK), [-DESKS.w / 2, 0, -0.75], [DESKS.w / 2, 1.0, DESKS.d / 2], 5, () => on("A reading desk: sit down", () => sit([Math.cos(a) * 10.78, DECK, Math.sin(a) * 10.78], a, -0.62, 0.42)));
  }
  if (place === "turret") for (const t of toldHere()) if (Math.abs(t.m.elements[13] + (t.lo[1] + t.hi[1]) / 2 - p.y) < 1.9) add(t.m, t.lo, t.hi, 3.4, () => on(t.says, () => { if (t.lights !== undefined) lightWay(t.lights); whisper(t.tells, 14000); }));
  if (place === "stars") gaze_(outside.stars, p, d, (m, lo, hi, most, says, act) => add(m, lo, hi, most, () => on(says, act)), (far, says, act) => { near.push([far, on(says, act)]); }, { say: whisper, stroll, sit, peer: () => eyepiece.show(outside.stars.target!, peered(outside.stars, Date.now())), night: async () => { await dark(true); await nightfall("night"); await dark(false); } });
  if (place === "garden" || place === "terrace") add(outside.drone.matrix, [-1.0, 0, -1.5], [1.0, 1.3, 1.6], 9, () => outside.drone.bound ? on("The drone, on its way", () => undefined) : on("The drone: get in and fly", () => void embark()));
  // An empty pad calls it, from wherever it stands.
  if (!outside.drone.bound) for (const p of PADS) if (place === p.name && outside.drone.empty(p)) add(new Matrix4().setPosition(p.x, p.y, p.z), [-p.r * 0.9, -0.2, -p.r * 0.9], [p.r * 0.9, 0.04, p.r * 0.9], 12, () => on("The landing pad: call the drone", () => summon(p)));
  // The teleportals: their boards, and the films one steps through.
  if (place === "garden" || place === "terrace") for (let k = 0; k < RINGS; k++) { const q = PORTALS[k], t = !!q.deck === (place === "terrace") && Math.hypot(q.x - p.x, q.z - p.z) < 26 ? portals.pointed(k, p, d) : null; if (t) near.push([t.far, t.line !== null ? on(t.line === portals.to[k] ? `It leads to ${PORTALS[t.line].to}` : `Let it lead to ${PORTALS[t.line].to}`, () => portals.lead(k, t.line!)) : on(`Teleportal to ${PORTALS[portals.to[k]].to}: step through`, () => passage(k))]); }
  if (place === "garden") for (const t of [...marks(), ...outside.maze.told()]) if (Math.hypot(t.m.elements[12] - p.x, t.m.elements[14] - p.z) < 9) add(t.m, t.lo, t.hi, 6, () => on(t.says, () => whisper(t.tells, 13000)));
  if (place === "garden") for (const b of BENCHES) { if (Math.hypot(b.x - p.x, b.z - p.z) > 12) continue; const x = b.x + Math.cos(b.look) * 0.72, z = b.z + Math.sin(b.look) * 0.72; add(outward(b.look, 0).setPosition(b.x, b.y, b.z), LAMP[0], LAMP[1], 11, () => on("A bench: sit down", () => sit([x, floor(x, z, b.y) ?? land(x, z), z], b.look, 0.7, 0.44))); }
  if (place === "wing") {
    for (const [a, name] of ROOMS) add(outward((a * Math.PI) / 180, 13.36), [-0.6, 0, -0.3], [0.6, 2.4, 0.1], 5, () => (name === "Androids" ? on("The androids' room: one enters from the Sorting Hall", () => whisper("The androids' room. This door is walled up: one enters it by the arch in the Sorting Hall.", 6000)) : name === "Lift maintenance" ? on("Lift maintenance: one enters from the Sorting Hall", () => whisper("The lift's machine room. This door is kept locked: one enters it from the Sorting Hall.", 6000)) : on(`${name}: shut while the wings are being built`, () => whisper(`${name}. It opens when the wings are finished.`, 4000))));
    if (Math.abs(visitor.z) < Math.abs(visitor.x)) (visitor.x < 0 ? hall : winter)(d, add, on); else if (visitor.z < 0) villa(d, add, on);
  }
  return near.length ? near.reduce((a, b) => (b[0] < a[0] ? b : a))[1] : null;
}
/** The lobby: its seats, its volumes, the model and the two instruments. */
function hall(d: Vector3, add: (m: Matrix4, lo: readonly number[], hi: readonly number[], most: number, thing: () => { book: Placed | null; says: string; act: () => undefined }) => void, on: (says: string, act: () => unknown) => { book: Placed | null; says: string; act: () => undefined }) {
  const L = LOBBY, m = L.model;
  add(hallAt(0, m.r), [-m.half, 0, -m.half], [m.half, 2.8, m.half], 6, () => on("A model of the library", () => whisper("The library, twenty-two times smaller.", 5000)));
  const seen = tomes?.touch(camera.position, d); if (seen) { const t = seen.tome; add(hallAt(0, 0).setPosition(camera.position.x + d.x * seen.far, camera.position.y + d.y * seen.far, camera.position.z + d.z * seen.far), [-0.02, -0.02, -0.02], [0.02, 0.02, 0.02], 6, () => on(`General Catalogue, volume ${t.n.toLocaleString("en")} · ${plainly(t.first)} to ${plainly(t.last)}`, () => enter(t))); }
  for (const c of SEATS) add(c.m, c.lo, c.hi, 5, () => on(`${c.says}: sit down`, () => sit(c.at, c.look, c.deep, c.down)));
  L.stands.forEach((t, k) => add(hallAt(t, m.r), [-0.45, 0, -0.45], [0.45, 1.95, 0.45], 5, () => on(k ? "An orrery" : "An armillary sphere", () => whisper(k ? "An orrery: the sun and its eight planets, in their right order. Their distances and sizes are not to scale." : "An armillary sphere: the circles of the sky in brass, with the earth in the middle, set for 45 degrees north.", 8000))));
  windows().filter((l) => l.design >= WEST[5]).forEach(({ m, h, design }) => { const t = TRADES[design - WEST[5]]; add(m, [-h.w / 2, h.sill, -0.7], [h.w / 2, h.spring + h.w / 2, 0], 9, () => on(t[0].toUpperCase() + t.slice(1), () => whisper(TOLD[t], 11000))); });
  NICHES.forEach(({ m, w }, k) => { const [name, , tells] = KEEPSAKES[k]; add(m, [-w / 2, 0, -NICHE.deep], [w / 2, 1.25, 0.12], 6, () => on(name, () => whisper(tells, 12000))); });
}
/** The view through the telescope in the observatory. */
const eyepiece = new Eyepiece(() => canvas.focus({ preventScroll: true }));
/** Another hour, as if it had been chosen in the settings. */
const nightfall = async (name: string) => { settings.hour = name as typeof settings.hour; const f = $<HTMLFormElement>("settings").elements.namedItem("hour"); if (f instanceof RadioNodeList) f.value = name; keep(); await setHour(name); entrance.settle(); };
/** Onto the bridge over the lily pool, to look down at the koi. */
const cross = () => { const p = new Vector3(-2, CABINET.pool.water, 0.1).applyMatrix4(pond()); return stroll([...MIDSPAN], p); };
/** The winter garden: its benches, its butterflies, the seeds and the tree. */
function winter(d: Vector3, add: Parameters<typeof hall>[1], on: Parameters<typeof hall>[2]) {
  const p = camera.position, C = CABINET, bug = touch(p, d); if (bug) { const b = placed.find((v) => v.id === bug.page.id), y = bug.page.captured.slice(0, 4), says = `${bug.page.title || bug.page.site} · ${bug.page.site}, ${y} · ${called(bug.page.language)[1]}`; add(hallAt(0, 0).setPosition(p.x + d.x * bug.far, p.y + d.y * bug.far, p.z + d.z * bug.far), [-0.02, -0.02, -0.02], [0.02, 0.02, 0.02], 6, () => on(says, () => (b ? show(b) : whisper(says, 5000)))); }
  for (const [k, c] of BENCHES_.entries()) add(c.m, c.lo, c.hi, 6, () => on(`${c.says}: sit down`, async () => { await sit(c.at, c.look, c.deep, c.down); if (!k && visitor.rest) { lens.start(); whisper("The wheel brings the aquarium closer. Drag to look from another side.", 6000); } }));
  add(sliceAt(), [-C.slice.R, -C.slice.R, -0.08], [C.slice.R, C.slice.R, 0.08], 6, () => on("A slice of a great tree", () => whisper(`A ring for each of ${CRAWLS.length} crawls, the first in 2008 at the heart. Each ring is as wide as that crawl is large.`, 9000)));
  const seeds = drawers(placed); for (let k = 0; k < SEEDS.cols * SEEDS.rows; k++) add(drawerAt(k), [-SEEDS.w / 2, -SEEDS.h / 2, -0.02], [SEEDS.w / 2, SEEDS.h / 2, 0.04], 5, () => { const l = seeds[k], says = l ? `Seeds: ${l.name}, ${l.count.toLocaleString("en")} ${l.count === 1 ? "page" : "pages"}` : "An empty drawer"; return on(says, () => whisper(l ? `${says}. A packet for every page in that language.` : says, 6000)); });
  add(outward(0, C.tank.x), [-0.62, C.tank.top, -0.27], [0.62, 1.32, 0.27], 6, () => on("The aquarium: feed the fish", () => { tank?.feed(); whisper(`An aquarium after Takashi Amano, with the garden behind it as borrowed scenery.${tank ? ` In it swim ${tank.stock.join(", ")}.` : ""}`, 9000); }));
  const over = crossing(visitor.x, visitor.z) != null; if (!over) for (const s of [-1, 1]) add(span(), [s * 0.52 - 0.04, 0.45, -1.02], [s * 0.52 + 0.04, 1.65, 1.02], 6, () => on("The bridge: walk to the middle", cross)); if (!over) add(span(), [-0.56, 0.5, -0.97], [0.56, 0.8, 0.97], 6, () => on("The bridge: walk to the middle", cross));
  // The plants that are modelled on real ones, in the beds and pots, on the columns and on the water.
  const told = (s: Species) => on(`${s.name} · ${s.latin}`, () => whisper(`${s.name}. ${s.tells}`, 11000)), herb = outside.greenery.herbs.touch([p.x, p.y, p.z], [d.x, d.y, d.z]); if (herb) add(hallAt(0, 0).setPosition(p.x + d.x * herb.far, p.y + d.y * herb.far, p.z + d.z * herb.far), [-0.02, -0.02, -0.02], [0.02, 0.02, 0.02], 6, () => told(herb.species));
  const down = d.y < -0.05 ? (FLOAT - p.y) / d.y : 99, leaf = down < NEAR + 1 ? afloat(...(({ x, z }) => [x, z] as const)(p.clone().addScaledVector(d, down).applyMatrix4(pond().invert()))) : null;
  if (leaf) add(hallAt(0, 0).setPosition(p.x + d.x * down, p.y + d.y * down, p.z + d.z * down), [-0.02, -0.02, -0.02], [0.02, 0.02, 0.02], 6, () => told(leaf));
  else add(pond(), [-3.8, 0, -1.3], [3.0, 0.56, 1.3], 6, () => on("The lily pool", () => whisper("Giant water lilies, and nine koi.", 5000)));
}
/** What a site's pages have to do with those of the others, in a sentence. */
function trade(site: string) {
  const to = sailed.filter((w) => w[0] === site), from = sailed.filter((w) => w[1] === site), list = (w: Ways, k: 0 | 1) => w.slice(0, 3).map((x) => `${x[k]} (${x[2]})`).join(", ");
  return [to.length ? `Its pages link most to ${list(to, 1)}` : "", from.length ? `${to.length ? "it" : "It"} is named most by ${list(from, 0)}` : ""].filter(Boolean).join("; ") || "None of its pages links to another site here, and none of theirs to it";
}
/** The villa: its scrolls, the emblems in the frieze, the islands of the mosaic, the sky machine, the burnt scroll and the couches. */
function villa(d: Vector3, add: Parameters<typeof hall>[1], on: Parameters<typeof hall>[2]) {
  const p = camera.position, m = outside.villa.touch(p, d), open = (b: { id: number }, says: string) => { const have = placed.find((v) => v.id === b.id); if (have) show(have); else whisper(says, 5000); };
  if (m) add(hallAt(0, 0).setPosition(p.x + d.x * m.far, p.y + d.y * m.far, p.z + d.z * m.far), [-0.03, -0.03, -0.03], [0.03, 0.03, 0.03], 14, () => {
    if (m.kind === "scroll") { const says = `${m.page.title || m.page.site} · ${m.page.site}, ${m.page.captured.slice(0, 4)}`; return on(says, () => open(m.page, says)); }
    if (m.kind === "emblem") { const says = m.page ? `${m.name}: ${m.page.title} · ${m.page.site}` : m.name; return on(says, () => (m.page ? open(m.page, says) : whisper(`${m.name}. No page in the Selected Collection has this name in its title.`, 5000))); }
    if (m.kind === "isle") return on(`${m.site}: ${m.pages.toLocaleString("en")} pages`, () => whisper(`${m.site}, ${m.pages.toLocaleString("en")} pages. ${trade(m.site)}.`, 11000));
    if (m.kind === "machine") return on("A machine of the sky: turn the handle", () => whisper(outside.villa.crankUp(), 16000));
    if (m.kind === "charred") return on("A burnt scroll", () => whisper("A scroll as Vesuvius left it. The text below it is from another scroll of the same house, which is still rolled up. X-rays and a computer made its ink visible, and in 2026 scholars read it to the end. In the last column: “Once research or learning has formed us, we shall no longer fall short of them in anything.” Nobody knows who wrote it, or who “they” are.", 20000));
    return on(m.page ? `Open on the table: ${m.page.title} · ${m.page.site}` : "An open scroll", () => { if (m.page) open(m.page, m.page.title); });
  });
  for (const c of COUCHES) add(c.m, c.lo, c.hi, 6, () => on(`${c.says}: sit down`, () => sit(c.at, c.look, c.deep, c.down)));
  add(hallAt(0, 0).setPosition(Math.sin((VILLA.dolphin[0] * Math.PI) / 180) * VILLA.dolphin[1], 0, -Math.cos((VILLA.dolphin[0] * Math.PI) / 180) * VILLA.dolphin[1]), [-0.35, 0, -0.35], [0.35, 1.0, 0.35], 6, () => on("A dolphin of bronze", () => whisper("A dolphin that spouts into the pool.", 4000)));
  for (const h of VILLA.herms) { const [x, z] = northward(...h.at); add(hallAt(0, 0).setPosition(x, 0, z), [-0.26, 0, -0.26], [0.26, 1.78, 0.26], 6, () => on(h.back ? `${h.name} and ${h.back}` : h.name, () => whisper(h.says, 12000))); }
}
/** The Selected Collection as scrolls, and how its sites are linked. */
let sailed: Ways = [];
async function rolled(books: Book[]) {
  const own = books.filter((b) => b.room === "S"); sailed = await fetch("/api/ways").then((r) => (r.ok ? r.json() : []) as Promise<Ways>).catch(() => []);
  outside.villa.settle(own, sailed, async (id) => { const v = await (await fetch(`/api/volume/${id}`)).json() as Volume; return v.blocks.filter((b) => b.runs && b.kind !== "heading").map((b) => b.runs!.map((r) => r.text).join("")).join(" ").replace(/\s+/g, " ").slice(0, 2600); });
  if (own.length > HELD + IN_BASKET) console.info(`The cabinets of the villa are full: ${own.length - HELD - IN_BASKET} pages have no scroll.`);
}
/** What a click would do here, apart from walking: a book, a cabinet, or the lectern and its lift. */
function meet(d: Vector3): { book: Placed | null; says: string; act: () => void; spine?: Spine } | null {
  if (down) return delve(d); if (visitor.flying) return null;
  if (far()) return roam(d);
  if (visitor.y < 1 && inHall(visitor.x, visitor.z)) return work(d);
  if (inLift(visitor.x, visitor.z) && d.x < 0.82 * Math.hypot(d.x, d.z)) return { book: null, says: "The buttons of the lift: up to the sun room, or down to the Closed Stacks", act: choose };
  const steps = pointed(feet(), camera.position.toArray(), d), book = pick(placed, camera.position, d, 3.2), person = librarian.touch(camera.position, d);
  if (person < Math.min(9, book?.distance ?? 9)) return { book: null, says: TITLES.librarian, act: () => hail("librarian") };
  if (bells.librarian.touch(camera.position, d) < 6) return { book: null, says: "Ring for Liberace", act: () => ring("librarian") };
  if (steps && steps.far < (book?.distance ?? 99)) return { book: null, says: steps.up ? "The stair: up to the gallery" : "The stair: down to the ground floor", act: () => void climb(steps.up) };
  if (book) return { book: book.book, says: `${book.book.title} · ${book.book.site}`, act: () => show(book.book) };
  const cab = cards.touch(camera.position, d);
  if (cab && cab.distance < 8 && visitor.y < 1) return { book: null, says: "The card catalogue", act: () => void visit(cab.cabinet) };
  if (visitor.y < 1 && visitor.z > 7 && hitBox(set(LIFT.x, 0, LIFT.z), [0, 0, -0.62], [2.03, 2.35, 0.62], camera.position, d) < 5) return { book: null, says: "The lift: to the sun room and the Closed Stacks", act: choose };
  const pane_ = visitor.y < 1 ? portals.under(camera.position, d) : null; if (pane_) { portals.lead(HOME, pane_.to); return { book: null, says: `Teleportal: to ${PORTALS[pane_.to].to}`, act: () => void drop(pane_.to) }; }
  if (held && visitor.y < 1 && lectern.touch(camera.position, d)) return { book: null, says: "The lectern: read the book you carry", act: () => void readHeld() };
  if (visitor.y < 1 && reader.laid !== null && !reader.busy && lectern.touch(camera.position, d) === "desk") return { book: null, says: "The book on the lectern: read it, or take it with you", act: () => lying() };
  if (visitor.y < 1 && lectern.touch(camera.position, d)) return { book: null, says: "The lectern: your bookmarks, notes and what you read lately", act: () => void approach().then(() => cards.show("read")) };
  return null;
}

// ---- A path for the camera, played live ----

const shaft = (x: number, z: number) => Math.abs(x - LIFT.x) < 0.95 && Math.abs(z - LIFT.z) < 0.95;
let recorder: Recorder, player: Player | null = null, /** Draws instead of the room's own clock. */ playing: ((now: number) => void) | null = null, filming_: () => Film;
/** Have a path from the folder `paths` flown in this very window, until they leave it. Then they stand again where they stood. */
async function play(file: string, name: string) {
  const shot = await ask<Shot>(`/api/paths/${encodeURIComponent(file)}`); charted(shot); if (recorder.on) throw new Error("You are recording a path. End that first, with R."); if (travelling) throw new Error("In a moment: you are on the way somewhere."); const aloft = visitor.flying, craft = outside.drone, hung = { ...craft.at };
  await travel(async () => {
    visitor.goal = null; leave(); visitor.vx = visitor.vz = 0; const { x, y, z, eye: high, yaw, pitch, bend } = visitor, was = { x, y, z, eye: high, yaw, pitch, bend }, deep = down, stood = { ...outside.drone.at }, { aboard } = outside.drone, time = U.uTime.value, car = lift?.at ?? 0, top = entrance.at === 1;
    await dark(true); const film = filming_(), words = $("message"); player ??= new Player(film, () => picture.size, () => void photograph()); document.exitPointerLock(); keys.clear(); playing = () => {}; words.textContent = "Setting the scene…"; document.body.classList.add("playing"); veiled = false; await new Promise((f) => setTimeout(f, 60));
    entrance.put(false);
    try { playing = (now) => { if (words.textContent && film.at > 0) words.textContent = ""; player!.frame(now); }; await player.play(shot, name); }
    finally {
      playing = () => {}; U.uFade.value = 0; film.end(); words.textContent = ""; document.body.classList.remove("playing"); U.uTime.value = time; entrance.put(top); Object.assign(outside.drone.at, stood); outside.drone.aboard = aboard; outside.drone.update(0, null);
      if (deep !== down) await swap(deep); else if (!down) await setHour(settings.hour); if (deep && lift) lift.set(level(0 - car * LEVEL)); if (down) hush(); visitor.air = null; visitor.flying = false; Object.assign(visitor, was); arrived = true; playing = null; void dark(false);
    }
  }, false);
  // Whoever sat in the drone sits in it again, where it hung in the air.
  if (aloft) { Object.assign(craft.at, hung); keys.clear(); craft.aboard = visitor.flying = true; visitor.air = craft.eye(); }
}

// ---- The teleportals ----

let portals!: Portals, arrived = false;
/** Come out of a teleportal. `turn`: what the direction one looks in grows by. */
function emerge(k: number, x: number, z: number, turn: number) {
  const y = floor(x, z, footing(k)) ?? footing(k), c = Math.cos(turn), s = Math.sin(turn), { vx, vz } = visitor; leave(); visitor.goal = null; visitor.eye += y - visitor.y; visitor.x = x; visitor.z = z; visitor.y = y; visitor.yaw += turn; visitor.vx = vx * c - vz * s; visitor.vz = vx * s + vz * c; arrived = true;
}
/** Put the teleportals up or away. Whoever stands where a ring comes up is moved to just before it. */
function pitch(on: boolean) {
  portals.stand(on); outside.plan.gravel(on); const deck = visitor.y > DECK - 1; if (down || visitor.flying || !barred(visitor.x, visitor.z, deck)) return;
  const k = PORTALS.findIndex((p) => !!p.deck === deck && Math.hypot(p.x - visitor.x, p.z - visitor.z) < 2.8), [x, z] = beforeIt(PORTALS[k]); leave(); visitor.goal = null; visitor.x = x; visitor.z = z; visitor.y = floor(x, z, footing(k)) ?? footing(k);
}
/** Whoever walks into a ring comes out of the one it leads to, which from then on leads back. */
function through() {
  if (down || visitor.flying || visitor.air || visitor.rail || visitor.rest) return; const e = entering(visitor.x, visitor.z, visitor.y > DECK - 1, visitor.vx, visitor.vz); if (!e) return;
  const to = portals.to[e.k], { x, z, turn } = carried(PORTALS[e.k], PORTALS[to], e.behind, visitor.x, visitor.z); emerge(to, x, z, turn); portals.lead(to, e.k);
}
/** Walk up to a ring and through it. */
async function passage(k: number) {
  const p = PORTALS[k], [x, z] = beforeIt(p), y = footing(k); await stroll([x, floor(x, z, y) ?? y, z], new Vector3(p.x, y + 1.5, p.z)); if (Math.hypot(visitor.x - x, visitor.z - z) < 0.7) visitor.goal = new Vector3(p.x - Math.cos(p.look) * 0.4, y, p.z - Math.sin(p.look) * 0.4);
}
/** By the window in the floor: no stroll, and the eyes are shut for a moment. */
async function drop(k: number) { done(); await dark(true); const [x, z] = beforeIt(PORTALS[k], 0.9); emerge(k, x, z, 0); visitor.vx = visitor.vz = 0; visitor.yaw = PORTALS[k].look + Math.PI / 2; visitor.pitch = 0; portals.lead(k, HOME); void dark(false); }
/** What one would see from somewhere else, as a picture for the teleportals. Whatever this changes is put back at once. */
function glimpse(at: Vector3, look: Vector3, fov: number, to: WebGLRenderTarget) {
  const was = { pose, abroad_, adapted, exposure: U.uExposure.value as number, indoors: U.uIndoors.value as number, aspect: camera.aspect, white: (U.uWhite.value as Vector3).clone() }; pose = [at, look, fov]; camera.aspect = 1; camera.fov = 0; aim(); adapt(1e3);
  const light = { bright: U.uExposure.value as number, white: (U.uWhite.value as Vector3).clone() }; outside.update(at.x, at.y, at.z); outside.reflect(camera); outside.stars.ready(at.x, at.z); gl.setRenderTarget(to); gl.clear(); gl.render(scene, camera);
  pose = was.pose; abroad_ = was.abroad_; adapted = was.adapted; U.uExposure.value = was.exposure; U.uIndoors.value = was.indoors; (U.uWhite.value as Vector3).copy(was.white); camera.aspect = was.aspect; camera.fov = 0; aim(); return light;
}

/** Go down, or say why that cannot be done yet. */
async function descend() { try { await dig(); } catch { return void go("grille", stacks, "about"); } await sink(); }

function controls() {
  let from: [number, number] | null = null, travelled = 0;
  const turn = (dx: number, dy: number) => look(dx * 0.0024 * steady(), -dy * 0.0024 * steady()), notches = new Notches();
  const at = (e: MouseEvent) => mouse.set((e.offsetX / canvas.clientWidth) * 2 - 1, 1 - (e.offsetY / canvas.clientHeight) * 2);
  canvas.addEventListener("pointerdown", (e) => { if (e.button) return; canvas.focus({ preventScroll: true }); from = [e.clientX, e.clientY]; travelled = 0; byKeys = false; at(e); if (document.pointerLockElement !== canvas) canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => {
    if (e.movementX || e.movementY) byKeys = false;      // browsers also send moves when only the page has changed
    if (document.pointerLockElement === canvas && !reader.seated) return turn(e.movementX, e.movementY);
    at(e);
    if (!from) return;
    const [dx, dy] = [e.clientX - from[0], e.clientY - from[1]];
    travelled += Math.abs(dx) + Math.abs(dy);
    if (travelled > 4) { if (reader.seated) { const k = lectern.seat(camera.aspect, seat.zoom).far * Math.tan(Math.PI / 9) * 2 / canvas.clientHeight; reader.pan(-dx * k, dy * k); } else turn(-dx, -dy); }        // the scene follows the hand
    from = [e.clientX, e.clientY];
  });
  canvas.addEventListener("pointerup", () => {
    const click = from && travelled <= 4;
    from = null;
    if (!click) return;
    if (!form.hidden) return toggle(false);          // the first click beside the settings only closes them; dragging leaves them open
    const d = ray();
    if (reader.seated) return reader.click(camera.position, d);
    if ((visitor.air && !visitor.flying) || travelling) return;
    if (settings.look === "capture" && document.pointerLockElement !== canvas) return void canvas.requestPointerLock(); if (visitor.flying) return;
    const met = meet(d);
    if (met) return met.act();
    if (chosen || spine) return dismiss();
    if (d.y >= -0.02) return;
    const from_ = down ? eye : camera.position, here_ = down ? null : chamber(visitor.x, visitor.z, visitor.y + 0.1), open_ = !down && (!here_ || here_ === "porch") && partOf(visitor.x, visitor.z, visitor.y) === "garden"; let t = (visitor.y - from_.y) / d.y; const p = from_.clone().addScaledVector(d, t);
    if (open_) { t = 0; for (; t < 45; t += 0.15) { p.copy(from_).addScaledVector(d, t); if (p.y < Math.max(land(p.x, p.z), stepped(p.x, p.z), Math.hypot(p.x - TEMPLE.x, p.z - TEMPLE.z) < TEMPLE.r ? templeFloor : -9)) break; } }
    if (open_ && t < 45 && Math.hypot(p.x - visitor.x, p.z - visitor.z) > 2.5) { const h = Math.max(land(p.x, p.z), stepped(p.x, p.z)), way = floor(p.x, p.z, h) === null ? null : trek(feet(), [p.x, h, p.z], 60000); if (way) { leave(); if (settings.still) { [visitor.x, visitor.y, visitor.z] = way[way.length - 1]; visitor.eye = visitor.y + EYE; } else void follow(new Way(way)); } return; }
    if (here_ && here_ !== "stair" && !open_) { const way = t < 24 && domed(p.x, p.z, visitor.y) != null ? trek(feet(), [p.x, visitor.y, p.z], 60000) : null; if (way) { leave(); if (settings.still) { [visitor.x, visitor.y, visitor.z] = way[way.length - 1]; visitor.eye = visitor.y + EYE; } else void follow(new Way(way)); } return; }
    if (!down && crossing(visitor.x, visitor.z) != null) { t = -from_.y / d.y; p.copy(from_).addScaledVector(d, t); if (t < 14 && floor(p.x, p.z, 0) !== null) { leave(); if (settings.still) { [visitor.x, visitor.y, visitor.z] = [p.x, 0, p.z]; visitor.eye = EYE; } else { const way = trek(feet(), [p.x, 0, p.z]); if (way) void follow(new Way(way)); } } return; }          // down from the bridge over the lily pool
    if (t > 14 || (onStair(feet()) && !(visitor.y > GALLERY - 0.01 && !down)) || floor(p.x, p.z, visitor.y) === null) return;
    leave();
    if (settings.still) { visitor.x = p.x; visitor.z = p.z; } else visitor.goal = p;
  });
  canvas.addEventListener("wheel", (e) => { if (lens.on && !reader.seated) { e.preventDefault(); at(e); return lens.zoom(Math.exp(Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1))) * 0.0016), ray()); } if (!reader.seated) { if (e.ctrlKey || e.metaKey) return; e.preventDefault(); at(e); const n = notches.turn(e.deltaY * (e.deltaMode ? 30 : 1), e.timeStamp); if (n) glass.turn(n); return; } e.preventDefault(); at(e); reader.wheel(e.deltaY * (e.deltaMode ? 30 : 1), mouse.x, mouse.y); }, { passive: false });
  canvas.addEventListener("pointerleave", () => mouse.set(9, 9));
  const dismiss = () => { show(null); below?.mark(null); if (proud && !guide.burning) done(); };
  addEventListener("keydown", (e) => {
    const target = e.target as HTMLElement;
    if (eyepiece.open) { if (e.code === "Escape") eyepiece.close(); return; }
    if (e.code === "Escape" && compare.open) return compare.hide();
    if (e.code === "Escape" && (cards.open || talk.open || panels.some((p) => p.open))) { hidePanels(); return canvas.focus({ preventScroll: true }); }
    if (e.code === "KeyL" && !target.closest("input,textarea,select") && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); document.exitPointerLock(); alone(talk); return talk.show(); }
    if (e.code === "KeyP" && !e.repeat && !target.closest("input,textarea,select") && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); return void photograph(); }
    if (e.code === "KeyR" && !e.repeat && !target.closest("input,textarea,select") && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); return recorder.turn(); }
    if (reader.seated && !target.closest("#cards,#talk,.panel,#compare")) { if (reader.key(e)) e.preventDefault(); return; }
    if (e.code === "Escape") { if (visitor.flying && outside.drone.at.landed && !chosen && !spine) return void disembark(); if (outing && !travelling) leave(); if (reader.busy) void reader.close(); else if (!$("slip").hidden) reader.slip(null); else if (!$("settings").hidden) toggle(false); else if (chosen || spine || listed) dismiss(); else { if (visitor.rail?.auto) leave(); homing = homing && leaping; done(); } return canvas.focus({ preventScroll: true }); }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // A button that was pressed last keeps the focus. It has no use for the keys one walks with, so they still do that; in a panel the arrows scroll it.
    const on = target.closest("form,nav,#card,#cards,#slip,#talk,.panel,#compare,#held,#onward");
    if (on && !((KEYS[e.code] || TURNS[e.code]) && target.closest("button,a") && (e.code.startsWith("Key") || !on.matches("form,#cards,#talk,.panel,#compare")))) return;
    if (e.key === "/" || e.code === "KeyC") { e.preventDefault(); document.exitPointerLock(); alone(cards); return cards.show("look"); }
    for (const [code, p] of [["KeyO", office], ["KeyB", workshop], ["KeyU", upkeep], ["KeyK", stacks]] as const) if (e.code === code) { e.preventDefault(); document.exitPointerLock(); alone(p); return p.show(); }
    if (e.code === "Enter" && !e.repeat) { byKeys = true; aim(); const met = meet(ray()); met?.act(); if (met?.book || (met?.spine && !$("read").hidden)) $("read").focus(); return; }
    if (visitor.flying && !e.repeat && (e.code === "KeyF" || e.code === "KeyV")) { e.preventDefault(); return e.code === "KeyF" ? headlights() : vanish(); }
    if (["+", "=", "-", "0"].includes(e.key) && !lens.on) { e.preventDefault(); return glass.turn(e.key === "0" ? -glass.step : e.key === "-" ? -1 : 1); }
    if (e.code === "KeyX" && !e.repeat) { visitor.crouched = !visitor.crouched && !visitor.rail && !visitor.riding && !visitor.flying; return; }
    if (e.code === "KeyH" && !e.repeat) { e.preventDefault(); if (visitor.flying) void disembark(); else if (homing || outing) skip(); else if (offers() === "Back to the start") void homeward(); return; }
    if (KEYS[e.code] && homing && !leaping && visitor.riding) homing = false;          // they stay in the lift when it has come up
    if (KEYS[e.code] && visitor.rail?.auto) leave();               // even a tap too short for a frame to see
    const move = KEYS[e.code] ?? TURNS[e.code];
    if (move) { byKeys = true; e.preventDefault(); }
    if (move || e.code.startsWith("Shift")) keys.add(e.code);
  });
  addEventListener("keyup", (e) => keys.delete(e.code));
  addEventListener("blur", () => keys.clear());
  $("reader").addEventListener("click", (e) => { if ((e.target as HTMLElement).ariaExpanded) hidePanels(); });          // its panels take the same place
  $("home").addEventListener("click", () => { if (visitor.flying) { void disembark(); canvas.focus({ preventScroll: true }); } else if (homing || travelling || outing) skip(); else void homeward(); });
  for (const [id, act] of [["lamps", headlights], ["craft", vanish]] as const) $(id).addEventListener("click", () => { act(); canvas.focus({ preventScroll: true }); });
  $("onto").addEventListener("click", () => { const o = onward(); if (o) { const was = sought; void venture(o.w).then(() => { if (o.w !== was) sought = was; }); } });
  $("ring").addEventListener("click", () => { if (rung) ring(rung); });
  $("back").addEventListener("click", () => { dismiss(); canvas.focus(); });
  $("read").addEventListener("click", () => { if (chosen) void reader.order({ id: chosen.id }); else if (spine) { const v = spine; void open_(v, v.known).catch((e) => tell((e as Error).message)); } });
  $("carry").addEventListener("click", () => void carry().catch((e) => tell((e as Error).message))); $("return").addEventListener("click", () => void sendBack()); $("r-take").addEventListener("click", () => void takeUp().catch((e) => tell((e as Error).message)));
  $("place").addEventListener("click", async () => {
    const b = chosen, press = $<HTMLButtonElement>("place"), t = listed; if (t) { press.disabled = true; try { await dig(); void take({ floor: t.floor, aisle: t.aisle, row: 0 }, `Here begins what volume ${t.n.toLocaleString("en")} of the General Catalogue lists.`); } catch (e) { tell((e as Error).message); } finally { press.disabled = false; } return; } if (!b) return; press.disabled = true;
    try { const w = await ask<Where & { place?: string; crawl?: string }>("/api/stacks/find", { volume: b.id }); if (chosen !== b) return;
      if (!w.place) return tell(`It comes from another crawl, ${w.crawl}. The stacks hold only the one the library uses now.`); if (press.dataset.of === String(b.id)) { void take(w); return; } press.dataset.of = String(b.id); $("card").querySelector("dl")!.append(make("dt", { textContent: "In the stacks" }), make("dd", { textContent: w.place })); press.textContent = `Go to ${w.place}`; }
    catch (e) { tell((e as Error).message); } finally { press.disabled = false; }
  });
  $("catalogue").addEventListener("click", () => { alone(cards); if (cards.open) { cards.hide(); canvas.focus({ preventScroll: true }); } else cards.show("look"); });
  $("enquire").addEventListener("click", () => { alone(talk); if (talk.open) { talk.hide(); canvas.focus({ preventScroll: true }); } else talk.show(); });
  for (const [id, p] of [["orders", office], ["cataloguing", workshop], ["keeping", upkeep], ["deep", stacks]] as const) $(id).addEventListener("click", () => { alone(p); if (p.open) p.hide(true); else p.show(); });
  const form = $<HTMLFormElement>("settings"), toggle = (open: boolean) => { form.hidden = !open; $("open").setAttribute("aria-expanded", String(open)); if (open) hidePanels(); };
  $("open").addEventListener("click", () => { toggle(Boolean(form.hidden)); if (form.hidden) canvas.focus({ preventScroll: true }); });
  $("flights").addEventListener("click", () => { toggle(false); alone(talk); talk.flights(); });
  document.addEventListener("pointerdown", (e) => { if (!form.hidden && e.target !== canvas && !(e.target as Element).closest("#settings,#open")) toggle(false); });
  for (const [k, v] of Object.entries(settings)) { const f = form.elements.namedItem(k); if (f instanceof RadioNodeList) f.value = String(v); else if (f instanceof HTMLInputElement) { if (f.type === "checkbox") f.checked = Boolean(v); else f.value = String(v); } }
  form.addEventListener("input", (e) => {
    const f = e.target as HTMLInputElement;
    if (!f.name) return;                     // the language model's are kept by the service
    (settings as Record<string, unknown>)[f.name] = f.type === "checkbox" ? f.checked : f.type === "range" ? Number(f.value) : f.value;
    motion.still = Boolean(settings.still); if (f.name === "still") { settings.bend = !settings.still; (form.elements.namedItem("bend") as HTMLInputElement).checked = settings.bend; } visitor.stoops = Boolean(settings.bend); keep();
    if (f.name === "portals") pitch(f.checked); if (f.name === "hour" || f.name === "portals") setHour(settings.hour).then(() => { if (down) hush(); entrance.settle(); }).catch(fail);
    if (f.name === "quality") { remember(); location.reload(); }
  });
  form.addEventListener("submit", (e) => e.preventDefault());
}
const keep = () => { localStorage.setItem("room", JSON.stringify({ ...settings, hour: undefined })); sessionStorage.setItem("hour", settings.hour); };
const remember = () => { if (!pose) sessionStorage.setItem("place", JSON.stringify([...(down ? here() : visitor.flying ? (outside.drone.at.landed && beside(null)) || BEGIN : inLift(visitor.x, visitor.z) && visitor.y > 1 ? BEGIN : feet()), visitor.yaw, visitor.pitch])); };
function fail(e: unknown) { console.error(e); $("message").textContent = e instanceof Error && e.message ? e.message : "The room could not be shown."; }

function resize() {
  const k = posing ? 1 : Math.min(devicePixelRatio, 2), w = Math.max(2, Math.round(canvas.clientWidth * k * grade.scale)), h = Math.max(2, Math.round(canvas.clientHeight * k * grade.scale));
  gl.setPixelRatio(1); gl.setSize(w, h, false); picture.resize(w, h); outside.resize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
/** The aquarium, once it has been set up, and when its fish last moved. */
let tank: Tank | null = null, swum = 0, filling: Promise<void> | null = null, now_: Hour = HOURS[0];
const fill_ = () => (filling ??= (async () => { const t = await Tank.fill(gl, picture.colour, outside.pond.around, settings.quality === "high" ? 1 : settings.quality === "medium" ? 0.7 : 0.4); t.hour(now_.name, now_.exposure * now_.outside[4]); tank = t; })());
/** How much more light the film's camera takes in than a visitor's eyes, in the stacks. */
let dusk = 1;
function draw(to: WebGLRenderTarget | null = null) { if (down) { U.uExposure.value = 1.4 * dusk; U.uWhite.value.setScalar(1); } else if (pose && !cut.on) adapt(1e3); if (!down) { catchUp(cut.on || !!pose); if (!cut.on && !owed) portals.ready(camera.position, whither(camera.position.x, camera.position.z, camera.position.y - EYE) === "room", settled); outside.update(camera.position.x, camera.position.y, camera.position.z); outside.reflect(camera); outside.stars.ready(camera.position.x, camera.position.z); tank?.prepare(camera, camera.layers.isEnabled(stage.WITHIN) && camera.position.x > -8, Math.max(0, U.uTime.value - swum), picture.colour.height); swum = U.uTime.value; } gl.setRenderTarget(picture.colour); gl.clear(); if (!down) tank?.first(); gl.render(down ? below!.scene : scene, camera); if (!down) tank?.last(); if (hand.here && !reader.seated && !cut.on) gl.render(hand.scene, hand.camera); picture.develop(gl, camera, to); }

async function open() {
  try { gl = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false, depth: false }); }
  catch { throw new Error("This browser cannot draw the room. The plain catalogue has the same books."); }
  gl.toneMapping = NoToneMapping; gl.autoClear = false; gl.info.autoReset = false;
  const ahead_ = ahead(), shapes = fetchShapes(), reply = await fetch("/api/shelves"), stock = await reply.json() as Stock, shelving = shelve(volumes(stock));
  placed = shelving.books; stocked.left = shelving.left; stockNote(stock, shelving.left);
  $("stock").textContent = `${placed.length.toLocaleString("en")} books on these shelves, every one a page from the crawl. The Selected Collection is on the ground floor; the Cabinet of the Ordinary Web is in the gallery.` + (shelving.left ? ` ${shelving.left} more did not fit.` : "");
  const threads = await ahead_, spines = threads.spines(placed); await Promise.all([threads.glass.ready, spines.ready, shapes]); stage.prepare(gl, grade.taps);
  const parts = rotunda(), use: Record<string, Texture[]> = { oak: [tex.oak], leather: [tex.leather], stone: [tex.stone], floor: [tex.stone], brass: [tex.stone], iron: [tex.stone], paint: [tex.stone], glass: [], glow: [], shade: [] };
  const depthOnly = (vertexShader: string) => new ShaderMaterial({ glslVersion: GLSL3, side: DoubleSide, vertexShader, fragmentShader: "precision highp float; out vec4 o; void main(){ o = vec4(1.); }" });
  const plainDepth = depthOnly(ROOM_VERTEX), bookDepth = depthOnly(BOOK_VERTEX);
  for (const [kind, part] of Object.entries(parts)) {
    const g = part.geometry();
    if (kind !== "shell") { const m = surface(kind, use[kind]), mesh = put(g, m); if (kind === "glass") { Object.assign(m, { transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }); mesh.renderOrder = 3; } }
    if (!["glass", "glow", "shade", "floor"].includes(kind)) put(g, plainDepth, casters);
  }
  outside = new Outside(gl, grade.taps, plainDepth, casters, Number(hash.get("reach")) || 1); outside.pond.pages = settle(volumes(stock)); void rolled(volumes(stock)); void outside.villa.decorate(() => { if (owed) dull = true; else outside.polish(); });
  portals = new Portals(gl, (kind, own) => outside.skin(kind, "garden", own), glimpse, 2048, outside.stones); portals.stand(Boolean(settings.portals)); outside.plan.gravel(Boolean(settings.portals));
  const g = instances(placed);
  titles = new Titles(gl, placed, g.getAttribute("iSlot") as InstancedBufferAttribute, 8, 256, null);
  stocked.spines = put(g, surface("book", [tex.leather, tex.cloth], { uFar: { value: titles.far }, uNear: { value: titles.near } }, BOOK_VERTEX));
  stocked.shade = put(g, bookDepth, casters);
  shelves = new Shelves(placed, g);
  stocked.plates = signs(shelving);
  dust();
  motion.still = Boolean(settings.still); visitor.stoops = Boolean(settings.bend);
  hand = new Hand(); lectern = new Lectern(); guide = new Guide(); librarian = new Librarian(shelves, lectern);
  gates = [0, 1, 2, 3].map((k) => new Doors((k * Math.PI) / 2, (kind) => outside.skin(kind))); doors = gates[1]; slings = new Slings(); turrets = new TurretDoors((kind, place) => outside.skin(kind, place), (g, box, faces) => outside.swings(g, box, faces), (box) => outside.recast(box)); goods = new GoodsDoor(); cart = new Cart(gl); trays = new Trays(); bells = { librarian: new Bell(BELLS.librarian(), false), registrar: new Bell(BELLS.registrar(), true), cataloguer: new Bell(BELLS.cataloguer(), true) }; carrier = new Carrier(); gauge = new Gauge(); registrar = new Registrar(cart, goods); entrance = new Entrance(); hatchway = new LiftDoor(); front = new FrontDoors((kind, place) => outside.skin(kind, place), (g, box, faces) => outside.swings(g, box, faces), (box) => outside.recast(box)); pane = new ShaftWindow(); cataloguer = new Cataloguer(); meeting = new Meeting(registrar, cataloguer);
  reader = new Reader(lectern, { approach, settings, keep, said, changed, shelved: (id) => shelves.find(id), lay: () => { offered = null; return librarian.lay(); }, unwanted: () => librarian.stop(), compare: (a, b) => void compare.show(a, b),
    asked(o) {
      if (!o.mine && isHeld(o)) { void readHeld(); return false; }
      if (librarian.has(o.id)) { if (librarian.returning) void bring(shelves.find(o.id!)!); else if (offered?.b.id === o.id) { const { got } = offered!; offered = null; void reader.order({ id: o.id, hand: true, got }); } else tell(talk.voice.away("tray")); return false; }
      if (librarian.busy && librarian.doing !== "guiding") { offered = null; librarian.stop(); }
      return true;
    },
    async given() { const b = held?.got.v ? binding(held.got.v, held.b) : null; held = null; holding(); await hand.give(); if (b) lectern.receive(b); }, take: draw_ });
  cards = new Cards({ order: (o) => void reader.order(o), guide: (b) => void lead(b), take: (b) => void whisk(b), shelved: (id) => shelves.find(id), changed, here });
  talk = new Talk({ shelved: (id) => shelves.find(id), order: (o) => void reader.order(o), bring, take: (b) => void whisk(b), guide(b) { const from = here(); void lead(b, talk.voice.guide(b)).then(() => librarian.guide(b, from)); },
    away: (id) => isHeld({ id }) ? "hand" : librarian.has(id) && !librarian.returning ? "tray" : reader.volume?.id === id || reader.laid === id ? "lectern" : shelves.find(id)?.gone && !librarian.has(id) ? "lift" : null,
    stop() { offered = null; librarian.stop(); done(); if (reader.busy && !reader.seated) void reader.close(); }, back() { const any = reader.volume !== null || reader.laid !== null; if (any) void reader.close(); else if (librarian.busy) librarian.stop(); return any || librarian.busy; },
    open: () => reader.volume?.id ?? reader.laid, acquire(site) { alone(office); office.about(site); if (!reader.seated) void attend("counter"); }, catalogue: () => { if (reader.seated) { alone(workshop); workshop.show("find"); } else void go("table", workshop, "find"); }, moved: () => { stale = performance.now(); }, thinking: (on) => { librarian.searching = on; }, wonder: () => void librarian.wonder(), play, record() { hidePanels(); if (!recorder.on) recorder.turn(); }, changed, hour: () => settings.hour });
  recorder = new Recorder((file) => void play(file, file).catch((e) => tell((e as Error).message)), (text) => whisper(text, 7000), () => canvas.focus({ preventScroll: true }));
  librarian.pardon = registrar.pardon = cataloguer.pardon = () => tell(talk.voice.pardon());
  modelSettings(talk);
  wire = new Wire(); compare = new Compare(changed);
  const hall: Hall = { wire, lines: () => lines(talk.tongue), changed, shelved: (id) => shelves.find(id), order: (o) => void reader.order(o), guide: (b) => void lead(b), take: (b) => void whisk(b), stale: () => { stale = performance.now(); }, signed: () => { void registrar.stamp(); void carrier.send(); },
    async shelve() { const { shelved } = await ask<{ shelved: number }>("/api/cart", {}); stale = 1; await wire.now(); return shelved; }, visit: (place) => void (place === "grille" && down ? toFloor(level(visitor.y)) : attend(place)), at: (place) => { const [x, , z] = STATIONS[place][0]; return place === "grille" && down ? aboard() : !down && Math.hypot(visitor.x - x, visitor.z - z) < 1.2 && (place === "grille" || inHall(visitor.x, visitor.z)); }, compare: (a, b) => void compare.show(a, b), show(which, view) { const p = { office, workshop, upkeep, stacks }[which]; alone(p); p.show(view); } };
  office = new Office(hall); workshop = new Workshop(hall); upkeep = new Upkeep(hall); stacks = new Stacks(hall, { ready: dig, take, walk: venture, floor: toFloor, up: rise, where: whereabouts, read: (w) => open_(w, null) }); panels = [office, workshop, upkeep, stacks];
  wire.watched = () => panels.some((p) => p.open); wire.on(worked);
  outside.stars.off = () => { if (chamber(visitor.x, visitor.z, visitor.y + 0.1) === "hall") whisper(GOES, 12000); };
  guide.arrived = () => { const b = guide.target; said(""); if (b) show(b); };
  shadow = new WebGLRenderTarget(3072, 3072, { depthTexture: Object.assign(new DepthTexture(3072, 3072, FloatType), { compareFunction: LessEqualCompare, minFilter: LinearFilter, magFilter: LinearFilter }) });
  [reflections, reflections2, reflections3] = [0, 1, 2].map(() => new WebGLCubeRenderTarget(256, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter }));
  picture = new Picture(U, grade.steps); picture.samples = grade.samples;
  resize();
  new ResizeObserver(resize).observe(canvas);
  camera.layers.enableAll(); gl.setRenderTarget(picture.colour); await gl.compileAsync(scene, camera); gl.setRenderTarget(null);                 // the book and the lamps too, so that nothing stops the room when they first appear
  U.uStained.value = glazing(await threads.glass.made); (stocked.spines.material as ShaderMaterial).uniforms.uFar.value = titles.fill(await spines.made);
  if (!posing) for (const t of [titles.far, U.uStained.value as DataArrayTexture]) { t.addLayerUpdate(0); gl.initTexture(t); }
  const place = JSON.parse(sessionStorage.getItem("place") ?? "null") as number[] | null;
  await setHour(settings.hour, !posing && (!place || whither(place[0], place[2], place[1]) === "room"));       // whoever begins somewhere else needs it all at once
  controls();
  if (place && floor(place[0], place[2], place[1]) !== null) [visitor.x, visitor.y, visitor.z, visitor.yaw, visitor.pitch] = place;
  visitor.eye = visitor.y + EYE;
  U.uFade.value = posing ? 1 : 0;
  if (posing) { stand(hash.get("view")!); document.body.querySelectorAll("nav,#caption").forEach((e) => ((e as HTMLElement).hidden = true)); }
  let last = performance.now(), looked = 0, stopped = posing;
  addEventListener("pagehide", remember);
  canvas.addEventListener("webglcontextlost", () => { stopped = true; $("message").textContent = "The graphics card dropped the room. Reload the page to come back in."; });

  const AWAY = new Vector3(99, -99, 99);
  /** Whatever moves by itself goes on for a moment. */
  const world = (dt: number) => {
    spare.time = !cut.on && !hash.has("reach"); lamps(dt); stage.advanceTweens(dt); lectern.update(dt); if (visitor.riding && down) visitor.air!.set(visitor.x, lift.y + EYE, visitor.z);
    const who = down ? { x: 99, y: -99, z: 99, eye: AWAY, seated: false, talking: talk.open } : { x: camera.position.x, y: visitor.air ? visitor.air.y - EYE : visitor.y, z: camera.position.z, eye: camera.position, way: facing, seated: reader.seated, talking: talk.open };
    librarian.update(dt, who); registrar.update(dt, who, office.open); cataloguer.update(dt, who, workshop.open); meeting.update(dt); for (const b of Object.values(bells)) b.update(dt); for (const g of gates) g.update(dt, who, librarian.body); turrets.update(dt, who); portals.update(dt, motion.still); glimmer(dt, motion.still); front.update(dt, who); outside.stars.update(dt, who); hatchway.update(dt, who); goods.update(dt, U.uTime.value); slings.update(dt); gauge.update(dt); entrance.update(dt, who); outside.engine.update(dt, entrance.sunk, outside.near_.works); seat.aside += ((talk.open && !reader.flat.open ? 1.2 : seat.wantAside) * seat.amount - seat.aside) * (motion.still ? 1 : 1 - Math.exp(-dt * 6));
  };
  const loop = (now: number) => {
    if (playing) { last = now; playing(now); if (!stopped) requestAnimationFrame(loop); return; }
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));       // the browser's time of the first picture lies before `last`, and the doors would open backwards
    last = now;
    if (!settings.still) U.uTime.value += dt;
    if (!digging && !posing && visitor.z > 7.4 && visitor.y < 1 && !far()) void dig().catch(() => {});          // on the way to the lift, so that it need not be waited for
    world(dt);
    visitor.hold = byKeys || Math.abs(mouse.x) > 1 || document.pointerLockElement === canvas ? [0, 0] : [mouse.x * camera.aspect, mouse.y];
    if (!reader.seated) { advance(dt, Number(settings.speed)); through(); if (!down && !visitor.flying) outside.maze.follow(visitor.x, visitor.z); } if (!down) soar(dt); lens.update(dt); glass.update(dt);
    guide.update(dt, down ? AWAY : { x: camera.position.x, y: visitor.air ? visitor.air.y - EYE : visitor.eye - EYE, z: camera.position.z }); aim();
    if (down) { attended(); below!.update(eye, facing, Math.min(20, Math.max(2.5, dt * 400))); }      // the slower the card, the longer this has nothing else to do
    else { adapt(arrived ? 1e3 : dt); arrived = false; lettered(); }
    if (!down && cart.here && inHall(camera.position.x, camera.position.z) && !far()) cart.letter(camera.position, facing, 1, Math.max(1, visitor.zoom));
    if (stale && !sorting && now - stale > 1500 && quiet()) void reshelve();
    if (!posing && now - looked > 90) {
      looked = now; offer();
      const aimed = byKeys || Math.abs(mouse.x) <= 1 || document.pointerLockElement === canvas, page = reader.seated && aimed ? reader.under(camera.position, ray()) : null, met = !reader.seated && !visitor.air && aimed ? meet(ray()) : null;
      over = met?.book ?? null; canvas.classList.toggle("over", !!met || !!page); canvas.classList.toggle("link", !!page?.link);
      const text = met && !$("ring").hidden && met.says === $("ring").textContent ? "" : page?.link ? page.link.url ? `Request ${page.link.url}` : `To page ${page.link.page}` : met && !chosen && !spine ? met.says : "";
      if ($("caption").textContent !== text) $("caption").textContent = text;
    }
    recorder.add(dt, () => { const at = down ? eye : camera.position, way = camera.getWorldDirection(new Vector3()); return { at: at.toArray(), way: way.toArray(), fov: camera.fov, hour: settings.hour, portals: Boolean(settings.portals), flying: visitor.flying, ...(down && { car: [lift.y, lift.open] as [number, number] }) }; });
    advertise(); linger(now); hand.update(dt, down ? eye.x : camera.position.x, down ? eye.z : camera.position.z, visitor.yaw, visitor.pitch, !visitor.air, camera.aspect, down ? "dusk" : settings.hour);
    draw();
    if (!stopped) requestAnimationFrame(loop);
  };
  $("message").textContent = ""; if (!posing) setTimeout(() => void fill_().catch((e) => console.info("The aquarium stays empty.", e)), 1500); if (!posing) void shelveTomes().catch((e) => console.info("The bookcases of the lobby stay empty.", e));
  if (!posing) { requestAnimationFrame(loop); wire.start(); }
  else { aim(); while (titles.update(camera.position, facing, 40)); draw(); draw(); }
  /** The film, once one is wanted: see film.ts. */
  let film: Film | null = null, ordered: Book[] = [], /** What Liberace has been sent for. */ fetched: Placed | null = null; const filming = () => (film ??= new Film({ gl, camera, outside, veil(e) { picture.veil = e; }, portals(on) { const there = on ?? Boolean(settings.portals); portals.stand(there); outside.plan.gravel(there); }, views() { const was = cut.on; cut.on = false; try { portals.all(settled); } finally { cut.on = was; } }, letter() { if (!down) lettered(); }, ground: () => ({ villa: true, lamps: VILLA.lamps.map(([t, r]) => { const [x, z] = northward(t, r); return [x, VILLA.stand + 0.1, z]; }) }), aquinas: registrar.body, size: () => picture.size, world, aim, adapt, draw, hour: setHour, flying(on) { visitor.flying = on; }, out(on) { registrar.away = on; },
    async furnish() { ordered = volumes(await (await fetch("/api/shelves")).json() as Stock, "cart"); await Promise.all([fill_(), shelveTomes()]); }, stand(at) { visitor.air = null; visitor.x = at.x; visitor.z = at.z; visitor.y = at.y - EYE; entrance.bear(shaft(at.x, at.z) && Math.abs(visitor.y) > 0.03 && visitor.y > -4.4 && visitor.y < DECK - 0.03 ? visitor.y : null); }, lantern(more) { cataloguer.body.spoken = more; }, tidy() { librarian.stop(); if (lectern.state === "closed" && !reader.volume && reader.laid === null && fetched) { lectern.clear(); fetched.gone = false; shelves.shift(fetched, 0); } fetched = null; }, hail(e) { if (!shaft(e[0], e[2])) return false; entrance.put(e[1] > DECK); return true; }, act(what, how) { if (what === "lift") dispatch(how); else if (what === "fetch") { const b = shelves.find(how); if (!b) throw new Error(`No volume here has the number ${how}.`); fetched = b; void librarian.bring(b, binding({ ...b, url: "", languages: b.language }, b)); } else if (what === "lay") void librarian.lay(); else if (what === "stamp") void registrar.stamp(); else if (what === "tend") void cataloguer.tend(how); else if (what === "look") cataloguer.look(how); else if (what === "cart") { cart.here = false; cart.set(); void registrar.bring(() => cart.load(ordered)); } else throw new Error(`Nobody can do this: ${what}`); },
    async under(on) { if (!on) { if (down) await swap(false); return null; } await dig(); await starry; if (!down) await swap(true); below!.rushing = false; below!.keen = true; return { car: (y, open, end) => lift.hold(y, open, end), clear(far, light) { depth_.uClear.value = far; dusk = light; }, draw: (floor, aisle, row, out) => below!.mark({ floor: floor - 1, aisle: aisle - 1, row: row - 1 }, out), foresee: (floor) => below!.foresee(floor), spread(bays) { below!.spread = Math.min(bays, below!.enough); }, async ready(fast) { below!.hasty = fast; for (let k = 0; k < 40000; k++) { const more = below!.update(eye, facing, 1e9); if (!more && !below!.busy) return; await new Promise((f) => setTimeout(f, 3)); } throw new Error("The volumes of the stacks did not come."); }, tend: (ms) => void below!.update(eye, facing, ms), release() { Object.assign(below!, { hasty: false, keen: false, rushing: false, spread: 9 }); depth_.uClear.value = 105; dusk = 1; lift.set(0); } }; } })); filming_ = filming;
  // For looking at the work and timing it: see scripts/look.py.
  Object.assign(window, { room: {
    get film() { return filming(); }, get stars() { return outside.stars; }, get portals() { return portals; }, eyepiece,
    /** Draw once with the visitor as they are, without waiting for the clock. */
    now() { aim(); adapt(1e3); while (lettered(40)); draw(); }, glass,
    view(name: string) { if (!stand(name)) throw new Error(name); aim(); while (titles.update(camera.position, facing, 40)); draw(); },
    /** Doors at once open or shut, for a picture. */
    doors(open: boolean) { for (const g of gates) { g.held = open; g.update(9, { x: 0, z: 0, y: 0 }); } aim(); draw(); }, gates, hoist, choose, sit, feet, far, ashore, ground: land,
    /** Put the visitor somewhere, for a trial. */
    /** Stand before a teleportal, or behind it if `far` is negative, and face it. */ before(k: number, far = 1.6, side = 0) { const q = PORTALS[k], c = Math.cos(q.look), s = Math.sin(q.look), x = q.x + c * far + s * side, z = q.z + s * far - c * side; this.place([x, floor(x, z, footing(k)) ?? footing(k), z], Math.atan2(-c * Math.sign(far), s * Math.sign(far)), -0.05); },
    place(p: Point, yaw: number, pitch = 0) { leave(); visitor.rest = null; visitor.sunk.set(0, 0, 0); visitor.goal = null; visitor.vx = visitor.vz = 0; [visitor.x, visitor.y, visitor.z] = p; visitor.eye = p[1] + EYE; visitor.yaw = yaw; visitor.pitch = pitch; done(); },
    /** The drone, and pictures of it for `dsee.py`: from outside, or from its seat with it put somewhere. */
    drone: { get craft() { return outside.drone; }, embark, disembark, soar, whither, shot(v: string) {
      const c = outside.drone, n = (s: string) => s.split(":").map(Number); void c.ground; pose = null; visitor.flying = false; c.aboard = false;
      const [where, how] = v.split("@"), at = how === undefined ? null : n(how); if (at) Object.assign(c.at, { x: at[0], y: at[1], z: at[2], yaw: at[3], landed: at[1] < 0 || !!at[6], run: at[6] ? 0 : 1, pitch: at[6] ? 0 : at[7] ?? FLIGHT.trim, roll: 0, vx: 0, vz: 0 }); c.update(0, null);
      if (where === "fly") { c.aboard = visitor.flying = true; visitor.yaw = at![3] + (at![5] ?? 0); visitor.pitch = at![4] ?? -0.1; for (let k = 0; k < 40; k++) c.update(0.05, null); visitor.air = c.eye(); visitor.x = visitor.air.x; visitor.z = visitor.air.z; visitor.y = visitor.air.y - EYE; }
      else { const e = n(where); pose = [new Vector3(e[0], e[1], e[2]), new Vector3(e[3], e[4], e[5]), e[6] ?? 62]; if (at && !at[6]) c.aboard = true, c.update(0, null); }
      aim(); adapt(1e3); draw(); draw(); } },
    pose(v: number[]) { pose = [new Vector3(v[0], v[1], v[2]), new Vector3(v[3], v[4], v[5]), v[6] ?? 62]; aim(); while (titles.update(camera.position, facing, 40)); draw(); },
    /** Look at a named place in the stacks, once the volumes there have been read. */
    async deep(name: string | number[]) {
      const v = typeof name === "string" ? DEPTHS[name] : name; await dig(); if (!down) await swap(true); below!.rushing = false;
      if (name === "deep-end") v[4] = (v[7] = START + below!.length(150, 4) * BAY + 0.8) - 14;
      const [f, w] = v, [x, z] = abroad(w, v[2], v[4]); lift.set(f); const [a, b] = abroad(w, v[5], v[7]); pose = [new Vector3(x, v[3] - f * LEVEL, z), new Vector3(a, v[6] - f * LEVEL, b), v[8] ?? 62]; aim();
      for (let k = 0; k < 300; k++) { const more = below!.update(eye, facing, 30); if (!more && !below!.busy && k > 3) break; await new Promise((r) => setTimeout(r, 40)); }
      draw(); draw(); return below!.stats;
    },
    redraw: () => { draw(); }, painted: { DOME, on }, take, venture, toFloor, rise, sink, homeward, skip, climb, carry, sendBack, dispatch, hatchway, get ledger() { return new Vector3(0, 0.03, 0).applyMatrix4(ledgerAt()).toArray(); }, get engine() { return outside.engine; }, readHeld, show, exhibit, hand, get held() { return held && { title: held.got.v!.title, id: held.b?.id ?? null, from: held.from }; }, get homing() { return homing; }, get offers() { return offers(); }, get skippable() { return !!lift?.skippable; }, get down() { return down; }, get lift() { return lift; }, entrance, get travelling() { return travelling; }, whereabouts, stacks, depths: Object.keys(DEPTHS), get below() { return below; }, facingIt, standing,
    /** The butterfly of a page in the cabinet, and how many there are. */ get villa() { return outside.villa; }, insect: lies, get collected() { return collected(); },
    /** How far the eyes have grown used to the colour of the light. */ get white() { return U.uWhite.value.toArray(); },
    /** Once the aquarium has been set up. */ get tank() { return fill_().then(() => tank!.stock); },
    /** Once the volumes of the lobby stand on their shelves. */ get tomes() { return shelveTomes().then(() => tomes); }, get listed() { return listed; },
    hour: setHour, views: Object.keys(VIEWS), get outside() { return outside; }, get front() { return front; }, get turrets() { return turrets; }, way: lightWay, get books() { return placed.length; }, get left() { return stocked.left; }, get sorting() { return sorting || stale > 0; }, office, workshop, upkeep, wire, compare, visit: attend, doorway: doors, info: () => ({ ...gl.info.render, ...gl.info.memory, size: picture.size }),
    /** Milliseconds a frame takes, waiting for the graphics card each time. */
    time(frames = 40) { const c = gl.getContext() as WebGL2RenderingContext, b = new Uint8Array(4), one = () => { gl.info.reset(); U.uTime.value += 0.016; draw(); gl.setRenderTarget(null); c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, b); };
      one(); const t: number[] = []; for (let k = 0; k < frames; k++) { const s = performance.now(); one(); t.push(performance.now() - s); } t.sort((a, z) => a - z); return { median: t[frames >> 1], worst: t[Math.floor(frames * 0.95)], best: t[0] }; },
    /** Where a book's middle is: in the room, and on the page. */
    where(id: number) { const b = placed.find((x) => x.id === id)!, v = b.centre.clone().project(camera); return { at: b.centre.toArray(), page: [(v.x + 1) / 2 * canvas.clientWidth, (1 - v.y) / 2 * canvas.clientHeight] }; },
    /** The place on the screen of a place on an open page. */
    spot(page: number, u: number, v: number) { const p = lectern.point(page, u, v).project(camera); return [(p.x + 1) / 2 * canvas.clientWidth, (1 - p.y) / 2 * canvas.clientHeight]; },
    /** And of a place in the room. */
    on(x: number, y: number, z: number) { const p = new Vector3(x, y, z).project(camera); return [(p.x + 1) / 2 * canvas.clientWidth, (1 - p.y) / 2 * canvas.clientHeight]; },
    /** Whether nothing is left of what was put off when the page opened. */ get whole() { return !owed; },
    get frames() { return gl.info.render.frame; },
    visitor, settings, lectern, librarian, registrar, cataloguer, meeting, bells, cart, goods, trays, carrier, slings, gauge, stage, bring: (id: number) => bring(shelves.find(id)!), seat, reader, cards, talk, ring, hail, guide, lead: (id: number) => lead(shelves.find(id)!), whisk: (id: number) => whisk(shelves.find(id)!), approach } });
}
open().catch(fail);
