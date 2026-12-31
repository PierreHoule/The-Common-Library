// A copy of a part of "Borrowed scenery", an earlier project: an aquarium after Takashi Amano. It has been adapted to stand in
// this library. One unit is 10 cm; the tank measures 12 by 5 by 5.
/* Fish bodies. Each species is a lofted body plus fins. The tetras and rasboras (tetras.js) have ray fins and skins computed per pixel.
   The corys and hatchetfish carry their unpaired fins on a sheet, with skins painted in side view on canvas.
   Fish units: x from .5 (snout) to -.5 (tail tip), y up. */
import * as THREE from "three";
import { A } from "./core.js";
export default async function () {
const { V3, R, rr, mix, smooth, clamp, mat, geo } = A;
const TW = 1024, TH = 512, TAU = Math.PI * 2;

/* ---------- species shapes: [x, top, bottom, half width] from snout to tail root ---------- */
const SP = A.species = {
  cardinal: A.tetra.cardinal, lemon: A.tetra.lemon, harlequin: A.tetra.harlequin,
  cory: {
    yc: .03, pts: [[.5, -.032, -.052, .012], [.475, .008, -.07, .044], [.43, .055, -.084, .072], [.35, .112, -.095, .092], [.24, .152, -.1, .1], [.14, .154, -.1, .094], [.02, .118, -.09, .074], [-.1, .078, -.068, .05], [-.2, .052, -.046, .03], [-.29, .042, -.034, .013]],
    eye: [.375, .052, .023], pec: [.3, -.07, .17, .07], pel: [.09, -.09, .1, .06], pecCol: [.95, .42, .05, .75], pelCol: [.95, .5, .1, .6], keel: -.25
  },
  hatchet: {
    yc: -.075, pts: [[.5, .03, .004, .008], [.47, .05, -.035, .028], [.42, .062, -.09, .04], [.34, .068, -.18, .045], [.24, .07, -.255, .043], [.13, .068, -.272, .038], [.02, .062, -.22, .03], [-.08, .052, -.12, .022], [-.17, .04, -.03, .015], [-.27, .034, -.018, .008]],
    eye: [.425, .008, .035], pec: [.3, -.03, .33, .13], pel: [.06, -.23, .04, .02], pecCol: [.8, .85, .75, .22], pelCol: [.8, .8, .7, .2], keel: .72
  }
};
/* outline at x, as [top, bottom, half width]: a smooth curve through the measured sections */
const prof = (sp, x) => {
  const p = sp.pts, n = p.length; let i = 0; while (i < n - 2 && p[i + 1][0] > x) i++;
  const h = p[i + 1][0] - p[i][0], t = clamp((x - p[i][0]) / h, 0, 1), P = k => p[clamp(k, 0, n - 1)], u = 1 - t;
  return [1, 2, 3].map(c => { const m = k => (P(k + 1)[c] - P(k - 1)[c]) / (P(k + 1)[0] - P(k - 1)[0]) * h; return u * u * (1 + 2 * t) * p[i][c] + t * t * (3 - 2 * t) * p[i + 1][c] + t * u * u * m(i) - t * t * u * m(i + 1); });
};
/* a smooth curve through a list of points, t from 0 to 1 */
const along = (L, t) => {
  const n = L.length - 1, q = clamp(t, 0, 1) * n, i = Math.min(n - 1, q | 0), f = q - i, P = k => L[clamp(k, 0, n)];
  return L[0].map((_, c) => { const a = P(i - 1)[c], b = P(i)[c], d = P(i + 1)[c], e = P(i + 2)[c]; return .5 * (2 * b + (d - a) * f + (2 * a - 5 * b + 4 * d - e) * f * f + (3 * b - a - 3 * d + e) * f * f * f); });
};

/* ---------- geometry ---------- */
/* point on the skin at x, with the section angle a running from the back (0) round the flank */
const skin = (sp, x, a) => {
  const [t, b, w] = prof(sp, x), mid = mix(b, t, sp.keel > .5 ? .72 : .5), c = Math.cos(a), s = Math.sin(a), keel = 1 - sp.keel * Math.max(0, -c);
  return V3(x, mid + (c > 0 ? c * (t - mid) : -c * (b - mid)), Math.sign(s) * Math.pow(Math.abs(s), .85) * w * keel);
};
const bodyGeo = sp => {
  const N = sp.skin ? 56 : 40, M = sp.skin ? 28 : 18, pos = [], uv = [], ex = [], idx = [], X1 = sp.pts[sp.pts.length - 1][0];
  const put = (x, y, z, e = [0, 0, 0, 0]) => { pos.push(x, y, z); uv.push(x + .5, (y - sp.yc) * 2 + .5); ex.push(...e); return pos.length / 3 - 1; };
  for (let i = 0; i <= N; i++) {
    /* aE.x is the distance round the body from the middle of the flank, aE.y the same distance at the back */
    const x = mix(.5, X1, Math.pow(i / N, 1.35)), arc = [0], H = 24; for (let k = 1; k <= H; k++) arc.push(arc[k - 1] + skin(sp, x, k / H * Math.PI).distanceTo(skin(sp, x, (k - 1) / H * Math.PI)));
    const at = q => { const f = q * H, k = Math.min(H - 1, f | 0); return mix(arc[k], arc[k + 1], f - k); }, half = arc[H / 2];
    for (let k = 0; k < M; k++) { const a = k / M * TAU, p = skin(sp, x, a), q = k / M * 2; put(p.x, p.y, p.z, [half - at(q > 1 ? 2 - q : q), half, 0, 0]); }
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) { const a = i * M + k, b = i * M + (k + 1) % M; idx.push(a, b, a + M, b, b + M, a + M); }
  const nose = put(.5025, (sp.pts[0][1] + sp.pts[0][2]) / 2, 0); for (let k = 0; k < M; k++) idx.push(nose, (k + 1) % M, k);
  const g0 = geo(pos, null, idx), nor = Array.from(g0.attributes.normal.array);
  /* eyes: shallow lenses lying in the surface of the head, so no edge stands clear of the cheek */
  const [ex0, ey0, er] = sp.eye, [t, b] = prof(sp, ex0), mid = mix(b, t, sp.keel > .5 ? .72 : .5), ang = Math.acos(clamp((ey0 - mid) / (ey0 > mid ? t - mid : mid - b), -.95, .95));
  const C = skin(sp, ex0, ang), tx = skin(sp, ex0 + .012, ang).sub(skin(sp, ex0 - .012, ang)), ta = skin(sp, ex0, ang - .12).sub(skin(sp, ex0, ang + .12)), n = tx.clone().cross(ta).normalize(); if (n.z < 0) n.negate();
  if (sp.skin) n.lerp(V3(0, 0, 1), .35).normalize(); tx.addScaledVector(n, -tx.dot(n)).normalize(); const tu = n.clone().cross(tx).normalize(); if (tu.y < 0) tu.negate(); C.addScaledVector(n, -er * (sp.skin ? .05 : .16));
  for (const s of [1, -1]) {
    const base = pos.length / 3, A1 = 22, B1 = 7;
    for (let j = 0; j <= B1; j++) for (let k = 0; k <= A1; k++) {
      const th = j / B1 * 1.5, a = k / A1 * TAU, x = Math.sin(th) * Math.cos(a), y = Math.sin(th) * Math.sin(a), z = Math.cos(th), hi = sp.skin ? .27 : .46;
      const p = C.clone().addScaledVector(tx, x * er).addScaledVector(tu, y * er).addScaledVector(n, z * er * hi), m = tx.clone().multiplyScalar(x).addScaledVector(tu, y).addScaledVector(n, z * (sp.skin ? 1.9 : 1.3)).normalize();
      put(p.x, p.y, p.z * s, [x, y, 1, s]); nor.push(m.x, m.y, m.z * s);
    }
    for (let j = 0; j < B1; j++) for (let k = 0; k < A1; k++) { const a = base + j * (A1 + 1) + k, q = [a, a + A1 + 1, a + 1, a + 1, a + A1 + 1, a + A1 + 2]; idx.push(...(s > 0 ? q : q.reverse())); }
  }
  /* cory barbels */
  if (sp === SP.cory) for (const s of [1, -1]) for (const [dx, dz, l] of [[.012, .5, .05], [-.004, .9, .04]]) {
    const o = [.488, -.05, s * .014], base = pos.length / 3;
    for (let j = 0; j <= 4; j++) { const q = j / 4, x = o[0] + dx * q * 1.6, y = o[1] - l * q, z = o[2] + s * dz * l * q; put(x - .004 * (1 - q), y, z); put(x + .004 * (1 - q), y, z); nor.push(0, .3, s, 0, .3, s); if (j) { const a = base + j * 2 - 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  }
  const g = geo(pos, nor, idx, { uv: [uv, 2], aE: [ex, 4] });
  return g;
};
const finGeo = sp => {
  const pos = [], uv = [], f = [], hin = [], idx = [], NX = 56, NY = 18, X1 = sp.pts[sp.pts.length - 1][0];
  /* ray fins: a surface ruled between a root line on the body and the free edge. aF = [height off the body, fin, rays, distance out] */
  if (sp.fins) for (const [id, rays, root, edge, bow] of sp.fins) {
    const NU = id === 5 ? 5 : id === 3 ? 14 : 26, NV = id === 5 ? 3 : 7, base = pos.length / 3, W = NV + 1;
    for (let i = 0; i <= NU; i++) {
      const u = i / NU, a = along(root, u), b = along(edge, u), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, k = bow * (id === 6 ? (1 - 2 * u) : 1 - u);
      for (let j = 0; j <= NV; j++) { const v = j / NV, o = Math.sin(v * Math.PI) * k, x = a[0] + dx * v + dy / l * -o * (id === 6 ? 1 : 0), y = a[1] + dy * v + (id === 6 ? -dx / l : 1) * o; pos.push(x, y, 0); uv.push(u, v); f.push(id === 6 ? 0 : y - a[1], id, rays, v); hin.push(0, 0, 0); if (i && j) { const c = base + (i - 1) * W + j - 1, d = c + W; idx.push(c, d, c + 1, c + 1, d, d + 1); } }
    }
  }
  else for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) {
    const x = .5 - i / NX, y = sp.yc - .25 + j / NY * .5, [t, b] = prof(sp, Math.max(x, X1)), wt = smooth(X1 - .03, X1 + .05, x);
    pos.push(x, y, 0); uv.push(x + .5, j / NY); f.push((y > t ? y - t : y < b ? y - b : 0) * wt, 0, 0, 0); hin.push(0, 0, 0);
    if (i && j) { const a = (i - 1) * (NY + 1) + j - 1, c = a + NY + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  }
  /* paired fins as fans: aF = [spread, part, side, radius] */
  const fan = (h, len, spread, part) => {
    const [t, b, w] = prof(sp, h[0]), mid = (t + b) / 2, k = clamp((h[1] - mid) / (h[1] > mid ? t - mid : mid - b), -1, 1), z = w * Math.sqrt(1 - k * k) * (1 - sp.keel * Math.max(0, -k)) * .92;
    for (const s of [1, -1]) {
      const base = pos.length / 3, S = sp.skin ? 12 : 8, J = sp.skin ? 5 : 3;
      for (let i = 0; i <= S; i++) for (let j = 0; j <= J; j++) {
        const q = i / S, r = j / J, a = (q - .5) * spread / len * 2.2 - (part === 1 ? .12 : sp.skin ? .5 : .75), L = len * r * (sp.skin ? (.52 + .48 * Math.pow(q, .8)) * (1 - .22 * smooth(.8, 1, q)) : 1 - .45 * q * q);
        pos.push(L * Math.cos(a), L * Math.sin(a), 0); uv.push(q, r); f.push(q, part, s, r); hin.push(h[0], h[1], z * s);
        if (i && j) { const c = base + (i - 1) * (J + 1) + j - 1, d = c + J + 1; idx.push(c, d, c + 1, c + 1, d, d + 1); }
      }
    }
  };
  fan(sp.pec, sp.pec[2], sp.pec[3], 1); fan(sp.pel, sp.pel[2], sp.pel[3], 2);
  return geo(pos, pos.map((_, i) => i % 3 === 2 ? 1 : 0), idx, { uv: [uv, 2], aF: [f, 4], aHi: [hin, 3] });
};

/* ---------- painting ---------- */
const canvas = yc => {
  const c = document.createElement('canvas'); c.width = TW; c.height = TH;
  const g = c.getContext('2d'); g.setTransform(TW, 0, 0, -TW, TW / 2, (yc + .25) * TW); g.lineCap = g.lineJoin = 'round'; return g;
};
const tex = (g, srgb) => { const t = new THREE.CanvasTexture(g.canvas); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
const fill = (g, c) => { g.fillStyle = c; g.fillRect(-.6, -.6, 1.2, 1.2); };
const lg = (g, y0, y1, ...st) => { const l = g.createLinearGradient(0, y0, 0, y1); st.forEach(([p, c]) => l.addColorStop(p, c)); return l; };
const rg = (g, x, y, r, ...st) => { const l = g.createRadialGradient(x, y, 0, x, y, r); st.forEach(([p, c]) => l.addColorStop(p, c)); return l; };
/* a band following y = mid(x) with half thickness w(x) */
const band = (g, x0, x1, mid, w, c) => {
  g.beginPath(); for (let i = 0; i <= 40; i++) { const x = mix(x0, x1, i / 40); g.lineTo(x, mid(x) + w(x)); }
  for (let i = 40; i >= 0; i--) { const x = mix(x0, x1, i / 40); g.lineTo(x, mid(x) - w(x)); } g.closePath(); g.fillStyle = c; g.fill();
};
const scales = (g, sp, x0, x1, s, dark, light) => {
  for (let i = 0, x = x0; x > x1; x -= s * .86, i++) for (let y = -.3; y < .2; y += s) {
    const Y = y + (i % 2) * s / 2, [t, b] = prof(sp, x); if (Y > t + .01 || Y < b - .01) continue;
    g.lineWidth = s * .13; g.strokeStyle = dark; g.beginPath(); g.arc(x + s * .3, Y, s * .58, 2.2, 4.08); g.stroke();
    g.fillStyle = light; g.beginPath(); g.ellipse(x + s * .1, Y, s * .22, s * .32, 0, 0, TAU); g.fill();
  }
};
const gill = (g, x, y, h, c) => { g.strokeStyle = c; g.lineWidth = .005; g.beginPath(); g.ellipse(x + .05, y, .06, h, 0, 2.05, 4.25); g.stroke(); };
const mouth = (g, x, y, c, a = -.12) => { g.strokeStyle = c; g.lineWidth = .0045; g.beginPath(); g.moveTo(.505, y); g.quadraticCurveTo(x + .02, y + a * .06, x, y + a * .16); g.stroke(); };
const blotch = (g, n, x0, x1, y0, y1, r, c) => { g.fillStyle = c; for (let i = 0; i < n; i++) { g.beginPath(); g.arc(rr(x0, x1), rr(y0, y1), r * rr(.4, 1), 0, TAU); g.fill(); } };
/* a rayed fin: polygon base a->b fanning to tips c->d */
const fin = (g, a, b, tips, fillC, rayC, n = 14) => {
  g.beginPath(); g.moveTo(...a); { const q = [a, ...tips, b]; for (let i = 1; i < q.length - 1; i++) { const p = q[i], o = q[i - 1], z = q[i + 1], k = .24; g.lineTo(mix(p[0], o[0], k), mix(p[1], o[1], k)); g.quadraticCurveTo(p[0], p[1], mix(p[0], z[0], k), mix(p[1], z[1], k)); } } g.lineTo(...b); g.closePath(); g.fillStyle = fillC; g.fill();
  g.save(); g.clip(); g.strokeStyle = rayC; g.lineWidth = .0024;
  for (let i = 0; i <= n; i++) { const t = i / n, q = t * (tips.length - 1), k = Math.min(tips.length - 2, q | 0), f = q - k, e = [mix(tips[k][0], tips[k + 1][0], f), mix(tips[k][1], tips[k + 1][1], f)], s = [mix(a[0], b[0], t), mix(a[1], b[1], t)]; g.beginPath(); g.moveTo(...s); g.quadraticCurveTo((s[0] + e[0]) / 2, (s[1] + e[1]) / 2 + .003, ...e); g.stroke(); }
  g.restore();
};
/* forked tail with softly curved lobes */
const tail = (g, x, h, len, spread, notch, fillC, rayC) => {
  const lobe = s => { g.beginPath(); g.moveTo(x + .03, 0); g.lineTo(x + .02, s * h); g.quadraticCurveTo(x - len * .45, s * (h + spread * .55), x - len, s * (h + spread)); g.quadraticCurveTo(x - len * .92, s * (h + spread * .5), x - len * notch, 0); g.closePath(); };
  for (const s of [1, -1]) { lobe(s); g.fillStyle = fillC; g.fill(); g.save(); lobe(s); g.clip(); g.strokeStyle = rayC; g.lineWidth = .0022; for (let i = 0; i <= 11; i++) { const t = i / 11; g.beginPath(); g.moveTo(x + .02, s * h * t); g.quadraticCurveTo(x - len * .4, s * (h + spread * .4) * t, x - len * 1.05, s * (h + spread * 1.05) * t); g.stroke(); } g.restore(); }
};

const paint = {
  cory(b, m, f, sp) {
    fill(b, lg(b, .16, -.1, [0, '#4a3d28'], [.3, '#8d7c55'], [.65, '#c5b27c'], [1, '#e6d6a6']));
    scales(b, sp, .22, -.28, .03, 'rgba(40,30,15,.18)', 'rgba(255,250,220,.05)');
    /* dark spots in rows along the flank, running together towards the tail */
    for (let r = -4; r < 8; r++) for (let x = .27; x > -.3; x -= .021) {
      const sq = mix(1, .3, smooth(.2, -.28, x)), y = .012 + r * .0225 * sq + .003 * Math.sin(x * 60 + r), [t, u] = prof(sp, x); if (y > t || y < u + .03 * smooth(-.1, .2, x)) continue;
      b.fillStyle = `rgba(30,23,15,${rr(.75, .95)})`; b.beginPath(); b.ellipse(x + rr(-.002, .002), y, rr(.009, .0135), .0068 * mix(1, .6, 1 - sq), 0, 0, TAU); b.fill();
    }
    band(b, .23, -.29, x => .017, x => .0025, 'rgba(25,18,10,.5)');
    /* dark head with pale spots */
    b.fillStyle = lg(b, .12, -.08, [0, '#241b12'], [.7, '#4a3a24'], [1, '#a18a5a']); b.beginPath(); b.moveTo(.3, .18); b.quadraticCurveTo(.215, .03, .3, -.085); b.lineTo(.52, -.12); b.lineTo(.52, .18); b.closePath(); b.fill();
    for (let i = 0, x = .28; x < .5; x += .02, i++) for (let y = -.07; y < .15; y += .0215) { b.fillStyle = `rgba(243,233,196,${rr(.8, 1)})`; b.beginPath(); b.arc(x + rr(-.003, .003), y + (i % 2) * .0108 + rr(-.003, .003), rr(.0042, .0066), 0, TAU); b.fill(); }
    b.strokeStyle = 'rgba(210,160,120,.8)'; b.lineWidth = .008; b.beginPath(); b.moveTo(.505, -.046); b.lineTo(.47, -.06); b.stroke();
    fill(m, '#000'); band(m, .45, -.28, x => -.02, x => .05, 'rgb(0,70,0)'); band(m, .32, .1, x => .03, x => .03, 'rgb(0,95,0)');
    const D = 'rgba(38,28,16,.85)';
    fin(f, [.2, .15], [.03, .112], [[.13, .268], [.085, .245], [-.012, .148]], 'rgba(205,185,130,.42)', 'rgba(230,215,170,.6)', 8);
    fin(f, [-.03, -.082], [-.12, -.06], [[-.09, -.15], [-.13, -.135], [-.15, -.08]], 'rgba(225,190,110,.45)', 'rgba(240,220,170,.6)', 7);
    fin(f, [-.13, .068], [-.17, .058], [[-.17, .115], [-.195, .09]], 'rgba(205,185,130,.55)', D, 3);
    tail(f, -.28, .036, .2, .078, .52, 'rgba(210,190,140,.38)', 'rgba(235,220,180,.55)');
    f.globalCompositeOperation = 'source-atop'; f.fillStyle = D;
    for (let c = 0; c < 6; c++) for (let y = -.13; y < .13; y += .017) { f.beginPath(); f.ellipse(-.315 - c * .031 + Math.abs(y) * -.35, y, .0085, .0055, 0, 0, TAU); f.fill(); }
    for (let c = 0; c < 6; c++) for (let q = 0; q < 6; q++) { f.beginPath(); f.arc(.165 - c * .024 - q * .012, .15 - c * .006 + q * .022, .0062, 0, TAU); f.fill(); }
    f.globalCompositeOperation = 'source-over'; f.strokeStyle = 'rgba(245,150,50,.9)'; f.lineWidth = .006; f.beginPath(); f.moveTo(.2, .15); f.lineTo(.132, .264); f.stroke();
  },
  hatchet(b, m, f, sp) {
    fill(b, lg(b, .07, -.28, [0, '#5c5628'], [.12, '#8c8340'], [.2, '#d9cb7c'], [.3, '#a79d78'], [1, '#cfc7a4']));
    scales(b, sp, .3, -.26, .022, 'rgba(50,40,20,.16)', 'rgba(255,255,235,.08)');
    band(b, .4, -.29, x => .03 - .012 * smooth(.3, -.2, x), x => .0065, '#f2e08a'); band(b, .39, -.3, x => .014 - .01 * smooth(.3, -.2, x), x => .008, '#2b2114');
    /* marbling: oblique dark bands over the deep keel */
    const D = 'rgba(48,33,20,.88)';
    for (const [x0, y0, x1, y1, w] of [[.34, -.02, .27, -.24, .02], [.27, -.05, .1, -.3, .032], [.17, -.03, -.0, -.22, .024], [.09, -.01, -.07, -.11, .015], [.4, -.05, .36, -.17, .013]]) {
      b.strokeStyle = D; for (let i = 0; i < 26; i++) { const t = i / 26; b.lineWidth = w * rr(.5, 1.2) * (1 - .4 * t); b.beginPath(); b.moveTo(mix(x0, x1, t) + rr(-.008, .008), mix(y0, y1, t)); b.lineTo(mix(x0, x1, t + .06) + rr(-.008, .008), mix(y0, y1, t + .06)); b.stroke(); }
    }
    blotch(b, 60, -.05, .33, -.26, -.02, .006, 'rgba(48,33,20,.6)'); blotch(b, 50, .0, .3, -.24, -.03, .006, 'rgba(240,235,205,.4)');
    gill(b, .315, -.04, .08, 'rgba(40,30,20,.6)'); mouth(b, .47, .018, 'rgba(30,22,12,.9)', -.5);
    fill(m, '#000'); band(m, .44, -.1, x => -.12, x => .13 * smooth(-.12, .15, x), 'rgb(0,150,0)'); band(m, .4, -.29, x => .03 - .012 * smooth(.3, -.2, x), x => .009, 'rgb(0,230,0)');
    fin(f, [-.03, .058], [-.12, .047], [[-.1, .155], [-.135, .14], [-.17, .08]], 'rgba(225,230,210,.08)', 'rgba(240,240,225,.3)', 10);
    fin(f, [.02, -.215], [-.2, -.026], [[-.045, -.275], [-.1, -.175], [-.245, -.06]], 'rgba(225,228,205,.09)', 'rgba(240,240,220,.32)', 28);
    f.save(); f.translate(0, .008); tail(f, -.265, .028, .21, .08, .42, 'rgba(220,225,205,.08)', 'rgba(240,240,225,.32)'); f.restore();
  }
};

/* ---------- materials ---------- */
const swim = `
attribute vec4 iP,iQ,iA,iB;
vec3 spine(vec3 p,inout vec3 n){
  float s=.5-p.x, w=5.4, a=iA.y;
  float e=.13-.34*s+1.12*s*s, de=-.34+2.24*s, ph=iA.x-s*w;
  float z=a*e*sin(ph), dz=a*(de*sin(ph)-w*e*cos(ph));
  p.z+=z; n=normalize(vec3(n.x+n.z*dz,n.y,n.z));
  float k=abs(iA.z)<.002?.002:iA.z, t=p.x-.1, c=cos(k*t), q=sin(k*t);
  p=vec3(.1+q/k-p.z*q,p.y,(1.-c)/k+p.z*c); n=vec3(n.x*c-n.z*q,n.y,n.x*q+n.z*c);
  return p;
}`;
const fishLight = `
float lum(vec3 c){ return dot(c,vec3(.3,.55,.15)); }`;
A.fishMats = [];
/* tetras and rasboras: everything about their skin is computed from body coordinates */
const tetraBody = sp => mat({
  side: THREE.FrontSide,
  decl: 'varying vec3 vL,vD; varying vec4 vE; varying vec2 vS;', vdecl: swim + 'attribute vec4 aE;',
  v: 'vL=position; vE=aE; vS=iB.zw; vec3 q=spine(position,N); P=iP.xyz+qr(iQ,q*iP.w); N=qr(iQ,N); vD=qr(iQ,vec3(1.,0.,0.));',
  fdecl: A.tetra.common,
  f: `
    if(vE.z>.5){
      vec2 b=vE.xy; float r=length(b), fw=max(fwidth(r),.012); vec3 sun=sunAt(vP), hv=normalize(E+uL);
      vec2 look=b-vec2(.05,-.02-vS.y*.9); float pr=length(look*vec2(1.-.10*step(0.,look.x),1.)), noi=texture2D(uNoi,b*.21+.3).r;
      ${sp.iris}
      float ang=atan(look.y,look.x); iris*=.80+.34*noi+.10*sin(ang*34.+noi*5.)*(1.-smoothstep(.05,.2,fw)); iris*=1.+1.1*exp(-sq((pr-.60)*22.)); iris*=1.-.86*smoothstep(.68,.93,r);
      vec3 a=mix(vec3(.004,.005,.008),iris,smoothstep(.545-fw,.545+fw,pr)); a=mix(a,vec3(.030,.031,.034),smoothstep(.88,.97,r));
      a=mix(a,vec3(lum(a))*vec3(.8,.85,1.),uNight*.35); float sky=lum(uSky);
      col=a*(sun*.75+mix(uGnd,uSky,.7)*1.45);
      /* wet cornea: the bright window of the surface above, and the sun */
      vec3 rf=reflect(-E,N); col+=around(rf,sun)*(.03+.22*pow(1.-max(dot(N,E),0.),3.));
      col+=(uSky*.42+sun*.08)*smoothstep(.25,.13,length((b-vec2(.16,.36))*vec2(1.,1.35)))+sun*pow(max(dot(N,hv),0.),160.)*1.3;
    } else { ${sp.skin} }
    col=water(col,vP);`
});
const tetraFins = sp => mat({
  transparent: true,
  decl: 'varying vec2 vU,vS; varying vec4 vF;', vdecl: swim + 'attribute vec4 aF; attribute vec3 aHi;',
  v: `
    vU=uv; vF=aF; vS=iB.zw; vec3 p=position;
    if(aF.y>2.5){ float o=aF.x, er=iA.w; p.y-=o*(1.-er); p.x-=abs(o)*(1.-er)*.9; float tl=smoothstep(-.28,-.5,p.x)*step(5.5,aF.y); p.z+=o*.10*sin(iA.x-3.4)*iA.y*4.+tl*.03*sin(iA.x-7.2+p.y*4.)*(iA.y*5.); p.y*=1.-tl*.10*(1.-er); }
    else { float pc=step(aF.y,1.5), th=pc>.5?.42+iB.y*sin(iB.x+aF.z*.35-aF.w*.9):.24+.06*sin(iB.x*.5+aF.z); p=vec3(-position.x*cos(th),position.y,aF.z*position.x*sin(th))+aHi; }
    vec3 q=spine(p,N); P=iP.xyz+qr(iQ,q*iP.w); N=qr(iQ,N);`,
  fdecl: A.tetra.common,
  f: `
    float fin=vF.y, u=vU.x, v=vU.y, rays=fin>2.5?vF.z:10., f=u*rays, wd=fwidth(f), noi=texture2D(uNoi,vec2(u*.9+vS.x,v*.35)).g;
    /* soft rays: single at the root, forked further out, jointed, with a clear membrane between */
    float one=smoothstep(.34,.10,abs(fract(f)-.5)), two=smoothstep(.40,.12,abs(fract(f*2.)-.5)), fork=smoothstep(.38,.72,v);
    float ray=mix(one,two,fork); ray=mix(mix(.40,.46,fork),ray,1.-smoothstep(.22,.62,wd*(1.+fork))); ray*=.86+.14*sin(v*130.)*(1.-smoothstep(.01,.03,fwidth(v)));
    float lead=fin>5.5?smoothstep(.035,.0,min(u,1.-u)):smoothstep(.05,.0,fin<2.5?1.-u:u);
    ${sp.finSkin}
    a*=smoothstep(1.02,.90,v+(1.-ray)*.05+(noi-.5)*.05); alpha=clamp(a,0.,1.);
    if(alpha<.015) discard;
    if(dot(N,E)<0.) N=-N; vec3 sun=sunAt(vP);
    col=mix(tint,vec3(lum(tint))*vec3(.8,.85,1.),uNight*.35)*(sun*(.42+.4*abs(dot(N,uL)))+mix(uGnd,uSky,.65)*1.1); col=water(col,vP);`
});
const makeSpecies = (name, count) => {
  const sp = SP[name], uniforms = {};
  /* spend the draws the old painted skin used, so the forest generated after this keeps its composition */
  if (name === 'cardinal') for (let i = 0; i < 210; i++) R();
  if (!sp.skin) {
    const b = canvas(sp.yc), m = canvas(sp.yc), f = canvas(sp.yc); paint[name](b, m, f, sp);
    Object.assign(uniforms, { uMap: { value: tex(b, true) }, uMask: { value: tex(m, false) }, uFin: { value: tex(f, true) }, uPec: { value: new THREE.Vector4(...sp.pecCol) }, uPel: { value: new THREE.Vector4(...sp.pelCol) } });
  }
  const eye = {
    cory: 'mix(vec3(.18,.12,.06),vec3(.62,.42,.16),smoothstep(-.6,.6,y))',
    hatchet: 'mix(vec3(.24,.25,.21),vec3(.60,.48,.20),smoothstep(-.2,.6,y))'
  }[name], pupil = name === 'cory' ? '.62' : '.56';
  const body = sp.skin ? tetraBody(sp) : mat({
    uniforms, side: THREE.FrontSide,
    decl: 'varying vec2 vU; varying vec4 vE; varying vec2 vS;', vdecl: swim + 'attribute vec4 aE;',
    v: 'vU=uv; vE=aE; vS=iB.zw; vec3 q=spine(position,N); P=iP.xyz+qr(iQ,q*iP.w); N=qr(iQ,N);',
    fdecl: 'uniform sampler2D uMap,uMask;' + fishLight,
    f: `
      vec3 sun=sunAt(vP), hv=normalize(E+uL);
      if(vE.z>.5){
        float r=length(vE.xy), y=vE.y; vec2 pc=vec2(.06,-vS.y*.9); float pr=length(vE.xy-pc);
        vec3 iris=${eye}; iris*=.75+.35*sin(atan(vE.y,vE.x)*18.)*.3;
        vec3 a=mix(iris,vec3(.006),smoothstep(${pupil}+.04,${pupil}-.04,pr)); a=mix(a,vec3(.03,.03,.028),smoothstep(.86,1.,r));
        float sky=dot(uSky,vec3(.33));
        col=a*(sun*.75+mix(uGnd,uSky,.7)*1.5)+pow(max(dot(N,hv),0.),70.)*sun*1.1+smoothstep(.24,.12,length(vE.xy-vec2(.2,.4)))*(sky*.5+.03);
      } else {
        vec4 t=texture2D(uMap,vU), k=texture2D(uMask,vU);
        float ny=dot(N,E), up=clamp(N.y*.5+.5,0.,1.);
        vec3 alb=t.rgb*(.92+.16*vS.x); alb=mix(alb,vec3(lum(alb))*vec3(.8,.85,1.),uNight*.35);
        col=lit(alb,N,vP,.55+.45*up,.45);
        /* guanine: flanks act as soft mirrors for the water around them */
        vec3 rf=reflect(-E,N); vec3 env=mix(uScat*.55+uSky*.2,sun*.75+uSky*.8,smoothstep(-.1,.95,rf.y));
        col+=k.g*env*(.13+.5*pow(1.-max(ny,0.),2.))*mix(vec3(1.),alb*2.,.35);
        col+=k.g*pow(max(dot(N,hv),0.),18.)*sun*.7+pow(max(dot(N,hv),0.),40.)*sun*.12;
      }
      col=water(col,vP);`
  });
  const fins = sp.skin ? tetraFins(sp) : mat({
    uniforms, transparent: true,
    decl: 'varying vec2 vU; varying vec4 vF;', vdecl: swim + 'attribute vec4 aF; attribute vec3 aHi;',
    v: `
      vU=uv; vF=aF; vec3 p=position;
      if(aF.y<.5){ float o=aF.x, er=iA.w; p.y-=o*(1.-er); p.x-=abs(o)*(1.-er)*.9; float tl=smoothstep(-.26,-.5,p.x); p.z+=o*.10*sin(iA.x-3.4)*iA.y*4.+tl*.03*sin(iA.x-7.2+p.y*4.)*(iA.y*5.); }
      else { float pc=step(aF.y,1.5); float th=pc>.5?.42+iB.y*sin(iB.x+aF.z*.35-aF.w*.9):.30+.06*sin(iB.x*.5+aF.z);
        p=vec3(-position.x*cos(th),position.y-(1.-pc)*0.,aF.z*position.x*sin(th))+aHi; }
      vec3 q=spine(p,N); P=iP.xyz+qr(iQ,q*iP.w); N=qr(iQ,N);`,
    fdecl: 'uniform sampler2D uFin; uniform vec4 uPec,uPel;',
    f: `
      vec4 t;
      if(vF.y<.5) t=texture2D(uFin,vU);
      else { t=vF.y<1.5?uPec:uPel; float ray=abs(fract(vF.x*7.)-.5)*2.; t.a*=.55+.6*smoothstep(.55,1.,ray); t.a*=smoothstep(1.02,.86,vF.w+.1*ray); ${name === 'cory' ? 't=mix(t,vec4(1.,.36,.03,.95),smoothstep(.16,.05,vF.x)*step(vF.y,1.5)); t.a*=mix(1.,.55,smoothstep(.2,.7,vF.x));' : ''} }
      if(t.a<.015) discard;
      if(dot(N,E)<0.) N=-N;
      col=t.rgb*(sunAt(vP)*(.42+.4*abs(dot(N,uL)))+mix(uGnd,uSky,.65)*1.1); alpha=t.a; col=water(col,vP);`
  });
  body.depthTwin.side = THREE.DoubleSide;
  const at = {}; for (const k of ['iP', 'iQ', 'iA', 'iB']) { at[k] = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4); at[k].setUsage(THREE.DynamicDrawUsage); }
  const wrap = (g, mt) => { const ig = new THREE.InstancedBufferGeometry(); ig.index = g.index; for (const k in g.attributes) ig.setAttribute(k, g.attributes[k]); for (const k in at) ig.setAttribute(k, at[k]); ig.instanceCount = count; const me = new THREE.Mesh(ig, mt); me.frustumCulled = false; return me; };
  const bm = wrap(bodyGeo(sp), body), fm = wrap(finGeo(sp), fins); fm.renderOrder = 5;
  return { name, count, at, body: bm, fins: fm };
};
A.fish = { makeSpecies, prof };
}
