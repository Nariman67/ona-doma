// Осколки, пауки на стекле, скример, комната
import * as THREE from 'three';
import { rng, clamp, lerp, smooth, E, Q, calm } from './core.js';
import { slab, box, mat, panelled, relief } from './build.js';
import { Swarm } from './spider.js';

// ------------------------------------------------------------------ кадр, разбитый на объёмные осколки
export class Shards {
  constructor() { this.on = false; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(50, 1, .05, 30); this.u = { t: { value: null }, k: { value: 0 }, crack: { value: 0 }, asp: { value: 1 }, up: { value: 0 } }; }
  fit(G) { this.cam.aspect = G.film.aspect; this.cam.updateProjectionMatrix(); this.u.asp.value = G.film.aspect; }
  build(ix, iy, asp) {
    const r = rng(Math.floor(Math.random() * 1e6)), P = [], C = [], A = [], N = [], rings = [0, .07, .17, .31, .5, .78, 1.2, 1.9, 3], sp = Q.mobile ? 15 : 19, ang = []; for (let i = 0; i < sp; i++) ang.push((i + (r() - .5) * .7) / sp * 6.2832);
    const pt = rings.map((q, k) => ang.map((a, i) => { const b = a + (r() - .5) * .16 * (k > 1 ? 1 : 0), l = q * (1 + (r() - .5) * .36); return [ix * asp + Math.cos(b) * l, iy + Math.sin(b) * l]; }));
    const tri = (a, b, c) => { const m = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3], ax = [r() - .5, r() - .5, r() - .5], d = Math.hypot(m[0] - ix * asp, m[1] - iy), s = [r(), d, r()], T = .022, f = p => p.map((v, i) => m[i] + (v - m[i]) * .992); a = f(a); b = f(b); c = f(c); const v = (p, z, n) => { P.push(p[0], p[1], z); N.push(...n); C.push(m[0], m[1], ...s.slice(0, 1)); A.push(...ax, d); };
      v(a, 0, [0, 0, 1]); v(b, 0, [0, 0, 1]); v(c, 0, [0, 0, 1]); for (const [p, q] of [[a, b], [b, c], [c, a]]) { const n = [q[1] - p[1], p[0] - q[0], 0], L = Math.hypot(...n) || 1; n[0] /= L; n[1] /= L; v(p, 0, n); v(p, -T, n); v(q, 0, n); v(q, 0, n); v(p, -T, n); v(q, -T, n); } };
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < sp; i++) { const j = (i + 1) % sp, a = pt[k][i], b = pt[k][j], c = pt[k + 1][i], d = pt[k + 1][j]; if (k) r() < .5 ? (tri(a, c, b), tri(b, c, d)) : (tri(a, c, d), tri(a, d, b)); else tri(a, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4)); return g;
  }
  // текущий кадр застывает стеклом; x,y точка удара от -1 до 1
  async smash(G, S, { x = 0, y = 0, crack = .5, dur = 2.1, then, up = 0 } = {}) {
    G.film.grab(); this.fit(G); this.u.t.value = G.film.snap.texture; this.u.k.value = 0; this.u.crack.value = 0; this.u.up.value = up;
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); }
    this.m = this.m || new THREE.ShaderMaterial({
      uniforms: this.u, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 aC; attribute vec4 aA; uniform float k,crack,asp,up; varying vec2 vU; varying vec3 vN; varying float vS,vD;
        mat3 rot(vec3 a,float t){ a=normalize(a+1e-4); float c=cos(t),s=sin(t),o=1.-c; return mat3(o*a.x*a.x+c,o*a.x*a.y-a.z*s,o*a.z*a.x+a.y*s,o*a.x*a.y+a.z*s,o*a.y*a.y+c,o*a.y*a.z-a.x*s,o*a.z*a.x-a.y*s,o*a.y*a.z+a.x*s,o*a.z*a.z+c); }
        void main(){ float d=aA.w; float t=max(0.,k-d*.16-aC.z*.12); vU=vec2(position.x/asp,position.y)*.5+.5; vec3 c=vec3(aC.xy,0.); vec3 p=position-c; float w=crack*(.012+.03*aC.z);
          mat3 R=rot(aA.xyz,w*1.2+t*(2.2+aC.z*5.)); p=R*p; vN=R*normal; vec2 o=normalize(aC.xy+vec2(1e-3)); vec3 v=vec3(o*(.35+aC.z*.9),1.1+aC.z*2.6-d*.5); c+=v*t+vec3(0.,(up>.5?2.:-2.)*t*t*1.5,0.); c.z+=crack*(aC.z-.5)*.02; vS=aC.z; vD=d; gl_Position=projectionMatrix*viewMatrix*vec4(p+c,1.); }`,
      fragmentShader: `uniform sampler2D t; uniform float k,crack; varying vec2 vU; varying vec3 vN; varying float vS,vD; void main(){ vec3 c=texture2D(t,vU).rgb; float e=1.-abs(vN.z); float sp=pow(max(0.,dot(normalize(vN),normalize(vec3(.35,.6,.7)))),26.); float s=mix(1.,.72+.6*vS,crack); c=c*s+vec3(.5,.55,.6)*sp*.35*step(.001,k)+vec3(.55,.62,.68)*step(.6,e)*.28; gl_FragColor=vec4(c,1.); }`
    });
    this.mesh = new THREE.Mesh(this.build(x, y, G.film.aspect), this.m); this.mesh.frustumCulled = false; this.scene.add(this.mesh); this.cam.position.z = 1 / Math.tan(25 * Math.PI / 180);
    G.film.overlay = this; this.on = true; S.play('pop', { v: .9, rate: .7 }); G.shake(.4); await G.tween(.12, q => { this.u.crack.value = q; }, E.out3); then && then(); await G.wait(crack);
    S.play('shatter', { v: 1 }); S.play('boom', { v: .6 }); G.buzz([40, 30, 90]); G.shake(.7); await G.tween(dur, q => { this.u.k.value = q * dur; }); this.on = false; G.film.overlay = null;
  }
}

// ------------------------------------------------------------------ пауки бегут по стеклу камеры
export class Lens {
  constructor() { this.on = false; this.a = Q.mobile ? 13 : 20; this.b = Q.mobile ? 40 : 70; this.n = this.a + this.b; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(50, 1, .05, 30); this.hi = new Swarm(this.a, false, true); this.lo = new Swarm(this.b, false); const l = new THREE.PointLight(0xffe2c4, 1.5, 6, 1.4), m = new THREE.PointLight(0x7a1a0c, 2.2, 6, 1.4); l.position.set(.7, .9, 1.2); m.position.set(-.9, -1, .8); this.scene.add(this.hi.mesh, this.lo.mesh, l, m, new THREE.HemisphereLight(0x8a8f99, 0x2a0c08, .12)); }
  fit(G) { this.cam.aspect = G.film.aspect; this.cam.updateProjectionMatrix(); }
  async cover(G, dur = 2.2) {
    this.fit(G); this.cam.position.z = 1 / Math.tan(25 * Math.PI / 180); G.film.overlay = this; this.on = true; const r = rng(5), a = G.film.aspect, it = [], up = new THREE.Vector3(0, 0, -1), p = new THREE.Vector3(), f = new THREE.Vector3();
    for (let i = 0; i < this.n; i++) { const big = i < this.a, s = big ? .42 + r() * .36 : .10 + r() * .16, side = r() * 6.2832, e = [Math.cos(side) * (a + s * 1.4), Math.sin(side) * (1 + s * 1.4)], t = r() * 6.2832, q = big ? Math.sqrt((i + .5) / this.a) : 1, g = big ? [Math.cos(i * 2.4) * q * a * .85, Math.sin(i * 2.4) * q * .88] : [(r() * 2 - 1) * a, (r() * 2 - 1)]; it.push({ s, e, g, d: big ? .16 + (1 - q) * .42 + r() * .08 : r() * .6, sp: .24 + r() * .18, z: big ? .10 + i * .012 : r() * .05, w: r() * 9 + t }); }
    await G.tween(dur, k => { it.forEach((o, i) => { const S = i < this.a ? this.hi : this.lo, j = i < this.a ? i : i - this.a, q = clamp((k - o.d) / o.sp); if (q <= 0) return S.kill(j); const e = E.out2(q), wob = Math.sin(q * 7 + o.w) * .07; p.set(lerp(o.e[0], o.g[0], e) + wob, lerp(o.e[1], o.g[1], e), o.z); f.set(o.g[0] - o.e[0] + Math.cos(q * 7 + o.w) * .3, o.g[1] - o.e[1], 0); S.set(j, p, up, f, o.s, G.time * 9 + o.w + e * 14, 1); }); this.hi.flush(G.time); this.lo.flush(G.time); G.u.dark.value = smooth(.80, 1, k); });
  }
  off(G) { this.on = false; G.film.overlay = null; }
}

// ------------------------------------------------------------------ скример: лицо летит в камеру
export function scream(name, { snd = 'scream1', depth = .55, k = .86, flip = false, bright = 1.1, tilt = 0, lift = 0, light = .85, glow = .34 } = {}) {
  const m = relief(name, { h: 1, depth, face: true, bright, flat: .25, rough: .6 }); m.visible = false; m.frustumCulled = false; m.castShadow = false; const ref = m;
  return {
    mesh: m,
    async run(G, S, { from = 4.6, hold = 1.05, v = 1, stay = false } = {}) {
      const c = G.cam, D = .62, vh = 2 * Math.tan(c.fov * Math.PI / 360), vw = vh * c.aspect, sc = Math.min(k * D * vh / ref.faceH, 1.02 * D * vw / (.80 * ref.faceH)); c.add(m); m.scale.setScalar(sc); m.visible = true; G.locked = true;
      S.hush(.05); S.play(snd, { v }); S.play('boom', { v: .85 * v }); G.buzz([60, 30, 220]); const U = G.u, t0 = G.time, z0 = flip ? Math.PI : 0; G.torch.want = .07; U.vig.value = .55;
      const set = (q, t) => { const e = E.in2(clamp(q)), j = calm ? .25 : 1, h = Math.floor(t * 26), a = Math.sin(h * 12.9) * .5 + Math.sin(h * 5.3) * .5, b = Math.sin(h * 7.7 + 2) * .6; m.position.set(a * .022 * j, lift * sc + b * .02 * j + (flip ? (1 - e) * 1.6 : (1 - e) * -.5), lerp(-from, -D, e)); m.rotation.set(b * .07 * j, a * .10 * j, z0 * (1 - E.back(clamp((t - .42) / .16))) + tilt + a * .06 * j); m.scale.setScalar(sc * (1 + .10 * clamp((t - .16) / 1.2))); const f = clamp(q); G.low.intensity = light * f; m.material.emissiveIntensity = glow * f; U.red.value = .55 * f; U.glitch.value = (.62 - .4 * clamp(t - .2)) * f; U.aber.value = .011 * f; U.warp.value = .10 * f; };
      const n = .15 + hold; G.shake(1.5); await G.tween(n, (_, x) => { const t = G.time - t0; set(t / .15, t); if (t < hold * .7) G.shake(.75); });
      if (stay) return; G.u.dark.value = 1; this.off(G);
    },
    off(G) { m.visible = false; G.cam.remove(m); G.low.intensity = 0; Object.assign(G.u.red, { value: 0 }); G.u.glitch.value = 0; G.u.aber.value = 0; G.u.warp.value = 0; G.u.vig.value = 1; }
  };
}

// ------------------------------------------------------------------ комната с панелями
export function room(sc, { w = 2, h = 2.65, z0 = 2, z1 = -10, back = true, front = false, wains = .92, wall = {}, floor = {}, ceil = {}, wood = { c: 0x8a5548 }, pw = .66 } = {}) {
  const L = z0 - z1, zc = (z0 + z1) / 2, W = mat('wall', wall), D = mat('wood', wood), add = (o, x, y, z, rx = 0, ry = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, 0); sc.add(o); return o; };
  add(slab(L, h, W), -w / 2, h / 2, zc, 0, Math.PI / 2); add(slab(L, h, W), w / 2, h / 2, zc, 0, -Math.PI / 2); add(slab(w, L, mat('floor', floor)), 0, 0, zc, -Math.PI / 2); add(slab(w, L, mat('ceil', ceil)), 0, h, zc, Math.PI / 2);
  if (back) add(slab(w, h, W), 0, h / 2, z1); if (front) add(slab(w, h, W), 0, h / 2, z0, 0, Math.PI);
  for (const s of [-1, 1]) { add(box(.05, .13, L, D, false), s * (w / 2 - .02), .065, zc); add(box(.045, .09, L, D, false), s * (w / 2 - .015), h - .045, zc); }
  if (wains) {
    const n = Math.floor(L / pw), g = panelled(pw - .004, wains - .1, .012, [[-pw / 2 + .09, .10, pw - .18, wains - .32]], .012), inst = new THREE.InstancedMesh(g, D, n * 2), M = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1); inst.receiveShadow = true; inst.frustumCulled = false;
    for (let i = 0; i < n; i++) for (const s of [0, 1]) { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), s ? -Math.PI / 2 : Math.PI / 2); M.compose(new THREE.Vector3((s ? 1 : -1) * (w / 2 - .006), .1, z0 - (i + .5) * L / n), q, one); inst.setMatrixAt(i * 2 + s, M); } sc.add(inst);
    for (const s of [-1, 1]) add(slab(L, wains, D), s * (w / 2 - .004), wains / 2, zc, 0, -s * Math.PI / 2);
    for (const s of [-1, 1]) { add(box(.055, .045, L, D), s * (w / 2 - .022), wains, zc); }
  }
  sc.fog = new THREE.FogExp2(0x000000, .085); sc.background = new THREE.Color(0); return { W, D };
}
// точка на поверхности коридора: пол, стены, потолок. u от 0 до 1 по кругу
export function tube(u, w, h, p, n) { const T = 2 * (w + h); let s = ((u % 1) + 1) % 1 * T; if (s < w) { p.x = -w / 2 + s; p.y = 0; n.set(0, 1, 0); } else if ((s -= w) < h) { p.x = w / 2; p.y = s; n.set(-1, 0, 0); } else if ((s -= h) < w) { p.x = w / 2 - s; p.y = h; n.set(0, -1, 0); } else { s -= w; p.x = -w / 2; p.y = h - s; n.set(1, 0, 0); } }
