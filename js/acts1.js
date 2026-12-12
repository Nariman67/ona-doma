// Титул, коридор, паучье гнездо
import * as THREE from 'three';
import { asset, rng, clamp, lerp, smooth, damp, E, Q } from './core.js';
import { mat, slab, box, door, portrait, relief, web, threads, scrawl, cocoon, webTick, tex } from './build.js';
import { heroSpider, Swarm } from './spider.js';
import { room, scream, tube } from './fx.js';
import { NAME } from './name.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ================================================================== ИМЯ, ВЫРВАННОЕ ИЗ СТЕНЫ
const sdf = {};
export function loadName() { return Promise.all(['wide', 'tall'].map(k => new Promise(ok => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'), w = c.width = i.width >> 1, h = c.height = i.height >> 1, x = c.getContext('2d'); x.drawImage(i, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, a = new Float32Array(w * h); for (let j = 0; j < a.length; j++) a[j] = d[j * 4] / 255; sdf[k] = { a, w, h }; ok(); }; i.onerror = ok; i.src = asset(`tex/name_${k}.webp`); }))); }
const eAt = (k, u, v) => { const d = sdf[k]; if (!d || u < 0 || v < 0 || u >= 1 || v >= 1) return 1; return d.a[(v * d.h | 0) * d.w + (u * d.w | 0)]; };

function nameWall(k) {
  const g = new THREE.Group(), N = NAME[k], asp = N.aspect, map = tex(`tex/name_${k}.webp`, false); map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  const layer = (m, cut, z, paper) => {
    const u = { nameMap: { value: map }, uAsp: { value: asp }, uCut: { value: cut } }, hook = s => {
      Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vNm; uniform float uAsp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvNm=vec2(position.x/uAsp,position.y)+.5;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vNm; uniform sampler2D nameMap; uniform float uCut,uAsp; float nE(vec2 p){ return (p.x<0.||p.y<0.||p.x>1.||p.y>1.)?1.:texture2D(nameMap,p).r; }')
        .replace('#include <map_fragment>', `#include <map_fragment>\nfloat eN=nE(vNm); if(eN<uCut) discard; ${paper ? 'float tr=smoothstep(uCut+.10,uCut+.045,eN+.05*(diffuseColor.g-.2)); diffuseColor.rgb=mix(diffuseColor.rgb*mix(.45,1.,smoothstep(uCut,uCut+.34,eN)),vec3(.33,.27,.19),tr*.85);' : 'diffuseColor.rgb*=mix(.25,.9,smoothstep(uCut+.16,uCut,eN));'}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nvec2 nd=vec2(.006/uAsp,.006); vec2 gr=vec2(nE(vNm+vec2(nd.x,0.))-nE(vNm-vec2(nd.x,0.)),nE(vNm+vec2(0.,nd.y))-nE(vNm-vec2(0.,nd.y))); normal=normalize(normal+vec3(gr*${paper ? '5.' : '-4.'}*smoothstep(uCut+.4,uCut,eN),0.));`);
    }; m.onBeforeCompile = hook; m.customProgramCacheKey = () => 'name' + paper;
    const o = slab(asp + 5, 5, m); const uv = o.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.5, uv.getY(i) * 2.5); o.position.z = z; o.castShadow = true;
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide, map }); dm.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vNm; uniform float uAsp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvNm=vec2(position.x/uAsp,position.y)+.5;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vNm; uniform sampler2D nameMap; uniform float uCut;').replace('#include <map_fragment>', 'if(!(vNm.x<0.||vNm.y<0.||vNm.x>1.||vNm.y>1.)&&texture2D(nameMap,vNm).r<uCut) discard;'); }; dm.customProgramCacheKey = () => 'nameD'; o.customDepthMaterial = dm; return o;
  };
  g.add(layer(mat('wall', { m: 1.75, k }).clone(), .5, 0, true), layer(mat('ceil', { m: 1.1, c: 0x7a6148, k, n: 1.6 }).clone(), .40, -.02, false)); g.children[1].castShadow = false;
  // лоскуты: бумага закручивается от краёв дыр
  const P = [], I = [], C = [], r = rng(21), G2 = (u, v) => { const d = .006, a = eAt(k, u + d, v) - eAt(k, u - d, v), b = eAt(k, u, v + d) - eAt(k, u, v - d), x = a / asp, y = -b, L = Math.hypot(x, y) || 1; return [x / L, y / L]; };
  for (const c of N.c) {
    const n = c.length / 2; let i = Math.floor(r() * 10);
    while (i < n - 8) {
      const len = Math.min(n - i, 10 + Math.floor(r() * r() * 46)), w = (.010 + r() * r() * .05) * (k === 'tall' ? .72 : 1), th = 1.5 + r() * 2.3, R = w / th, cols = 7, st = P.length / 3; let rows = 0;
      for (let j = 0; j <= len; j += 2) { const q = (i + j) % n, u = c[q * 2] / 4096, v = c[q * 2 + 1] / 4096, [nx, ny] = G2(u, v), pr = Math.sin(Math.PI * clamp(j / len)) ** .6 * (.75 + .5 * r()); for (let m = 0; m < cols; m++) { const f = m / (cols - 1), a = th * f, out = R * Math.sin(a) * pr - .002, z = R * (1 - Math.cos(a)) * pr + .0015; P.push((u - .5) * asp + nx * out, .5 - v + ny * out, z); const s = .55 + .45 * f + (r() - .5) * .12; C.push(.36 * s, .29 * s, .20 * s); } rows++; }
      for (let a = 0; a < rows - 1; a++) for (let m = 0; m < cols - 1; m++) { const q = st + a * cols + m; I.push(q, q + 1, q + cols, q + 1, q + cols + 1, q + cols); } i += len + 1 + Math.floor(r() * 12);
    }
  }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); fg.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); fg.setIndex(I); fg.computeVertexNormals();
  const fl = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide })); fl.castShadow = fl.receiveShadow = true; g.add(fl);
  // за стеной она: левый глаз за «А», правый за «Т»
  const [xa, xt, y] = k === 'wide' ? [.334, .666, .31] : [.318, .682, .355];
  const put = (n, ul, ur, v, spH, rad, col) => {
    const d0 = (xt - xa) * asp, h = d0 / spH, dep = .13, o = relief(n, { h, depth: h * dep, flat: .35, bright: .05 }), as = o.W / o.H, P0 = o.geometry.attributes.position, U0 = o.geometry.attributes.uv; let best = 9, ze = 0;
    for (let i = 0; i < P0.count; i++) { const q = Math.hypot(U0.getX(i) - ul, 1 - U0.getY(i) - v); if (q < best) { best = q; ze = P0.getZ(i); } }
    const z = -.05 - h * dep, D = 1 + Math.abs(z + ze) * 2.75 / 3; o.scale.setScalar(D); const mz = -.05 - h * dep * D; o.position.set(((xa + xt) / 2 - .5) * asp * D - ((ul + ur) / 2 - .5) * o.W * D, (.5 - y) * D - (.5 - v) * o.H * D, mz); o.castShadow = false;
    o.eu = { uA: { value: new THREE.Vector2(ul, 1 - v) }, uB: { value: new THREE.Vector2(ur, 1 - v) }, uAs: { value: as }, uRd: { value: rad * spH }, uE: { value: 1 }, uCo: { value: new THREE.Color(...col) } };
    o.material.onBeforeCompile = s => { Object.assign(s.uniforms, o.eu); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uA,uB; uniform float uAs,uRd,uE; uniform vec3 uCo;').replace('#include <emissivemap_fragment>', 'vec2 q1=(vMapUv-uA)*vec2(uAs,1.)/uRd,q2=(vMapUv-uB)*vec2(uAs,1.)/uRd; totalEmissiveRadiance=texture2D(map,vMapUv).rgb*uCo*uE*(exp(-dot(q1,q1))+exp(-dot(q2,q2)));'); }; o.material.customProgramCacheKey = () => 'eyes'; g.add(o); return o;
  };
  g.eyes = put('eyes', .4885, .6768, .1816, .2793, .235, [1.35, 1.5, 1.6]); g.clown = put('clown_car', .2533, .5133, .1875, .195, .95, [1.25, 1.4, 1.4]); g.clown.visible = false; const bl = new THREE.Mesh(new THREE.PlaneGeometry(12, 8), new THREE.MeshBasicMaterial({ color: 0 })); bl.position.z = -.9; g.add(bl);
  g.k = k; g.asp = asp; g.gate = V((xt - .5) * asp, .5 - y, 0); return g;
}

export function title(G, S) {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0); const W = { wide: nameWall('wide'), tall: nameWall('tall') }; sc.add(W.wide, W.tall);
  const red = new THREE.PointLight(0x8c1408, 0, 6, 1.6); sc.add(red, new THREE.HemisphereLight(0x8a7c5a, 0x3a1c0c, 1.05));
  const n = Q.mobile ? 16 : 26, sw = new Swarm(n); sc.add(sw.mesh); const big = heroSpider(); big.visible = false; sc.add(big); const r = rng(9), B = []; let cur = W.wide, S1 = 1, over = false, nextFlash = 6, bigAt = 2.2;
  const N3 = V(0, 0, 1), p = V(), f = V(), e = (x, y) => eAt(cur.k, x / cur.asp + .5, .5 - y);
  const born = (o, i, z) => { const c = NAME[cur.k].c, a = c[Math.floor(r() * c.length)], q = Math.floor(r() * a.length / 2); o.x = (a[q * 2] / 4096 - .5) * cur.asp; o.y = .5 - a[q * 2 + 1] / 4096; let b = 0; o.a = 0; for (let k = 0; k < 16; k++) { const t = k / 16 * 6.283, v = e(o.x + Math.cos(t) * .03, o.y + Math.sin(t) * .03); if (v > b) { b = v; o.a = t; } } o.t = -z; o.life = 4 + r() * 7; o.v = .09 + r() * .16; o.s = .022 + r() * r() * .035; o.ph = r() * 9; o.stop = 0; return o; };
  const walk = (o, dt) => { o.t += dt; if (o.t < 0) return 0; o.stop -= dt; if (o.stop < -1.5 - o.ph * .2) o.stop = .3 + r() * 1.1; const mv = o.stop > 0 ? 0 : 1; if (mv) { o.a += (Math.sin(G.time * 1.7 + o.ph * 7) * 1.5) * dt; const A = .045; if (o.t > .5 && e(o.x + Math.cos(o.a) * A, o.y + Math.sin(o.a) * A) < .56) o.a += 7 * dt * (o.ph > 4.5 ? 1 : -1); o.x += Math.cos(o.a) * o.v * dt; o.y += Math.sin(o.a) * o.v * dt; o.ph += o.v * dt / o.s * .55; } o.mv = damp(o.mv || 0, mv, 12, dt); return clamp(o.t * 3) * clamp((o.life - o.t) * 2); };
  const A = {
    name: 'title', scene: sc, len: 0, steps: false, torch: 34, bounce: .7, cone: .86,
    resize() { const a = G.film.aspect, k = a < .95 ? 'tall' : 'wide', hv = Math.tan(G.base.fov * G.vfov * Math.PI / 360) * 2 * 3, wv = hv * a; W.wide.visible = k === 'wide'; W.tall.visible = k === 'tall'; cur = W[k]; S1 = Math.min(wv * (k === 'tall' ? 1.0 : 1.02) / cur.asp, hv * (k === 'tall' ? .86 : .98)); cur.scale.setScalar(S1); cur.position.y = k === 'tall' ? hv * .05 : hv * .015; sw.mesh.scale.setScalar(S1); sw.mesh.position.copy(cur.position); big.par = cur; B.length = 0; for (let i = 0; i < n; i++) B.push(born({}, i, i * .28)); },
    enter() { G.locked = true; G.base.p.set(0, 0, 3); G.lookK = .5; A.resize(); G.torch.want = 1; G.u.dark.value = 1; },
    async intro() { G.torch.want = 0; G.torch.level = 0; G.fade(0, .1); await G.wait(.5); await G.flicker(3); },
    async flash() { G.torch.want = 0; await G.wait(.13); cur.eyes.visible = false; cur.clown.visible = true; G.torch.want = 1.25; G.u.glitch.value = .25; S.play('zap', { v: .25 }); await G.wait(.62); G.torch.want = 0; G.u.glitch.value = 0; await G.wait(.12); if (over) return; cur.eyes.visible = true; cur.clown.visible = false; G.torch.want = 1; },
    update(G, dt, t) {
      if (!over && t > nextFlash) { nextFlash = t + 7 + r() * 5; A.flash(); }
      const o = cur.position; cur.eyes.position.x = (cur.eyes.x0 ??= cur.eyes.position.x) + Math.sin(t * .43) * Math.sin(t * .17 + 1) * .016 * cur.asp; cur.eyes.eu.uE.value = (.8 + .2 * Math.sin(t * 1.7)) * (Math.sin(t * .9) > .965 ? .05 : 1) * clamp(G.torch.level + .35); red.position.set(0, -1.4, 1.2); red.intensity = .9;
      B.forEach((q, i) => { let k = walk(q, dt); if (q.t > q.life) { born(q, i, r() * 1.5); k = 0; } if (k <= 0) return sw.kill(i); p.set(q.x, q.y, lerp(-.03, .001, clamp(q.t * 4))); f.set(Math.cos(q.a), Math.sin(q.a), 0); sw.set(i, p, N3, f, q.s * k, q.ph, q.mv); }); sw.flush(t);
      if (t > bigAt) { if (!big.q) { big.q = born({}, 0, 0); big.q.s = .115; big.q.v = .085; big.q.life = 15; big.visible = true; } const q = big.q, k = walk(q, dt), s = q.s * S1 * Math.max(.001, k); if (q.t > q.life) { big.q = null; big.visible = false; bigAt = t + 3; } else { const x = V(), y = N3, z = V(Math.cos(q.a), Math.sin(q.a), 0); x.crossVectors(y, z); big.matrixAutoUpdate = false; big.matrix.makeBasis(x, y, z).scale(V(s, s, s)).setPosition(o.x + q.x * S1, o.y + q.y * S1, .10 * s + lerp(-.06, 0, clamp(q.t * 2))); big.u.uTime.value = q.ph; big.u.uWalk.value = q.mv; } }
    },
    // камера влетает ей в глаз
    async leave() {
      over = true; G.hand = .4; G.lookK = 0; const g = cur.gate.clone().multiplyScalar(S1).add(cur.position); S.play('creak2', { v: .5 }); await G.wait(.25); S.play('riser', { v: .55, off: 2.3 }); G.torch.want = .25; await G.wait(.5); G.torch.want = 1; A.flash();
      await G.tween(1.95, k => { const e = E.in3(k), a = E.io(clamp(k * 1.25)); G.base.p.set(lerp(0, g.x, a), lerp(0, g.y, a), lerp(3, -.10, e)); G.base.fov = lerp(56, 104, E.in3(k)); G.u.aber.value = .02 * e; G.u.warp.value = .25 * e; G.u.dark.value = smooth(.9, 1, k); G.base.roll = -.22 * e; }); G.u.aber.value = G.u.warp.value = 0;
    }
  }; return A;
}

// ================================================================== КОРИДОР
export function hall(G, S, UI) {
  const sc = new THREE.Scene(), w = 2, h = 2.65, zE = -17.5; room(sc, { w, h, z0: 2.2, z1: zE, back: false });
  for (const [x, y, a, b] of [[-.79, h / 2, .42, h], [.79, h / 2, .42, h], [0, 2.43, 1.2, .44]]) { const o = slab(a, b, mat('wall')); o.position.set(x, y, zE); sc.add(o); }
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(.95, 17), new THREE.MeshStandardMaterial({ map: rugTex(), roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, .006, -8); rug.receiveShadow = true; sc.add(rug);
  const L = [[-2.6, -1, 'n_curl', 'zombie'], [-4.2, 1, 'n_lips', 'ghost'], [-6.9, -1, 'n_hat', 'demon'], [-8.5, 1, 'n_studio', 'clown_car'], [-10.4, -1, 'n_finger', 'zombie'], [-12.0, 1, 'n_cat', 'momo_face']], P = L.map(([z, s, a, b], i) => { const o = portrait(a, b, Q.mobile ? .6 : .62); o.position.set(s * (w / 2 - .13), 1.6, z); o.rotation.y = -s * (Math.PI / 2 - .42); o.rotation.z = [.02, -.05, .03, -.03, .07, -.02][i]; sc.add(o); const t = threads([[[o.position.x, 1.6 + o.h / 2, z], [s * w / 2, 2.4, z], 0]]); sc.add(t); return o; });
  const d1 = door(); d1.position.set(-w / 2 + .03, 0, -5.0); d1.rotation.y = Math.PI / 2; const d2 = door(); d2.position.set(w / 2 - .03, 0, -6.35); d2.rotation.y = -Math.PI / 2; const dE = door(.98, 2.14); dE.position.set(0, 0, zE + .04); sc.add(d1, d2, dE);
  const dark = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.6, 3), new THREE.MeshBasicMaterial({ color: 0, side: THREE.BackSide })); dark.position.set(0, 1.2, zE - 1.52); sc.add(dark);
  const bulb = (z, c) => { const g = new THREE.Group(), gl = new THREE.Mesh(new THREE.SphereGeometry(.045, 16, 12), new THREE.MeshBasicMaterial({ color: c })), wr = new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, .5, 6), new THREE.MeshStandardMaterial({ color: 0x111111 })), cp = new THREE.Mesh(new THREE.CylinderGeometry(.022, .026, .07, 12), new THREE.MeshStandardMaterial({ color: 0x3a2d18, metalness: .7, roughness: .5 })); wr.position.y = -.25; cp.position.y = -.5; gl.position.y = -.57; g.add(wr, cp, gl); g.position.set(0, h, z); g.gl = gl; sc.add(g); return g; };
  const b1 = bulb(-4.4, new THREE.Color(5, 3.2, 1.6)); bulb(-9.5, 0x2a2620); bulb(-14, 0x2a2620); const lamp = new THREE.PointLight(0xffb066, 5, 7, 1.7); lamp.position.y = -.6; b1.add(lamp);
  for (const [x, y, z, a, R, s] of [[-1, h, -1.6, 0, .8, 1], [1, h, -7.6, 1, .95, 2], [-1, h, -11.2, 0, 1.0, 3], [1, h, -13.5, 1, .9, 4], [1, h, -3.3, 1, .5, 5]]) { const o = web(R, { arc: 1.57, a0: a ? Math.PI : -Math.PI / 2, seed: s, spokes: 6, rings: 12 }); o.position.set(x, y, z); o.rotation.y = a ? .5 : -.5; sc.add(o); }
  const sayA = scrawl('ОНА ДОМА', { h: .34, color: '#160503', seed: 8 }); sayA.position.set(-w / 2 + .012, 1.72, -13.6); sayA.rotation.y = Math.PI / 2; sc.add(sayA);
  const momo = relief('momo_stand', { h: 1.72, depth: .2, bright: 1.0, flat: .3 }); momo.visible = false; momo.position.set(0, .86, zE + .25); sc.add(momo);
  const n = Q.mobile ? 96 : 190, sw = new Swarm(n), r = rng(31), X = []; sc.add(sw.mesh); for (let i = 0; i < n; i++) X.push({ u: r(), d: r() * 2.1, v: 4.6 + r() * 3.8, s: .06 + r() * r() * .17, w: r() * 9 }); const scouts = 9; let flood = -1, knock = 0, jig = 0; const p = V(), nn = V(), f = V();
  const yawK = () => G.film.aspect < .8 ? .50 : G.film.aspect < 1.3 ? .3 : .20;
  const A = {
    name: 'hall', scene: sc, len: 12.4, pace: 1.35, torch: 76, bounce: .75,
    enter() { G.base.p.set(0, 1.58, 1.2); momo.visible = false; dE.hinge.rotation.y = 0; flood = -1; sw.hide(); P.forEach(o => o.swap(false)); lamp.intensity = 5; b1.gl.material.color.setRGB(5, 3.2, 1.6); S.ambient(.75, 2); },
    update(G, dt, t) {
      webTick(G); const z = 1.2 - G.pos; if (!A.turn) { let y = 0; for (const [pz, s] of L) { const d = z - pz; y += -s * yawK() * smooth(.25, 1.0, d) * (1 - smooth(1.5, 2.5, d)); } y -= (A.peek || 0) * (yawK() + .12); G.base.yaw = damp(G.base.yaw, y, 3.2, dt); } G.base.p.set(0, 1.58, z);
      if (lamp.on !== false) { const q = Math.sin(t * 17) * Math.sin(t * 5.1) > .72 ? .25 : 1; lamp.intensity = 5 * q; b1.gl.material.color.setRGB(5 * q, 3.2 * q, 1.6 * q); } b1.rotation.z = Math.sin(t * 1.1) * .06;
      dE.hinge.position.x = -.49; d2.hinge.rotation.y = -.02 * Math.abs(Math.sin(t * 46)) * knock * 2.4; d2.lever.rotation.z = jig * (.45 * Math.sin(t * 19) - .4); knock = damp(knock, 0, 5, dt);
      G.at('n', 1.2, () => S.play('w_nastya', { v: .55, pan: -.7 }));
      G.at('legs', 3.0, () => S.play('legs', { v: .5, pan: .8 }));
      G.at('pop', 4.2, async () => { G.walkK = .2; lamp.on = false; lamp.intensity = 14; S.play('zap', { v: .6 }); await G.wait(.09); lamp.intensity = 0; b1.gl.visible = false; S.play('pop', { v: 1 }); G.shake(.35); G.buzz(40); G.torch.want = .1; await G.wait(.35); await G.flicker(2); G.walkK = 1; });
      G.at('handle', 5.35, async () => { G.walkK = .12; G.tween(2.4, k => { A.peek = Math.sin(Math.PI * Math.min(1, k * 1.15)); }); S.play('handle', { v: .9, pan: .7 }); await G.tween(1.5, k => { jig = Math.sin(Math.PI * k); }); await G.wait(.7); for (let i = 0; i < 3; i++) { S.play(i < 2 ? 'knock' : 'slam', { v: i < 2 ? .85 : 1, pan: .6 }); knock = 1; G.shake(i < 2 ? .35 : .8); G.buzz(i < 2 ? 40 : 120); await G.wait(i < 1 ? .42 : .9); if (i === 1) G.walkK = .5; } G.walkK = 1; });
      G.at('swap', 7.35, async () => { G.walkK = .15; G.torch.want = 0; S.play('zap', { v: .5 }); await G.wait(.55); P.forEach(o => o.swap(true)); S.play('breath', { v: .75, pan: -.3 }); await G.wait(.35); await G.flicker(3); G.walkK = 1; });
      G.at('home', 10.2, () => S.play('w_home', { v: .6, pan: .4 }));
      G.at('end', 12.3, () => A.finale());
      for (let i = 0; i < n; i++) { const o = X[i]; let zz, k = 1, wk = 1; if (flood < 0) { if (i >= scouts || G.pos < 6.5) { sw.kill(i); continue; } const q = (t * .11 + o.w) % 1; zz = z - 1.2 - 3.6 * (1 - q); k = smooth(0, .1, q) * smooth(1, .9, q); p.z = zz; tube(.32 + o.u * .9 + Math.sin(t * .4 + o.w) * .02, w, h, p, nn); f.set(Math.cos(t * .4 + o.w) * .3, Math.cos(t * .4 + o.w) * .3, -1); sw.set(i, p, nn, f, o.s * .8 * k, t * 6 + o.w, 1); continue; } const q = flood - o.d; if (q <= 0) { sw.kill(i); continue; } zz = zE - .1 + q * o.v; if (zz > z + 1.5) { o.d = flood; } const uu = o.u + Math.sin(q * 2.4 + o.w) * .035, sq = smooth(0, 1.6, q); tube(uu, lerp(.9, w, sq), lerp(2.05, h, sq), p, nn); p.z = zz; f.set(Math.cos(q * 2.4 + o.w) * .4, Math.sin(q * 2.2 + o.w) * .4, 1); sw.set(i, p, nn, f, o.s, t * 13 + o.w, wk); }
      if (flood >= 0) flood += dt; sw.flush(t);
    },
    async finale() {
      G.locked = true; A.turn = true; G.lookK = .5; S.ambient(0, .8); const y0 = G.base.yaw; G.tween(.8, k => { G.base.yaw = lerp(y0, 0, k); }, E.io); await G.wait(1.1); S.play('creak', { v: .95 }); await G.tween(2.2, k => { dE.hinge.rotation.y = -1.25 * k; }, E.io); await G.wait(.7);
      S.play('w_turn', { v: 1 }); await G.wait(1.15); S.play('breath', { v: .5 }); await G.tween(1.15, k => { G.base.yaw = Math.PI * k; }, E.io); await G.wait(1.15);
      momo.visible = true; const z = 1.2 - G.pos; momo.position.set(.02, .86, z - 1.55); momo.material.emissiveIntensity = .05; G.torch.want = .2; await G.tween(.75, k => { G.base.yaw = Math.PI * (1 - k); G.base.pitch = -.02 * k; }, E.io);
      S.play('sting', { v: 1 }); S.play('shriek', { v: .45 }); G.shake(1.1); G.buzz([50, 20, 120]); G.u.red.value = .35; G.u.glitch.value = .4; G.tween(.55, k => { momo.position.z = z - 1.55 + .65 * E.in2(k); momo.position.y = .86 + .06 * k; G.base.pitch = -.02 + .03 * k; }); await G.wait(.58);
      G.torch.want = 0; G.torch.level = 0; G.u.red.value = 0; G.u.glitch.value = 0; momo.visible = false; await G.wait(1.5); S.play('skitter', { v: .35 }); await G.wait(.9); dE.hinge.rotation.y = -1.9; S.play('slam', { v: .9 }); flood = 0; G.torch.power = 150; G.torch.want = 1; S.play('skitter', { v: 1 }); S.play('riser', { v: .5, off: 1.6 });
      const pz = G.pos; G.tween(3.2, k => { G.pos = G.goal = pz - 1.1 * k; G.base.pitch = -.16 * Math.min(1, k * 3); G.shake(.3 * k); }, E.out2); await G.wait(1.75); await G.lens.cover(G, 2.0); G.u.dark.value = 1; G.lens.off(G); S.hush(.4); await G.wait(.3); UI.next('nest');
    }
  }; return A;
}
function rugTex() { const c = document.createElement('canvas'), x = c.getContext('2d'), r = rng(6); c.width = 256; c.height = 512; x.fillStyle = '#2b0807'; x.fillRect(0, 0, 256, 512); x.strokeStyle = '#6a4a22'; x.lineWidth = 5; x.strokeRect(16, -10, 224, 540); x.lineWidth = 2; x.strokeRect(27, -10, 202, 540); for (let k = 0; k < 2; k++) { x.save(); x.translate(128, 128 + k * 256); x.strokeStyle = '#5c2416'; for (let i = 0; i < 5; i++) { x.lineWidth = 6 - i; x.beginPath(); x.moveTo(0, -108 + i * 20); x.lineTo(78 - i * 14, 0); x.lineTo(0, 108 - i * 20); x.lineTo(-78 + i * 14, 0); x.closePath(); x.stroke(); } x.restore(); } for (let i = 0; i < 14000; i++) { x.fillStyle = r() < .5 ? `rgba(0,0,0,${r() * .5})` : `rgba(120,90,60,${r() * .12})`; x.fillRect(r() * 256, r() * 512, 1 + r() * 2, 1); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 9); t.anisotropy = 8; return t; }

// ================================================================== ГНЕЗДО
export function nest(G, S, UI) {
  const sc = new THREE.Scene(), w = 4.6, h = 3.3; room(sc, { w, h, z0: 2.5, z1: -11, wains: 0, wall: { c: 0x6e685c }, floor: { c: 0x8a7a70 }, ceil: { c: 0x6b635a } }); const r = rng(12);
  for (const z of [-1, -4, -7, -10]) { const o = box(w, .2, .18, mat('wood', { c: 0x5e4238 })); o.position.set(0, h - .1, z); sc.add(o); for (const s of [-1, 1]) { const q = box(.17, h, .17, mat('wood', { c: 0x5e4238 })); q.position.set(s * (w / 2 - .08), h / 2, z); sc.add(q); } }
  for (const [x, y, z, R, s, ry] of [[-1.5, 1.9, -1.2, 1.35, 1, .5], [1.55, 1.5, -2.3, 1.4, 2, -.5], [-1.3, 1.2, -3.9, 1.3, 3, .35], [1.2, 2.1, -5.0, 1.5, 4, -.3], [-1.75, 2.1, -6.3, 1.5, 5, .6], [0, 1.7, -9.3, 2.6, 6, 0], [2.0, 1.4, -7.9, 1.3, 7, -.7]]) { const o = web(R, { seed: s, hole: .05, spokes: R > 2 ? 23 : 15, rings: R > 2 ? 30 : 18 }); o.position.set(x, y, z); o.rotation.y = ry; sc.add(o); }
  const T = []; for (let i = 0; i < 46; i++) { const z = -r() * 9.5, s = r() < .5 ? -1 : 1; T.push([[s * w / 2, .4 + r() * 2.6, z], [s * (.5 + r()), h, z - 1 + r() * 2], .06 + r() * .2]); } sc.add(threads(T));
  const CC = []; for (const [x, z, a, s] of [[-1.15, -1.9, 1.5, 1], [1.35, -3.2, 1.15, 2], [-1.5, -4.9, 1.75, 3], [1.15, -6.2, 1.35, 4], [1.75, -8.3, 1.6, 5], [-1.2, -8.2, 1.2, 6], [-.55, -9.6, .9, 7]]) { const o = cocoon(a, s); const g = new THREE.Group(); o.position.y = -.5; g.add(o, threads([[[0, 0, 0], [0, -.52, 0], 0], [[.2, 0, .05], [0, -.55, 0], 0], [[-.16, 0, -.1], [0, -.55, 0], 0]])); g.position.set(x, h - .1, z); g.s = s; sc.add(g); CC.push(g); }
  const hand = new THREE.Group(), hr = relief('hand', { h: 1.5, depth: .42, bright: .24, flat: .3 }); hr.position.set(-hr.faceX * .75, .7, 0); hand.add(hr); hand.position.set(0, .12, -8.0); sc.add(hand);
  const say = scrawl('ОНА ИХ КОРМИТ', { h: .42, color: '#120403', seed: 14, w: 1700 }); say.position.set(w / 2 - .02, 1.75, -2.2); say.rotation.y = -Math.PI / 2; sc.add(say);
  const n = Q.mobile ? 34 : 64, sw = new Swarm(n), X = []; sc.add(sw.mesh); for (let i = 0; i < n; i++) X.push({ u: r(), z: -r() * 10.5, v: (.12 + r() * .35) * (r() < .5 ? 1 : -1), s: .05 + r() * r() * .15, w: r() * 9 });
  const pet = heroSpider(); pet.scale.setScalar(.2); sc.add(pet); const queen = heroSpider(); queen.visible = false; sc.add(queen); const p = V(), nn = V(), f = V(); const Z = () => .9 - G.pos;
  const ql = new THREE.PointLight(0xdfe8f2, 0, 5, 1.6); sc.add(ql);
  const A = {
    name: 'nest', scene: sc, len: 7.1, pace: .95, torch: 84, bounce: .9,
    enter() { G.base.p.set(0, 1.5, .9); queen.visible = false; G.torch.want = 0; G.torch.level = 0; G.u.dark.value = 0; S.ambient(.9, 2); G.flicker(2); S.play('skitter', { v: .25 }); },
    update(G, dt, t) {
      webTick(G); const z = Z(); if (!A.end) { G.base.p.set(Math.sin(G.pos * .9) * .22, 1.5, z); G.base.yaw = Math.sin(G.pos * .9 + .7) * (G.film.aspect < 1 ? .2 : .1) * (1 - smooth(5, 6.5, G.pos)); }
      for (const c of CC) { c.rotation.z = Math.sin(t * .8 + c.s) * .03; c.rotation.x = Math.cos(t * .66 + c.s * 2) * .03; if (c.s === 2 && G.pos > 1.9 && G.pos < 4.6) c.rotation.z += Math.sin(t * 24) * .05 * Math.max(0, Math.sin(t * 2.2)); }
      const q = (t * .05) % 1, a = q * 6.283; pet.position.set(-1.5 + Math.cos(a) * .7, 1.9 + Math.sin(a) * .7, -1.15 + Math.cos(a) * -.35); p.set(-Math.sin(a), Math.cos(a), Math.sin(a) * .35).normalize(); const m = new THREE.Matrix4(), y = V(.48, 0, .88), x = V().crossVectors(y, p).normalize(), zc = V().crossVectors(x, y); m.makeBasis(x, y, zc); pet.quaternion.setFromRotationMatrix(m); pet.u.uTime.value = t * 5; pet.u.uWalk.value = .8;
      hand.position.y = lerp(-.75, .3, smooth(3.2, 6.6, G.pos)) + Math.sin(t * .9) * .012; hand.rotation.z = Math.sin(t * .5) * .02; hand.rotation.y = Math.sin(t * .37) * .07; hand.visible = !A.hide;
      for (let i = 0; i < n; i++) { const o = X[i]; o.z += o.v * dt * (A.run || 1); if (o.z < -10.5) o.z = 1; if (o.z > 1.2) o.z = -10.4; tube(o.u + Math.sin(t * .3 + o.w) * .03, w, h, p, nn); p.z = o.z; f.set(Math.cos(t * .3 + o.w) * .5, Math.cos(t * .3 + o.w) * .5, o.v); sw.set(i, p, nn, f, o.s, t * 9 * Math.min(3, (A.run || 1)) * Math.abs(o.v) * 3 + o.w, 1); } sw.flush(t);
      G.at('legs', 1.2, () => S.play('legs', { v: .7, pan: -.6 })); G.at('say', 5.6, () => UI.say('Она их кормит с руки')); G.at('q', 7.0, () => A.finale());
    },
    async finale() {
      G.locked = true; await G.wait(1.5); UI.say(''); S.ambient(0, .5); S.play('creak2', { v: .5 }); G.torch.want = .12; await G.wait(.35); G.torch.want = 0; await G.wait(.9); A.hide = true; A.run = 0; S.play('legs', { v: 1, rate: .7 }); A.end = true; const z = Z(), x0 = G.base.p.x; G.lookK = .25;
      queen.visible = true; queen.scale.setScalar(.95); queen.position.set(0, h - .1, z - 1.75); queen.rotation.set(Math.PI, 0, 0); queen.u.uWalk.value = .25; const stop = G.every((dt, t) => { queen.u.uTime.value = t * 3.2; }); await G.wait(.9); await G.flicker(2, 1); G.base.p.x = 0; G.tween(.8, k => { G.base.p.x = x0 * (1 - k); }, E.io);
      await G.wait(.8); S.play('legs', { v: .9, rate: .8 }); await G.tween(1.7, k => { G.base.pitch = .62 * k; G.base.yaw *= .95; }, E.io); for (let i = 0; i < 2; i++) { S.heart(.8); await G.wait(.75); } S.play('breath', { v: .8, rate: .7 }); await G.wait(.35);
      // падает с потолка и встаёт на дыбы
      S.play('boom', { v: 1 }); G.tween(.36, k => { G.base.pitch = lerp(.62, .0, k); }, E.io); await G.tween(.40, k => { const e = E.in2(k); queen.position.y = lerp(h - .1, .42, e); queen.position.z = lerp(z - 1.75, z - 2.25, e); queen.rotation.x = Math.PI * (1 - E.io(k)); queen.u.uCurl.value = Math.sin(Math.PI * k) * .5; }); G.shake(1); G.buzz(120); S.play('slam', { v: .6 });
      ql.position.set(.5, 1.9, z - .5); ql.intensity = .5; await G.tween(.7, k => { queen.u.uRear.value = E.back(k); queen.position.y = .42 + .62 * k; queen.position.z = z - 2.25 + .45 * k; queen.rotation.x = -.34 * k; G.base.pitch = -.12 * k; }); await G.wait(.45);
      S.play('scream2', { v: .95 }); S.play('riser', { v: .5, off: 4 }); G.shake(1.3); G.buzz([60, 20, 200]); G.u.red.value = .4; G.u.glitch.value = .25; ql.intensity = .6;
      await G.tween(.5, k => { const e = E.in2(k); queen.position.z = lerp(z - 1.8, z - .95, e); queen.position.y = lerp(1.04, 1.50, e); queen.rotation.x = lerp(-.34, -.05, k); queen.u.uCurl.value = -.25 * e; queen.scale.setScalar(lerp(.95, 1.35, e)); ql.position.set(.4, 2.0, z + .1); G.base.fov = lerp(56, 70, e); G.base.pitch = -.12 * (1 - e); G.u.dark.value = smooth(.86, 1, k); }); G.u.dark.value = 1; G.u.red.value = G.u.glitch.value = 0; stop(); ql.intensity = 0; S.hush(.5); G.torch.want = 0; G.base.fov = 56; await G.wait(1.3); UI.next('tv');
    }
  }; return A;
}
