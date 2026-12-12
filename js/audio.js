// Звук: готовые шорохи и крики плюс живые гул, сердце и помехи
import { asset, clamp } from './core.js';
const LIST = 'scream1 scream2 shriek boom sting riser creak creak2 slam knock handle skitter legs shatter pop zap crawl step breath box drone w_nastya w_turn w_blink w_you w_home w_who'.split(' ');
export class Sound {
  constructor() { this.raw = {}; this.buf = {}; this.on = false; this.mute = false; this.live = new Set(); }
  load(tick) { return Promise.all(LIST.map(n => fetch(asset(`snd/${n}.mp3`)).then(r => r.arrayBuffer()).then(b => { this.raw[n] = b; tick && tick(); }).catch(() => tick && tick()))); }
  // вызывать из нажатия, иначе телефон звук не даст
  async start() {
    if (this.on) return; this.on = true; const C = this.c = new (window.AudioContext || window.webkitAudioContext)(); C.resume && C.resume();
    const m = this.m = C.createGain(); m.gain.value = this.mute ? 0 : .9; const L = C.createDynamicsCompressor(); L.threshold.value = -9; L.knee.value = 4; L.ratio.value = 14; L.attack.value = .002; L.release.value = .16; m.connect(L); L.connect(C.destination);
    this.bed = C.createGain(); this.bed.gain.value = 0; this.bed.connect(m);
    const nb = C.createBuffer(1, C.sampleRate * 2, C.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = nb;
    const st = C.createBufferSource(); st.buffer = nb; st.loop = true; const f = C.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 900; this.stat = C.createGain(); this.stat.gain.value = 0; st.connect(f); f.connect(this.stat); this.stat.connect(m); st.start();
    const dec = n => this.raw[n] ? new Promise(r => C.decodeAudioData(this.raw[n], b => { this.buf[n] = b; r(); }, () => r())) : 0;
    await Promise.all(['drone', 'sting', 'boom', 'step', 'creak'].map(dec)); this.loop('drone', this.bed, 1); Promise.all(LIST.map(n => this.buf[n] ? 0 : dec(n)));
    document.addEventListener('visibilitychange', () => document.hidden ? C.suspend() : C.resume());
  }
  loop(n, to, v) { if (!this.buf[n]) return; const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = this.buf[n]; s.loop = true; g.gain.value = v; s.connect(g); g.connect(to || this.m); s.start(); return { stop: (t = .6) => { g.gain.setTargetAtTime(0, this.c.currentTime, t / 3); s.stop(this.c.currentTime + t * 2); }, g }; }
  play(n, { v = 1, rate = 1, pan = 0, at = 0, off = 0 } = {}) {
    if (!this.on || !this.buf[n]) return null; const C = this.c, s = C.createBufferSource(), g = C.createGain(); s.buffer = this.buf[n]; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); let o = g;
    if (C.createStereoPanner) { o = C.createStereoPanner(); o.pan.value = clamp(pan, -1, 1); g.connect(o); } o.connect(this.m); s.start(C.currentTime + at, off); const h = { stop: (t = .25) => { g.gain.setTargetAtTime(0, C.currentTime, t / 3); s.stop(C.currentTime + t * 2); }, g, pan: o.pan }; this.live.add(h); s.onended = () => this.live.delete(h); return h;
  }
  hush(t = .25) { for (const h of this.live) try { h.stop(t); } catch (e) { } this.live.clear(); }
  ambient(v, t = 1.5) { this.on && this.bed && this.bed.gain.setTargetAtTime(v, this.c.currentTime, t / 3); }
  static(v, t = .1) { this.on && this.stat && this.stat.gain.setTargetAtTime(v, this.c.currentTime, t / 3); }
  step() { this.play('step', { v: .34 + Math.random() * .16, rate: .88 + Math.random() * .22, pan: (this.foot = -(this.foot || 1)) * .18 }); }
  heart(v = .7) { if (!this.on) return; const C = this.c; for (const [dt, k] of [[0, 1], [.17, .7]]) { const o = C.createOscillator(), g = C.createGain(), t = C.currentTime + dt; o.frequency.setValueAtTime(74, t); o.frequency.exponentialRampToValueAtTime(36, t + .12); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * k, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + .26); o.connect(g); g.connect(this.m); o.start(t); o.stop(t + .3); } }
  setMute(x) { this.mute = x; this.on && this.m.gain.setTargetAtTime(x ? 0 : .9, this.c.currentTime, .05); }
}
