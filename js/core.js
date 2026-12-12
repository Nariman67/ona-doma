// База: рендер, плёнка, фонарик, камера, время, управление
import * as THREE from 'three';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const E = {
  lin: t => t, in2: t => t * t, in3: t => t * t * t, out2: t => 1 - (1 - t) ** 2, out3: t => 1 - (1 - t) ** 3, out5: t => 1 - (1 - t) ** 5,
  io: t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, back: t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2
};
export function rng(s = 1) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const asset = p => (window.__A && window.__A[p]) || 'assets/' + p;
const wob = (t, s) => Math.sin(t * 1.13 + s) * .5 + Math.sin(t * 2.27 + s * 1.7) * .3 + Math.sin(t * 4.1 + s * 3.1) * .2;

const coarse = matchMedia('(pointer: coarse)').matches;
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const Q = { mobile: coarse || innerWidth < 760, dpr: 1, shadow: 1024 };
Q.shadow = Q.mobile ? 768 : 1024;
Q.maxDpr = Math.min(devicePixelRatio || 1, Q.mobile ? 1.5 : 1.6);
Q.dpr = Q.maxDpr;

// ------------------------------------------------------------------ рендер и плёнка
const FSQ = new THREE.BufferGeometry();
FSQ.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
FSQ.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });

export class Film {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
    r.setPixelRatio(1); r.autoClear = false; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.setClearColor(0, 1);
    this.q = new THREE.Mesh(FSQ, null); this.q.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.q); this.qc = new THREE.Camera();
    const F = { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat }, o = { ...F, depthBuffer: false };   // вдвое легче по памяти, чем HalfFloat
    this.rt = new THREE.WebGLRenderTarget(4, 4, { ...F, samples: Q.mobile || Q.maxDpr > 1.3 ? 2 : 4 });
    this.snap = new THREE.WebGLRenderTarget(4, 4, o);
    this.b = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, o));
    this.mCopy = pass('varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor=texture2D(t,vUv); }', { t: { value: null } });
    this.mDown = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float cut;
      vec3 s(vec2 o){ vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(14.)); float l=max(c.r,max(c.g,c.b)); return c*(cut>0.?smoothstep(cut,cut*3.,l):1.); }
      void main(){ vec3 c=s(vec2(0.))*4.+s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)); gl_FragColor=vec4(c/8.,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, cut: { value: 0 } });
    this.mUp = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float k;
      void main(){ vec3 c=vec3(0.); for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){ float w=(i==0?2.:1.)*(j==0?2.:1.); c+=texture2D(t,vUv+vec2(float(i),float(j))*px*1.6).rgb*w; } gl_FragColor=vec4(c/16.*k,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } });
    this.mUp.blending = THREE.AdditiveBlending; this.mUp.transparent = true;
    const u = this.u = {
      t: { value: null }, bl: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) }, dark: { value: 1 }, red: { value: 0 }, glitch: { value: 0 },
      aber: { value: 0 }, warp: { value: 0 }, vig: { value: 1 }, grain: { value: 1 }, expo: { value: 1 }, white: { value: 0 }, sat: { value: 1 }, pulse: { value: 0 }, lid: { value: 0 }, mask: { value: 0 }
    };
    this.mOut = pass(`varying vec2 vUv; uniform sampler2D t,bl; uniform vec2 res; uniform float time,dark,red,glitch,aber,warp,vig,grain,expo,white,sat,pulse,lid,mask;
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){
        vec2 p=vUv*2.-1.; float a=res.x/res.y; vec2 q=p*vec2(min(a,1.),min(1./a,1.)); float r2=dot(q,q);
        float w=.028+warp+pulse*.012; vec2 d=p*(1.+w*r2)/(1.+w*1.4); vec2 uv=d*.5+.5;
        if(glitch>.001){ float f=floor(time*24.); float b=floor(uv.y*mix(9.,34.,h(vec2(f,3.)))); float n=h(vec2(b,f)); uv.x+=(n>1.-glitch*.55?1.:0.)*(h(vec2(b,f+7.))-.5)*.28*glitch; uv.y+=(h(vec2(f,9.))-.5)*.012*glitch; }
        float ca=(.0016+aber+glitch*.006)*(.35+r2);
        vec3 c=vec3(texture2D(t,uv+d*ca).r,texture2D(t,uv).g,texture2D(t,uv-d*ca).b);
        c+=texture2D(bl,uv).rgb*.55;
        c*=expo; float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,sat);
        c*=mix(1.,smoothstep(1.55,.12,r2*(1.+pulse*.25)),vig);
        c.r+=red*(.02+.16*smoothstep(.25,1.5,r2)); c*=1.-red*vec3(0.,.55,.6)*smoothstep(.1,1.4,r2);
        c=aces(c); c=mix(12.92*c,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(vec3(.0031308),c));
        vec2 px=floor(vUv*res); float g=h(px+floor(fract(time*7.13)*911.))-.5; float g2=h(floor(px*.5)+floor(fract(time*3.7)*577.))-.5;
        c+=(g*.055+g2*.035)*grain*(1.-l*.4)*(1.-dark*.75);
        if(lid>.001){ float e=mix(1.5,-.12,lid)*(1.-.22*p.x*p.x); c*=smoothstep(e+.10,e-.10,abs(p.y+.04)); }
        if(mask>.001){ vec2 z=vec2(p.x*min(a,1.15),p.y*1.0)/mix(5.,1.,mask); z.y-=.02; vec2 o=vec2(abs(z.x)-.40*min(1.,a*1.3),z.y-.14*abs(z.x)); o.x*=1.+.35*smoothstep(0.,.4,o.x); float ey=length(o/vec2(.34*min(1.,a*1.25),.40)); float n=(h(floor(vUv*res*.25))-.5)*.02; c*=mix(1.,smoothstep(1.05,.80,ey+n),smoothstep(0.,.35,mask)); }
        c=mix(c,vec3(.93,.9,.86),white); c*=1.-dark;
        gl_FragColor=vec4(c,1.);
      }`, u);
    this.overlay = null; this.size();
  }
  size() {
    const w = innerWidth, h = innerHeight, W = Math.max(2, Math.round(w * Q.dpr)), H = Math.max(2, Math.round(h * Q.dpr));
    this.w = W; this.h = H; this.aspect = w / h;
    this.r.setSize(W, H, false); this.rt.setSize(W, H); this.snap.setSize(W, H);
    this.b.forEach((t, i) => t.setSize(Math.max(2, W >> i + 1), Math.max(2, H >> i + 1)));
    this.u.res.value.set(W, H);
  }
  blit(m, to, clear = true) { this.q.material = m; this.r.setRenderTarget(to); if (clear) this.r.clear(); this.r.render(this.qs, this.qc); }
  grab() { this.mCopy.uniforms.t.value = this.rt.texture; this.blit(this.mCopy, this.snap); }
  draw(scene, cam, time) {
    const r = this.r;
    r.setRenderTarget(this.rt); r.clear(); if (scene) r.render(scene, cam);
    if (this.overlay && this.overlay.on) { r.clearDepth(); r.render(this.overlay.scene, this.overlay.cam); }
    let src = this.rt;
    for (let i = 0; i < 4; i++) { const m = this.mDown.uniforms; m.t.value = src.texture; m.px.value.set(1 / src.width, 1 / src.height); m.cut.value = i ? 0 : .9; this.blit(this.mDown, this.b[i]); src = this.b[i]; }
    for (let i = 3; i > 0; i--) { const m = this.mUp.uniforms; m.t.value = this.b[i].texture; m.px.value.set(1 / this.b[i].width, 1 / this.b[i].height); m.k.value = .95; this.blit(this.mUp, this.b[i - 1], false); }
    this.u.t.value = this.rt.texture; this.u.bl.value = this.b[0].texture; this.u.time.value = time % 100;
    this.blit(this.mOut, null);
  }
}

// ------------------------------------------------------------------ игра: время, события, камера
export class Game {
  constructor(canvas) {
    this.film = new Film(canvas); this.u = this.film.u;
    this.cam = new THREE.PerspectiveCamera(56, this.film.aspect, .04, 60);
    this.base = { p: new THREE.Vector3(0, 1.55, 0), yaw: 0, pitch: 0, roll: 0, fov: 56 };
    this.time = 0; this.dt = 0; this.tasks = []; this.pos = 0; this.goal = 0; this.vel = 0; this.len = 1; this.locked = true; this.walkK = 1;
    this.aim = { x: 0, y: 0, tx: 0, ty: 0, sx: 0, sy: 0, touch: false, last: -9 };
    this.shakeA = 0; this.bob = 0; this.stepAt = 0; this.hand = 1; this.lookK = 1; this.idle = 0;
    this.torch = this.makeTorch(); this.dust = this.makeDust();
    this.low = new THREE.PointLight(0xdfe6ee, 0, 4, 1.6);                 // свет снизу на скримерах
    this.scene = null; this.act = null; this.snd = null;
    this.input(canvas); this.resize();
    addEventListener('resize', () => this.resize());
  }
  resize() {
    this.film.size(); const a = this.film.aspect; this.cam.aspect = a; this.vfov = a < 1 ? 1.16 : 1; this.cam.updateProjectionMatrix();
    if (this.film.overlay) this.film.overlay.fit(this); if (this.act && this.act.resize) this.act.resize(this);
  }
  makeTorch() {
    const s = new THREE.SpotLight(0xfff2dd, 0, 22, .52, .25, .8); s.castShadow = true; s.shadow.mapSize.set(Q.shadow, Q.shadow);
    s.shadow.camera.near = .12; s.shadow.camera.far = 20; s.shadow.bias = -.0006; s.shadow.normalBias = .015; s.shadow.radius = 2.2;
    const o = { l: s, level: 0, want: 1, power: 62, flick: 0, dead: 0, dir: new THREE.Vector3(0, 0, -1), bounce: new THREE.PointLight(0xffe2bd, 0, 7, 1.7) };
    new THREE.TextureLoader().load(asset('tex/cookie.webp'), t => { t.colorSpace = THREE.SRGBColorSpace; s.map = t; });
    return o;
  }
  makeDust() {
    const n = Q.mobile ? 220 : 420, r = rng(4), p = new Float32Array(n * 3), s = new Float32Array(n);
    for (let i = 0; i < n; i++) { p[i * 3] = r(); p[i * 3 + 1] = r(); p[i * 3 + 2] = r(); s[i] = r(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
    const u = { time: { value: 0 }, c: { value: new THREE.Vector3() }, lp: { value: new THREE.Vector3() }, ld: { value: new THREE.Vector3(0, 0, -1) }, k: { value: 0 }, col: { value: new THREE.Color(1, .93, .82) }, sz: { value: 1 } };
    const m = new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aS; uniform float time,sz; uniform vec3 c,lp,ld; uniform float k; varying float vA;
        void main(){ vec3 B=vec3(3.,2.6,4.4); vec3 q=position*B+vec3(sin(time*.21+aS*40.)*.2,-time*.02*(.4+aS),cos(time*.17+aS*23.)*.2); vec3 w=c+mod(q-c,B)-B*.5;
          vec3 d=w-lp; float L=length(d); float a=dot(d/L,ld); float cone=smoothstep(.87,.985,a)*k/(1.+L*L*.7); vec4 mv=viewMatrix*vec4(w,1.);
          vA=cone*(.25+aS)*smoothstep(.25,.7,-mv.z); gl_PointSize=sz*(.6+aS*1.5)/max(.3,-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: 'uniform vec3 col; varying float vA; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.0,d); gl_FragColor=vec4(col*vA*a,1.); }'
    });
    const o = new THREE.Points(g, m); o.frustumCulled = false; return o;
  }
  // --- время
  wait(s) { return new Promise(r => this.tasks.push({ t: this.time + s, f: r })); }
  tween(d, f, e = E.lin) { return new Promise(r => this.tasks.push({ s: this.time, d, f, e, r })); }
  every(f) { const o = { f, loop: true }; this.tasks.push(o); return () => { o.kill = true; }; }
  // --- свет
  async flicker(n = 3, to = 1) { const T = this.torch; for (let i = 0; i < n; i++) { T.want = .05 + Math.random() * .2; await this.wait(.07 + Math.random() * .12); T.want = .6 + Math.random() * .4; await this.wait(.16 + Math.random() * .22); } T.want = to; }
  shake(a) { this.shakeA = Math.max(this.shakeA, calm ? a * .25 : a); }
  fade(to, d = .5) { const a = this.u.dark.value; return this.tween(d, k => { this.u.dark.value = lerp(a, to, k); }); }
  buzz(p) { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { } }
  // --- сцены
  enter(act, at = 0) {
    if (this.act && this.act.exit) this.act.exit(this);
    this.act = act; this.scene = act.scene; this.torch.l.angle = act.cone ?? .52; this.pos = this.goal = at; this.vel = 0; this.len = act.len; this.locked = false; this.done = new Set();
    Object.assign(this.base, { yaw: 0, pitch: 0, roll: 0, fov: 56 }); this.walkK = 1; this.lookK = 1; this.hand = 1; this.stopAt = undefined;
    act.scene.add(this.cam, this.torch.l, this.torch.l.target, this.torch.bounce, this.dust); this.cam.add(this.low);
    this.low.position.set(0, -.55, -.35); this.low.intensity = 0; this.torch.want = 1; this.torch.power = act.torch ?? 62;
    act.enter && act.enter(this);
  }
  at(id, p, f) { if (this.pos >= p && !this.done.has(id)) { this.done.add(id); f(); } }
  // --- управление: листание это шаги, палец или мышь это фонарик
  input(el) {
    const A = this.aim, set = (x, y) => { A.tx = x / innerWidth * 2 - 1; A.ty = -(y / innerHeight * 2 - 1); A.last = this.time; };
    const go = d => { if (!this.locked) { this.goal = clamp(clamp(this.goal + d, this.pos - 1.5, this.pos + 1.7), 0, this.stopAt ?? this.len); this.idle = 0; } };
    addEventListener('wheel', e => { e.preventDefault(); go(clamp(e.deltaMode ? e.deltaY * 30 : e.deltaY, -160, 160) * .0058); }, { passive: false });
    addEventListener('mousemove', e => set(e.clientX, e.clientY));
    let y0 = 0, v = 0, id = null;
    addEventListener('touchstart', e => { const t = e.changedTouches[0]; id = t.identifier; y0 = t.clientY; v = 0; A.touch = true; set(t.clientX, t.clientY); }, { passive: true });
    addEventListener('touchmove', e => {
      if (e.cancelable && !(e.target.closest && e.target.closest('button,a'))) e.preventDefault();
      for (const t of e.changedTouches) if (t.identifier === id) { const d = y0 - t.clientY; y0 = t.clientY; v = lerp(v, d, .5); go(d * .0082 * (760 / Math.max(560, innerHeight))); set(t.clientX, t.clientY); }
    }, { passive: false });
    const up = () => { A.touch = false; id = null; if (Math.abs(v) > 3) go(clamp(v, -40, 40) * .035); };
    addEventListener('touchend', up); addEventListener('touchcancel', up);
    addEventListener('keydown', e => {
      const k = { ArrowDown: 1, ArrowUp: -1, PageDown: 2, PageUp: -2, ' ': 1.4, w: 1, s: -1, 'ц': 1, 'ы': -1 }[e.key];
      if (k && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); go(k * .7); }
    });
  }
  // --- кадр
  step(dt) {
    this.dt = dt = Math.min(dt, .05); this.time += dt; const t = this.time, B = this.base, A = this.aim;
    const run = this.tasks; this.tasks = [];
    for (const k of run) {
      if (k.kill) continue;
      if (k.loop) { k.f(dt, t); if (!k.kill) this.tasks.push(k); }
      else if (k.d !== undefined) { const x = clamp((t - k.s) / k.d); k.f(k.e(x), x); if (x < 1) this.tasks.push(k); else k.r(); }
      else if (t >= k.t) k.f(); else this.tasks.push(k);
    }
    // шаги
    const prev = this.pos, max = (this.act && this.act.pace || 1.3) * this.walkK;
    const want = this.locked ? 0 : clamp((this.goal - this.pos) * 2.6, -max, max);
    this.vel = damp(this.vel, want, 7, dt); this.pos = clamp(this.pos + this.vel * dt, 0, this.len);
    this.idle = Math.abs(this.vel) < .05 && !this.locked ? this.idle + dt : 0;
    this.bob += Math.abs(this.pos - prev);
    if (this.bob - this.stepAt > .66 && this.act && this.act.steps !== false) { this.stepAt = this.bob; this.snd && this.snd.step(); }
    this.act && this.act.update && this.act.update(this, dt, t);
    // прицел фонарика: палец отпустили, рука дрожит около центра
    const still = this.aim.touch || (!Q.mobile && t - A.last < 30);
    const gx = still ? A.tx : wob(t * .6, 1) * .34, gy = still ? A.ty : wob(t * .5, 4) * .22 - .06;
    A.x = damp(A.x, gx, 5.5, dt); A.y = damp(A.y, gy, 5.5, dt);
    A.sx = damp(A.sx, A.x, 2.2, dt); A.sy = damp(A.sy, A.y, 2.2, dt);
    // камера в руках
    const H = this.hand * (calm ? .3 : 1), s = this.shakeA, c = this.cam; this.shakeA = damp(s, 0, 4.2, dt);
    const st = Math.sin(this.bob * Math.PI / .78), wk = clamp(Math.abs(this.vel) / 1.6);
    c.position.copy(B.p); c.position.x += (wob(t * .7, 2) * .016 + Math.cos(this.bob * Math.PI / 1.56) * .022 * wk) * H + wob(t * 31, 5) * s * .06;
    c.position.y += (wob(t * .55, 7) * .012 + Math.abs(st) * -.03 * wk) * H + wob(t * 37, 8) * s * .06; c.position.z += wob(t * 29, 3) * s * .04;
    c.rotation.order = 'YXZ';
    c.rotation.set(B.pitch + A.sy * .15 * this.lookK + (wob(t * .6, 11) * .008) * H + wob(t * 33, 1) * s * .07, B.yaw - A.sx * .26 * this.lookK + (wob(t * .5, 13) * .011) * H + wob(t * 35, 2) * s * .07, B.roll + wob(t * .4, 17) * .009 * H + wob(t * 27, 6) * s * .09);
    const f = (B.fov + s * 6) * this.vfov; if (Math.abs(c.fov - f) > .01) { c.fov = f; c.updateProjectionMatrix(); }
    c.updateMatrixWorld();
    // фонарик
    const T = this.torch, l = T.l; T.level = damp(T.level, T.want, T.want < T.level ? 38 : 24, dt);
    const nat = .93 + wob(t * 3.1, 9) * .05 + (Math.random() < .004 ? -.35 : 0), pw = T.level * nat;
    l.intensity = T.power * pw * .62;
    const hf = Math.tan(c.fov * Math.PI / 360), dir = new THREE.Vector3(A.x * hf * c.aspect * .92, A.y * hf * .92, -1).normalize();
    T.dir.lerp(dir, 1 - Math.exp(-11 * dt)).normalize();
    l.position.set(.16, -.17, .02).applyMatrix4(c.matrixWorld);
    const w = T.dir.clone().transformDirection(c.matrixWorld); l.target.position.copy(l.position).addScaledVector(w, 4); l.target.updateMatrixWorld();
    T.bounce.position.copy(c.position).addScaledVector(w, .1); T.bounce.position.y += .25; T.bounce.intensity = pw * (this.act && this.act.bounce !== undefined ? this.act.bounce : .34);
    const D = this.dust.material.uniforms; D.time.value = t; D.c.value.copy(c.position).addScaledVector(new THREE.Vector3(0, 0, -1).transformDirection(c.matrixWorld), 1.7); D.lp.value.copy(l.position); D.ld.value.copy(w); D.k.value = pw * .5; D.sz.value = 7.5 * Q.dpr * (innerHeight / 800);
    const sm = this.film.r.shadowMap; sm.autoUpdate = false; this.fr = (this.fr || 0) + 1; if (!Q.halfShadow || this.fr & 1 || s > .05) sm.needsUpdate = true;
    this.film.draw(this.scene, c, t);
  }
}
