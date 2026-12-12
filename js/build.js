// Из чего построен дом: материалы, двери, рамы, паутина, объёмные фото
import * as THREE from 'three';
import { asset, rng, clamp, Q } from './core.js';
import { META } from './meta.js';

export const manager = new THREE.LoadingManager();
const TL = new THREE.TextureLoader(manager), cache = {}, left = { n: 0 };
export const loaded = async () => { const t = performance.now(); while (left.n > 0 && performance.now() - t < 20000) await new Promise(r => setTimeout(r, 20)); settle(); };
export function tex(p, srgb = true) {
  const k = p + srgb; if (cache[k]) return cache[k];
  left.n++; const fin = () => { left.n--; }, t = TL.load(asset(p), fin, undefined, fin); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Q.mobile ? 4 : 8; return cache[k] = t;
}
const M = {}, pending = [];
// name: wall floor ceil wood; m метров на один повтор
export function mat(name, o = {}) {
  const k = name + JSON.stringify(o); if (M[k]) return M[k]; const m = o.m || { wall: 1.7, floor: 2.2, ceil: 2.6, wood: 1.3 }[name];
  const t = [tex(`tex/${name}.webp`), tex(`tex/${name}_n.webp`, false), tex(`tex/${name}_r.webp`, false)].map(x => { const c = x.clone(); c.repeat.set(1 / m, 1 / m); pending.push([x, c]); return c; });
  return M[k] = new THREE.MeshStandardMaterial({ map: t[0], normalMap: t[1], roughnessMap: t[2], normalScale: new THREE.Vector2(o.n ?? 1, o.n ?? 1), color: o.c ?? 0xffffff, roughness: o.r ?? 1, metalness: 0, side: o.side ?? THREE.FrontSide });
}
export function settle() { for (const [a, c] of pending) { c.source = a.source; c.needsUpdate = true; } pending.length = 0; }

const uvm = (g, w, h) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w, u.getY(i) * h); return g; };
export function slab(w, h, m, sx = 1, sy = 1) { const o = new THREE.Mesh(uvm(new THREE.PlaneGeometry(w, h, sx, sy), w, h), m); o.receiveShadow = true; return o; }
export function box(w, h, d, m, shadow = true) {
  const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, D = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < 24; i++) { const [a, b] = D[i >> 2]; u.setXY(i, u.getX(i) * a, u.getY(i) * b); }
  const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; return o;
}
const rect = (P, x, y, w, h) => { P.moveTo(x, y); P.lineTo(x + w, y); P.lineTo(x + w, y + h); P.lineTo(x, y + h); P.closePath(); return P; };
// щит с филёнками: одна форма с отверстиями и фаской
export function panelled(w, h, t, holes, bev = .014) {
  const s = rect(new THREE.Shape(), -w / 2 + bev, bev, w - bev * 2, h - bev * 2);
  for (const [x, y, a, b] of holes) { const p = new THREE.Path(); p.moveTo(x, y); p.lineTo(x, y + b); p.lineTo(x + a, y + b); p.lineTo(x + a, y); p.closePath(); s.holes.push(p); }
  return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 4 });
}
const brass = () => new THREE.MeshStandardMaterial({ color: 0x9a7433, roughness: .34, metalness: .75 });
export function door(w = .94, h = 2.12, c = 0xb06a58) {
  const g = new THREE.Group(), hinge = new THREE.Group(), m = mat('wood', { c }), k = .115, iw = (w - k * 3) / 2;
  const holes = []; for (const [y, b] of [[.2, .62], [.98, .34], [1.46, .5]]) for (const i of [0, 1]) holes.push([-w / 2 + k + i * (iw + k), y, iw, b]);
  const leaf = new THREE.Mesh(panelled(w, h, .03, holes), m); leaf.castShadow = leaf.receiveShadow = true; leaf.position.x = w / 2; hinge.add(leaf);
  const back = box(w - .04, h - .04, .022, m); back.position.set(w / 2, h / 2, .012); hinge.add(back);
  for (const [x, y, a, b] of holes) { const p = new THREE.Mesh(panelled(a - .05, b - .05, .006, [], .012), m); p.position.set(w / 2 + x + a / 2, y + .025, .022); p.castShadow = p.receiveShadow = true; hinge.add(p); }
  const hm = brass(), hand = new THREE.Group(), plate = new THREE.Mesh(new THREE.CapsuleGeometry(.02, .13, 4, 12), hm); plate.scale.z = .3; hand.add(plate);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(.009, .011, .05, 10), hm); neck.rotation.x = Math.PI / 2; neck.position.set(0, .03, .025);
  const lever = new THREE.Group(), bar = new THREE.Mesh(new THREE.CapsuleGeometry(.0085, .095, 4, 10), hm); bar.rotation.z = Math.PI / 2; bar.position.x = -.045; lever.position.set(0, .03, .052); lever.add(bar);
  hand.add(neck, lever); hand.position.set(w - .065, 1.02, .052); hand.traverse(o => { o.castShadow = true; }); hinge.add(hand);
  hinge.position.x = -w / 2; g.add(hinge);
  const j = .1; for (const [x, y, a, b] of [[-w / 2 - j / 2, (h + j) / 2, j, h + j], [w / 2 + j / 2, (h + j) / 2, j, h + j], [0, h + j / 2, w + j * 2, j]]) { const o = box(a, b, .09, m); o.position.set(x, y, .01); g.add(o); }
  Object.assign(g, { hinge, lever, w, h }); return g;
}
export function frame(w, h, b = .075, c = 0x6b4a24) {
  const prof = [[0, 0], [0, .03], [.012, .046], [.026, .04], [.04, .05], [.058, .036], [.066, .02], [.075, .022], [.075, 0]].map(([x, z]) => [x * b / .075, z * b / .075 * .9]);
  const P = [], I = [], cor = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let s = 0; s < 4; s++) { const A = cor[s], B = cor[(s + 1) % 4]; for (let i = 0; i < prof.length - 1; i++) { const q = P.length / 3; for (const [c2, p] of [[A, prof[i]], [B, prof[i]], [A, prof[i + 1]], [B, prof[i + 1]]]) P.push(c2[0] * (w / 2 + b - p[0]), c2[1] * (h / 2 + b - p[0]), p[1]); I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const n = g.toNonIndexed(); n.computeVertexNormals();
  const o = new THREE.Mesh(n, new THREE.MeshStandardMaterial({ color: c, roughness: .56, metalness: .42, side: THREE.DoubleSide })); o.castShadow = o.receiveShadow = true; return o;
}

// ------------------------------------------------------------------ фото с настоящим рельефом
const depthOf = {};
export function photos(names) {
  return Promise.all(names.map(n => { const t = tex(`img/${n}.webp`); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return depthOf[n] ? 0 : new Promise((ok) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, i.width, i.height).data, a = new Float32Array(i.width * i.height); for (let k = 0; k < a.length; k++) a[k] = d[k * 4] / 255; depthOf[n] = { a, w: i.width, h: i.height }; ok(); }; i.onerror = () => { depthOf[n] = { a: new Float32Array([.5]), w: 1, h: 1 }; ok(); }; i.src = asset(`img/${n}_d.webp`); }); }));
}
const samp = (d, u, v) => { const x = clamp(u) * (d.w - 1), y = clamp(v) * (d.h - 1), i = x | 0, j = y | 0, a = Math.min(i + 1, d.w - 1), b = Math.min(j + 1, d.h - 1), p = x - i, q = y - j; return (d.a[j * d.w + i] * (1 - p) + d.a[j * d.w + a] * p) * (1 - q) + (d.a[b * d.w + i] * (1 - p) + d.a[b * d.w + a] * p) * q; };
// h высота в метрах, depth сила рельефа, face: начало координат в центре лица
export function relief(name, { h = 1, depth = .2, seg = Q.mobile ? 84 : 120, face = false, edge = 0, flat = .45, bright = 1, rough = .78 } = {}) {
  const [as, fx, fy, fh, cut] = META[name], d = depthOf[name], w = h * as, sx = Math.round(seg * Math.min(1, as)), sy = Math.round(seg * Math.min(1, 1 / as)), g = new THREE.PlaneGeometry(w, h, sx, sy), p = g.attributes.position, u = g.attributes.uv;
  const z0 = face ? samp(d, fx, fy) * depth : 0, ox = face ? (fx - .5) * w : 0, oy = face ? (.5 - fy) * h : 0;
  for (let i = 0; i < p.count; i++) { const a = u.getX(i), b = 1 - u.getY(i); let z = samp(d, a, b) * depth; if (edge) z *= Math.min(1, Math.min(a, 1 - a, b, 1 - b) / edge) ** .6; p.setXYZ(i, p.getX(i) - ox, p.getY(i) - oy, z - z0); }
  g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { let x = n.getX(i) * (1 - flat), y = n.getY(i) * (1 - flat), z = n.getZ(i) * (1 - flat) + flat; const L = Math.hypot(x, y, z); n.setXYZ(i, x / L, y / L, z / L); }
  const t = tex(`img/${name}.webp`), c = new THREE.Color(bright, bright, bright);
  const m = new THREE.MeshStandardMaterial({ map: t, color: c, roughness: rough, metalness: 0, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0, side: THREE.DoubleSide });
  if (cut) { m.alphaTest = .5; m.alphaToCoverage = true; }
  const o = new THREE.Mesh(g, m); o.castShadow = !!cut; o.receiveShadow = true;
  if (cut) o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: .5, side: THREE.DoubleSide });
  Object.assign(o, { W: w, H: h, faceH: fh * h, faceX: (fx - .5) * w, faceY: (.5 - fy) * h, photo: name }); return o;
}
// портрет в раме; swap меняет снимок, пока темно
export function portrait(a, b, w = .56) {
  const g = new THREE.Group(), A = relief(a, { h: w / META[a][0], depth: .09, edge: .1, bright: .95 }), h = Math.min(A.H, w * 1.36), fr = frame(w, h), back = new THREE.Mesh(new THREE.PlaneGeometry(w + .02, h + .02), new THREE.MeshStandardMaterial({ color: 0x0b0908, roughness: .9 }));
  const clipH = h / A.H; if (clipH < 1) { const p = A.geometry.attributes.position, u = A.geometry.attributes.uv; for (let i = 0; i < p.count; i++) { p.setY(i, p.getY(i) * clipH); u.setY(i, .5 + (u.getY(i) - .5) * clipH + (1 - clipH) * .25); } }
  fr.position.z = .004; back.position.z = .002; A.position.z = .008; g.add(fr, back, A); g.A = A; g.w = w; g.h = h;
  if (b) { const fh = h * .62, B = relief(b, { h: fh / META[b][3], depth: .34, face: true, bright: 1.1 }); B.position.set(0, h * .04, .13); clipBox(B, w, h); B.visible = false; g.add(B); g.B = B; }
  g.swap = v => { if (g.B) { g.A.visible = !v; g.B.visible = v; } }; return g;
}
// прячет всё, что вылезает за окно рамы
function clipBox(o, w, h) {
  const p = o.geometry.attributes.position, u = new THREE.Vector2(w / 2, h / 2), off = new THREE.Vector2(o.position.x, o.position.y);
  for (const m of [o.material, o.customDepthMaterial]) if (m) { m.onBeforeCompile = s => { s.uniforms.uBox = { value: u }; s.uniforms.uOff = { value: off }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vBx;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBx=position.xy;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vBx; uniform vec2 uBox,uOff;').replace('#include <map_fragment>', '#include <map_fragment>\nvec2 bq=abs(vBx+uOff); if(bq.x>uBox.x||bq.y>uBox.y) discard;'); }; m.customProgramCacheKey = () => 'clip'; }
  return p;
}

// ------------------------------------------------------------------ паутина: нити ловят свет фонарика
let WM; const WU = { lp: { value: new THREE.Vector3() }, ld: { value: new THREE.Vector3() }, k: { value: 0 }, amb: { value: .012 }, time: { value: 0 }, tint: { value: new THREE.Color(.86, .88, .9) } };
export function webTick(G) { const D = G.dust.material.uniforms; WU.lp.value = D.lp.value; WU.ld.value = D.ld.value; WU.k.value = G.torch.level; WU.time.value = G.time; }
const webMat = () => WM = WM || new THREE.ShaderMaterial({
  uniforms: WU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: 'uniform float time; varying vec3 vW; varying float vH; attribute float aH; void main(){ vec4 w=modelMatrix*vec4(position,1.); w.xyz+=vec3(sin(time*.9+w.y*3.),cos(time*.7+w.x*3.),0.)*.004; vW=w.xyz; vH=aH; gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: 'uniform vec3 lp,ld,tint; uniform float k,amb; varying vec3 vW; varying float vH; void main(){ vec3 d=vW-lp; float L=length(d); float c=smoothstep(.84,.97,dot(d/L,ld)); float s=pow(.5+.5*sin(vH*90.+dot(vW,vec3(31.,17.,23.))),6.); float b=(amb+c*k*(.16+s*1.1)/(1.+L*L*.22)); gl_FragColor=vec4(tint*b,1.); }'
});
export function web(R = 1, { spokes = 15, rings = 17, seed = 1, arc = 6.2832, a0 = 0, hole = 0, sag = .12 } = {}) {
  const r = rng(seed), P = [], H = [], S = [], full = arc > 6.2; const n = spokes + (full ? 0 : 1);
  for (let i = 0; i < n; i++) S.push({ a: a0 + arc * (i + (r() - .5) * .5 * (full || (i && i < n - 1) ? 1 : 0)) / spokes, l: R * (.82 + r() * .4), z: (r() - .5) * R * .16 });
  const pt = (s, t) => { const q = t * s.l; return [Math.cos(s.a) * q, Math.sin(s.a) * q, s.z * t * t]; }, line = (a, b, h) => { P.push(...a, ...b); H.push(h, h + .13); };
  for (const s of S) line(pt(s, hole), pt(s, 1), r());
  for (let k = 1; k <= rings; k++) { const t = hole + (1 - hole) * (k / rings) ** 1.15 * .93; for (let i = 0; i < (full ? n : n - 1); i++) { if (r() < .07) continue; const A = pt(S[i], t * (1 + (r() - .5) * .03)), B = pt(S[(i + 1) % n], t * (1 + (r() - .5) * .03)); let p = A; for (let j = 1; j <= 4; j++) { const q = j / 4, f = 1 - sag * 4 * q * (1 - q), c = [(A[0] + (B[0] - A[0]) * q) * f, (A[1] + (B[1] - A[1]) * q) * f, A[2] + (B[2] - A[2]) * q]; line(p, c, k * .37 + i * .11 + q * .1); p = c; } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(H, 1)); const o = new THREE.LineSegments(g, webMat()); o.frustumCulled = false; return o;
}
export function threads(list) { const P = [], H = []; list.forEach(([a, b, s = .04], i) => { let p = a; for (let j = 1; j <= 8; j++) { const q = j / 8, c = a.map((v, k) => v + (b[k] - v) * q); c[1] -= s * 4 * q * (1 - q); P.push(...p, ...c); H.push(i * .37 + q, i * .37 + q + .12); p = c; } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(H, 1)); const o = new THREE.LineSegments(g, webMat()); o.frustumCulled = false; return o; }

// ------------------------------------------------------------------ надпись, выцарапанная на стене
export function scrawl(text, { h = .3, color = '#1a0705', seed = 3, rough = 1, glow = 0, w = 1400 } = {}) {
  const r = rng(seed), c = document.createElement('canvas'), lines = text.split('\n'), fs = 230, lh = fs * .92; c.width = w; c.height = Math.ceil(lh * lines.length + fs * .35); const x = c.getContext('2d'); x.textBaseline = 'middle';
  lines.forEach((ln, li) => {
    x.font = `800 ${fs}px "Sofia Sans Extra Condensed"`; const W = [...ln].map(ch => x.measureText(ch).width + 7); let X = (w - W.reduce((a, b) => a + b, 0)) / 2; const Y = fs * .62 + li * lh;
    [...ln].forEach((ch, i) => { for (let k = 0; k < 7; k++) { x.save(); x.translate(X + W[i] / 2 + (r() - .5) * 9, Y + (r() - .5) * 13); x.rotate((r() - .5) * .07); x.scale(1 + (r() - .5) * .07, 1 + (r() - .5) * .1); x.textAlign = 'center'; x.globalAlpha = .34 + r() * .3; x.fillStyle = color; if (k < 3) x.fillText(ch, 0, 0); else { x.strokeStyle = color; x.lineWidth = 1 + r() * 3.4; x.strokeText(ch, 0, 0); } x.restore(); } X += W[i]; });
  });
  x.globalCompositeOperation = 'destination-out'; x.globalAlpha = 1; for (let i = 0; i < 900; i++) { x.strokeStyle = `rgba(0,0,0,${r() * .75})`; x.lineWidth = .5 + r() * 2.6; const a = r() * c.width, b = r() * c.height, l = 12 + r() * 90, t = -1.2 + (r() - .5) * .9; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(t) * l, b + Math.sin(t) * l); x.stroke(); }
  x.globalCompositeOperation = 'source-over'; for (let i = 0; i < 9 * rough; i++) { const a = w * (.2 + r() * .6), b = lh * lines.length * (.6 + r() * .3); x.strokeStyle = color; x.globalAlpha = .5; x.lineWidth = 1 + r() * 4; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (r() - .5) * 8, b + 30 + r() * 90); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 }); if (glow) { m.emissive = new THREE.Color(0xffffff); m.emissiveMap = t; m.emissiveIntensity = glow; }
  const H = h * c.height / fs, o = new THREE.Mesh(new THREE.PlaneGeometry(H * w / c.height, H), m); o.receiveShadow = true; return o;
}
// кокон: то, что осталось от гостей
export function cocoon(h = 1.2, seed = 1) {
  // силуэт человека вниз головой: голова, плечи, бёдра, связанные ноги
  const r = rng(seed), K = [[0, .004], [.02, .045], [.07, .078], [.13, .080], [.18, .060], [.23, .085], [.30, .142], [.38, .150], [.50, .118], [.58, .122], [.70, .092], [.84, .062], [.93, .034], [1, .012]], at = t => { let i = 0; while (i < K.length - 2 && K[i + 1][0] < t) i++; const q = clamp((t - K[i][0]) / (K[i + 1][0] - K[i][0])), e = q * q * (3 - 2 * q); return (K[i][1] + (K[i + 1][1] - K[i][1]) * e) * h; };
  const sh = (a, t) => at(t) * (1 + .13 * Math.cos(a * 2) * (t > .2 && t < .6 ? 1 : .3) + .05 * Math.sin(a * 3 + t * 11 + seed)), pts = []; for (let i = 0; i <= 70; i++) pts.push(new THREE.Vector2(1, i / 70));
  const g = new THREE.LatheGeometry(pts, 40), p = g.attributes.position, C = []; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), t = p.getY(i), w = Math.sin(a * 2 + t * 70) * .5 + Math.sin(-a * 3 + t * 113 + seed) * .5, R = sh(a, t) * (1 + .035 * w); p.setXYZ(i, Math.cos(a) * R, (t - 1) * h, Math.sin(a) * R); const c = .16 + .10 * w + .10 * Math.sin(t * 9 + a * 2 + seed) ** 2; C.push(c, c * .93, c * .80); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
  const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, normalMap: tex('tex/wood_n.webp', false), normalScale: new THREE.Vector2(1.2, 1.2) })); o.castShadow = o.receiveShadow = true;
  const P = [], H = []; for (let s = 0; s < 34; s++) { let a = r() * 6.28, t = r() * .96; const da = (r() < .5 ? 1 : -1) * .22, dt = (r() - .5) * .016, n = 16 + r() * 40; let q = null; for (let i = 0; i < n; i++) { if (t < .01 || t > .99) break; const R = sh(a, t) * 1.045 + .002, c = [Math.cos(a) * R, (t - 1) * h, Math.sin(a) * R]; if (q) { P.push(...q, ...c); H.push(s + i * .03, s + i * .03 + .03); } q = c; a += da; t += dt; } }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); lg.setAttribute('aH', new THREE.Float32BufferAttribute(H, 1)); const l = new THREE.LineSegments(lg, webMat()); l.frustumCulled = false; o.add(l); return o;
}
