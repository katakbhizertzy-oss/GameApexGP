// APEX GP v129 — GHOST LAP (HANYA TIME TRIAL).
// Merekam lap tercepat pemain (20 Hz, 31 nilai per frame, format sama dengan replay.js) per KOMBINASI sirkuit + mobil, disimpan permanen di IndexedDB.
// Di Time Trial berikutnya, lap itu diputar ulang sebagai mobil transparan biru yang berjalan bersamaan dengan lap kamu, plus selisih waktu (+/-) di layar.
// Modul ini tidak menyentuh fisika. Semua operasi penyimpanan aman: bila IndexedDB tidak ada/gagal, ghost tetap jalan selama sesi (tidak tersimpan).
export const NF = 31, HZ = 20, MAXSEC = 400;
const TAU = Math.PI * 2, wrap = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
export const mkFake = () => ({ gy: 0, tp: 0, tr: 0, x: 0, z: 0, psi: 0, hz: 0, th: 0, ph: 0, delta: 0, gear: 1, rpm: 0, kerb: 0, drs: false, hit: 0, ay: 0, ax: 0, r: 0, speed: 0, thrS: 0, prog: 0, idx: 0, d: 0, u: 0, v: 0, w: [0, 0, 0, 0], cmp: [0, 0, 0, 0], surf: [{ kind: 'asphalt' }, { kind: 'asphalt' }, { kind: 'asphalt' }, { kind: 'asphalt' }] });
function pack(c, b, o) {
  b[o] = c.x; b[o + 1] = c.z; b[o + 2] = c.psi; b[o + 3] = c.hz || 0; b[o + 4] = c.th || 0; b[o + 5] = c.ph || 0; b[o + 6] = c.delta || 0; b[o + 7] = c.gear || 1; b[o + 8] = c.rpm || 0; b[o + 9] = c.kerb || 0;
  b[o + 10] = c.drs ? 1 : 0; b[o + 11] = c.hit || 0; b[o + 12] = c.ay || 0; b[o + 13] = c.ax || 0; b[o + 14] = c.r || 0; b[o + 15] = c.speed || 0; b[o + 16] = c.thrS || 0; b[o + 17] = 0; b[o + 18] = c.idx || 0; b[o + 19] = c.d || 0;
  for (let w = 0; w < 4; w++) { b[o + 20 + w] = c.w ? c.w[w] || 0 : 0; b[o + 24 + w] = c.cmp ? c.cmp[w] || 0 : 0; } b[o + 28] = c.gy || 0; b[o + 29] = c.tp || 0; b[o + 30] = c.tr || 0;
}
// ---------- penyimpanan (IndexedDB) ----------
const DB = 'apexgp-ghost', ST = 'g';
const openDB = () => new Promise((res, rej) => { try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => { try { r.result.createObjectStore(ST); } catch (e) { } }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked')); } catch (e) { rej(e); } });
export async function loadGhost(key) { try { const db = await openDB(); return await new Promise(res => { try { const q = db.transaction(ST, 'readonly').objectStore(ST).get(key); q.onsuccess = () => { res(q.result || null); db.close(); }; q.onerror = () => { res(null); db.close(); }; } catch (e) { res(null); } }); } catch (e) { return null; } }
export async function saveGhost(key, rec) { try { const db = await openDB(); await new Promise(res => { try { const tx = db.transaction(ST, 'readwrite'); tx.objectStore(ST).put({ v: 1, t: rec.t, n: rec.n, hz: HZ, buf: rec.buf }, key); tx.oncomplete = () => { res(); db.close(); }; tx.onerror = tx.onabort = () => { res(); db.close(); }; } catch (e) { res(); } }); } catch (e) { /* abaikan */ } }

export class GhostLap {
  constructor() { this.on = false; this.flag = false; this.key = ''; this.best = null; this.cur = null; this.n = 0; this.vis = null; this.scene = null; this.mats = []; this.fake = mkFake(); this.el = null; this.hudOn = false; this.hudT = 0; }
  get dur() { return this.best ? (this.best.n - 1) / HZ : 0; }
  get root() { return this.vis ? this.vis.root : null; }
  _buf() { return this.cur || (this.cur = new Float32Array(NF * HZ * MAXSEC)); }
  reset() { this.n = 0; }
  // dipanggil tiap langkah fisika selama lap berjalan; lt = waktu lap saat ini (detik)
  rec(lt, c) { if (!(lt >= 0) || lt > MAXSEC) return; const b = this._buf(), cap = HZ * MAXSEC; while (this.n < cap && this.n / HZ <= lt) { pack(c, b, this.n * NF); this.n++; } }
  // lap valid selesai: jadi ghost baru bila lebih cepat dari yang ada. Mengembalikan true bila diganti.
  finish(t) { if (this.n < HZ || !(t > 0) || (this.best && t >= this.best.t)) return false; this.best = { t, n: this.n, buf: this._buf().slice(0, this.n * NF) }; this.flag = true; saveGhost(this.key, this.best); return true; }
  async load() { const r = await loadGhost(this.key); let b = null; if (r && r.buf && r.n > HZ) { const f = r.buf instanceof Float32Array ? r.buf : new Float32Array(r.buf); if (f.length >= r.n * NF) b = { t: r.t, n: r.n, buf: f }; } this.best = b; return b; }
  // isi objek mobil palsu pada waktu lap t (interpolasi, sama seperti Recorder.fill di replay.js)
  sample(t) {
    const B = this.best; if (!B) return null; const x = Math.min(Math.max(t * HZ, 0), B.n - 1), k0 = Math.floor(x), k1 = Math.min(k0 + 1, B.n - 1), a = x - k0, o0 = k0 * NF, o1 = k1 * NF, b = B.buf, f = this.fake, g = j => b[o0 + j] + (b[o1 + j] - b[o0 + j]) * a;
    f.x = g(0); f.z = g(1); f.psi = b[o0 + 2] + wrap(b[o1 + 2] - b[o0 + 2]) * a; f.hz = g(3); f.th = g(4); f.ph = g(5); f.delta = g(6); f.gear = b[o0 + 7]; f.rpm = g(8); f.kerb = b[o0 + 9]; f.drs = b[o0 + 10] > 0.5; f.hit = b[o0 + 11]; f.ay = g(12); f.ax = g(13); f.r = g(14); f.speed = g(15); f.thrS = g(16); f.idx = b[o0 + 18] | 0; f.d = g(19);
    for (let w = 0; w < 4; w++) { f.w[w] = g(20 + w); f.cmp[w] = g(24 + w); } f.gy = g(28); f.tp = g(29); f.tr = g(30); f.u = f.speed; return f;
  }
  // pasang visual mobil (hasil makeVisual clone) sebagai bayangan transparan
  mount(scene, vis) {
    this.unmount(); this.vis = vis; this.scene = scene; const mats = this.mats; const gm = m => { if (!m) return m; const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.transparent = true; c.opacity = Math.min(m.opacity == null ? 1 : m.opacity, 0.4); c.depthWrite = false; if (c.emissive) { c.emissive.setHex(0x1b4f9c); c.emissiveIntensity = 0.6; } mats.push(c); return c; };
    vis.root.traverse(o => { if (o.isMesh) { o.material = Array.isArray(o.material) ? o.material.map(gm) : gm(o.material); o.castShadow = false; o.receiveShadow = false; o.renderOrder = 2; } });
    vis.root.visible = false; scene.add(vis.root);
  }
  unmount() { try { if (this.vis && this.scene) this.scene.remove(this.vis.root); } catch (e) { } for (const m of this.mats) { try { m.dispose(); } catch (e) { } } this.mats = []; this.vis = null; this.scene = null; }
  clear() { this.unmount(); this.on = false; this.best = null; this.n = 0; this.flag = false; this._hud(false); }
  hide() { if (this.vis) this.vis.root.visible = false; this._hud(false); }
  _hud(on, txt, col) {
    if (!on) { if (this.el && this.hudOn) { this.el.style.display = 'none'; this.hudOn = false; } return; }
    if (!this.el && typeof document !== 'undefined') { const d = this.el = document.createElement('div'); d.id = 'ghostBox'; d.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top,0px) + 76px);left:50%;transform:translateX(-50%);z-index:21;padding:3px 12px;border-radius:4px;background:rgba(10,10,14,.72);color:#fff;font:700 15px system-ui,sans-serif;letter-spacing:.04em;pointer-events:none;display:none;white-space:nowrap'; document.body.appendChild(d); }
    if (!this.el) return; if (!this.hudOn) { this.el.style.display = 'block'; this.hudOn = true; } if (txt !== undefined) { this.el.textContent = txt; this.el.style.color = col || '#fff'; }
  }
  // tiap frame saat balapan berjalan. lt = waktu lap pemain, car = mobil pemain, T = sirkuit
  tick(dt, lt, car, T) {
    const v = this.vis; if (!v || !this.best) { this._hud(false); if (v) v.root.visible = false; return; }
    const show = lt <= this.dur + 0.4; v.root.visible = show; if (!show) { this._hud(false); return; }
    const f = this.sample(lt); try { v.update(f, dt); } catch (e) { }
    this.hudT -= dt; if (this.hudT > 0) { this._hud(lt > 0.5); return; } this.hudT = 0.1;
    if (lt <= 0.5 || !T || !T.N || !T.L) { this._hud(false); return; }
    let ahead = f.idx - car.idx; const N = T.N; if (ahead > N / 2) ahead -= N; else if (ahead < -N / 2) ahead += N;
    const s = (ahead * (T.L / N)) / Math.max(car.speed || 0, 15), a = Math.abs(s); this._hud(true, '👻 ' + (s > 0 ? '+' : s < 0 ? '−' : '') + a.toFixed(2), s > 0.005 ? '#ff7a6c' : '#5dff95');
  }
}
