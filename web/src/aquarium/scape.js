// A copy of a part of "Borrowed scenery", an earlier project: an aquarium after Takashi Amano. It has been adapted to stand in
// this library. One unit is 10 cm; the tank measures 12 by 5 by 5.
/* The aquascape. A concave layout: a dominant mound left of centre with an upright main stone and driftwood,
   a lesser mound on the right, and a pale sand path narrowing to the back between them for depth. */
import * as THREE from "three";
import { A } from "./core.js";
export default async function () {
const { V3, R, rr, mix, smooth, clamp, noise, fbm, geo, instances, quat, mat, lin, vary, TANK } = A;
const S = A.scape = { solid: [], stat: [], carpet: [], thin: [] };

/* ---------- ground ---------- */
const pathC = z => { const s = (z + 2.5) / 5; return 2.25 - 1.15 * s + .42 * Math.sin(s * 5.2); };
const pathW = z => { const s = (z + 2.5) / 5; return .1 + .5 * s + 2.75 * smooth(.6, 1.02, s); };
const pathD = S.pathD = (x, z) => Math.abs(x - pathC(z)) - pathW(z) + .16 * fbm(x * 1.3, z * 1.3, 4) + (x < 0 ? .12 : 0);
const bump = (x, z, cx, cz, sx, sz) => Math.exp(-(((x - cx) / sx) ** 2) - ((z - cz) / sz) ** 2);
const ground = S.ground = (x, z) => {
  const s = (z + 2.5) / 5, d = pathD(x, z);
  const sand = .36 + 1.0 * Math.pow(Math.max(0, 1 - s), 1.35) + .02 * noise(x * 1.1, z * 1.6);
  const bank = smooth(-.02, .9, d);
  const mound = 1.05 * bump(x, z, -2.3, -.5, 2.1, 1.35) + .75 * bump(x, z, 4.7, -.9, 1.5, 1.2) + .42 * bump(x, z, -5.4, -1.4, 1.6, 1.4);
  return sand + bank * (.13 + mound + .05 * fbm(x * 1.7, z * 1.7, 9));
};
{
  const nx = 230, nz = 100, pos = [], idx = [], mask = [], X = TANK.x - .1, Z = TANK.z - .1;
  const row = [];
  for (let j = -1; j <= nz + 1; j++) for (let i = -1; i <= nx + 1; i++) {
    if (A.due()) await A.rest();
    const edge = i < 0 || j < 0 || i > nx || j > nz;
    const x = -X + 2 * X * clamp(i, 0, nx) / nx, z = -Z + 2 * Z * clamp(j, 0, nz) / nz;
    pos.push(x, edge ? .02 : ground(x, z), z); mask.push(smooth(.1, -.06, pathD(x, z)));
  }
  const w = nx + 3;
  for (let j = 0; j < nz + 2; j++) for (let i = 0; i < nx + 2; i++) {
    const a = j * w + i; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
  }
  const g = geo(pos, null, idx, { aM: [mask, 1] });
  const m = mat({
    decl: 'varying float vM;', vdecl: 'attribute float aM;', v: 'vM=aM;',
    f: `
      vec4 a=texture2D(uNoi,vP.xz*1.9), b=texture2D(uNoi,vP.xz*7.3+vP.y*2.), c=tri(vP,N,3.1);
      float side=smoothstep(.75,.3,abs(N.y));
      vec4 e=tri(vP,N,5.3); float grain=mix(b.a*.6+c.a*.4,e.a*.65+c.g*.35,side);
      vec3 sand=mix(vec3(.42,.35,.255),vec3(.66,.585,.46),grain)*(.82+.3*a.r);
      sand=mix(sand,vec3(.30,.22,.15),smoothstep(.80,.9,b.a)*.55);
      vec3 soil=mix(vec3(.018,.013,.010),vec3(.085,.060,.040),grain*mix(a.g*1.5,.8,side));
      float m=smoothstep(.3,.7,vM+(mix(b.r,c.r,side)-.5)*.5);
      float layer=smoothstep(.0,.03,vP.y-(.15+.03*sin(vP.x*1.3+vP.z)+.025*sin(vP.x*3.7)+.05*(c.r-.5)));
      vec3 cut=mix(soil*1.2,sand,layer*m);
      vec3 alb=mix(mix(soil,sand,m),cut,side);
      vec3 n=normalize(N+vec3(a.r-.5,0.,a.g-.5)*.5*m+vec3(b.r-.5,0.,b.g-.5)*.35);
      col=water(lit(alb,n,vP,.95,0.),vP);`
  });
  const mesh = new THREE.Mesh(g, m); S.stat.push(mesh); S.groundMesh = mesh;
}

/* ---------- stones: spheres cut by random planes, all leaning the same way ---------- */
const stoneMat = mat({
  decl: 'varying float vK;', vdecl: 'attribute float aK;', v: 'vK=aK;',
  f: `
    vec4 a=tri(vP,N,.62), b=tri(vP*vec3(1.,2.6,1.),N,1.15), c=tri(vP,N,3.4);
    vec4 e=tri(vP*vec3(1.,1.7,1.),N,7.); vec3 alb=mix(vec3(.050,.064,.074),vec3(.27,.295,.30),a.r*.5+b.g*.55); alb*=.7+.6*e.a;
    alb=mix(alb,vec3(.62,.63,.58),smoothstep(.66,.74,b.b)*.75);
    alb*=.62+.7*c.a;
    vec3 n=normalize(N+(c.rgb-.5)*.95+(b.rgb-.5)*.45+(e.rgb-.5)*.5);
    float moss=smoothstep(.66,.95,n.y*.42+a.b*.72+(.12-vK)*.9);
    alb=mix(alb,mix(vec3(.035,.075,.018),vec3(.13,.24,.04),c.g),moss*.85);
    float ao=clamp(.35+vK*2.2+n.y*.35,.25,1.);
    col=lit(alb,n,vP,ao,0.);
    col+=sunAt(vP)*pow(max(dot(n,normalize(E+uL)),0.),24.)*.06*(1.-moss);
    col=water(col,vP);`
});
const LEAN = new THREE.Quaternion().setFromAxisAngle(V3(.25, 0, 1).normalize(), -.3);
const stone = async (x, z, rx, ry, rz, yaw, sink = .3, lean = 1, seed = R() * 100, det = 22) => {
  const g0 = new THREE.IcosahedronGeometry(1, det), p = g0.attributes.position, cuts = [], rnd = A.rng(seed * 1000);
  for (let i = 0; i < 17; i++) {
    const a = rnd() * 6.283, c = rnd() * 1.7 - .75;
    cuts.push([V3(Math.cos(a) * Math.sqrt(Math.max(0, 1 - c * c)), c, Math.sin(a) * Math.sqrt(Math.max(0, 1 - c * c))).normalize(), .56 + rnd() * .34]);
  }
  const q = new THREE.Quaternion().slerp(LEAN, lean).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), yaw));
  const v = V3(), k = [], cy = ground(x, z) + ry * (1 - sink) - .1, out = [], map = new Map(), idx = [];
  for (let i = 0; i < p.count; i++) {
    if (A.due()) await A.rest();
    v.fromBufferAttribute(p, i);
    const key = `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`;
    if (map.has(key)) { idx.push(map.get(key)); continue; }
    for (const [n, o] of cuts) { const d = v.dot(n) - o; if (d > 0) v.addScaledVector(n, -d * .94); }
    const w = .1 * fbm(v.x * 1.7 + seed, v.y * 1.7, v.z * 1.7) + .055 * Math.abs(fbm(v.x * 2 + seed, v.y * 8, v.z * 2, 3)) + .022 * noise(v.x * 9 + seed, v.y * 13, v.z * 9);
    v.multiplyScalar(1 + w);
    v.set(v.x * rx, v.y * ry, v.z * rz).applyQuaternion(q);
    map.set(key, out.length / 3); idx.push(out.length / 3);
    out.push(v.x + x, v.y + cy, v.z + z);
    k.push(clamp((v.y + cy - ground(v.x + x, v.z + z)) * .35, 0, .3));
  }
  const mesh = new THREE.Mesh(geo(out, null, idx, { aK: [k, 1] }), stoneMat);
  S.stat.push(mesh);
  const iq = q.clone().invert();
  S.solid.push(P => { v.set(P.x - x, P.y - cy, P.z - z).applyQuaternion(iq); const l = Math.hypot(v.x / rx, v.y / ry, v.z / rz); return (l - .9) * Math.min(rx, ry, rz); });
  return { x, z, y: cy, rx, ry, rz };
};
/* main stone, its companion, the counterweight on the right, then supporting stones */
S.stones = [
  await stone(-1.25, .2, .82, 1.62, .62, .5, .34, 1, 3.1, 30),
  await stone(-2.75, .75, .92, .86, .62, 1.1, .34, .8, 7.7, 26),
  await stone(-.28, .72, .46, .56, .4, .2, .3, 1, 12.4),
  await stone(4.0, -.15, .64, 1.02, .52, .9, .34, 1, 5.5, 26),
  await stone(4.95, .7, .66, .52, .48, 2.1, .36, .7, 21.3),
  await stone(3.1, .42, .34, .34, .3, .7, .3, 1, 31.9, 14),
  await stone(-4.5, 1.0, .44, .4, .36, 2.6, .36, .7, 40.2, 14),
  await stone(1.25, -1.15, .3, .4, .26, .4, .3, 1, 44.4, 14)
];

/* pebbles scattered where path meets planting */
{
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = V3().fromBufferAttribute(p, i), w = 1 + .22 * noise(v.x * 1.6, v.y * 1.6, v.z * 1.6 + 5); p.setXYZ(i, v.x * w, v.y * w * .7, v.z * w); v.y *= 1.35; v.normalize(); g.attributes.normal.setXYZ(i, v.x, v.y, v.z); }
  const items = [];
  while (items.length < 560) {
    if (A.due()) await A.rest();
    const x = rr(-5.8, 5.8), z = rr(-2.3, 2.35), d = pathD(x, z), near = Math.exp(-((d / .16) ** 2));
    if (R() > near + .012) continue;
    const s = .018 + .1 * Math.pow(R(), 3.2), t = rr(.12, .36);
    items.push({ p: [x, ground(x, z) + s * .25, z], s, q: quat(V3(rr(-.4, .4), 1, rr(-.4, .4)), R() * 6.3), c: [t, t * rr(.94, 1.04), t * rr(.82, 1.02)] });
  }
  const m = mat({
    decl: 'varying vec3 vC;', vdecl: 'attribute vec4 iP,iQ,iC;', v: 'P=iP.xyz+qr(iQ,position*iP.w);N=qr(iQ,normal);vC=iC.rgb;',
    f: 'vec4 c=tri(vP,N,4.);col=water(lit(vC*(.6+.8*c.a),normalize(N+(c.rgb-.5)*.4),vP,.6+.4*N.y,0.),vP);'
  });
  S.stat.push(instances(g, items, m)); S.pebbles = items.filter(i => i.s > .024).map(i => ({ x: i.p[0], z: i.p[2], r: i.s * 1.1, top: i.p[1] + i.s * .75 }));
}

if (A.due()) await A.rest();
/* ---------- driftwood ---------- */
S.limbs = [];
const limb = (pts, r0, r1, wig = .12, seed = R() * 50, kids = 0, depth = 0) => {
  const c = new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V3(...p)), false, 'centripetal');
  const len = c.getLength(), n = Math.max(8, Math.round(len * 11)), P = [], r = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = c.getPointAt(t), e = smooth(0, .12, t);
    p.x += wig * e * fbm(t * len * 1.4 + seed, 1.3, seed, 3); p.y += wig * e * fbm(t * len * 1.4 + seed, 9.1, seed, 3); p.z += wig * e * fbm(t * len * 1.4 + seed, 17.7, seed, 3);
    P.push(p); r.push(mix(r0, r1, Math.pow(t, .8)) * (1 + .22 * noise(t * len * 2.1, seed)));
  }
  const L = { P, r, seed, len }; S.limbs.push(L);
  for (let k = 0; k < kids; k++) {
    const t = rr(.3, .92), i = Math.round(t * n), p = P[i], d = P[Math.min(n, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize();
    const o = V3(rr(-1, 1), rr(-.35, 1), rr(-1, 1)).normalize(), dir = d.multiplyScalar(.8).addScaledVector(o, .9).normalize();
    const l = len * rr(.16, .36), a = p.clone().addScaledVector(dir, l * .5), b = p.clone().addScaledVector(dir, l); b.y += rr(-.25, .2) * l;
    if (Math.abs(b.z) > 2.1 || Math.abs(b.x) > 5.6) continue;
    limb([p, a, b], r[i] * .55, r[i] * .16 + .008, wig * .8, R() * 50, depth < 1 ? 2 : 0, depth + 1);
  }
  return L;
};
const gy = (x, z, o = 0) => ground(x, z) + o;
/* the trunk climbs from behind the main stone, leaves the water and becomes the maple */
S.trunk = limb([[-1.75, gy(-1.75, -.5, -.3), -.5], [-2.0, 2.5, -.55], [-2.45, 3.7, -.45], [-2.3, 4.6, -.4], [-2.72, 5.2, -.45], [-2.5, 5.65, -.35]], .36, .17, .16, 4.2);
limb([[-1.7, gy(-1.7, -.35, -.2), -.35], [-.75, 2.5, .05], [.55, 3.25, .35], [1.9, 3.2, .55], [2.95, 2.55, .75]], .27, .035, .24, 8.8, 5);
limb([[-1.9, 1.7, -.1], [-3.0, 2.05, .7], [-3.9, 1.95, 1.2], [-4.9, 2.35, 1.3]], .2, .03, .2, 13.1, 4);
limb([[-2.0, 2.4, -.5], [-3.3, 3.3, -.8], [-4.4, 3.8, -.6], [-5.3, 4.35, -.5]], .19, .03, .24, 17.9, 4);
limb([[-1.5, 1.9, -.5], [-.7, 3.1, -.9], [.1, 4.2, -1.0], [.55, 5.15, -.9], [1.25, 5.75, -.8]], .19, .04, .2, 23.7, 4);
limb([[-1.5, 1.35, .3], [-.65, 1.1, 1.0], [.25, .75, 1.3], [1.0, .5, 1.55]], .17, .03, .14, 29.2, 2);
limb([[-2.2, 1.6, .2], [-2.6, 1.2, 1.2], [-3.4, .85, 1.75]], .16, .035, .14, 31.4, 2);
limb([[4.9, gy(4.9, -.4, -.1), -.4], [4.3, 2.1, -.3], [3.5, 2.75, 0], [2.7, 2.9, .25]], .17, .025, .2, 37.5, 3);
limb([[4.8, 1.5, -.5], [5.2, 2.5, -.7], [5.0, 3.5, -.8]], .12, .025, .18, 41.6, 2);
{
  const pos = [], nor = [], tc = [], idx = [], M = 11, T = V3(), Nn = V3(), B = V3(), v = V3();
  for (const L of S.limbs) {
    const base = pos.length / 3, n = L.P.length; Nn.set(.3, .1, 1);
    for (let i = 0; i < n; i++) {
      T.copy(L.P[Math.min(n - 1, i + 1)]).sub(L.P[Math.max(0, i - 1)]).normalize();
      B.crossVectors(T, Nn).normalize(); Nn.crossVectors(B, T).normalize();
      for (let k = 0; k <= M; k++) {
        const a = (k % M) / M * 6.2832 + i * .035, r = L.r[i] * (i === n - 1 ? .15 : 1) * (1 + .3 * fbm(Math.cos(a) * 1.3 + L.seed, Math.sin(a) * 1.3, i * .12, 3) + .1 * Math.sin(a * 5 + i * .1));
        v.copy(Nn).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a));
        pos.push(L.P[i].x + v.x * r, L.P[i].y + v.y * r, L.P[i].z + v.z * r); nor.push(v.x, v.y, v.z);
        tc.push(k / M, i / 11, L.r[i]);
      }
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < M; k++) { const a = base + i * (M + 1) + k; idx.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2); }
    for (let i = 0; i < n - 1; i++) {
      const p = L.P[i], q = L.P[i + 1], r = L.r[i], e = q.clone().sub(p), ll = e.lengthSq();
      S.solid.push(P => { const t = clamp(((P.x - p.x) * e.x + (P.y - p.y) * e.y + (P.z - p.z) * e.z) / ll, 0, 1); return Math.hypot(P.x - p.x - e.x * t, P.y - p.y - e.y * t, P.z - p.z - e.z * t) - r; });
    }
  }
  const m = mat({
    decl: 'varying vec3 vT;', vdecl: 'attribute vec3 aT;', v: 'vT=aT;',
    f: `
      vec4 a=texture2D(uNoi,vec2(vT.x*1.+vT.y*.05,vT.y*.10)), b=texture2D(uNoi,vec2(vT.x*4.+vT.y*.1,vT.y*.32)), c=tri(vP,N,2.6);
      float gr=b.r*.55+b.a*.45;
      vec3 alb=mix(vec3(.040,.022,.012),vec3(.24,.145,.080),gr*.75+a.g*.35);
      alb=mix(alb,vec3(.40,.29,.19),smoothstep(.62,.85,a.r)*.45);
      vec3 n=normalize(N+(b.rgb-.5)*.9+(c.rgb-.5)*.4);
      float dry=smoothstep(uSurf-.05,uSurf+.3,vP.y);
      alb=mix(alb,alb*1.25+.03,dry);
      float moss=smoothstep(.5,.85,n.y*.6+c.b*.5+dry*.12);
      alb=mix(alb,mix(vec3(.03,.065,.012),vec3(.12,.2,.03),c.g),moss*.8);
      col=lit(alb,n,vP,clamp(.55+n.y*.45,.25,1.),0.);
      float band=smoothstep(.12,.0,abs(vP.y-uSurf));
      col=mix(col,col*.55,band*.6);
      if(vP.y>uSurf&&vP.y<uSurf+1.8) col+=alb*uSun*max(-n.y*.6+.4,0.)*caustic(vP+vec3(0.,uSurf-vP.y,0.),2.)*.16*exp(-(vP.y-uSurf)*1.2);
      col=water(col,vP);`
  });
  S.stat.push(new THREE.Mesh(geo(pos, nor, idx, { aT: [tc, 3] }), m));
}

if (A.due()) await A.rest();
/* ---------- plants ---------- */
const PL = 'attribute vec4 iP,iQ,iC; attribute float aH;';
const free = (x, y, z, r) => { const P = { x, y, z }; for (const f of S.solid) if (f(P) < r) return false; return true; };
/* leaf shading: translucent blades, darker towards the crowded base */
const leaf = (body = '', gloss = .1) => `
  if(dot(N,E)<0.) N=-N;
  vec3 alb=vC.rgb; ${body}
  col=lit(alb,normalize(N+vec3(0.,.35,0.)),vP,mix(.16,1.,vH),.72);
  col+=sunAt(vP)*pow(max(dot(N,normalize(E+uL)),0.),32.)*${gloss.toFixed(3)};
  col=water(col,vP);`;
const sway = (amp, pw = 1.6) => `
  vH=aH; vC=iC; P=iP.xyz+qr(iQ,position*iP.w); N=qr(iQ,normal);
  if(iP.y<uSurf){ vec3 cu=current(iP.xyz+iC.w); float k=pow(max(aH,0.),${pw.toFixed(2)})*${amp.toFixed(3)}; P+=cu*k; P.y-=dot(cu,cu)*k*.35; if(P.y>uSurf-.03&&iP.y<uSurf-.03) P.y=uSurf-.03; }`;
const plantMat = (amp, body, gloss, pw, o = {}) => mat({ decl: 'varying float vH; varying vec4 vC;' + (o.decl || ''), vdecl: PL + (o.vdecl || ''), v: sway(amp, pw) + (o.v || ''), f: leaf(body, gloss) });

/* helper building many small leaves into one geometry */
class Mesher {
  constructor() { this.p = []; this.n = []; this.h = []; this.i = []; this.t = []; }
  v(p, n, h, u = 0, w = 0) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.h.push(h); this.t.push(u, w); return this.h.length - 1; }
  /* a leaf from `o` along `d`, folded on its midrib and arching towards `droop` */
  leaf(o, d, len, wid, h0, h1, seg = 1, droop = 0, fold = .25, shape = t => Math.sin(Math.PI * Math.pow(t, .75))) {
    d = d.clone().normalize();
    const side = V3().crossVectors(d, V3(0, 1, 0)); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize();
    const p = o.clone(), dir = d.clone(); let prev = null;
    const N = seg + 1;
    for (let i = 0; i <= N; i++) {
      const t = i / N, up = V3().crossVectors(side, dir).normalize(), w = wid * .5 * (i === 0 ? .12 : i === N ? .03 : shape(t)), h = mix(h0, h1, t);
      const nl = up.clone().addScaledVector(side, -.35).normalize(), nr = up.clone().addScaledVector(side, .35).normalize();
      const a = this.v(p.clone().addScaledVector(side, -w).addScaledVector(up, w * fold), nl, h, -1, t), m = this.v(p, up, h, 0, t), b = this.v(p.clone().addScaledVector(side, w).addScaledVector(up, w * fold), nr, h, 1, t);
      if (prev) this.i.push(prev[0], a, prev[1], prev[1], a, m, prev[1], m, prev[2], prev[2], m, b);
      prev = [a, m, b];
      p.addScaledVector(dir, len / N); dir.y -= droop / N; dir.normalize();
    }
  }
  /* the cheapest folded leaf: two triangles, for plants that carry thousands */
  leaf2(o, d, len, wid, h) {
    d = d.clone().normalize(); const s = V3().crossVectors(d, V3(0, 1, 0)); if (s.lengthSq() < 1e-4) s.set(1, 0, 0); s.normalize();
    const up = V3().crossVectors(s, d).normalize(), m = o.clone().addScaledVector(d, len * .4), w = wid * .5, t = o.clone().addScaledVector(d, len); t.y -= len * .16;
    const nl = up.clone().addScaledVector(s, -.4).normalize(), nr = up.clone().addScaledVector(s, .4).normalize();
    const n2 = o.clone().addScaledVector(d, len * .76); n2.y -= len * .07; const W = (p, k, n) => this.v(p.clone().addScaledVector(s, k).addScaledVector(up, Math.abs(k) * .4), n, h, Math.sign(k), .5);
    const a = this.v(o, up, h), b = W(m, -w, nl), c = W(m, w, nr), f = W(n2, -w * .66, nl), g = W(n2, w * .66, nr), e = this.v(t, up, h + .02, 0, 1);
    this.i.push(a, b, c, b, f, c, c, f, g, f, e, g);
  }
  tri(a, b, c, n, h) { this.i.push(this.v(a, n, h[0]), this.v(b, n, h[1]), this.v(c, n, h[2])); }
  geo() { return geo(this.p, this.n, this.i, { aH: [this.h, 1], aT: [this.t, 2] }); }
}

/* hairgrass */
{
  const m = new Mesher();
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4 + R(), b = V3(Math.cos(a) * .055, 0, Math.sin(a) * .055), l = rr(.7, 1.05), t = V3(Math.cos(a) * rr(.1, .4), 1, Math.sin(a) * rr(.1, .4)), s = V3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(.022), n = V3(Math.cos(a) * .5, .8, Math.sin(a) * .5).normalize();
    const mid = b.clone().addScaledVector(t, l * .5), tip = b.clone().addScaledVector(t, l * .95).add(V3(Math.cos(a) * .12, 0, Math.sin(a) * .12));
    const A0 = m.v(b.clone().sub(s), n, 0), A1 = m.v(b.clone().add(s), n, 0), B0 = m.v(mid.clone().sub(s), n, .55), B1 = m.v(mid.clone().add(s), n, .55), T = m.v(tip, n, 1);
    m.i.push(A0, B0, A1, A1, B0, B1, B0, T, B1);
  }
  const items = [];
  for (let k = 0; k < 60000 && items.length < 8200; k++) {
    if (A.due()) await A.rest();
    const x = rr(-5.85, 5.85), z = rr(-2.0, 2.36), d = pathD(x, z); if (d < .03) continue;
    const patch = fbm(x * .7 + 3, z * .9, 2) + (z < .6 ? .35 : -.12) + (x < -3.6 ? .12 : 0); if (patch < 0) continue;
    const y = ground(x, z); if (!free(x, y + .1, z, .02)) continue;
    const s = rr(.17, .3) * mix(1, 1.6, smooth(.6, -1.6, z)) * mix(.65, 1, smooth(.03, .4, d));
    items.push({ p: [x, y - .015, z], s, q: quat(V3(rr(-.2, .2), 1, rr(-.2, .2)), R() * 6.3), c: vary(lin('#50802f'), .34) });
  }
  S.carpet.push(instances(m.geo(), items, plantMat(.055, 'alb*=mix(.35,1.1,vH);', .05)));
}
/* low round-leaved carpet, glossostigma style */
{
  const m = new Mesher();
  for (let k = 0; k < 8; k++) {
    const a = k * 2.4, r = .02 + .085 * Math.sqrt(k / 8) * 1.1, o = V3(Math.cos(a) * r, rr(.02, .085), Math.sin(a) * r), n = V3(Math.cos(a) * .35 + rr(-.2, .2), 1, Math.sin(a) * .35 + rr(-.2, .2)).normalize();
    const s = V3().crossVectors(n, V3(1, 0, .2)).normalize(), t = V3().crossVectors(n, s), w = rr(.028, .042), c = m.v(o, n, .75), ring = [];
    for (let j = 0; j < 6; j++) { const b = j / 6 * 6.283; ring.push(m.v(o.clone().addScaledVector(s, Math.cos(b) * w).addScaledVector(t, Math.sin(b) * w * 1.25), n, 1)); }
    for (let j = 0; j < 6; j++) m.i.push(c, ring[j], ring[(j + 1) % 6]);
  }
  const items = [];
  for (let k = 0; k < 80000 && items.length < 6800; k++) {
    if (A.due()) await A.rest();
    const x = rr(-5.85, 5.85), z = rr(-1.4, 2.38), d = pathD(x, z); if (d < -.01) continue;
    const patch = fbm(x * .7 + 3, z * .9, 2) + (z < .6 ? .35 : -.12) + (x < -3.6 ? .12 : 0); if (patch > .06 || (z < -.6 && R() > .4)) continue;
    const y = ground(x, z); if (!free(x, y + .06, z, .01)) continue;
    items.push({ p: [x, y + .005 + R() * .04 * smooth(.1, .5, d), z], s: rr(.8, 1.35), q: quat(V3(rr(-.3, .3), 1, rr(-.3, .3)), R() * 6.3), c: vary(lin('#426f22'), .34) });
  }
  S.carpet.push(instances(m.geo(), items, plantMat(.006, 'alb*=mix(.45,1.05,vH);', .08)));
}
/* stem plants, clipped into rounded bushes */
{
  const stem = (H, L, W, gap, whorl) => {
    const m = new Mesher(), n = Math.floor(H / gap), bend = [rr(-.12, .12), rr(-.12, .12)];
    const at = t => V3(bend[0] * t * t * H, t * H, bend[1] * t * t * H);
    for (let k = 0; k < 3; k++) { const a = k * 2.094, b = V3(Math.cos(a), 0, Math.sin(a)); let pr = null; for (let j = 0; j <= 4; j++) { const p = at(j / 4), s = V3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(.011), q = [m.v(p.clone().sub(s), b, j / 4), m.v(p.clone().add(s), b, j / 4)]; if (pr) m.i.push(pr[0], q[0], pr[1], pr[1], q[0], q[1]); pr = q; } }
    for (let i = 1; i <= n; i++) {
      const t = i / n, p = at(t), top = smooth(.86, 1, t), l = L * mix(.55, 1, smooth(0, .5, t)) * mix(1, .5, top);
      for (let k = 0; k < whorl; k++) { const a = i * 1.1 + k * 6.283 / whorl + rr(-.2, .2); m.leaf2(p, V3(Math.cos(a), mix(.18, 1.5, top) + rr(-.1, .2), Math.sin(a)), l, W, t); }
    }
    return m.geo();
  };
  const bush = [
    /* x, z, radius, height, tint, species */
    [-4.9, -1.55, 1.15, 2.55, '#7fbf32', 0, 120], [-3.35, -1.85, 1.0, 3.0, '#93c93a', 0, 105],
    [-.15, -1.75, .62, 1.75, '#b23426', 1, 74],
    [4.65, -1.6, 1.2, 2.45, '#dd7566', 0, 140], [3.35, -2.0, .6, 1.6, '#e9a15a', 0, 45], [5.55, -.75, .5, 1.45, '#b03a2c', 1, 40], [-5.5, -.35, .5, 1.35, '#b7d24a', 0, 34]
  ];
  const sets = [[1.0, 1.5, 2.1, 2.8].map(h => [h, stem(h, .19, .064, .075, 4), []]), [1.0, 1.6].map(h => [h, stem(h, .215, .082, .07, 3), []])];
  S.bushes = [];
  for (const [x, z, r, H, tint, sp, n] of bush) {
    S.bushes.push({ x, z, r, y: ground(x, z) + H });
    for (let i = 0; i < n; i++) {
      if (A.due()) await A.rest();
      const a = R() * 6.283, q = Math.sqrt(R()), X = x + Math.cos(a) * q * r, Z = z + Math.sin(a) * q * r * .72;
      if (Math.abs(X) > 5.55 || Math.abs(Z) > 2.2 || pathD(X, Z) < -.02) continue;
      const y = ground(X, Z), h = Math.max(.55, H * (1 - .55 * q * q) * rr(.9, 1.06) - (y - ground(x, z)));
      if (!free(X, y + .4, Z, .0)) continue;
      const set = sets[sp]; let b = set[0]; for (const s of set) if (Math.abs(s[0] - h) < Math.abs(b[0] - h)) b = s;
      b[2].push({ p: [X, y - .04, Z], s: h / b[0], q: quat(V3(Math.cos(a) * q * .32 * (Math.cos(a) * X > 0 ? smooth(5.7, 4.6, Math.abs(X)) : 1), 1, Math.sin(a) * q * .3 * (Math.sin(a) * Z > 0 ? smooth(2.35, 1.5, Math.abs(Z)) : 1)), R() * 6.3), c: vary(lin(tint), .2) });
    }
  }
  const body = ['alb=mix(vec3(.10,.20,.028),alb,smoothstep(.40,.95,vH))*mix(.5,1.15,vH);', 'alb=mix(vec3(.09,.055,.022),alb,smoothstep(.1,.7,vH))*mix(.55,1.1,vH);'];
  sets.forEach((set, sp) => { const m = plantMat(.17, body[sp], .1, 1.8); for (const [, g, it] of set) if (it.length) S.thin.push(instances(g, it, m)); });
}
if (A.due()) await A.rest();
/* long ribbon leaves that rise, meet the surface and stream along it */
{
  const seg = 18, p = [], h = [], idx = [];
  for (let i = 0; i <= seg; i++) { p.push(-1, i / seg, 0, 1, i / seg, 0); h.push(i / seg, i / seg); if (i) { const a = i * 2 - 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  const items = [];
  const clump = (cx, cz, r, n, l0, l1, dir) => {
    for (let i = 0; i < n; i++) {
      const x = cx + rr(-r, r), z = clamp(cz + rr(-r, r) * .5, -2.35, 2.3); if (pathD(x, z) < 0) continue;
      const a = dir + rr(-.9, .9); items.push({ p: [x, ground(x, z) - .05, z], s: rr(l0, l1), q: { x: Math.cos(a), y: Math.sin(a), z: rr(.0, .3), w: rr(.032, .05) }, c: vary(lin(R() < .2 ? '#9fb83e' : '#6fae35'), .22) });
    }
  };
  clump(-1.6, -2.05, 1.3, 105, 3.0, 5.4, .1); clump(.55, -2.15, .5, 34, 2.2, 4.0, .2); clump(3.9, -2.15, 1.2, 46, 2.6, 4.2, 2.9); clump(-5.3, -2.1, .6, 40, 3.4, 5.0, .2);
  const m = mat({
    decl: 'varying float vH; varying vec4 vC; varying float vS;', vdecl: PL,
    v: `
      float len=iP.w, s=position.y*len, seed=iC.w*40.; vec2 az=iQ.xy; vec3 c=iP.xyz, d=vec3(0.,1.,0.); float ds=len/18.;
      for(int i=0;i<18;i++){
        if(float(i)*ds>=s-1e-3) break;
        float t=(float(i)+.5)/18., near=smoothstep(uSurf-1.3,uSurf-.12,c.y);
        float th=iQ.z+t*t*.55+near*1.5+.13*t*sin(uTime*.8+seed-t*4.5)+.06*t*sin(uTime*1.7+seed*2.-t*7.);
        th=min(th,1.62); vec2 a=normalize(az+vec2(.9,.0)*near+vec2(0.,.3)*sin(uTime*.5+seed));
        d=vec3(sin(th)*a.x,cos(th),sin(th)*a.y); c+=d*ds;
      }
      c.y=min(c.y,uSurf-.035-.03*iC.w); vec3 sd=normalize(vec3(-az.y,0.,az.x)+vec3(.35*sin(seed),0.,.35*cos(seed)));
      float w=iQ.w*(1.-.75*pow(position.y,6.))*smoothstep(-.1,.15,position.y);
      P=c+sd*position.x*w; N=normalize(cross(sd,d)); vH=position.y; vC=iC; vS=position.x;`,
    f: leaf('alb*=mix(.45,1.1,smoothstep(0.,.5,vH))*(.82+.18*abs(vS))*(.92+.16*step(.5,fract(vS*2.4)));', .16)
  });
  S.thin.push(instances(geo(p, p.map((_, i) => i % 3 === 2 ? 1 : 0), idx, { aH: [h, 1] }), items, m));
}
if (A.due()) await A.rest();
/* broad leaves: cryptocoryne on the ground, anubias and slender java fern on wood */
{
  const mk = (seg, w, droop, shape) => { const m = new Mesher(); m.leaf(V3(), V3(0, 1, .55), 1, w, .1, 1, seg, droop, .28, shape); return m.geo(); };
  const gC = mk(6, .3, 1.5), gA = mk(5, .52, .9), gF = mk(6, .13, 1.25);
  const C = [], An = [], F = [];
  const rosette = (list, p, up, n, s0, s1, tint, open) => {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + rr(-.3, .3), o = mix(open * .3, open, i / n), d = up.clone().add(V3(Math.cos(a) * o, rr(-.05, .15), Math.sin(a) * o));
      const q = quat(up, 0).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), -a + Math.PI / 2)); q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), o * .55));
      list.push({ p: [p.x, p.y, p.z], s: rr(s0, s1), q, c: vary(lin(tint), .2) });
    }
  };
  const spots = [[-3.6, .35], [-3.9, -.35], [-2.1, 1.35], [-1.75, 1.1], [-.55, -.35], [.05, -.35], [-.2, .25], [-4.9, .35], [-5.35, .75], [3.45, -.65], [4.75, .1], [5.45, .25], [4.35, .55], [3.35, .0], [5.3, 1.1], [-3.3, 1.35], [-4.4, -.4], [.35, -1.0], [2.85, -1.1]];
  for (const [x, z] of spots) if (pathD(x, z) > -.1) rosette(C, V3(x, ground(x, z), z), V3(0, 1, 0), 9 + (R() * 6 | 0), .42, .85, R() < .45 ? '#8a5a2c' : '#5f9a35', 1.1);
  const T = V3();
  for (const L of S.limbs) for (let i = 2; i < L.P.length - 1; i++) {
    const p = L.P[i], wet = p.y < TANK.surf - .4; if (!wet || L.r[i] < .06) continue;
    const ax = L.P[i + 1].clone().sub(L.P[i - 1]).normalize(), up = V3(rr(-.4, .4), 1, rr(.1, .9)); up.addScaledVector(ax, -up.dot(ax)).normalize(); if (Math.abs(ax.y) > .8 && R() < .6) continue; const at = T.copy(p).addScaledVector(up, L.r[i] * 1.05).clone(); up.y += .35; up.normalize();
    if (R() < .1) rosette(An, at, up, 7, .2, .36, '#3f8a34', 1.2);
    else if (R() < .1) rosette(F, at, up, 11, .4, .85, '#58a03a', 1.0);
  }
  const vein = 'float ve=abs(fract(vT.y*9.-abs(vT.x)*2.2)-.5); alb*=.86+.24*smoothstep(.0,.25,ve); alb=mix(alb,alb*1.5+.02,smoothstep(.10,.0,abs(vT.x))*.6); alb*=mix(.55,1.05,vH);';
  const o = { decl: 'varying vec2 vT;', vdecl: 'attribute vec2 aT;', v: 'vT=aT;' };
  S.thin.push(instances(gC, C, plantMat(.05, vein, .14, 1.6, o)), instances(gA, An, plantMat(.012, vein, .22, 1.6, o)), instances(gF, F, plantMat(.06, vein, .14, 1.6, o)));
}
if (A.due()) await A.rest();
/* moss: feathery sprigs on wood and stone, wet and dry; ferns only on the wood above water */
{
  const m = new Mesher();
  for (let k = 0; k < 5; k++) {
    const a = k * 1.2566 + rr(-.3, .3), d = V3(Math.cos(a) * .75, .75, Math.sin(a) * .75).normalize(), s = V3(-Math.sin(a), 0, Math.cos(a)), n = V3(Math.cos(a) * -.3, 1, Math.sin(a) * -.3).normalize();
    for (let j = 0; j < 3; j++) {
      const p = V3().addScaledVector(d, .18 + j * .26); p.y -= j * j * .035; const w = .23 - j * .05, f = d.clone().multiplyScalar(.2);
      m.tri(p, p.clone().addScaledVector(s, w).add(f), p.clone().addScaledVector(d, .07), n, [.3 + j * .2, .6 + j * .2, .4 + j * .2]);
      m.tri(p, p.clone().addScaledVector(d, .07), p.clone().addScaledVector(s, -w).add(f), n, [.3 + j * .2, .4 + j * .2, .6 + j * .2]);
    }
    const b = V3(), t = V3().addScaledVector(d, .98); t.y -= .16; m.tri(b, t, b.clone().addScaledVector(s, .03), n, [.1, 1, .2]);
  }
  const fern = new Mesher();
  { const d = V3(0, .8, .75).normalize(), p = V3(); for (let i = 0; i < 13; i++) { const t = i / 12, w = .3 * Math.sin(Math.PI * Math.pow(t * .92 + .04, .7)); for (const s of [-1, 1]) fern.leaf(p, V3(s, .1, .45), w, .075, t, t + .02, 0, .3, .1); p.addScaledVector(d, .085); d.y -= .11; d.normalize(); } }
  const M = [], Fe = [];
  for (const L of S.limbs) for (let i = 1; i < L.P.length; i++) {
    const p = L.P[i], r = L.r[i], dry = p.y > TANK.surf, dens = (dry ? 15 * smooth(-.25, .15, fbm(p.x * 1.4, p.y * 1.4, 4)) : 8 * smooth(-.1, .28, fbm(p.x * 1.1, p.y * 1.1, p.z * 1.1 + 8) + (p.y < 2.2 ? .1 : 0)) + .6) * smooth(.015, .1, r);
    if (p.y > 6.3) continue;
    for (let k = 0; k < dens; k++) {
      const a = rr(-1, 1) * (dry ? 1.0 : 1.3), b = R() * 6.283, n = V3(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b));
      const ax = L.P[i].clone().sub(L.P[i - 1]).normalize(); n.addScaledVector(ax, -n.dot(ax)).normalize(); const q = p.clone().addScaledVector(n, r * 1.02).add(V3(rr(-.05, .05), 0, rr(-.05, .05)));
      M.push({ p: [q.x, q.y, q.z], s: rr(.07, .15) * (dry ? .75 : 1), q: quat(n, R() * 6.3), c: vary(lin(dry ? '#6f9c2c' : '#4f9030'), .3) });
    }
    if (dry && R() < .5 && p.y < 5.9) for (let k = 0; k < 4; k++) { const a = R() * 6.283; Fe.push({ p: [p.x, p.y + r * .6, p.z], s: rr(.4, .75), q: quat(V3(rr(-.3, .3), 1, rr(-.3, .3)), a), c: vary(lin('#79b23c'), .2) }); }
  }
  for (const st of S.stones) for (let k = 0; k < 60; k++) {
    const x = st.x + rr(-1, 1) * st.rx * 1.05, z = st.z + rr(-1, 1) * st.rz * 1.15, y = ground(x, z); if (pathD(x, z) < -.05) continue;
    M.push({ p: [x, y + .02, z], s: rr(.12, .22), q: quat(V3(rr(-.4, .4), 1, rr(-.4, .4)), R() * 6.3), c: vary(lin('#4f9030'), .3) });
  }
  S.thin.push(instances(m.geo(), M, plantMat(.018, 'alb*=mix(.3,1.3,vH);', .02)), instances(S.fernGeo = fern.geo(), Fe, plantMat(0, 'alb*=mix(.6,1.1,vH);', .08)));
}
if (A.due()) await A.rest();
/* the maple */
{
  const twigs = [], tip = S.trunk.P[S.trunk.P.length - 1], rnd = R, clouds = [];
  const grow = (p, dir, len, r, d) => {
    const n = 5, pts = [p.clone()], q = p.clone(), v = dir.clone();
    for (let i = 0; i < n; i++) { q.addScaledVector(v, len / n); v.add(V3(rr(-.28, .28), rr(-.16, .10) - d * .025, rr(-.22, .22))).normalize(); pts.push(q.clone()); }
    twigs.push([pts, r]);
    if (d >= 2) clouds.push([q.clone(), .42]); if (d === 1) clouds.push([pts[3].clone(), .34]);
    if (d < 3) for (let k = 0; k < (d ? 2 : 3); k++) { const a = rnd() * 6.283; grow(d === 0 && k === 2 ? pts[3] : q, v.clone().multiplyScalar(.9).add(V3(Math.cos(a) * .85, rr(-.05, .42), Math.sin(a) * .6)).normalize(), len * rr(.62, .82), r * .58, d + 1); }
  };
  for (const [d, l] of [[V3(-1, .34, .1), 1.4], [V3(.85, .36, .25), 1.6], [V3(-.15, 1, -.2), .72], [V3(-.6, .4, .75), 1.0], [V3(.5, .55, -.5), 1.1], [V3(1.2, .1, .3), 1.45]]) grow(tip.clone().add(V3(0, rr(-.25, .05), 0)), d.normalize(), l, .075, 0);
  const pos = [], nor = [], tc = [], idx = [];
  for (const [pts, r] of twigs) {
    const base = pos.length / 3;
    pts.forEach((p, i) => { for (let k = 0; k < 6; k++) { const a = k / 5 * 6.283, w = r * (1 - .42 * i / 5); pos.push(p.x + Math.cos(a) * w, p.y + Math.sin(a) * w * .6, p.z + Math.sin(a) * w); nor.push(Math.cos(a), Math.sin(a) * .5, Math.sin(a)); tc.push(k / 5, i * .4, r); } });
    for (let i = 0; i < 5; i++) for (let k = 0; k < 5; k++) { const a = base + i * 6 + k; idx.push(a, a + 6, a + 1, a + 1, a + 6, a + 7); }
  }
  S.stat.push(new THREE.Mesh(geo(pos, nor, idx, { aT: [tc, 3] }), S.stat[S.stat.length - 1].material));
  /* a seven-lobed leaf */
  const m = new Mesher(), lob = [[-2.35, .42], [-1.55, .72], [-.75, .95], [0, 1.05], [.75, .95], [1.55, .72], [2.35, .42]], n = V3(0, 1, 0), c = m.v(V3(), n, .5);
  let pv = m.v(V3(-.1, 0, -.1), n, .6);
  for (const [a, l] of lob) { const e = m.v(V3(Math.sin(a) * l, -.1 * l, Math.cos(a) * l), n, 1), g = m.v(V3(Math.sin(a + .39) * l * .36, .02, Math.cos(a + .39) * l * .36), n, .6); m.i.push(c, pv, e, c, e, g); pv = g; }
  S.leafGeo = m.geo();
  const tints = ['#a81f14', '#c23418', '#cf5420', '#931712', '#d8742c', '#7f1a14'], items = [];
  for (const [p, r] of clouds) for (let k = 0; k < 58; k++) {
    const a = R() * 6.283, q = Math.sqrt(R()) * r * 1.35, x = p.x + Math.cos(a) * q, z = p.z + Math.sin(a) * q * .85, y = p.y + rr(-.05, .11) - q * q * .25;
    items.push({ p: [x, y, z], s: rr(.07, .125), q: quat(V3(Math.cos(a) * .5 + rr(-.35, .35), 1, Math.sin(a) * .5 + rr(-.35, .35)), R() * 6.3), c: vary(lin(tints[Math.min(5, Math.abs(noise(p.x * 1.2, p.y * 1.2, p.z) * 5 + R() * 2.4) | 0)]), .2) });
  }
  S.crown = clouds.map(c => c[0]);
  S.leafMat = mat({
    decl: 'varying float vH; varying vec4 vC;', vdecl: PL,
    v: `vH=aH;vC=iC; float w=sin(uTime*1.1+iP.x*1.3+iP.z*2.)*.5+.5*sin(uTime*2.7+iC.w*30.);
        vec3 l=position*iP.w; l.y+=w*.012*length(position.xz); P=iP.xyz+qr(iQ,l)+vec3(.014,.006,.008)*w; N=qr(iQ,normal);`,
    f: `if(dot(N,E)<0.) N=-N; vec3 alb=vC.rgb*mix(.8,1.12,vH);
        float nl=dot(N,uL); col=alb*(uSun*.8*(max(nl,0.)*.5+.5*max(.3-nl*.7,0.)+.10)+mix(uGnd,uSky,N.y*.5+.5)*1.1);
        col+=alb*uSun*caustic(vP+vec3(0.,uSurf-vP.y,0.),2.5)*.10*smoothstep(8.,5.,vP.y); col=water(col,vP);`
  });
  S.maple = instances(S.leafGeo, items, S.leafMat);
}

/* ---------- distance field for the fish ---------- */
{
  const F = A.field = { nx: 61, ny: 26, nz: 26, h: .2, ox: -6, oy: 0, oz: -2.5 }, N = F.nx * F.ny * F.nz;
  F.d = new Float32Array(N); F.v = new Float32Array(N);
  const P = V3(); let i = 0;
  for (let z = 0; z < F.nz; z++) for (let y = 0; y < F.ny; y++) for (let x = 0; x < F.nx; x++, i++) {
    if (A.due()) await A.rest();
    P.set(F.ox + x * F.h, F.oy + y * F.h, F.oz + z * F.h);
    let d = (P.y - ground(P.x, P.z)) * .85; for (const f of S.solid) { const e = f(P); if (e < d) d = e; }
    F.d[i] = d;
    let veg = 0; for (const b of S.bushes) { const q = Math.hypot(P.x - b.x, (P.z - b.z) / .72) / b.r; if (q < 1.3 && P.y < b.y + .15) veg = Math.max(veg, smooth(1.25, .55, q) * smooth(b.y + .2, b.y - .5 - q * .6, P.y)); }
    F.v[i] = veg;
  }
  const samp = (a, x, y, z) => {
    x = clamp((x - F.ox) / F.h, 0, F.nx - 1.001); y = clamp((y - F.oy) / F.h, 0, F.ny - 1.001); z = clamp((z - F.oz) / F.h, 0, F.nz - 1.001);
    const X = x | 0, Y = y | 0, Z = z | 0, u = x - X, v = y - Y, w = z - Z, s = F.nx, t = F.nx * F.ny, i = Z * t + Y * s + X;
    return mix(mix(mix(a[i], a[i + 1], u), mix(a[i + s], a[i + s + 1], u), v), mix(mix(a[i + t], a[i + t + 1], u), mix(a[i + t + s], a[i + t + s + 1], u), v), w);
  };
  F.dist = (x, y, z) => samp(F.d, x, y, z);
  F.veg = (x, y, z) => samp(F.v, x, y, z);
  F.grad = (a, x, y, z, o) => { const e = .1; o.x = samp(a, x + e, y, z) - samp(a, x - e, y, z); o.y = samp(a, x, y + e, z) - samp(a, x, y - e, z); o.z = samp(a, x, y, z + e) - samp(a, x, y, z - e); const l = Math.hypot(o.x, o.y, o.z) || 1; o.x /= l; o.y /= l; o.z /= l; return o; };
}
}
