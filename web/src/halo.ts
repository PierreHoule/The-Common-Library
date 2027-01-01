// The soft light round the lamps in the garden at night: one small square for each, which always looks at the eye.

import { AdditiveBlending, BufferAttribute, BufferGeometry, GLSL3, ShaderMaterial } from "three";
import { colourOf, SHINES, shines, TINTS } from "./light.ts";
import { OUTSIDE, put, scene, U } from "./stage.ts";

/** Put them in the scene. They are drawn after everything solid, and a little nearer than their lamps, so that the bars of a lantern do not cut into them. */
export function halos() {
  const all = SHINES.slice(...shines("garden")), at: number[] = [], corner: number[] = [], tint: number[] = [], index: number[] = [];
  all.forEach((l, k) => { const c = l.hue ? TINTS[l.hue] : colourOf("garden"); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { at.push(l.x, l.y, l.z); corner.push(x, y); tint.push(c[0], c[1], c[2], Math.sqrt(l.power)); } const o = k * 4; index.push(o, o + 1, o + 2, o, o + 2, o + 3); });
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("corner", new BufferAttribute(new Float32Array(corner), 2)); g.setAttribute("tint", new BufferAttribute(new Float32Array(tint), 4)); g.setIndex(index);
  const mesh = put(g, new ShaderMaterial({ name: "halo", glslVersion: GLSL3, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: U,
    vertexShader: "in vec2 corner; in vec4 tint; out vec2 vC; out vec3 vT; void main(){ vC = corner; vT = tint.rgb*tint.a; vec4 p = viewMatrix*vec4(position,1.); p.xyz *= 1.-min(.22/max(length(p.xyz),.5),.4); p.xy += corner*.62*sqrt(tint.a); gl_Position = projectionMatrix*p; }",
    fragmentShader: "precision highp float; in vec2 vC; in vec3 vT; uniform float uDark; out vec4 o; void main(){ float r = length(vC); if(r > 1. || uDark <= 0.) discard; float e = 1.-r; o = vec4(vT*uDark*(.16*e*e+.5*pow(e,7.)), 1.); }" }), scene, OUTSIDE);
  mesh.renderOrder = 3; mesh.frustumCulled = false; return mesh;
}
