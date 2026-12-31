// The one book a visitor may carry. It is drawn after either building, held low at the left of the view, by a light of its own.

import { Matrix4, PerspectiveCamera, Scene, Vector3 } from "three";
import { HAND_VERTEX, roomFragment } from "./shaders.ts";
import { mix, motion, smooth, surface, tween, U } from "./stage.ts";
import { Tome, type Binding } from "./tome.ts";

/** How bright it looks at each hour. In the stacks it is always evening. */
const LEVEL: Record<string, number> = { morning: 0.62, dusk: 0.52, night: 0.42, overcast: 0.6 };

export class Hand {
  readonly scene = new Scene(); readonly camera = new PerspectiveCamera(40, 1, 0.05, 5);
  private level = { value: 1 }; private tome: Tome; private up = 0; private step = 0; private turn = 0; private lag = [0, 0]; private was: [number, number, number, number] | null = null;
  constructor() {
    this.tome = new Tome(this.scene, (kind, textures, more = {}) => surface(kind, textures, { ...more, uEye: { value: new Vector3() }, uLevel: this.level }, HAND_VERTEX, roomFragment(kind, 1, true)));
  }
  get here() { return this.tome.binding !== null && this.up > 0; }
  async take(b: Binding) { this.tome.dress(b); this.tome.show(true); this.was = null; const from = this.up, mine = ++this.turn; await tween(0.6, (k) => { if (this.turn === mine) this.up = Math.max(0.001, mix(from, 1, smooth(k))); }); }
  /** It goes out of sight: up onto the lectern, or down. */
  async give() { const from = this.up, mine = ++this.turn; await tween(0.45, (k) => { if (this.turn === mine) this.up = from * (1 - smooth(k)); }); if (this.turn !== mine) return; this.up = 0; this.tome.show(false); this.tome.binding = null; }
  /** Follow somebody who is at a place and looks somewhere. It sways a little with their steps. */
  update(dt: number, x: number, z: number, yaw: number, pitch: number, walking: boolean, aspect: number, hour: string) {
    if (!this.here) return;
    this.level.value = (LEVEL[hour] ?? 1) / U.uExposure.value;
    if (this.camera.aspect !== aspect) { this.camera.aspect = aspect; this.camera.updateProjectionMatrix(); }
    const w = this.was; this.was = [x, z, yaw, pitch];
    if (w && !motion.still) {
      const gone = Math.hypot(x - w[0], z - w[1]); if (walking && gone < 0.5) this.step += gone;
      const ease = 1 - Math.exp(-dt * 9), pull = (v: number) => Math.max(-0.03, Math.min(0.03, v * 0.35));
      this.lag[0] += (pull(w[2] - yaw) - this.lag[0]) * ease; this.lag[1] += (pull(w[3] - pitch) - this.lag[1]) * ease;
    } else this.lag = [0, 0];
    const b = this.tome.binding!, far = 0.85, high = far * Math.tan((20 * Math.PI) / 180), wide = high * aspect, s = this.step * 4.2, low = (1 - this.up) * 0.42;
    const px = -wide + 0.035 + b.width / 2 + this.lag[0] + Math.sin(s / 2) * 0.004, py = -high + 0.13 + this.lag[1] + Math.abs(Math.sin(s / 2)) * 0.005 - low;
    this.tome.at(new Matrix4().makeTranslation(px, py, -far).multiply(new Matrix4().makeRotationY(0.34)).multiply(new Matrix4().makeRotationX(-0.2)).multiply(new Matrix4().makeRotationZ(0.07 + Math.sin(s / 2) * 0.006)).multiply(new Matrix4().makeTranslation(-b.width / 2, 0, -b.thick / 2)));
  }
}
