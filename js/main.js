// Сборка фильма: загрузка, титул, порядок сцен
import * as THREE from 'three';
import { Game, Q, clamp } from './core.js';
import { manager, photos, loaded } from './build.js';
import { META } from './meta.js';
import { Sound } from './audio.js';
import { Shards, Lens } from './fx.js';
import { title, hall, nest, loadName } from './acts1.js';
import { tv, red, closet, mirror } from './acts2.js';

const $ = s => document.querySelector(s), ORDER = [hall, nest, tv, red, closet, mirror], q = new URLSearchParams(location.search);
const G = new Game($('#c')), S = new Sound(), acts = {}; G.snd = S; window.__g = G; window.__s = S;

// надписи: каждая буква живёт своей толщиной
let sayT = 0;
const UI = {
  say(t, mid) { const el = $('#say'); clearTimeout(sayT); if (!t) { el.classList.remove('on'); return; } el.classList.toggle('mid', !!mid); el.innerHTML = ''; const w = document.createElement('span'); w.setAttribute('aria-hidden', 'true'); for (const word of t.split(' ')) { const s = document.createElement('span'); s.className = 'w'; for (const c of word) { const i = document.createElement('i'); i.textContent = c; i.style.animationDelay = (-Math.random() * 5).toFixed(2) + 's'; i.style.animationDuration = (2.4 + Math.random() * 2.6).toFixed(2) + 's'; s.append(i); } w.append(s, ' '); } el.append(w); $('#sr').textContent = t; el.classList.add('on'); sayT = setTimeout(() => el.classList.remove('on'), 5200); },
  cut() { const el = $('#say'); clearTimeout(sayT); el.style.transition = 'none'; el.classList.remove('on'); void el.offsetWidth; el.style.transition = ''; },
  next(n) { G.enter(acts[n]); if (n === 'mirror') acts.mirror.enterFrom = 1; },
  async credits() { const c = $('#credits'); c.hidden = false; const d = c.querySelector('div'), p = d.querySelector('p'); d.style.setProperty('--y', c.clientHeight / 2 - d.offsetTop - p.offsetTop - p.offsetHeight / 2 + 'px'); c.classList.add('run'); await G.wait(10.7); c.classList.add('out'); await G.wait(.5); c.classList.remove('run', 'out'); c.hidden = true; },
  end(second) { const e = $('#end'); e.hidden = false; $('#mir').hidden = second || !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && isSecureContext); requestAnimationFrame(() => e.classList.add('on')); document.body.classList.add('cur'); }
};

// подсказка: листай; появляется, только если гость застыл
function hint() { const on = !G.locked && G.act && G.act.name !== 'title' && ((G.act.name === 'hall' && G.pos < .5 && G.idle > 1.2) || G.idle > 7); $('#hint').classList.toggle('on', !!on); }

async function boot() {
  let done = 0; const total = 27 + 40, bar = k => { $('#load i').style.transform = `scaleX(${clamp(k)})`; }, tick = () => bar(++done / total);
  manager.onProgress = (_, a, b) => bar((done + a * .9) / total);
  await Promise.all([S.load(tick), photos(Object.keys(META)), loadName(), document.fonts.load('800 60px "Sofia Sans Extra Condensed"', 'НАСТЯ'), document.fonts.load('300 40px "Alumni Sans"', 'Настя')]);
  G.shards = new Shards(); G.lens = new Lens();
  const T = title(G, S); acts.title = T; const R = G.film.r;
  const idle = () => new Promise(r => setTimeout(r, 0));
  await loaded();
  const warm = async a => { const s = G.act, sc = G.scene; G.enterLite = null; a.scene.add(G.cam, G.torch.l, G.torch.l.target, G.torch.bounce, G.dust); G.cam.add(G.low); R.setRenderTarget(G.film.rt); a.scene.traverse(o => { if (!o.visible) { o.__h = 1; o.visible = true; } const m = o.material; if (m) for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap']) if (m[k] && m[k].image && !m[k].isVideoTexture) R.initTexture(m[k]); }); R.compile(a.scene, G.cam); R.clear(); R.render(a.scene, G.cam); a.scene.traverse(o => { if (o.__h) { o.visible = false; delete o.__h; } }); R.setRenderTarget(null); if (s) sc.add(G.cam, G.torch.l, G.torch.l.target, G.torch.bounce, G.dust); await idle(); };
  for (const f of ORDER) { const a = f(G, S, UI); acts[a.name] = a; await loaded(); await idle(); await warm(a); bar(.8 + .03 * Object.keys(acts).length); }
  await warm(T); window.__acts = acts; window.__ui = UI;
  G.enter(T); G.locked = true; $('#load').classList.add('off'); requestAnimationFrame(loop); document.body.classList.add('ready');
  const a = q.get('act'); if (a && acts[a]) { $('#gate').hidden = true; S.start(); G.u.dark.value = 0; UI.next(a); if (q.get('pos')) { G.pos = G.goal = +q.get('pos'); } return; }
  T.intro(); setTimeout(() => $('#gate').classList.add('on'), 1700);
}

let last = 0, slow = 0, fast = 0, hold = false; window.__hold = v => { hold = v; };
function loop(t) {
  requestAnimationFrame(loop); if (hold) return; const dt = Math.min(.1, (t - last) / 1000 || .016); last = t; G.step(dt); hint();
  // телефон не тянет: чуть снижаем чёткость, эффекты не трогаем
  if (dt > .0265) { slow++; fast = 0; } else if (dt < .0185) { fast++; slow = Math.max(0, slow - .34); } if (slow > 40 && (G.film.qLow || 0) < 4) { slow = 0; const k = G.film.qLow = (G.film.qLow || 0) + 1; if (k === 1) Q.halfShadow = true; else QD(.86); }
}
function QD(k) { Q.dpr = Math.max(.7, Q.dpr * k); G.film.size(); }

$('#in').addEventListener('click', async () => {
  if (G.going) return; G.going = true; S.start().then(() => S.ambient(.5, 1.5)); $('#gate').classList.remove('on'); $('#gate').classList.add('gone'); const v = acts.tv.video; try { const p = v.play(); p && p.then(() => { v.pause(); v.currentTime = 0; }).catch(() => { }); } catch (e) { }
  try { const l = navigator.wakeLock; l && l.request('screen').catch(() => { }); } catch (e) { } $('#mute').hidden = false; document.body.classList.remove('cur'); document.body.classList.add('play');
  await acts.title.leave(); await G.wait(.7); G.u.dark.value = 1; UI.next('hall'); G.torch.want = 0; G.torch.level = 0; G.u.dark.value = 0; await G.wait(.6); G.flicker(3);
});
$('#mute').addEventListener('click', e => { S.setMute(!S.mute); e.currentTarget.setAttribute('aria-pressed', S.mute); });
$('#again').addEventListener('click', () => location.reload());
$('#mir').addEventListener('click', async () => { const m = $('#mir'); try { const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 } }, audio: false }); $('#end').classList.remove('on'); $('#end').hidden = true; await acts.mirror.live(s); } catch (e) { m.textContent = 'Зеркало закрыто'; m.disabled = true; } });
boot().catch(e => { console.error(e); $('#load').classList.add('off'); $('#fail').hidden = false; });
