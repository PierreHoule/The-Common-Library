// The visitor's lens: steps of the scroll wheel, from a wide view to a near one. Pure arithmetic, tested without a browser.

/** The angle of view from top to bottom that eyes have here without it, in degrees. */
export const PLAIN_VIEW = 62;
/** How far in three steps bring one, and how far out three steps do. */
const IN = 3, OUT = 1.5, STEPS = 3;
/** On a screen that is not very wide, two more steps out: a very wide one shows as much to the sides as it is. */
export const outmost = (aspect: number) => (aspect < 2 ? -5 : -STEPS), inmost = STEPS;
export const held = (step: number, aspect: number) => Math.max(outmost(aspect), Math.min(inmost, step));
/** How many times larger things look at a step. */
export const zoomAt = (step: number) => (step < 0 ? OUT : IN) ** (step / STEPS);
/** The angle of view, in degrees, when things look so many times larger. */
export const viewAt = (zoom: number) => (Math.atan(Math.tan((PLAIN_VIEW * Math.PI) / 360) / zoom) * 360) / Math.PI;
export const written = (step: number) => (step ? `${zoomAt(step).toFixed(1)}×` : "1×");

/** Makes steps of what a wheel or a touchpad reports: one for each notch, and one for each short way on a pad. */
export class Notches {
  private sum = 0; private last = -1e9;
  /** `delta`: in pixels, positive towards whoever turns it. Gives the steps in, or out if negative. */
  turn(delta: number, now: number) {
    if (now - this.last > 250 || delta * this.sum < 0) this.sum = 0; this.last = now; this.sum += delta;
    if (Math.abs(this.sum) < 60) return 0; const n = -Math.sign(this.sum) * Math.max(1, Math.round(Math.abs(this.sum) / 120)); this.sum = 0; return n;
  }
}
