// The register that lies open in the Sorting Hall: two pages in Catalina's hand, and the edges of the leaves under them.

import { dice } from "./build.ts";

type Pen = CanvasRenderingContext2D;
const HAND = "'Segoe Script','Snell Roundhand','Apple Chancery',cursive", INK = ["#2b2623", "#332b27", "#25242c"];
/** What came in, and where it belongs: the subjects of the sorting table. */
const ROWS = ["Bees, and how to keep them|Home", "A walk along the canal|Literature", "Recipes of my grandmother|Home", "Timetable of the night train|Business", "On mending old clocks|Home", "Letters from a lighthouse|Literature", "The birds of our street|Science", "How to tune a piano|Education", "On doubt, a first essay|Philosophy", "Snow in April, a diary|Literature", "Knots for small boats|Education", "Sorting, by hand and machine|Software", "Questions about tomatoes|Home", "Sleep, and how to find it|Health", "Lessons in Esperanto|Education", "Repair of a radio, 1962|Science", "Poems, mostly about rain|Literature", "The moons of Jupiter|Science", "Where to find mushrooms|Science", "Notes on a string quartet|Education", "Lost cat, since found|Home", "Maps of a cave|Science", "Songs for the harvest|Literature", "Bread without an oven|Home", "A cure for hiccups|Health", "A garden on a roof|Home", "Names of the winds|Science", "What is a heap?|Philosophy", "Stamps, and who drew them|Business", "My first telescope|Science", "The baker's dozen|Business", "Rules of a card game|Home"];
const REMARK = ["", "", "", "bound", "2 copies", "", "to Aquinas", "", "mended", "", ""];

/** Two pages, side by side. The right one is not full yet: she is still at it. */
export function register(k: Pen, W: number, H: number) {
  const r = dice(23), half = W / 2, n = 21, top = H * 0.135, step = (H * 0.955 - top) / n; let at = 0, no = 4681;
  k.fillStyle = "#efe5cb"; k.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) { k.fillStyle = r() < 0.5 ? "rgba(255,250,232,.10)" : "rgba(120,88,44,.05)"; k.fillRect(r() * W, r() * H, 1 + r() * 7, 1 + r() * 2); }
  for (const side of [0, 1]) {
    // The outer margin is a little wider than the one at the fold.
    const x0 = side ? half + W * 0.034 : W * 0.026, w = half - W * 0.06, col = [0, 0.13, 0.60, 0.81, 1].map((c) => x0 + c * w);
    k.lineWidth = 0.8; k.strokeStyle = "rgba(92,116,142,.42)"; for (let i = 0; i <= n; i++) { k.beginPath(); k.moveTo(x0, top + i * step); k.lineTo(x0 + w, top + i * step); k.stroke(); }
    k.strokeStyle = "rgba(158,62,50,.50)"; for (const [i, x] of col.entries()) { k.lineWidth = i === 1 ? 1.4 : 0.8; k.beginPath(); k.moveTo(x, H * 0.075); k.lineTo(x, top + n * step); k.stroke(); }
    k.fillStyle = "#5b3a2a"; k.textBaseline = "alphabetic"; k.textAlign = "center"; k.font = `600 ${H * 0.021}px Georgia,serif`; k.letterSpacing = "1px"; ["No.", "Title", "Subject", "Notes"].forEach((t, i) => k.fillText(t, (col[i] + col[i + 1]) / 2, top - H * 0.018)); k.font = `600 ${H * 0.027}px Georgia,serif`; k.letterSpacing = "3px"; k.fillText(side ? "RECEIVED" : "BOOKS", x0 + w / 2, H * 0.056); k.letterSpacing = "0px"; k.textAlign = "left";
    /** A few words by hand: never quite on the line, and never twice as dark. */
    const write = (t: string, x: number, y: number, room: number, size = 0.60) => { let s = step * size * (0.96 + r() * 0.08); k.font = `${s}px ${HAND}`; const m = k.measureText(t).width; if (m > room) k.font = `${(s *= room / m)}px ${HAND}`; k.save(); k.translate(x + r() * 3, y - step * (0.2 + r() * 0.07)); k.rotate((r() - 0.6) * 0.012); k.fillStyle = INK[Math.floor(r() * 3)]; k.globalAlpha = 0.74 + r() * 0.22; k.fillText(t, 0, 0); k.restore(); };
    const full = side ? 12 : n; let last = "";
    for (let i = 0; i < full; i++) {
      const y = top + (i + 1) * step, [title, s] = ROWS[at++ % ROWS.length].split("|"), done = !side || i < full - 1; write(String(no++), col[0] + 3, y, col[1] - col[0] - 7);
      write(done ? title : "The Queen's Gam", col[1] + 5, y, (col[2] - col[1] - 12)); if (done) { write(s === last ? "  „" : s, col[2] + 4, y, col[3] - col[2] - 10); write(REMARK[Math.floor(r() * REMARK.length)], col[3] + 4, y, col[4] - col[3] - 9, 0.52); } last = s;
    }
  }
  // The paper turns down into the fold, and has gone a little brown at the edges.
  const g = k.createLinearGradient(0, 0, W, 0); for (const [p, c] of [[0, "rgba(120,80,36,.20)"], [0.025, "rgba(120,80,36,.04)"], [0.44, "rgba(80,52,26,0)"], [0.485, "rgba(80,52,26,.16)"], [0.5, "rgba(48,28,12,.62)"], [0.515, "rgba(80,52,26,.16)"], [0.56, "rgba(80,52,26,0)"], [0.975, "rgba(120,80,36,.04)"], [1, "rgba(120,80,36,.20)"]] as [number, string][]) g.addColorStop(p, c); k.fillStyle = g; k.fillRect(0, 0, W, H);
}
/** The edges of the leaves, one above the other. */
export function leaves(k: Pen, W: number, H: number) { const r = dice(5); k.fillStyle = "#dccfac"; k.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 2) { k.fillStyle = `rgba(96,70,36,${0.12 + r() * 0.3})`; k.fillRect(0, y, W, 0.9); for (let i = 0; i < 6; i++) { k.fillStyle = "rgba(70,48,24,.16)"; k.fillRect(r() * W, y, 20 + r() * 90, 1); } } }
