// APEX GP v127 — LOGIKA ANIMASI PODIUM (tanpa three.js, jadi bisa dites terpisah).
// Model karakter statis tanpa tulang, jadi gerak dibangun dari 2 lapis:
//  1) pose morph (juara/hormat/tunjuk/siap/silang) yang bobotnya di-blend & digerakkan terus (lengan benar-benar bergerak, bukan sekadar ganti pose)
//  2) "tulang virtual" lewat shader: tekuk lutut (squash), condong depan/samping, putar badan, goyang pinggul, tengok/angguk/miring kepala
// Semua kanal dihaluskan dengan pegas teredam kritis, antar-klip di-crossfade, dan semua berirama pada ketukan 118 BPM.
export const KEYS = ['juara', 'hormat', 'tunjuk', 'siap', 'silang', 'lean', 'side', 'twist', 'squash', 'hy', 'hp', 'hr', 'sway', 'hop'];
export const BP = 60 / 118;                                   // durasi satu ketukan (detik)
const OMEGA = { juara: 9, hormat: 9, tunjuk: 9, siap: 9, silang: 8, lean: 10, side: 10, twist: 10, hy: 9, hp: 10, hr: 10, sway: 9, squash: 26, hop: 26 };
const S = Math.sin, PI = Math.PI;
const pulse = x => Math.abs(S(PI * x));                       // 0 tepat di ketukan, 1 di tengah
const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);

// tiap klip: (t = waktu lokal klip, gt = waktu global) -> sebagian parameter. squash/sway dalam pecahan tinggi badan, hop dalam meter, sudut dalam radian.
export const CLIPS = {
  // lengan naik & ditahan, dada membusung, kepala menengadah, napas pelan
  angkat: (t, gt) => ({ juara: 1, lean: -.07, hp: -.12, twist: .07 * S(t * 1.3), hy: .3 * S(t * .9), squash: .012 * (1 - pulse(gt / BP)), hr: .05 * S(t * 1.7) }),
  // tinju ke atas berulang di tiap ketukan, badan memutar bergantian
  tinju: (t, gt) => { const p = pulse(gt / BP), k = 1 - p; return { juara: .7 + .3 * k, lean: -.04 - .05 * k, twist: .1 * S(PI * gt / BP / 2), squash: .022 * k, hop: .012 * k, hp: .05 - .1 * k, hy: .2 * S(PI * gt / BP / 2), side: .03 * S(PI * gt / BP) }; },
  // melambai ke penonton: lengan menyapu antara pose juara dan hormat, badan & kepala ikut menyapu
  lambai: t => { const w = t * 2 * PI * 1.7, s = .5 + .5 * S(w), slow = t * 2 * PI * .85; return { juara: .88 * (1 - s), hormat: .88 * s, twist: .1 * S(slow), side: .06 * S(slow + 1), hr: .09 * S(slow), hy: .32 * S(t * 1.2), sway: .012 * S(slow), squash: .01 * (1 - pulse(t * 1.7)) }; },
  // hormat: angguk sopan di sela-sela
  hormat: (t, gt) => ({ hormat: 1, lean: .04, hp: .05 + .14 * Math.max(0, S(t * 2.6)), hy: .18 * S(t * .8), squash: .008 * (1 - pulse(gt / BP)) }),
  // menunjuk ke arah penonton: lengan menyapu antara tunjuk dan siap, badan & kepala mengikuti arah tunjuk
  tunjuk: (t, gt) => { const a = S(t * 1.4), s = .5 + .5 * a; return { tunjuk: 1 - s, siap: s, twist: .34 * a, hy: .3 * a, lean: .05, hp: -.03, squash: .012 * (1 - pulse(gt / BP)), side: -.04 * a }; },
  // tangan menyilang percaya diri: condong ke belakang, dagu naik, goyang pelan
  silang: t => ({ silang: 1, lean: -.09, hp: -.14, side: .05 * S(t * 1.1), hr: .1 * S(t * .8), sway: .018 * S(t * 1.1), twist: .06 * S(t * .7) }),
  // lompat sorak: jongkok antisipasi -> melayang (badan memanjang) -> mendarat menekuk -> pulih. Satu siklus = 2 ketukan
  sorak: t => {
    const u = (t / (2 * BP)) % 1; let squash = 0, hop = 0, lean = 0;
    if (u < .18) { const k = ease(u / .18); squash = .07 * k; lean = .13 * k; }
    else if (u < .62) { const k = (u - .18) / .44; hop = .3 * S(PI * k); squash = .07 * (1 - ease(k * 2.2)) - .02 * S(PI * k); lean = .13 - .25 * ease(k * 1.4); }
    else if (u < .82) { const k = (u - .62) / .2; squash = .065 * S(PI * k); lean = -.12 * (1 - k); }
    return { juara: 1, squash, hop, lean, hp: u > .18 && u < .82 ? -.12 : .05, side: .04 * S(u * 2 * PI), twist: .08 * S(u * 2 * PI) };
  },
  // goyang di atas ketukan: pinggul & bahu berlawanan, lutut memantul, tangan ikut berayun kecil
  goyang: (t, gt) => { const b = PI * gt / BP, k = 1 - pulse(gt / BP); return { sway: .03 * S(b), twist: .18 * S(b), side: .08 * S(b + PI / 2), squash: .026 * k, hy: -.25 * S(b), hr: .08 * S(b), juara: .22 + .22 * S(b * .5 + 1), hormat: .15 + .15 * S(b * .5 + 3), lean: .02 }; },
  // menyodorkan lengan (seperti memamerkan piala), badan sedikit menghadap kamera
  presentasi: t => ({ siap: 1, twist: -.24, hy: -.32, lean: .03, hp: -.02, squash: .01 * (1 - pulse(t / BP)), hr: .05 * S(t * 1.1) }),
};
// naskah per peringkat: [klip, durasi]. Durasi sorak kelipatan 2 ketukan (≈1.02 dtk) supaya lompatan utuh.
export const SCRIPT = [
  [['sorak', 2.03], ['tinju', 2.4], ['angkat', 1.8], ['lambai', 3.0], ['sorak', 2.03], ['tunjuk', 2.6], ['goyang', 2.0], ['presentasi', 1.6]],
  [['lambai', 2.6], ['hormat', 1.8], ['tinju', 2.2], ['goyang', 2.0], ['silang', 2.2], ['tunjuk', 2.0], ['sorak', 1.02]],
  [['tinju', 2.0], ['goyang', 1.8], ['hormat', 1.6], ['lambai', 2.4], ['silang', 2.0], ['sorak', 2.03], ['presentasi', 1.5]],
];
const FADE = .5;
function smoothDamp(cur, vel, tgt, omega, dt) {
  const x = omega * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), ch = cur - tgt, tmp = (vel + omega * ch) * dt;
  return [tgt + (ch + tmp) * e, (vel - omega * tmp) * e];
}
export function createAnimator(rank) {
  const seq = SCRIPT[rank] || SCRIPT[2], P = {}, V = {}; for (const k of KEYS) { P[k] = 0; V[k] = 0; }
  let idx = 0, ct = 0, prev = null, prevT = 0, fade = 1, imp = 0;
  const ev = (name, t, gt) => { const o = CLIPS[name](t, gt), r = {}; for (const k of KEYS) r[k] = o[k] || 0; return r; };
  return {
    P, get clip() { return seq[idx][0]; },
    land(a) { imp = a; },   // hentakan tekuk lutut saat karakter mendarat di blok
    step(dt, gt) {
      dt = Math.min(dt, .05); ct += dt; prevT += dt; imp *= Math.exp(-7 * dt);
      if (ct >= seq[idx][1]) { prev = seq[idx][0]; prevT = ct; ct -= seq[idx][1]; idx = (idx + 1) % seq.length; fade = 0; }
      fade = Math.min(1, fade + dt / FADE);
      const cur = ev(seq[idx][0], ct, gt), tg = {};
      if (prev && fade < 1) { const old = ev(prev, prevT, gt), a = ease(fade); for (const k of KEYS) tg[k] = old[k] + (cur[k] - old[k]) * a; } else for (const k of KEYS) tg[k] = cur[k];
      tg.squash += imp;
      for (const k of KEYS) { const r = smoothDamp(P[k], V[k], tg[k], OMEGA[k], dt); P[k] = r[0]; V[k] = r[1]; }
      for (const k of ['juara', 'hormat', 'tunjuk', 'siap', 'silang']) P[k] = Math.max(0, Math.min(1, P[k]));
      P.hop = Math.max(0, P.hop);
      return P;
    },
  };
}
