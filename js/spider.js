// Тарантул: геометрия, шерсть и походка. Ноги гнутся прямо в видеокарте, поэтому пауков может быть сотня.
import * as THREE from 'three';
import { rng } from './core.js';

const LEG = `
attribute float aLeg; uniform float uTime,uWalk,uRear,uCurl;
#ifdef SWARM
attribute vec2 aSeed;
#endif
float SI(float s,float a,float b){ return clamp((s-a)/(b-a),0.,1.); }
void spider(inout vec3 p, inout vec3 n){
  float ph=uTime, wk=uWalk, sd=0.;
  #ifdef SWARM
    ph=aSeed.x; wk=aSeed.y; sd=aSeed.x*.1;
  #endif
  if(aLeg<-.5){ p.y+=.012*sin(ph*2.)*wk+.006*sin(uTime*1.7+sd);
    if(aLeg<-1.5){ float r=uRear*.55+.05*sin(uTime*2.3); vec3 o=vec3(0.,.02,.34); p-=o; float c=cos(-r),s=sin(-r); p.yz=mat2(c,s,-s,c)*p.yz; p+=o; }
    return; }
  float side=mod(aLeg,2.)<.5?1.:-1.; float i=floor(aLeg*.5+.01);
  float psi=i<.5?1.02:i<1.5?.42:i<2.5?-.30:i<3.5?-.98:1.36;
  float L=i<.5?1.20:i<1.5?1.08:i<2.5?.98:i<3.5?1.22:.62;
  float g=ph*2.+3.14159*mod(i+(side>0.?0.:1.),2.)+i*.4;
  float sw=sin(g), li=max(0.,cos(g));
  psi+=(sw*.24*wk+sin(uTime*1.3+aLeg*2.1+sd)*.025);
  float up=.78+li*.34*wk+sin(uTime*.9+aLeg*1.7)*.03;
  if(i<.5) up+=uRear*.75; if(i>3.5){ up=.55+.10*sin(uTime*3.1+aLeg); L*=1.; }
  if(i>.5&&i<1.5) up+=uRear*.3;
  float a1=up, a2=up-.52-uCurl*.8, a3=-.48-li*.1*wk-uCurl*1.1+(i<.5?uRear*.8:0.), a4=-1.16+li*.18*wk-uCurl*1.3+(i<.5?uRear*1.1:0.);
  if(i>3.5){ a3=-.62; a4=-1.0; }
  float s=p.x; float k1=.36,k2=.47,k3=.75;
  vec2 d1=vec2(cos(a1),sin(a1)),d2=vec2(cos(a2),sin(a2)),d3=vec2(cos(a3),sin(a3)),d4=vec2(cos(a4),sin(a4));
  vec2 c=d1*min(s,k1)+d2*clamp(s-k1,0.,k2-k1)+d3*clamp(s-k2,0.,k3-k2)+d4*max(s-k3,0.);
  float a=mix(a1,a2,SI(s,k1-.03,k1+.03)); a=mix(a,a3,SI(s,k2-.03,k2+.03)); a=mix(a,a4,SI(s,k3-.035,k3+.035));
  float ca=cos(a),sa=sin(a);
  vec3 q=vec3(c.x*L-sa*p.y, c.y*L+ca*p.y, p.z); vec3 m=vec3(ca*n.x-sa*n.y, sa*n.x+ca*n.y, n.z);
  float cp=cos(psi),sp=sin(psi);
  vec3 hip=vec3(cp*.145,.0,sp*.17+.13);
  p=vec3(cp*q.x-sp*q.z, q.y, sp*q.x+cp*q.z)+hip; n=vec3(cp*m.x-sp*m.z, m.y, sp*m.x+cp*m.z);
  p.x*=side; n.x*=side;
}`;

export function spiderGeometry(hi) {
  const P = [], N = [], C = [], A = [], I = [], r = rng(77);
  const push = (p, n, c, a) => { P.push(...p); N.push(...n); C.push(...c); A.push(a); return P.length / 3 - 1; };
  const DARK = [.030, .021, .016], TAN = [.16, .105, .066], RED = [.135, .048, .020], BLACK = [.010, .008, .007];
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  // нога: s вдоль, кольца поперёк
  const prof = [[-.02, .030], [.02, .046], [.10, .054], [.22, .055], [.32, .048], [.355, .037], [.385, .046], [.43, .049], [.465, .037], [.50, .044], [.58, .047], [.68, .041], [.74, .031], [.78, .033], [.86, .030], [.90, .025], [.95, .028], [.985, .022], [1.0, .006]];
  const band = s => Math.max(0, 1 - Math.min(Math.abs(s - .36), Math.abs(s - .47), Math.abs(s - .75), Math.abs(s - .9)) / .018);
  const seg = hi ? 14 : 5, rows = hi ? prof : prof.filter((_, i) => [0, 2, 4, 5, 7, 8, 10, 12, 14, 18].includes(i));
  for (let l = 0; l < 10; l++) {
    const th = l > 7 ? .82 : 1, base = P.length / 3;
    rows.forEach(([s, q]) => { for (let k = 0; k <= seg; k++) { const a = k / seg * 6.2832, y = Math.cos(a), z = Math.sin(a), c = mix(DARK, TAN, band(s) * .8 + (hi ? r() * .08 : 0)); push([s, y * q * th, z * q * th * .92], [0, y, z], c, l); } });
    for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < seg; k++) { const a = base + i * (seg + 1) + k, b = a + seg + 1; l % 2 ? I.push(a, b, a + 1, a + 1, b, b + 1) : I.push(a, a + 1, b, a + 1, b + 1, b); }
    const hairs = hi ? (l > 7 ? 300 : 780) : 14;
    for (let h = 0; h < hairs; h++) {
      const s = .02 + r() * .97, a = r() * 6.2832; let q = .04; for (let i = 0; i < prof.length - 1; i++) if (s >= prof[i][0] && s < prof[i + 1][0]) q = prof[i][1] + (prof[i + 1][1] - prof[i][1]) * (s - prof[i][0]) / (prof[i + 1][0] - prof[i][0]);
      q *= th * .95; const y = Math.cos(a), z = Math.sin(a), H = (.030 + r() * r() * .085) * (hi ? 1 : 1.7), w = hi ? .0026 : .009, b = P.length / 3, c = mix(DARK, r() < .45 ? TAN : RED, .4 + r() * .6).map(v => v * (hi ? 1.7 : 1));
      push([s, y * q - z * w, z * q + y * w], [0, y, z], mix(c, BLACK, .6), l); push([s, y * q + z * w, z * q - y * w], [0, y, z], mix(c, BLACK, .6), l);
      push([Math.min(1.03, s + H * .75), y * (q + H * .8), z * (q + H * .8)], [.4, y, z], c, l); I.push(b, b + 1, b + 2);
    }
  }
  // тело
  const ball = (c, rad, u, v, colF, tag = -1, bend = null) => {
    const base = P.length / 3;
    for (let i = 0; i <= v; i++) for (let k = 0; k <= u; k++) {
      const a = i / v * Math.PI, b = k / u * 6.2832, n = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]; let p = [c[0] + n[0] * rad[0], c[1] + n[1] * rad[1], c[2] + n[2] * rad[2]];
      if (bend) p = bend(p, n); const m = [n[0] / rad[0], n[1] / rad[1], n[2] / rad[2]], L = Math.hypot(...m); push(p, m.map(x => x / L), colF(n), tag);
    }
    for (let i = 0; i < v; i++) for (let k = 0; k < u; k++) { const a = base + i * (u + 1) + k, b = a + u + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  };
  const U = hi ? 40 : 9, V = hi ? 28 : 6;
  const CP = [0, .03, .15], CR = [.195, .105, .235], AB = [0, .07, -.36], AR = [.235, .205, .31];
  ball(CP, CR, U, V, n => mix(DARK, TAN, n[1] > .1 ? .12 + .3 * Math.max(0, Math.hypot(n[0], n[2]) - .82) / .18 : .05), -1, (p, n) => { const a = Math.atan2(n[0], n[2] - .1); const g = n[1] > 0 ? (Math.cos(a * 8) * .5 + .5) * .012 * Math.hypot(n[0], n[2]) : 0; const pit = n[1] > 0 ? .03 * Math.exp(-((n[0] * 4) ** 2 + (n[2] * 4 + .4) ** 2)) : 0; return [p[0], p[1] - g - pit, p[2]]; });
  ball(AB, AR, U, V, n => mix(DARK, RED, .22 + r() * .12));
  ball([0, .02, -.08], [.06, .05, .08], hi ? 10 : 5, hi ? 7 : 4, () => DARK);
  for (const s of [1, -1]) {
    ball([s * .062, -.005, .40], [.062, .074, .115], hi ? 26 : 6, hi ? 18 : 4, n => mix(DARK, TAN, .12), -2);
    ball([s * .028, .035, -.69], [.018, .016, .05], 6, 4, () => DARK);
    if (hi) {                                                             // клыки
      const b = P.length / 3, n = 10, w = 7;
      for (let i = 0; i <= n; i++) { const t = i / n, q = .024 * (1 - t) ** .7 + .0015, cy = -.05 - t * .16 + t * t * .02, cz = .485 + Math.sin(t * 1.9) * .035 - t * .02; for (let k = 0; k <= w; k++) { const a = k / w * 6.2832; push([s * (.062 - t * .018) + Math.cos(a) * q, cy, cz + Math.sin(a) * q], [Math.cos(a), 0, Math.sin(a)], BLACK, -2); } }
      for (let i = 0; i < n; i++) for (let k = 0; k < w; k++) { const a = b + i * (w + 1) + k, d = a + w + 1; I.push(a, d, a + 1, a + 1, d, d + 1); }
      for (const [x, y, z, q] of [[.022, .135, .315, .017], [.058, .128, .300, .013], [.035, .142, .285, .010], [.072, .120, .278, .011]]) ball([s * x, y - .005, z + .02], [q, q, q], 8, 6, () => [.004, .003, .003]);
    }
  }
  const furs = hi ? [[AB, AR, 2300, .085, RED, -1], [CP, CR, 1100, .036, TAN, -1], [[.062, -.005, .40], [.062, .074, .115], 520, .055, RED, -2], [[-.062, -.005, .40], [.062, .074, .115], 520, .055, RED, -2]] : [[AB, AR, 60, .10, RED, -1]];
  for (const [c, q, cnt, H, col, tag] of furs) for (let i = 0; i < cnt; i++) {
    const y = 1 - 2 * r(), a = r() * 6.2832, s = Math.sqrt(1 - y * y), n = [s * Math.cos(a), y, s * Math.sin(a)], p = [c[0] + n[0] * q[0] * .985, c[1] + n[1] * q[1] * .985, c[2] + n[2] * q[2] * .985], h = H * (.4 + r() * .9), w = hi ? .0026 : .012;
    const tx = -n[2], tz = n[0], T = Math.hypot(tx, tz) || 1, b = P.length / 3, k = mix(DARK, col, .35 + r() * .65), back = c === AB || tag === -1 ? -.8 : .5;
    push([p[0] + tx / T * w, p[1], p[2] + tz / T * w], n, mix(k, BLACK, .6), tag); push([p[0] - tx / T * w, p[1], p[2] - tz / T * w], n, mix(k, BLACK, .6), tag);
    push([p[0] + n[0] * h * .8 + (r() - .5) * .02, p[1] + n[1] * h * .8, p[2] + n[2] * h * .6 + back * h * .6], n, k, tag); I.push(b, b + 1, b + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aLeg', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2); return g;
}

function patch(m, u, swarm) {
  if (swarm) m.defines = { ...(m.defines || {}), SWARM: 1 };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + LEG);
    if (s.vertexShader.includes('#include <beginnormal_vertex>') && !m.isMeshDepthMaterial) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normal; vec3 sP=position; spider(sP,objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed=sP;');
    else s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position; vec3 sN=vec3(0.,1.,0.); spider(transformed,sN);');
  };
  m.customProgramCacheKey = () => 'spider' + (swarm ? 1 : 0); return m;
}
const U = () => ({ uTime: { value: 0 }, uWalk: { value: 0 }, uRear: { value: 0 }, uCurl: { value: 0 } });
let GH, GL;

export function heroSpider() {
  GH = GH || spiderGeometry(true); const u = U();
  const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: 0, side: THREE.DoubleSide, color: new THREE.Color(.62, .56, .52) }), u, false);
  const o = new THREE.Mesh(GH, m); o.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), u, false);
  o.castShadow = true; o.frustumCulled = false; o.u = u; return o;
}

// стая: positions задаёт функция сцены
export class Swarm {
  constructor(n, shadow = true, hi = false) {
    if (hi) GH = GH || spiderGeometry(true); else GL = GL || spiderGeometry(false); const g = (hi ? GH : GL).clone(); this.n = n; this.seed = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); this.seed.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aSeed', this.seed);
    this.u = U(); const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, side: THREE.DoubleSide, color: new THREE.Color(hi ? 1 : 1.25, hi ? .96 : 1.1, hi ? .92 : 1) }), this.u, true);
    this.mesh = new THREE.InstancedMesh(g, m, n); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), this.u, true);
    this.M = new THREE.Matrix4(); this.x = new THREE.Vector3(); this.y = new THREE.Vector3(); this.z = new THREE.Vector3(); this.top = 0; this.hide();
  }
  hide() { const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < this.n; i++) this.mesh.setMatrixAt(i, z); this.mesh.instanceMatrix.needsUpdate = true; }
  // p позиция, up нормаль поверхности, f куда бежит
  set(i, p, up, f, s, phase, walk) {
    const { x, y, z, M } = this; y.copy(up).normalize(); z.copy(f).addScaledVector(y, -f.dot(y)).normalize(); x.crossVectors(y, z);
    M.makeBasis(x, y, z); M.scale(new THREE.Vector3(s, s, s)); M.setPosition(p.x + y.x * s * .10, p.y + y.y * s * .10, p.z + y.z * s * .10); this.mesh.setMatrixAt(i, M); if (i >= this.top) this.top = i + 1; this.seed.array[i * 2] = phase; this.seed.array[i * 2 + 1] = walk;
  }
  kill(i) { this.M.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this.M); }
  flush(t) { this.u.uTime.value = t; this.mesh.count = this.top; this.mesh.visible = this.top > 0; this.top = 0; this.mesh.instanceMatrix.needsUpdate = true; this.seed.needsUpdate = true; }
}
