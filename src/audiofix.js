// APEX GP v129 — PERBAIKAN SUARA MESIN "SENDAT-SENDAT".
// Penyebab: ±20 parameter audio per suara (x5 suara) dijadwalkan ulang SETIAP FRAME lewat setTargetAtTime (belasan ribu event/detik). Di HP, penjadwalan ini berebut kunci dengan thread audio
// dan membebani main thread -> suara putus-putus, makin parah di tengah/akhir balapan. Perbaikan: (1) panggilan setTargetAtTime yang nilainya praktis sama dengan sebelumnya (selisih <0,3%) dalam 0,2 dtk dilewati;
// (2) enginesamples.js memperbarui suara maks. ±35 Hz (pemain) / ±22 Hz (lawan), dengan penghalusan rpm/gas tetap memakai waktu nyata -> bunyinya sama, bebannya jauh lebih kecil.
export function installAudioFix() {
  try {
    const P = AudioParam.prototype; if (P.__apexFix) return; const orig = P.setTargetAtTime, last = new WeakMap();
    P.setTargetAtTime = function (v, t, tc) { try { const L = last.get(this), now = performance.now(); if (L && L.tc === tc && now - L.at < 200 && Math.abs(v - L.v) <= Math.max(1e-4, Math.abs(L.v) * 0.003)) return this; last.set(this, { v, tc, at: now }); } catch (e) { } return orig.call(this, v, t, tc); };
    for (const k of ['cancelScheduledValues', 'cancelAndHoldAtTime', 'setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setValueCurveAtTime']) { const f = P[k]; if (f) P[k] = function (...a) { try { last.delete(this); } catch (e) { } return f.apply(this, a); }; }   // jadwal lain membatalkan cache -> tak ada nilai basi
    P.__apexFix = true;
  } catch (e) { /* bila gagal, perilaku lama */ }
}
