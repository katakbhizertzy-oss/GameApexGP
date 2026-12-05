// APEX GP v23 — AUDIO KONTEKSTUAL: suara mesin 3D untuk mobil lawan lewat THREE.AudioListener + THREE.PositionalAudio.
// Listener menempel di kamera, jadi mobil lawan yang menyalip terdengar membesar dari kiri/kanan (panning HRTF) lalu menjauh di belakang. Nada mengikuti rpm lawan,
// ditambah efek Doppler (nada naik saat mendekat, turun saat menjauh) dan filter lowpass yang menumpulkan suara jauh. Hanya N mobil terdekat yang diberi suara (hemat CPU HP).
// Suara mesin pemain sendiri tetap dari audioUpdate() di main.js (2D); modul ini hanya menambah suara lawan. Semua keluaran lewat bus `eng` supaya slider volume berlaku.
import * as THREE from 'three';
import { createVoice } from './enginesamples.js?v=103';
import { voiceSpec, SND } from './carspec.js?v=152';
export const A3 = { voices: 4, range: 110, ref: 7, rolloff: 1.6, c: 343 };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function createAudio3D(AC, scene, camera, out, opt = {}) {
  THREE.AudioContext.setContext(AC); // satu AudioContext untuk seluruh game (three memakai konteks yang sama dengan sfx.js dan mesin pemain)
  const listener = new THREE.AudioListener(); listener.gain.disconnect(); listener.gain.connect(out); camera.add(listener);
  const voices = [];
  const nV = opt.cheap ? 3 : A3.voices;   // v129: grafis di bawah Tinggi -> 3 suara lawan + panning ringan (equalpower, tanpa HRTF) agar thread audio tidak kewalahan
  for (let i = 0; i < nV; i++) {
    const s = new THREE.PositionalAudio(listener); if (opt.cheap) { try { s.panner.panningModel = 'equalpower'; } catch (e) { } } s.setDistanceModel('inverse'); s.setRefDistance(A3.ref); s.setRolloffFactor(A3.rolloff); s.setMaxDistance(A3.range * 2);
    const vc = createVoice(AC, null); s.setNodeSource(vc.out); scene.add(s);   // v43: suara dari sampel (bank per mobil), sintesis lama hanya cadangan
    voices.push({ s, vc, ent: null, px: 0, pz: 0, fresh: true, spec: { ...SND.t6m, bank: null, trim: 1, tone: 1 } });
  }
  let pick = 0, ppx = 0, ppz = 0, started = false; const lp = new THREE.Vector3();
  function assign(entries) { // N mobil lawan terdekat (dalam jangkauan) -> suara; suara yang sudah memegang mobil tetap dipertahankan
    const near = []; for (const e of entries) { if (e.isPlayer) continue; const dx = e.car.x - ppx, dz = e.car.z - ppz, d2 = dx * dx + dz * dz; if (d2 < A3.range * A3.range) near.push({ e, d2 }); }
    near.sort((a, b) => a.d2 - b.d2); const top = near.slice(0, voices.length).map(n => n.e), keep = new Set();
    for (const v of voices) { if (v.ent && top.includes(v.ent)) keep.add(v.ent); else v.ent = null; }
    for (const e of top) { if (keep.has(e)) continue; const v = voices.find(x => !x.ent); if (!v) break; v.ent = e; v.spec = voiceSpec(e.carId); v.vc.setBank(v.spec.bank); v.vc.reset(); v.fresh = true; v.px = e.car.x; v.pz = e.car.z; } }
  return {
    listener, voices,
    update(dt, race, player, on) {
      const now = AC.currentTime;
      if (!on || !race || !player || dt <= 0) { for (const v of voices) { v.vc.mute(now); v.vc.fresh = true; } started = false; return; }
      camera.getWorldPosition(lp); const pvx = started ? (player.x - ppx) / dt : 0, pvz = started ? (player.z - ppz) / dt : 0; ppx = player.x; ppz = player.z; started = true;
      pick -= dt; if (pick <= 0) { pick = 0.2; assign(race.entries); }
      for (const v of voices) {
        const e = v.ent; if (!e) { v.vc.mute(now); v.vc.fresh = true; continue; }
        const c = e.car; v.s.position.set(c.x, 0.5, c.z);
        const vx = v.fresh ? 0 : (c.x - v.px) / dt, vz = v.fresh ? 0 : (c.z - v.pz) / dt; v.px = c.x; v.pz = c.z;
        const rx = c.x - lp.x, rz = c.z - lp.z, d = Math.max(Math.hypot(rx, rz), 1), closing = -((vx - pvx) * rx + (vz - pvz) * rz) / d; // m/s, positif = mendekat
        const dop = 1 + clamp(closing / A3.c, -0.18, 0.18), tc = v.fresh ? 0.001 : 0.04; // v28c: suara per mobil (carspec.js)
        v.vc.updateCar(c, v.spec, { now, dt, dop, minDt: 0.045, cock: false, dist: clamp(1.3 - d / 80, 0.18, 1), base: 0.9, maxRpm: 15000, synG: (0.05 + 0.1 * clamp(c.thrS || 0, 0, 1)) * v.spec.gain }); v.fresh = false; }
    },
    dispose() { for (const v of voices) { try { v.vc.dispose(); scene.remove(v.s); } catch (e) { } } camera.remove(listener); },
  };
}
