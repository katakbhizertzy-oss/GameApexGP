// APEX GP v46 — PERBAIKAN SUARA SENYAP: bus lane onG/offG di v45 diinisialisasi 0 dan tidak pernah dinaikkan, jadi semua sampel mesin tembus ke gain 0 (tidak ada suara di semua mobil). Sekarang 1. out.gain 0.92 mencegah clipping puncak.
// (v45) SUARA MESIN DARI SAMPEL ASLI, versi halus. Bank loop rpm (sound/bank_*.wav + banks.json) dibuat oleh tools/v43/ + tools/v45/ dari rekaman yang lo kirim.
// Tiap bank = satu rekaman mesin (V10 / V8 / V6 hybrid): loop bernada konstan di beberapa titik putaran, jenis "on" (di bawah gas) dan "off" (lepas gas/engine braking).
// Game memutar dua loop yang berdekatan dengan playbackRate = f/f0 dan crossfade equal-power menurut rpm; campuran on/off mengikuti gas.
// v45 (anti patah-patah): rpm dan gas dihaluskan sebelum dipakai, pitch semua lane selalu diperbarui (dulu lane yang diam memakai pitch basi lalu "meluncur" saat aktif lagi),
// konstanta waktu lebih panjang, limiter tidak lagi berkedip, potong pengapian lebih lembut, ganti suara lawan lewat reset halus (tanpa lompatan gain).
import { makeEngineNodes, updateEngine } from './enginesound.js?v=79';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), V = 101;
let manP = null; const bankP = {};
export function loadManifest() { return manP || (manP = fetch('sound/banks.json?v=' + V).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).catch(e => { console.warn('banks.json gagal, suara mesin memakai sintesis:', e); return null; })); }
export function loadBank(AC, id) {
  if (!id) return Promise.resolve(null); if (bankP[id]) return bankP[id];
  return bankP[id] = loadManifest().then(async M => {
    if (!M || !M.banks[id]) return null; const B = M.banks[id], ab = await (await fetch('sound/' + B.file + '?v=' + V)).arrayBuffer();
    const buf = await new Promise((res, rej) => { const p = AC.decodeAudioData(ab, res, rej); if (p && p.catch) p.catch(rej); });
    const all = B.layers.map((l, i) => ({ ...l, idx: i })), mk = t => all.filter(l => l.t === t).sort((a, b) => a.f0 - b.f0), on = mk('on'); let off = mk('off'), offFromOn = false;
    if (!off.length) { off = on; offFromOn = true; }   // rekaman tanpa bagian lepas-gas: pakai loop "on" (lebih pelan) agar tidak senyap saat coasting
    return { id, buf, sr: M.sr, rref: M.rref || 9900, fref: B.fref || 121.4, bankK: B.bankK || 6.4, eng: B.eng || 'v10', on, off, offFromOn };
  }).catch(e => { console.warn('bank mesin', id, 'gagal:', e); return null; });
}
// satu "lane" = dua slot sumber loop berdekatan (layer j dan j+1); saat rpm melewati batas layer, slot yang keluar (bobot 0) diganti layer baru (bobot 0) -> tanpa klik
const mkLane = (AC, out) => ({ AC, out, slots: [null, null] });
function fadeOut(AC, sl, now) { try { sl.g.gain.cancelScheduledValues(now); sl.g.gain.setTargetAtTime(0, now, 0.03); sl.src.stop(now + 0.2); } catch (e) { } }
function killLane(ln, now) { for (let i = 0; i < 2; i++) if (ln.slots[i]) { fadeOut(ln.AC, ln.slots[i], now); ln.slots[i] = null; } }
function laneUpdate(ln, bank, Ls, f, level, now, tcG, tcR) {
  const AC = ln.AC, n = Ls.length; if (!n) return;
  let j = 0, t = 0; if (n === 1 || f <= Ls[0].f0) { j = 0; t = 0; } else if (f >= Ls[n - 1].f0) { j = n - 2; t = 1; } else { while (j < n - 2 && f >= Ls[j + 1].f0) j++; t = Math.log(f / Ls[j].f0) / Math.log(Ls[j + 1].f0 / Ls[j].f0); }
  t = t * t * (3 - 2 * t);   // smoothstep: peralihan layer lebih lembut di ujung-ujungnya
  const need = n === 1 ? [[0, 1]] : [[j, Math.cos(t * Math.PI / 2)], [j + 1, Math.sin(t * Math.PI / 2)]];
  for (let i = 0; i < 2; i++) { const sl = ln.slots[i]; if (sl && !need.some(x => x[0] === sl.k)) { fadeOut(AC, sl, now); ln.slots[i] = null; } }
  for (const [k, w] of need) {   // v45: SELALU perbarui pitch dan gain (juga saat level ~0) supaya lane yang diam tidak "meluncur" dari pitch basi ketika aktif
    let sl = ln.slots.find(s => s && s.k === k), L = Ls[k], rate = clamp(f / L.f0, 0.28, 3.2);
    if (!sl) { const src = AC.createBufferSource(), g = AC.createGain(), a = L.ls / bank.sr, b = L.le / bank.sr; src.buffer = bank.buf; src.loop = true; src.loopStart = a; src.loopEnd = b; src.playbackRate.value = rate; g.gain.value = 0; src.connect(g); g.connect(ln.out);
      src.start(now, a + Math.random() * (b - a) * 0.98); sl = { k, src, g }; const i = ln.slots.indexOf(null); ln.slots[i < 0 ? 0 : i] = sl; }
    sl.g.gain.setTargetAtTime(w * (L.lv || 1) * level, now, tcG); sl.src.playbackRate.setTargetAtTime(rate, now, tcR);
  }
}
// opts.syn = node sintesis lama yang sudah ada (dipakai ulang sebagai cadangan + peluit turbo); opts.limiter = kompresor pengaman (mesin pemain)
export function createVoice(AC, dest, opts = {}) {
  const v0 = {}, out = AC.createGain(), smp = AC.createGain(), lp = AC.createBiquadFilter(), mix = AC.createGain(), onG = AC.createGain(), offG = AC.createGain(), syn = opts.syn || makeEngineNodes(AC);
  out.gain.value = 0.92; smp.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 20000; lp.Q.value = 0.5; onG.gain.value = 1; offG.gain.value = 1; mix.gain.value = 1;   // v46: bus lane HARUS 1 (level dipegang tiap slot); nilai 0 di v45 membuat SEMUA mesin senyap
  onG.connect(mix); offG.connect(mix); mix.connect(lp); lp.connect(smp);
  if (opts.limiter) { const cm = AC.createDynamicsCompressor(); cm.threshold.value = -9; cm.knee.value = 12; cm.ratio.value = 8; cm.attack.value = 0.004; cm.release.value = 0.2; smp.connect(cm); cm.connect(out); v0.cm = cm; } else smp.connect(out);
  try { syn.g.disconnect(); } catch (e) { } syn.g.connect(out); if (dest) out.connect(dest);
  const lanes = { on: mkLane(AC, onG), off: mkLane(AC, offG) };
  const v = Object.assign(v0, { out, syn, dbg: { smp, lp, onG, offG, lanes }, bank: null, bankId: null, lastGear: null, blip: 0, dead: false, fresh: true, mode: 'syn', rpmS: null, aS: null });
  v.setBank = async id => { if (id === v.bankId) return; v.bankId = id; const b = await loadBank(AC, id); if (v.bankId !== id || v.dead) return; const now = AC.currentTime; killLane(lanes.on, now); killLane(lanes.off, now); v.bank = b; v.fresh = true; };
  v.mute = (now = AC.currentTime) => { smp.gain.setTargetAtTime(0, now, 0.05); syn.g.gain.setTargetAtTime(0, now, 0.05); };
  // ganti mobil yang dipegang suara ini (lawan) tanpa lompatan: sumber lama memudar, rpm/gas diinisialisasi ulang dari mobil baru
  v.reset = (now = AC.currentTime) => { killLane(lanes.on, now); killLane(lanes.off, now); smp.gain.setTargetAtTime(0, now, 0.02); v.rpmS = null; v.aS = null; v.lastGear = null; v.blip = 0; v.fresh = false; };
  // c = mobil sim (rpm, thrS, gear, shiftT, ax, ay); sp = voiceSpec; o = { now, dt, brk, cock, dop, dist, maxRpm, base, synG }
  v.updateCar = (c, sp, o = {}) => {
    v.acc = (v.acc || 0) + (o.dt || 0.016); if (!v.fresh && v.acc < (o.minDt != null ? o.minDt : 0.028)) return;   // v129: perbarui paling sering ±35 Hz (beban penjadwalan audio turun >40%), dt akumulasi menjaga penghalusan rpm/gas tetap sama
    const now = o.now != null ? o.now : AC.currentTime, dt = clamp(v.acc, 0.001, 0.1), dop = o.dop || 1, thr = clamp(c.thrS || 0, 0, 1);
    const g = c.gear; if (v.lastGear != null && g < v.lastGear && g > 0) v.blip = 0.14; v.lastGear = g; v.blip = Math.max(0, v.blip - dt);                // downshift -> blip gas singkat (lebih lembut dari v43)
    v.rpmS = (v.rpmS == null || v.fresh) ? c.rpm : v.rpmS + (c.rpm - v.rpmS) * (1 - Math.exp(-dt / 0.045));                                                // rpm dihaluskan (derau rpm sim tidak lagi membuat nada bergetar)
    const aT = Math.max(thr, v.blip > 0 ? 0.45 : 0); v.aS = (v.aS == null || v.fresh) ? aT : v.aS + (aT - v.aS) * (1 - Math.exp(-dt / 0.10));                // peralihan on/off tidak lagi "berkedip" mengikuti gas
    const rpm = v.rpmS, a = v.aS, brake = clamp(Math.max(o.brk || 0, -(c.ax || 0) / 22), 0, 1), cut = c.shiftT > 0 ? 1 : 0, b = v.bank, tcR = v.fresh ? 0.001 : 0.04, tcG = v.fresh ? 0.001 : 0.06;
    if (b) {
      const carK = sp.ev * sp.sc * (sp.trim || 1), f = b.fref * (rpm / b.rref) * (carK / b.bankK) * dop, lvl = 0.8 + 0.2 * clamp((rpm - 4000) / 9000, 0, 1);   // jenis mesin sama dengan bank => nada asli rekaman
      const mx = clamp((a - 0.08) / 0.32, 0, 1), tm = mx * mx * (3 - 2 * mx);   // v45: peralihan gas <-> lepas gas dipersempit (a 0.08..0.40) agar dua rekaman jarang aktif bersamaan (menghindari denyut/beating antar-lane)
      laneUpdate(lanes.on, b, b.on, f, Math.sin(tm * Math.PI / 2) * (0.7 + 0.3 * a), now, tcG, tcR);
      laneUpdate(lanes.off, b, b.off, f, Math.cos(tm * Math.PI / 2) * (0.9 + 0.3 * brake) * (b.offFromOn ? 0.7 : 1), now, tcG, tcR);
      if (o.dist != null) lp.frequency.setTargetAtTime(clamp(20000 * o.dist, 1800, 20000), now, 0.1);   // hanya lawan jauh yang meredam (jarak)
      smp.gain.setTargetAtTime((o.base || 1) * lvl * (1 - 0.4 * cut), now, v.fresh ? 0.001 : (cut ? 0.015 : 0.06));   // potong pengapian saat ganti gigi: turun 40% lalu pulih lembut
      syn.g1.gain.setTargetAtTime(0, now, 0.05); syn.g2.gain.setTargetAtTime(0, now, 0.05); syn.g3.gain.setTargetAtTime(0, now, 0.05);   // peluit turbo/MGU saja dari sintesis lama
      syn.ot.frequency.setTargetAtTime(900 + rpm * 0.16, now, 0.08); syn.gt.gain.setTargetAtTime(b.eng === 'h6' ? 0 : sp.tur * (0.25 + 0.75 * thr) * 0.30, now, 0.1); syn.f.frequency.setTargetAtTime(9000, now, 0.1);
      syn.g.gain.setTargetAtTime(!(b.eng === 'h6') && sp.tur > 0 ? (o.synG != null ? Math.min(o.synG, 0.1) : 0.05) : 0, now, 0.1);   // bank hybrid asli sudah memuat peluit sendiri
      v.mode = 'smp';
    } else {   // cadangan: sintesis lama (bank belum selesai dimuat / gagal)
      const cutHz = o.cock ? 900 + c.rpm * 0.15 : 2600 + c.rpm * 0.15; updateEngine(syn, sp, c.rpm, thr, now, 0.03, (o.dist ? cutHz * o.dist : cutHz), dop); syn.g.gain.setTargetAtTime(o.synG != null ? o.synG : 0.05, now, 0.05); smp.gain.setTargetAtTime(0, now, 0.03); v.mode = 'syn';
    }
    v.fresh = false; v.acc = 0;
  };
  v.dispose = () => { v.dead = true; const now = AC.currentTime; killLane(lanes.on, now); killLane(lanes.off, now); try { out.disconnect(); } catch (e) { } };
  return v;
}
