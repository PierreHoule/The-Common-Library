// A copy of a part of "Borrowed scenery", an earlier project: an aquarium after Takashi Amano. It has been adapted to stand in
// this library. One unit is 10 cm; the tank measures 12 by 5 by 5.
/* What belongs to the tank besides the scape and its fish: glass, water, pearls of oxygen, food, bubbles and falling leaves.
   The forest that stood round it is gone: here the library's own garden is the borrowed scenery. */
import * as THREE from "three";
import { A } from "./core.js";
export default async function () {
const { V3, R, rr, mix, smooth, clamp, geo, instances, quat, mat, lin, vary, TANK, U } = A;
const S = A.scape, sim = A.sim, W = A.world = { group: new THREE.Group(), clear: [] }, add = (m, o = 0) => { m.renderOrder = o; m.frustumCulled = false; W.group.add(m); return m; };
const SURF = TANK.surf;
/* The room as it is mirrored: a picture taken over the lily pool, used as if ceiling and walls stood round it at their distance. */
W.roomU = { uRoom: { value: null }, uRoomAt: { value: V3(0, 0, 0) } };
const roomG = `uniform samplerCube uRoom; uniform vec3 uRoomAt;
vec3 room(vec3 p,vec3 r){ vec3 q=vec3(27.1-p.z*.1,.8+p.y*.1,p.x*.1), d=normalize(vec3(-r.z,r.y,r.x)); float t=d.y>.02?min((5.3-q.y)/d.y,8.):d.y<-.02?min(-q.y/d.y,8.):8.; if(d.x>.05) t=min(t,max(28.6-q.x,0.)/d.x+.2); return textureLod(uRoom,q+d*t-uRoomAt,1.).rgb/max(uGain,.01); }`;
const wmat = o => mat({ ...o, fdecl: roomG + (o.fdecl || ''), uniforms: { ...W.roomU, ...(o.uniforms || {}) } });

/* ---------- what the water does to all that is seen through it ---------- */
{
  const lo = U.uBMin.value, hi = U.uBMax.value, g = new THREE.BoxGeometry(hi.x - lo.x, hi.y - lo.y - .02, hi.z - lo.z); g.translate(0, (hi.y + lo.y) / 2 - .01, 0);
  const o = { side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation };
  W.tint = add(new THREE.Mesh(g, wmat({ ...o, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, f: 'col=water(vec3(1.),vP)-water(vec3(0.),vP); col/=uGain;' })), -3);
  W.veil = add(new THREE.Mesh(g, wmat({ ...o, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, f: 'col=water(vec3(0.),vP);' })), -2);
  /* shafts of light, in front of everything in the water */
  W.shafts = add(new THREE.Mesh(g.clone(), wmat({ ...o, side: THREE.FrontSide, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, f: `vec3 rd=-E, iv=1./(rd+1e-5), b=(uBMax-vP)*iv, a=(uBMin-vP)*iv, hi_=max(a,b); float t1=min(min(hi_.x,hi_.y),hi_.z)*.6, s=0., j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), dt=max(t1,0.)/8.;
      for(int i=0;i<8;i++){ vec3 q=vP+rd*(float(i)+j)*dt; float d=uSurf-q.y; vec3 c=(uShM*vec4(q,1.)).xyz*.5+.5; c.z-=.002; float k=textureLod(uCau,(q.xz+uL.xz/uL.y*d)*.21*.55,1.6).r; s+=texture(uShS,c)*max(k-.52,0.)*exp(-d*.24)*dt; } col=uSun*vec3(.72,.98,.92)*s*.011;` })), 5);
}

/* ---------- glass ---------- */
{
  const X = TANK.x, Z = TANK.z, H = TANK.h, t = .1, bars = [], box = (sx, sy, sz, x, y, z) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(x, y, z); bars.push(g); };
  for (const s of [1, -1]) { box(2 * X, .035, t, 0, H, s * (Z - t / 2)); box(t, .035, 2 * Z, s * (X - t / 2), H, 0); box(2 * X, .03, t, 0, .015, s * (Z - t / 2)); for (const k of [1, -1]) box(.035, H, .035, s * (X - .017), H / 2, k * (Z - .017)); }
  const em = wmat({ transparent: true, f: `float h=vP.y/5.; float v=.6+.4*texture2D(uNoi,vec2(vP.x*.09+vP.z*.13,vP.y*.07)).r; col=vec3(.50,.86,.80)*(uSky*1.15+uSun*.20)*v; alpha=vP.y>4.9?.80:.42;` });
  bars.forEach(g => W.clear.push(add(new THREE.Mesh(g, em), 9)));
  const pane = wmat({ transparent: true, depthWrite: false, f: `if(dot(N,E)<0.) discard; float f=.035+.96*pow(1.-max(dot(N,E),0.),5.); float r=texture2D(uNoi,vec2(vP.x*.03-vP.y*.022+cameraPosition.x*.006,.31+vP.z*.03)).r; col=room(vP,reflect(-E,N)); alpha=clamp(f*(.8+.3*r),0.,1.);` });
  const f = new THREE.PlaneGeometry(2 * X, H); f.translate(0, H / 2, Z); const a = new THREE.PlaneGeometry(2 * Z, H).rotateY(Math.PI / 2); a.translate(X, H / 2, 0); const b = new THREE.PlaneGeometry(2 * Z, H).rotateY(-Math.PI / 2); b.translate(-X, H / 2, 0);
  for (const g of [f, a, b]) W.clear.push(add(new THREE.Mesh(g, pane), 8));
  /* the bright meniscus where water meets glass */
  const men = []; const line = (x0, z0, x1, z1) => { const i = men.length / 3; men.push(x0, SURF - .022, z0, x1, SURF - .022, z1, x0, SURF + .02, z0, x1, SURF + .02, z1); return [i, i + 1, i + 2, i + 1, i + 3, i + 2]; }, e = .055;
  const id = [...line(-X + e, Z - e, X - e, Z - e), ...line(-X + e, -Z + e, X - e, -Z + e), ...line(-X + e, -Z + e, -X + e, Z - e), ...line(X - e, -Z + e, X - e, Z - e)];
  W.clear.push(add(new THREE.Mesh(geo(men, null, id), wmat({ transparent: true, f: 'float y=(vP.y-uSurf)/.022; col=mix(uSky*.8,uSky*1.5+uSun*.45,smoothstep(-.2,.6,y)); alpha=.30+.5*smoothstep(-.1,.8,y);' })), 7));
}

/* ---------- the water surface, from below a mirror, from above a skin of light ---------- */
W.mirU = { value: null }; W.mirM = { value: new THREE.Matrix4() }; W.mirOn = { value: 0 };
{
  const g = new THREE.PlaneGeometry(2 * TANK.x - .14, 2 * TANK.z - .14).rotateX(-Math.PI / 2); g.translate(0, SURF, 0);
  W.surface = add(new THREE.Mesh(g, wmat({
    transparent: true, uniforms: { uMir: W.mirU, uMirM: W.mirM, uMirOn: W.mirOn }, fdecl: 'uniform sampler2D uMir; uniform mat4 uMirM; uniform float uMirOn;',
    f: `vec2 s=surfSlope(vP.xz); vec3 n=normalize(vec3(-s.x,1.,-s.y));
      if(cameraPosition.y<uSurf){
        vec4 q=uMirM*vec4(vP.x+s.x*2.6,vP.y,vP.z+s.y*2.6,1.); vec3 m=room(vP,reflect(-E,vec3(s.x,-1.,s.y))); m=m*exp(-uAbs*5.)+uScat*.16; if(uMirOn>.5){ vec4 k=texture2D(uMir,q.xy/q.w); m=mix(m,k.rgb/max(uGain,.01),k.a); }
        float c=abs(dot(E,n)), win=smoothstep(.60,.80,c);
        col=mix(m*.94,uMistFar*.9+uSky,win*.8)+uSun*.05*smoothstep(.02,.05,length(s)); col=water(col,vP); alpha=1.;
      } else {
        float f=.02+.98*pow(1.-max(dot(E,n),0.),5.); vec3 r=reflect(-E,n); r.y=abs(r.y); float g=pow(max(dot(r,uL),0.),220.);
        col=room(vP,r)+g*uSun*9.; alpha=clamp(f+g*.8+length(s)*.12,0.,.95);
      }`
  })), 6.5);
}

/* ---------- particles ---------- */
/* oxygen pearling off the leaves while the sun is up */
{
  const n = 210, o = [], s = []; for (let i = 0; i < n; i++) { const b = S.bushes[(R() * S.bushes.length) | 0], moss = R() < .5, L = S.limbs[(R() * S.limbs.length) | 0], q = L.P[(R() * L.P.length) | 0]; let p = moss && q.y < SURF - .5 ? [q.x, q.y + .05, q.z] : [b.x + rr(-.7, .7) * b.r, b.y - rr(0, .7), b.z + rr(-.5, .5) * b.r]; if (R() < .3) { const x = rr(-5, 5), z = rr(-1, 2.2); p = [x, S.ground(x, z) + .1, z]; } o.push(...p); s.push(R(), rr(.5, 1.5), R()); }
  const g = geo(o, o, null, { aS: [s, 3] });
  W.pearl = add(new THREE.Points(g, wmat({ transparent: true, depthWrite: false, decl: 'varying float vA;', vdecl: 'attribute vec3 aS; uniform float uPx;', uniforms: { uPx: W.px = { value: 900 } },
    v: `float per=3.+7.*aS.z, c=fract(uTime/per+aS.x), rise=max(0.,c-.35)/.65; float top=uSurf-.03-P.y; float y=min(rise*per*.62*.75,top); P+=vec3(sin(uTime*3.+aS.x*40.)*.025*min(1.,y*3.),y,cos(uTime*2.6+aS.x*70.)*.025*min(1.,y*3.)); vA=(1.-uNight)*smoothstep(0.,.25,c)*step(y,top-.01); gl_PointSize=1.;`,
    f: `vec2 q=gl_PointCoord*2.-1.; float r=length(q); if(r>1.||vA<.02) discard; float rim=smoothstep(.55,.95,r)*smoothstep(1.,.92,r); float sp=smoothstep(.35,.1,length(q-vec2(-.3,-.35))); col=(uSky+uSun*.5)*(rim*.8+sp*1.6); alpha=(rim*.6+sp*.9+.06)*vA; col=water(col,vP);` })), 6);
  W.pearl.material.vertexShader = W.pearl.material.vertexShader.replace(/gl_PointSize=1\.;/, '').replace(/\}\s*$/, 'gl_PointSize=clamp(uPx*.030*aS.y/gl_Position.w,1.4,40.); }');
}
/* small moving things handled on the CPU: food, sand, gulped air, fireflies */
{
  const N = 330, pos = new Float32Array(N * 3), dat = new Float32Array(N * 4), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('aD', new THREE.BufferAttribute(dat, 4).setUsage(THREE.DynamicDrawUsage));
  const m = wmat({ transparent: true, depthWrite: false, decl: 'varying vec4 vD;', vdecl: 'attribute vec4 aD; uniform float uPx;', uniforms: { uPx: W.px }, v: 'vD=aD;',
    f: `vec2 q=gl_PointCoord*2.-1.; float r=length(q); if(r>1.||vD.y<.01) discard; float k=vD.z;
      if(k<.5){ col=mix(vec3(.75,.33,.10),vec3(.85,.62,.25),vD.w)*(sunAt(vP)*.6+uSky); alpha=smoothstep(1.,.7,r)*vD.y; col=water(col,vP); }
      else if(k<1.5){ col=vec3(.78,.69,.54)*(sunAt(vP)*.5+uSky*.8); alpha=pow(1.-r,1.5)*vD.y; col=water(col,vP); }
      else if(k<2.5){ float rim=smoothstep(.62,.90,r)*smoothstep(1.,.93,r), sp=smoothstep(.34,.12,length(q-vec2(-.34,-.38))); col=(uSky+uSun*.5)*(.55+rim*.7+sp*1.7); alpha=(rim*.62+sp*.85+.07)*vD.y; col=water(col,vP); }
      else { float c=exp(-r*r*18.)*2.6+exp(-r*r*3.2)*.42*(1.-r); col=vec3(.75,1.,.28)*c*2.2; alpha=c*vD.y*(1.-r); }` });
  m.vertexShader = m.vertexShader.replace(/\}\s*$/, 'gl_PointSize=clamp(uPx*aD.x/gl_Position.w,1.,140.); }');
  const pts = add(new THREE.Points(g, m), 6), loose = [];
  sim.onPuff = (x, y, z, n) => { for (let i = 0; i < n * 3 && loose.length < 150; i++) loose.push({ x: x + rr(-.04, .04), y: y + .02, z: z + rr(-.04, .04), vx: rr(-.12, .12), vy: rr(.05, .22), vz: rr(-.12, .12), t: 0, l: rr(.7, 1.6), s: rr(.05, .13), k: 1 }); };
  /* A cory takes a mouthful of air and turns: a few bubbles cling to its head, are dragged down with it, and slip off one by one. */
  sim.onGulp = f => { const n = 5 + Math.random() * 4 | 0; for (let i = 0; i < n; i++) { const s = .022 + .036 * Math.random() ** 2; loose.push({ f, hold: .2 + .1 * i + rr(0, .12), at: rr(.36, .52), side: rr(-.07, .07), lift: rr(.01, .05), slip: rr(.5, 1.5), x: f.x, y: f.y, z: f.z, vx: 0, vy: 0, vz: 0, up: .34 + s * 7, ph: rr(0, 6), t: 0, l: 12, s, k: 2 }); } };
  W.particles = (dt, t) => {
    let i = 0; const put = (x, y, z, s, a, k, w) => { if (i >= N) return; pos.set([x, y, z], i * 3); dat.set([s, a, k, w], i * 4); i++; };
    for (const c of sim.food) if (c.age > 0 || c.y < SURF) put(c.x, c.y, c.z, .042 + .02 * (c.s % 1), Math.min(1, (90 - c.age) * .2), 0, c.s % 1);
    for (let j = loose.length - 1; j >= 0; j--) { const p = loose[j]; p.t += dt; const e = Math.exp(-dt * 2.4), b = p.f;
      if (b) { const a = Math.max(-.42, p.at - p.slip * p.t) * b.L, sw = Math.sin(p.t * 11 + p.ph) * .02; p.x = b.x + b.hx * a - b.hz * p.side; p.y = Math.min(SURF - .04, b.y + b.hy * a + p.lift + p.t * .12 + sw); p.z = b.z + b.hz * a + b.hx * p.side; put(p.x, p.y, p.z, p.s, .9, 2, 0); if (p.t > p.hold) { p.vx = b.hx * b.v * .5; p.vy = b.hy * b.v * .5; p.vz = b.hz * b.v * .5; p.f = null; } continue; }
      p.vx *= e; p.vz *= e; p.vy = p.k === 1 ? p.vy * e - .05 * dt : p.vy + (p.up - p.vy) * Math.min(1, dt * 5); if (p.k === 2) p.x += Math.sin(p.t * 13 + p.ph) * .10 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.t > p.l || p.y > SURF - .02) { loose.splice(j, 1); continue; } const q = p.t / p.l; put(p.x, p.y, p.z, p.s * (p.k === 1 ? 1 + q * 1.8 : 1), (1 - q) * (p.k === 1 ? .32 : .9), p.k, 0); }
    g.setDrawRange(0, i); g.attributes.position.needsUpdate = g.attributes.aD.needsUpdate = true;
  };
}
/* maple leaves let go now and then, and land on water */
{
  const N = 16, items = Array.from({ length: N }, () => ({ p: [0, -99, 0], s: .11, q: quat(V3(0, 1, 0)), c: vary(lin(['#a81f14', '#c23418', '#cf5420'][(R() * 3) | 0]), .15) })), m = add(instances(S.leafGeo, items, S.leafMat)), P = m.geometry.attributes.iP, Q = m.geometry.attributes.iQ;
  P.setUsage(THREE.DynamicDrawUsage); Q.setUsage(THREE.DynamicDrawUsage);
  const L = Array.from({ length: N }, (_, i) => ({ on: 0, w: 2 + i * 5.5 + R() * 5, x: 0, y: -99, z: 0, yaw: 0, s: R() * 9, t: 0, k: rr(.1, .14) })), q = new THREE.Quaternion(), e = new THREE.Euler();
  W.leaves = (dt, t) => {
    L.forEach((l, i) => {
      l.t += dt; let sc = l.k, rx = 0, rz = 0;
      if (l.on === 0) { l.w -= dt; if (l.w < 0) { const c = S.crown[(Math.random() * S.crown.length) | 0]; l.on = 1; l.x = c.x + rr(-.3, .3); l.y = c.y; l.z = c.z + rr(-.2, .5); l.t = 0; l.wx = rr(-.1, .65); } }
      else if (l.on === 1) {
        const f = t * 2.1 + l.s; l.x += (l.wx + Math.sin(f) * .75) * dt; l.z += (.14 + Math.cos(f * .8) * .45) * dt; l.y -= (.62 + .35 * Math.cos(f * 2)) * dt; l.yaw += dt * 1.4; rx = Math.sin(f) * .7; rz = Math.cos(f * .8) * .6;
        const inT = Math.abs(l.x) < TANK.x - .15 && Math.abs(l.z) < TANK.z - .15; if (!inT && l.y < TANK.h + .3) { l.on = 0; l.w = rr(6, 30); l.y = -99; }
        if (inT && l.y < SURF + .015) { l.y = SURF + .015; l.on = 2; l.t = 0; W.ripple(l.x, l.z, .035); } 
      } else {
        const d = l.on === 2 ? .09 : .05; l.x += d * dt * (1 + .5 * Math.sin(t * .3 + l.s)); l.z += .03 * Math.sin(t * .23 + l.s) * dt; l.yaw += .08 * dt * Math.sin(t * .2 + l.s); if (l.on === 2) l.x = Math.min(l.x, TANK.x - .25);
        rx = .05 * Math.sin(t * 1.7 + l.s); sc *= clamp((70 - l.t) * .3, 0, 1); if (l.t > 70) { l.on = 0; l.w = rr(2, 25); l.y = -99; }
      }
      e.set(rx, l.yaw, rz); q.setFromEuler(e); P.setXYZW(i, l.x, l.y, l.z, sc); Q.setXYZW(i, q.x, q.y, q.z, q.w);
    });
    P.needsUpdate = Q.needsUpdate = true;
  };
}
let rip = 0; W.ripple = (x, z, a) => { U.uRip.value[rip++ % 8].set(x, z, U.uTime.value, a); }; sim.onRipple = W.ripple;
}
