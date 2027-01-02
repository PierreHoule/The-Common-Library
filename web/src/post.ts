// From the drawn scene to the picture: contact shadows, light in the dust, a little bloom, and a photographic curve.

import { Camera, DepthTexture, FloatType, GLSL3, HalfFloatType, LinearFilter, Matrix4, Mesh, NearestFilter, NoBlending, OrthographicCamera, PlaneGeometry, ShaderMaterial, Vector2, WebGLRenderTarget, type IUniform, type Texture, type WebGLRenderer } from "three";
import { WING } from "./plan.ts";
import { NOISE, QUAD } from "./shaders.ts";

const HEAD = `precision highp float; precision highp sampler2D; in vec2 uvs; `;
const HALF_PASS = (steps: number) => /* glsl */ `${HEAD}
layout(location=0) out vec4 oShade; layout(location=1) out vec4 oHaze;
uniform sampler2D uDepth; uniform highp sampler2DShadow uShadow; uniform mat4 uInverse, uSunMatrix, uProjection; uniform vec3 uEye, uSun, uSunColour, uGlow; uniform vec2 uSize; uniform float uTime, uHaze, uIndoors, uNear, uFar;
${NOISE}
vec3 world(vec2 uv){ vec4 p = uInverse*vec4(uv*2.-1., textureLod(uDepth,uv,0.).r*2.-1., 1.); return p.xyz/p.w; }
float linear(float d){ return uNear*uFar/(uFar-d*(uFar-uNear)); }
uniform float uShuffle; float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))+uShuffle); }
float puff(vec3 p){ return noise(p.xz*.9+p.y*.6+uTime*.02, vec2(4096.))*.6+noise(p.zy*2.1-uTime*.03, vec2(4096.))*.4; }
void main(){
  vec2 px = 1./uSize; float d0 = textureLod(uDepth,uvs,0.).r, z = linear(d0); vec3 p = world(uvs), ray = p-uEye; float len = length(ray); ray /= len;
  vec3 a = world(uvs+vec2(px.x,0.))-p, b = p-world(uvs-vec2(px.x,0.)), c = world(uvs+vec2(0.,px.y))-p, d = p-world(uvs-vec2(0.,px.y));
  vec3 n = normalize(cross(dot(a,a)<dot(b,b)?a:b, dot(c,c)<dot(d,d)?c:d)); float j = ign(gl_FragCoord.xy), spin = j*6.2831853;
  float hidden = 0.; const int N = 10; const float R = .38; float reach = min(R*uProjection[1][1]*.5/z, .16);
  // Far off, and in the sky, there is nothing to be hidden by: what the noise would leave there is only a pattern.
  if(z < 80.) for(int i=0;i<N;i++){ float k = (float(i)+j)/float(N), g = spin+float(i)*2.39996; vec2 o = vec2(cos(g),sin(g))*k*reach; o.x *= uSize.y/uSize.x; vec3 q = world(uvs+o)-p; float l = length(q);
    hidden += max(dot(n,q)/max(l,1e-4)-.08,0.)*(1.-smoothstep(R*.5,R*1.6,l)); }
  oShade = vec4(clamp(1.-hidden*smoothstep(80.,45.,z)*2.1/float(N),0.,1.), z, 0., 1.);
  vec3 haze = vec3(0.); float far = min(len, 22.), st = far/${steps}.;
  if(uSunColour.r > .5) for(int i=0;i<${steps};i++){ vec3 q = uEye+ray*st*(float(i)+j); vec4 s = uSunMatrix*vec4(q,1.); haze += (1.-smoothstep(7.9,8.4,length(q.xz)))*step(q.y,17.)*textureLod(uShadow, vec3(s.xy, s.z-.0004), 0.)*(.45+1.1*puff(q)); }
  float mu = dot(ray,uSun), phase = .22+.6*pow(max(.5+.5*mu,0.),4.)+.55*pow(max(mu,0.),24.);
  oHaze = vec4(uSunColour*haze*st*uHaze*phase + uGlow*far*uHaze*uIndoors, z); }`;
const BLUR = /* glsl */ `${HEAD}
layout(location=0) out vec4 oShade; layout(location=1) out vec4 oHaze; uniform sampler2D uA, uB; uniform vec2 uSize;
void main(){ vec4 c = texture(uA,uvs), a = vec4(0.), h = vec4(0.); float w = 0.;
  for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ vec2 o = uvs+vec2(x,y)/uSize; vec4 s = textureLod(uA,o,0.); float k = exp(-abs(s.y-c.y)*14./(.4+c.y))*(1.-.12*float(x*x+y*y)*.5); k = max(k,1e-4); a += s*k; h += textureLod(uB,o,0.)*k; w += k; }
  oShade = vec4(a.x/w, c.y, 0., 1.); oHaze = h/w; }`;
/** One dot that is darker than black, or no number at all, would become a blot here. So nothing of the kind gets in. */
const DOWN = /* glsl */ `${HEAD} out vec4 o; uniform sampler2D uA; uniform vec2 uSize; uniform float uFirst;
vec3 t(vec2 d){ vec3 c = textureLod(uA,uvs+d/uSize,0.).rgb; if(uFirst < .5) return c; c = min(max(c,vec3(0.)),vec3(64.)); return c/(1.+max(c.r,max(c.g,c.b))*.25); }
void main(){ o = vec4(t(vec2(0.))*.25 + (t(vec2(-1.,-1.))+t(vec2(1.,-1.))+t(vec2(-1.,1.))+t(vec2(1.,1.)))*.125 + (t(vec2(-2.,0.))+t(vec2(2.,0.))+t(vec2(0.,2.))+t(vec2(0.,-2.)))*.0625, 1.); }`;
const UP = /* glsl */ `${HEAD} out vec4 o; uniform sampler2D uA, uB; uniform vec2 uSize;
void main(){ vec3 s = vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s += textureLod(uA,uvs+vec2(x,y)/uSize,0.).rgb*float((2-abs(x))*(2-abs(y))); o = vec4(texture(uB,uvs).rgb + s/16., 1.); }`;
const FINAL = /* glsl */ `${HEAD} out vec4 o; uniform sampler2D uColour, uDepth, uA, uB, uBloom; uniform vec2 uSize, uFull; uniform vec3 uWhite; uniform float uExposure, uNear, uFar, uTime, uFade, uVeiled; ${NOISE}
vec3 film(vec3 x){ // Hable-like shoulder per channel after a slight desaturation of the brightest tones
  float l = dot(x,vec3(.2126,.7152,.0722)); x = mix(x, vec3(l), smoothstep(1.2,9.,l)*.55); x = max(vec3(0.),x); return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){
  float z = uNear*uFar/(uFar-texture(uDepth,uvs).r*(uFar-uNear)); vec2 px = 1./uSize, base = (floor(uvs*uSize-.5)+.5)*px, f = fract(uvs*uSize-.5); vec2 sh = vec2(0.); vec3 hz = vec3(0.);
  for(int k=0;k<4;k++){ vec2 c = vec2(k&1,k>>1), q = base+c*px; vec4 s = textureLod(uA,q,0.); float w = (c.x>.5?f.x:1.-f.x)*(c.y>.5?f.y:1.-f.y)*exp(-abs(s.y-z)*10./(.3+z))+1e-5; sh += vec2(s.x,1.)*w; hz += textureLod(uB,q,0.).rgb*w; }
  // Where smoke hides the room, it hides its corners and its sunbeams as well.
  float clear_ = mix(1., texture(uColour,uvs).a, uVeiled), ao = mix(1., sh.x/sh.y, clear_); vec3 c = texture(uColour,uvs).rgb; float bright = smoothstep(1.,4.,max(c.r,max(c.g,c.b))); c *= mix(mix(vec3(ao),vec3(1.),pow(vec3(ao),vec3(1.6))*vec3(.2,.1,.05)), vec3(1.), bright);
  c += hz/sh.y*clear_; c = mix(c, texture(uBloom,uvs).rgb*.2, .055)+texture(uBloom,uvs).rgb*.006;
  vec2 v = (uvs-.5)*vec2(1.,.82); c *= 1.-.55*dot(v,v)*1.3; c = film(c*uWhite*uExposure*.62);
  c = pow(c, vec3(1./2.2)); c = mix(c, c*c*(3.-2.*c), .16); c += (hash(gl_FragCoord.xy+fract(uTime)*61.)-.5)*(1.6/255.); o = vec4(c*uFade, 1.); }`;

export class Picture {
  colour!: WebGLRenderTarget; private half!: WebGLRenderTarget; private soft!: WebGLRenderTarget; private chain: WebGLRenderTarget[] = []; private ups: WebGLRenderTarget[] = [];
  private quad = new Mesh(new PlaneGeometry(2, 2)); private flat = new OrthographicCamera(); private inverse = new Matrix4();
  private passes: Record<string, ShaderMaterial>; samples = 4; scale = 1; size = new Vector2();
  /** Something in the air that is drawn over the room before the picture is developed, for the film: see eruption.ts. */ veil: { over(colour: Texture, depth: Texture, camera: Camera, w: number, h: number): WebGLRenderTarget | null } | null = null;

  constructor(shared: Record<string, IUniform>, steps: number) {
    this.quad.frustumCulled = false;
    const pass = (fragmentShader: string, own: string[]) => new ShaderMaterial({ glslVersion: GLSL3, vertexShader: QUAD, fragmentShader, depthTest: false, depthWrite: false, blending: NoBlending,
      uniforms: { ...shared, ...Object.fromEntries(own.map((k) => [k, { value: null }])), uSize: { value: new Vector2() }, uFull: { value: new Vector2() }, uFirst: { value: 0 }, uVeiled: { value: 0 }, uNear: { value: 0.05 }, uFar: { value: 60 }, uInverse: { value: this.inverse }, uProjection: { value: new Matrix4() } } });
    this.passes = { half: pass(HALF_PASS(steps), ["uDepth"]), blur: pass(BLUR, ["uA", "uB"]), down: pass(DOWN, ["uA"]), up: pass(UP, ["uA", "uB"]), final: pass(FINAL, ["uColour", "uDepth", "uA", "uB", "uBloom"]) };
  }
  resize(w: number, h: number) {
    for (const t of [this.colour, this.half, this.soft, ...this.chain, ...this.ups]) t?.dispose();
    this.size.set(w, h);
    const target = (x: number, y: number, more = {}) => new WebGLRenderTarget(Math.max(1, x | 0), Math.max(1, y | 0), { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, ...more });
    const depthTexture = new DepthTexture(w, h, FloatType);
    depthTexture.minFilter = depthTexture.magFilter = NearestFilter;
    this.colour = target(w, h, { samples: this.samples, depthBuffer: true, depthTexture });
    this.half = target(w / 2, h / 2, { count: 2 }); this.soft = target(w / 2, h / 2, { count: 2 });
    this.chain = [1, 2, 3, 4, 5].map((k) => target(w >> k, h >> k)); this.ups = [1, 2, 3, 4].map((k) => target(w >> k, h >> k));
  }
  private run(gl: WebGLRenderer, name: string, to: WebGLRenderTarget | null, set: Record<string, unknown>) {
    const m = this.passes[name];
    for (const k in set) { const u = m.uniforms[k]; if (u.value?.copy && (set[k] as { isVector2?: boolean }).isVector2) u.value.copy(set[k]); else u.value = set[k]; }
    this.quad.material = m; gl.setRenderTarget(to); gl.render(this.quad, this.flat);
  }
  /** `to`: what the finished picture goes into, if not on the screen. */
  develop(gl: WebGLRenderer, camera: Camera & { near: number; far: number }, to: WebGLRenderTarget | null = null) {
    this.inverse.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    const half = new Vector2(this.half.width, this.half.height), lens = { uNear: camera.near, uFar: camera.far }, depth = this.colour.depthTexture, over = this.veil?.over(this.colour.texture, depth!, camera, this.size.x, this.size.y) ?? null, seen = over ?? this.colour;
    this.passes.half.uniforms.uProjection.value.copy(camera.projectionMatrix);
    this.run(gl, "half", this.half, { uDepth: depth, uSize: half, ...lens });
    this.run(gl, "blur", this.soft, { uA: this.half.textures[0], uB: this.half.textures[1], uSize: half });
    this.chain.forEach((t, k) => { const from = k ? this.chain[k - 1] : seen; this.run(gl, "down", t, { uA: from.texture, uSize: new Vector2(from.width, from.height), uFirst: k ? 0 : 1 }); });
    for (let k = 3; k >= 0; k--) { const from = k === 3 ? this.chain[4] : this.ups[k + 1]; this.run(gl, "up", this.ups[k], { uA: from.texture, uB: this.chain[k].texture, uSize: new Vector2(from.width, from.height) }); }
    this.run(gl, "final", to, { uColour: seen.texture, uVeiled: over ? 1 : 0, uDepth: depth, uA: this.soft.textures[0], uB: this.soft.textures[1], uBloom: this.ups[0].texture, uSize: half, uFull: this.size, ...lens });
  }
}
