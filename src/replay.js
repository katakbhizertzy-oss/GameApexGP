// APEX GP v33 — REPLAY. Perekam menyimpan potongan terakhir balapan (default 90 dtk, 20 Hz) untuk SEMUA mobil dalam ring buffer Float32Array. Pemutar mengisi objek mobil
// "palsu" dari interpolasi dua frame, lalu memanggil v.update() visual yang sama seperti di balapan (roda, setir, driver ikut bergerak). Kamera replay: SIARAN (sutradara otomatis),
// IKUT (mobil pemain), HELI, PINGGIR. Kontrol: jeda/putar, 1/4× 1/2× 1×, loncat ±5 dtk, geser waktu, keluar. Modul ini tidak menyentuh fisika.
import { Director } from './director.js';
const F = ['x', 'z', 'psi', 'hz', 'th', 'ph', 'delta', 'gear', 'rpm', 'kerb', 'drs', 'hit', 'ay', 'ax', 'r', 'speed', 'thrS', 'prog', 'idx', 'd', 'w0', 'w1', 'w2', 'w3', 'c0', 'c1', 'c2', 'c3', 'gy', 'tp', 'tr'], NF = F.length;
const TAU = Math.PI * 2, wrap = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
export class Recorder {
  constructor(sec = 90, hz = 20) { this.hz = hz; this.max = Math.round(sec * hz); this.n = 0; this.buf = null; this.count = 0; this.head = 0; this.acc = 0; this.ents = []; this.t = []; }
  reset(entries) { this.ents = entries.slice(); this.n = entries.length; this.buf = new Float32Array(this.max * this.n * NF); this.count = 0; this.head = 0; this.acc = 0; }
  get seconds() { return this.count / this.hz; }
  tick(dt, race) {
    if (!race || !this.n) return; this.acc += dt; const step = 1 / this.hz; let guard = 0;
    while (this.acc >= step && guard++ < 3) { this.acc -= step; const f = this.head; this.head = (this.head + 1) % this.max; if (this.count < this.max) this.count++; const base = f * this.n * NF;
      for (let i = 0; i < this.n; i++) { const e = this.ents[i], c = e.car, o = base + i * NF; const v = [c.x, c.z, c.psi, c.hz || 0, c.th || 0, c.ph || 0, c.delta || 0, c.gear || 1, c.rpm || 0, c.kerb || 0, c.drs ? 1 : 0, c.hit || 0, c.ay || 0, c.ax || 0, c.r || 0, c.speed || 0, c.thrS || 0, race.prog ? race.prog(e) : 0, c.idx, c.d || 0, c.w[0], c.w[1], c.w[2], c.w[3], c.cmp[0], c.cmp[1], c.cmp[2], c.cmp[3], c.gy || 0, c.tp || 0, c.tr || 0]; for (let j = 0; j < NF; j++) this.buf[o + j] = v[j]; } }
  }
  idxOf(k) { return (this.head - this.count + k + this.max * 2) % this.max; } // k = 0 tertua .. count-1 terbaru
  fill(fakes, tSec) { // tSec 0..seconds
    const x = Math.min(Math.max(tSec * this.hz, 0), this.count - 1), k0 = Math.floor(x), k1 = Math.min(k0 + 1, this.count - 1), a = x - k0, b0 = this.idxOf(k0) * this.n * NF, b1 = this.idxOf(k1) * this.n * NF;
    for (let i = 0; i < this.n; i++) { const f = fakes[i], o0 = b0 + i * NF, o1 = b1 + i * NF, g = j => this.buf[o0 + j] + (this.buf[o1 + j] - this.buf[o0 + j]) * a;
      f.x = g(0); f.z = g(1); f.psi = this.buf[o0 + 2] + wrap(this.buf[o1 + 2] - this.buf[o0 + 2]) * a; f.hz = g(3); f.th = g(4); f.ph = g(5); f.delta = g(6); f.gear = this.buf[o0 + 7]; f.rpm = g(8); f.kerb = this.buf[o0 + 9]; f.drs = this.buf[o0 + 10] > 0.5; f.hit = this.buf[o0 + 11]; f.ay = g(12); f.ax = g(13); f.r = g(14); f.speed = g(15); f.thrS = g(16); f.prog = g(17); f.idx = this.buf[o0 + 18] | 0; f.d = g(19);
      for (let w = 0; w < 4; w++) { f.w[w] = g(20 + w); f.cmp[w] = g(24 + w); } f.gy = g(28); f.tp = g(29); f.tr = g(30); f.u = f.speed; } }
}
const mkFake = () => ({ gy: 0, tp: 0, tr: 0, x: 0, z: 0, psi: 0, hz: 0, th: 0, ph: 0, delta: 0, gear: 1, rpm: 0, kerb: 0, drs: false, hit: 0, ay: 0, ax: 0, r: 0, speed: 0, thrS: 0, prog: 0, idx: 0, d: 0, u: 0, v: 0, w: [0, 0, 0, 0], cmp: [0, 0, 0, 0], surf: [{ kind: 'asphalt' }, { kind: 'asphalt' }, { kind: 'asphalt' }, { kind: 'asphalt' }] });
export class ReplayPlayer {
  constructor(rec, T, getVis, onExit, doc = document) {
    this.rec = rec; this.T = T; this.getVis = getVis; this.onExit = onExit; this.fakes = rec.ents.map(mkFake); this.t = 0; this.playing = true; this.rate = 1; this.cam = 'siaran'; this.dir = new Director(T); this.live = false; this.doc = doc; this.lastDraw = 0;
    const d = this.el = doc.createElement('div'); d.id = 'replayUI'; d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:45;padding:8px 10px calc(8px + env(safe-area-inset-bottom,0px));background:linear-gradient(transparent,rgba(0,0,0,.78));color:#fff;font:600 13px system-ui,sans-serif;touch-action:manipulation';
    d.innerHTML = '<div id="rpTag" style="position:fixed;top:12px;left:14px;background:#e10600;padding:3px 10px;border-radius:3px;letter-spacing:.14em;font-size:12px">● REPLAY</div><div id="rpL3" style="position:fixed;left:14px;bottom:92px;background:rgba(10,10,14,.82);border-left:4px solid #e10600;padding:6px 14px;border-radius:3px;font-size:15px"></div>'
      + '<input id="rpSeek" type="range" min="0" max="1000" value="0" style="width:100%"><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;justify-content:center;margin-top:4px">'
      + ['<button data-r="-5">⏪5</button>', '<button data-r="play">⏯</button>', '<button data-r="+5">5⏩</button>', '<button data-r="s.25">¼×</button>', '<button data-r="s.5">½×</button>', '<button data-r="s1">1×</button>', '<button data-r="cam">KAMERA: SIARAN</button>', '<button data-r="x">✕ KELUAR</button>'].join('') + '<span id="rpT" style="min-width:90px;text-align:right"></span></div>';
    for (const b of d.querySelectorAll('button')) b.style.cssText = 'background:#23262d;color:#fff;border:1px solid #444;border-radius:6px;padding:8px 11px;font:700 13px system-ui;min-height:38px'; doc.body.appendChild(d);
    d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const r = b.dataset.r; if (r === 'play') this.playing = !this.playing; else if (r === 'x') this.exit(); else if (r === 'cam') this.nextCam(); else if (r[0] === 's') { this.rate = +r.slice(1); } else this.t = Math.min(Math.max(this.t + +r, 0), this.rec.seconds); });
    d.querySelector('#rpSeek').addEventListener('input', e => { this.t = e.target.value / 1000 * this.rec.seconds; });
    this.t = Math.max(0, this.rec.seconds - 30); this.rec.fill(this.fakes, this.t);
  }
  nextCam() { const L = ['siaran', 'ikut', 'heli', 'pinggir']; this.cam = L[(L.indexOf(this.cam) + 1) % L.length]; this.dir.lock = this.cam === 'heli' ? 'heli' : this.cam === 'pinggir' ? 'side' : this.cam === 'ikut' ? 'chase' : 'auto'; this.dir.t = this.dir.dur; this.el.querySelector('[data-r="cam"]').textContent = 'KAMERA: ' + this.cam.toUpperCase(); }
  exit() { this.el.remove(); this.onExit && this.onExit(); }
  // dipanggil tiap frame; mengembalikan fov
  tick(dt, cam) {
    const R = this.rec, dur = R.seconds; if (this.playing) { this.t += dt * this.rate; if (this.t >= dur) { this.t = dur; this.playing = false; } }
    R.fill(this.fakes, this.t); const dd = this.playing ? dt * this.rate : 1e-4;
    R.ents.forEach((e, i) => { const v = this.getVis(e); if (v) v.update(this.fakes[i], dd); });
    const list = R.ents.map((e, i) => ({ car: this.fakes[i], name: e.name, isPlayer: !!e.isPlayer, prog: this.fakes[i].prog })).sort((a, b) => b.prog - a.prog);
    const fov = this.dir.update(dt, list, cam); const sub = this.dir.subj; if (sub) { const r = list.findIndex(x => x.car === sub.car) + 1; const lead = list[0]; const gap = sub === lead ? '' : ' · +' + Math.max(0, ((lead.car.prog - sub.car.prog) * this.T.L) / Math.max(sub.car.speed, 20)).toFixed(1) + ' dtk'; this.el.querySelector('#rpL3').textContent = `P${r}  ${sub.name}${gap}`; }
    const now = performance.now(); if (now - this.lastDraw > 120) { this.lastDraw = now; this.el.querySelector('#rpSeek').value = dur ? this.t / dur * 1000 : 0; this.el.querySelector('#rpT').textContent = `${this.t.toFixed(1)} / ${dur.toFixed(0)} dtk`; }
    return fov;
  }
}
